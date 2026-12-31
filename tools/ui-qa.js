'use strict'
// Standalone Electron regression test. Use the actual homepage and preload, with isolated
// IPC fixtures so a test cannot log in, touch a real game folder or connect a second player.
const {app,BrowserWindow,ipcMain}=require('electron')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {setTimeout:sleep}=require('node:timers/promises')
const dir=path.resolve(process.argv[2]||'.')
const dist=require(path.join(dir,'channel/stable.json'))
const version=require(path.join(dir,'package.json')).version
const root=path.resolve('.work/ui-test')
fs.mkdirSync(root,{recursive:true})
app.setPath('userData',root)
const bindings=require(path.join(dir,'sky/keybindings'))
const profile=fs.mkdtempSync(path.join(root,'controls-'))
const file=path.join(profile,'options.txt')
const gates=[]
const hold=key=>new Promise(resolve=>gates.push({key,resolve}))
let run,serverPings=0
const actions=[],errors=[]
const files=dist.files.filter(f=>f.path.startsWith('mods/')).map(f=>f.path.slice(5))
const state={memory:6,maxMemory:16,username:'',configured:true,published:true,clientId:'',mrsLogin:true,
    totalGB:32,freeGB:24,version,pack:{version:dist.version,mods:files.length,news:dist.news,files}}
for(const [key,fn] of Object.entries({
    read:()=>state,
    keyGuide:()=>bindings.inspect(profile),
    resetKeys:revision=>bindings.reset(profile,revision),
    refresh:async()=>{await hold('refresh');return {...state,connected:true}},
    server:async()=>{if(!serverPings++)await hold('server');return {online:true,players:15,limit:100}},
    services:async()=>{await hold('services');return [{name:'Minecraft',status:'green'}]},
    save:args=>Object.assign(state,args),
    run:async value=>{run=value;await hold('run');state.running=value==='play';return {...state,text:'완료'}},
    login:()=>Object.assign(state,{username:'NightSkyPlayer'}),
    logout:()=>Object.assign(state,{username:''})
})){
    ipcMain.handle('sky:'+key,async(e,arg)=>{
        actions.push(key)
        return {ok:true,data:await fn(arg)}
    })
}
async function test(){
    const start=performance.now()
    const win=new BrowserWindow({frame:false,width:980,height:552,show:false,
        webPreferences:{preload:path.join(dir,'sky/preload.js'),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}})
    const wc=win.webContents
    wc.on('console-message',(_e,details)=>{if(details.level==='error')errors.push(details.message)})
    const js=code=>wc.executeJavaScript(code)
    const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click()')
    const until=async code=>{
        for(let i=0;i<120;i++){
            if(await js(code))return
            await sleep(25)
        }
        throw Error('UI timeout '+code+' '+errors.join('/'))
    }
    const frame=async name=>{
        await js('document.getAnimations().forEach(a=>a.finish())')
        wc.invalidate()
        await sleep(160)
        await wc.capturePage()
        await sleep(100)
        fs.writeFileSync(path.join(root,name+'.png'),(await wc.capturePage()).toPNG())
    }
    const arrive=async expected=>{
        for(let i=0;i<80&&gates.length<expected;i++)await sleep(25)
        assert.equal(gates.length,expected)
    }
    await win.loadFile(path.join(dir,'sky/home.html'))
    await until('!$("play").disabled && $("play").getBoundingClientRect().width>0')
    const elapsed=Math.round(performance.now()-start)
    await arrive(3)
    assert.deepEqual(gates.map(g=>g.key).sort(),['refresh','server','services'])
    assert(await js('!$("landing").hidden && $("preferences").hidden && $("play").textContent==="PLAY" && $("online").textContent==="확인 중"'))
    assert(await js('getComputedStyle(document.body).backgroundImage.includes("night-drop.png") && getComputedStyle($("seal")).animationName==="none"'))
    assert(await js('document.querySelectorAll("#modList li").length==='+files.length+' && $("seal").getAnimations({subtree:true}).length===0'))
    await frame('before-network')
    for(const g of gates.splice(0))g.resolve()
    await until('$("online").textContent==="15명" && !checking')
    await click('#server')
    await sleep(100)
    assert.equal(serverPings,2)
    await click('#openKeys')
    await until('$("keyTabs").children.length===6 && $("keySummary").textContent.includes("첫 PLAY")')
    assert(await js('$("resetKeys").disabled && $("keybinds").hidden===false'))
    assert(!fs.existsSync(file))
    await frame('keys-new')
    await click('#cancel')
    await bindings.firstPlay(profile)
    const old=fs.readFileSync(file,'utf8').replace('key_iris.keybind.reload:key.keyboard.f8','key_iris.keybind.reload:key.keyboard.r')
        .replace('key_key.tacz.zoom.desc:key.keyboard.x','key_key.tacz.zoom.desc:key.keyboard.v')+'fov:0.45\n'
    fs.writeFileSync(file,old)
    await click('#settings')
    await click('[data-tab=keybinds]')
    await until('!$("resetKeys").disabled && $("keySummary").textContent.includes("2개")')
    assert(await js('document.querySelector("kbd.personal").textContent==="V"'))
    await frame('keys-current')
    await click('#keyTabs button:last-child')
    assert(await js('$("keyRows").children.length===2 && $("keyRows").textContent.includes("셰이더 새로고침") && $("keyRows").textContent.includes("조준경")'))
    await frame('keys-differences')
    await click('#resetKeys')
    assert(await js('$("confirmKeys").open && document.activeElement.id==="cancelReset"'))
    await frame('keys-confirm')
    await click('#cancelReset')
    assert.equal(fs.readFileSync(file,'utf8'),old)
    assert.equal(actions.filter(x=>x==='resetKeys').length,0)
    await click('#resetKeys')
    await click('#applyReset')
    await until('$("keySummary").textContent.includes("2개를 초기화") && $("resetKeys").disabled')
    assert.equal(actions.filter(x=>x==='resetKeys').length,1)
    assert.equal((await bindings.inspect(profile)).count,0)
    const backup=fs.readdirSync(path.join(profile,'.nightsky-backups'))
    assert.equal(backup.length,1)
    assert.equal(fs.readFileSync(path.join(profile,'.nightsky-backups',backup[0]),'utf8'),old)
    assert(fs.readFileSync(file,'utf8').endsWith('fov:0.45\n'))
    assert(await js('$("keyTabs").children.length===6 && $("keyRows").textContent.includes("사격")'))
    await frame('keys-reset')
    for(const id of ['profile','minecraft','mods','java','launcher','about','updates']){
        await click('[data-tab='+id+']')
        assert(await js('!document.getElementById("'+id+'").hidden && document.querySelectorAll("#pages > :not([hidden])").length===1'))
    }
    await click('[data-tab=java]')
    await js('$("memory").value="8"; $("memory").dispatchEvent(new Event("input"))')
    await click('#save')
    await until('$("preferences").hidden')
    assert.equal(state.memory,8)
    await click('#newsButton')
    await until('!$("article").inert && $("upper").inert')
    await click('#openMods')
    assert(await js('!$("mods").hidden && !$("preferences").hidden'))
    await click('#cancel')
    await click('#newsButton')
    await click('#account')
    await until('$("user").textContent==="NightSkyPlayer" && !busy')
    await frame('signed-in')
    await click('#account')
    await click('#authAction')
    await until('!busy && $("user").textContent==="Microsoft 로그인"')
    win.setContentSize(900,510)
    await until('innerWidth===900')
    assert(await js('$("fixedPack").getBoundingClientRect().right<=innerWidth && $("play").getBoundingClientRect().bottom<innerHeight'))
    await frame('minimum')
    await click('#openKeys')
    await until('$("keySummary").textContent.includes("일치")')
    for(let i=1;i<=6;i++){
        await click('#keyTabs button:nth-child('+i+')')
        assert(await js('$("keyList").scrollWidth<=$("keyList").clientWidth && $("keyTabs").scrollWidth<=$("keyTabs").clientWidth && $("keyList").clientHeight>180 && $("cancel").getBoundingClientRect().bottom<innerHeight'))
        if(i===3)await frame('keys-minimum')
    }
    await click('#cancel')
    for(const [selector,key] of [['#verify','verify'],['#play','play']]){
        await click(selector)
        await arrive(1)
        assert.equal(run,key)
        wc.send('progress',{label:'모드 확인',value:55,detail:dist.version})
        await until('$("meter").value===55 && !$("preparing").hidden && $("verify").disabled')
        if(key==='play')await frame('installing')
        gates.shift().resolve()
        await until('!busy')
    }
    assert(await js('$("play").disabled && $("verify").disabled'))
    fs.writeFileSync(file,old)
    await click('#openKeys')
    await until('$("keySummary").textContent.includes("게임 종료 후")')
    assert(await js('$("resetKeys").disabled'))
    await click('#resetKeys')
    assert(await js('!$("confirmKeys").open'))
    await click('#cancel')
    assert.equal(fs.readFileSync(file,'utf8'),old)
    state.running=false
    wc.send('progress',{label:'게임 종료',value:0})
    await until('!$("play").disabled')
    assert.deepEqual(errors,[])
    console.log('UI PASS',JSON.stringify({version,homeBeforeNetworkMs:elapsed,mods:files.length,actions,panels:8,errors}))
    win.destroy()
}
app.whenReady().then(test).then(()=>app.quit()).catch(e=>{console.error(e.message);app.exit(1)})
