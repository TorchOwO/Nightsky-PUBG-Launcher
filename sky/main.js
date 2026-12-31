'use strict'
const {app,BrowserWindow,ipcMain,shell,dialog}=require('electron')
const fs=require('node:fs/promises')
const path=require('node:path')
const os=require('node:os')
const {pathToFileURL}=require('node:url')
const game=require('./game')
const bindings=require('./keybindings')
const pack=require('./channel')
const boot=require('./bootstrap')
const oauth=require('./oauth')
const {destination}=require('./target')
const builtInId=oauth.effectiveClientId()
const {microsoft}=require('./auth')
const preview=!app.isPackaged && process.argv.includes('--nightsky-preview')
const base=preview?path.resolve('.work/preview'):path.join(app.getPath('appData'),'NightSky-mk11')
const page=pathToFileURL(path.join(__dirname,'home.html')).href
const settingsFile=path.join(base,'settings.json')
const maxMemory=Math.max(4,Math.min(24,Math.floor(os.totalmem()/1024**3)-3))
let win,settings,auth,active,update,busy=false,username='',appId='',publishedId=builtInId
let manifest=pack.validate(require('../channel/stable.json'))
async function useIdentity() {
    const next=publishedId||settings.clientId
    if(next===appId) return
    appId=next
    auth=microsoft(base,appId,win)
    username=auth?await auth.remembered().catch(()=>''):''
}
function progress(label,value,detail='') {
    if (!win?.isDestroyed()) win.webContents.send('progress',{label,value,detail})
}
function status() {
    const mods=manifest.files.filter(f=>f.path.startsWith('mods/')).map(f=>f.path.slice(5))
    return {memory:settings.memory,maxMemory,username,skin:auth?.skin(),
        totalGB:(os.totalmem()/1024**3).toFixed(1),freeGB:(os.freemem()/1024**3).toFixed(1),
        mrsLogin:appId===oauth.mrsClientId,
        clientId:settings.clientId,configured:!!auth,published:!!publishedId,running:!!active,
        version:app.getVersion(),update:update?.version,
        pack:{version:manifest.version,news:manifest.news,mods:mods.length,files:mods}}
}
function validated(s) {
    if (!Number.isInteger(s.memory) || s.memory<4 || s.memory>maxMemory) throw Error('메모리 범위를 확인해 주세요.')
    return {memory:s.memory,clientId:oauth.clientId(s.clientId??'')}
}
async function save(s) {
    const next=validated(s)
    await fs.writeFile(settingsFile+'.tmp',JSON.stringify(next,null,2))
    await fs.rename(settingsFile+'.tmp',settingsFile)
    settings=next
    await useIdentity()
    return status()
}
async function exclusive(job) {
    if (busy) throw Error('현재 진행 중인 작업을 먼저 완료해 주세요.')
    busy=true
    try { return await job() } finally { busy=false }
}
async function refresh() {
    const [remote,distribution,release]=await Promise.all([
        pack.channel().catch(()=>null),
        pack.distribution().catch(()=>null),
        app.isPackaged?boot.upgrade(app.getVersion()).catch(()=>null):null
    ])
    if (distribution && !busy) {
        publishedId=oauth.effectiveClientId(distribution.clientId)
        await useIdentity()
    }
    if(remote) manifest=remote
    update=release
    return {...status(),connected:!!remote}
}
async function account() {
    if(!auth) throw Error('운영자가 Microsoft 앱 ID를 설정한 후 로그인할 수 있습니다.')
    progress('Microsoft 계정 확인',3,appId===oauth.mrsClientId?
        'NightSky는 MRS Launcher의 앱 ID로 Microsoft 로그인을 요청합니다.':'로그인이 필요하면 Microsoft 창이 열립니다.')
    const session=await auth.login()
    username=session.name
    return session
}
async function run(action) {
    if (active) throw Error('게임이 실행 중입니다. 종료한 뒤 다시 시도해 주세요.')
    if (!['verify','play'].includes(action)) throw Error('잘못된 요청입니다.')
    const play=action==='play'
    const accountSession=play?await account():null
    progress('배포 목록 확인',4,'GitHub')
    manifest=await pack.channel().catch(()=>{throw Error('GitHub에서 모드 목록을 읽지 못했습니다. 네트워크를 확인해 주세요.')})
    let step=''
    const prepared=await game.prepare(base,(s,p)=>{step=s;progress(s,p,'첫 설치는 몇 분 정도 걸릴 수 있어요.')})
        .catch(e=>{throw Error(step+' 실패 · '+(e.code||e.message||'다시 시도해 주세요.').slice(0,100))})
    progress('모드 확인',55)
    const result=await pack.sync(prepared.root,manifest,(i,n,file)=>progress('파일 검사  '+i+' / '+n,55+Math.round(39*i/n),file.split('/').pop()))
    if (!play) return {text:'모드 '+result.mods+'개 확인 완료 · 변경된 파일 '+result.changed+'개',...status()}
    const session=accountSession.expires>Date.now()+30000?accountSession:await auth.login()
    await bindings.firstPlay(prepared.root)
    progress('Minecraft Java Edition 시작',99,'Forge 47.4.10 · 서버 자동 접속')
    try {
        active=await game.play(prepared,{memory:settings.memory,server:await destination(base),clientId:appId},session)
    } catch { throw Error('Java 실행 실패 · 게임 폴더와 Java 17 설치 상태를 확인해 주세요.') }
    active.once('error',()=>{active=null;progress('게임을 시작할 수 없습니다.',0)})
    active.once('exit',code=>{
        active=null
        progress(code?'게임이 종료되었습니다. 게임 폴더의 logs/latest.log를 확인해 주세요.':'게임 종료',0)
    })
    return {text:'Minecraft Java Edition 실행 중 · 서버 자동 접속',...status()}
}
function handle(key,fn) {
    ipcMain.handle('sky:'+key,async(event,value)=>{
        if (event.sender!==win.webContents || event.senderFrame?.url!==page) throw Error('Invalid source')
        try { return {ok:true,data:await fn(value)} }
        catch(e) {return {ok:false,error:String(e.message||'작업에 실패했습니다.').slice(0,200)}}
    })
}
async function start() {
    await fs.mkdir(base,{recursive:true})
    settings={memory:Math.min(6,maxMemory),clientId:''}
    if (await game.exists(settingsFile)) {
        try {
            const saved=JSON.parse(await fs.readFile(settingsFile,'utf8'))
            settings=validated({memory:Math.max(4,Math.min(maxMemory,saved.memory)),clientId:saved.clientId})
        } catch { /* Keep defaults; a corrupt settings file never blocks the repair UI. */ }
    }
    handle('read',async()=>{await identityReady;return status()})
    handle('refresh',refresh)
    handle('server',async()=>game.ping(await destination(base)))
    handle('services',async()=>{
        const {MojangRestAPI}=require('helios-core/mojang')
        const response=await MojangRestAPI.status()
        return (response.data||[]).map(({name,status})=>({name,status}))
    })
    handle('save',v=>exclusive(()=>save(v)))
    const gameRoot=path.join(base,'game')
    handle('keyGuide',()=>bindings.inspect(gameRoot))
    handle('resetKeys',revision=>exclusive(async()=>{
        if(active)throw Error('Minecraft를 종료한 후 조작키를 초기화해 주세요.')
        if(typeof revision!=='string')throw Error('조작키를 다시 확인해 주세요.')
        return bindings.reset(gameRoot,revision)
    }))
    handle('folder',async()=>{
        const root=path.join(base,'game')
        await fs.mkdir(root,{recursive:true})
        if (await shell.openPath(root)) throw Error('게임 폴더를 열지 못했습니다.')
    })
    handle('run',action=>exclusive(()=>run(action)))
    handle('login',()=>exclusive(async()=>{
        await account()
        return status()
    }))
    handle('logout',()=>exclusive(async()=>{await auth?.logout();username='';return status()}))
    handle('help',async()=>{await shell.openExternal('https://github.com/'+pack.REPO+'/blob/codex/night-sky-launcher/docs/Microsoft-KO.md')})
    handle('repository',async()=>{await shell.openExternal('https://github.com/'+pack.REPO)})
    handle('minimize',()=>{win.minimize()})
    handle('maximize',()=>{if(win.isMaximized()) win.unmaximize();else win.maximize()})
    handle('close',()=>{win.close()})
    handle('update',()=>exclusive(async()=>{
        if(!update || active) throw Error('게임 종료 후 업데이트할 수 있습니다.')
        progress('런처 업데이트 다운로드',20)
        const dest=await boot.fetchUpgrade(base,update)
        progress('설치 프로그램 시작',100)
        if (await shell.openPath(dest)) throw Error('업데이트 설치 파일 실행 실패')
        setTimeout(()=>app.quit(),500)
    }))
    win=new BrowserWindow({width:980,height:552,minWidth:900,minHeight:510,frame:false,
        resizable:true,maximizable:true,show:false,backgroundColor:'#0b1020',title:'밤하늘 배그',
        icon:path.join(__dirname,'mark.png'),
        webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:!preview,preload:path.join(__dirname,'preload.js')}})
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
    win.webContents.on('will-navigate',e=>e.preventDefault())
    win.webContents.session.setPermissionRequestHandler((wc,perm,done)=>done(false))
    win.on('close',e=>{if(busy && !preview && dialog.showMessageBoxSync(win,{type:'question',message:'진행 중인 작업을 중단하고 닫을까요?',buttons:['계속 진행','종료'],cancelId:0})!==1)e.preventDefault()})
    win.removeMenu()
    win.on('maximize',()=>win.webContents.send('maximized',true))
    win.on('unmaximize',()=>win.webContents.send('maximized',false))
    if (!preview) win.once('ready-to-show',()=>win.show())
    const identityReady=useIdentity()
    await win.loadURL(page)
    if(preview){await require('../tools/preview')(win);app.quit()}
}
app.setAppUserModelId('dev.torchowo.nightsky.launcher')
if(!app.requestSingleInstanceLock()) app.quit()
else {
    app.on('second-instance',()=>{win?.restore();win?.focus()})
    app.whenReady().then(start).catch(e=>{
        if(preview) console.error(e)
        else dialog.showErrorBox('밤하늘 배그','런처 시작에 실패했습니다. '+e.message.slice(0,140))
        app.exit(1)
    })
    app.on('window-all-closed',()=>app.quit())
}
