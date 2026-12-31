'use strict'
const $=id=>document.getElementById(id)
const text=(id,value)=>{$(id).textContent=value}
let state={},busy=false,checking=false,pinging=false,reading=false,focusBefore,noticeTimer
async function call(name,value) {
    const result=await window.sky[name](value)
    if(!result.ok) throw Error(result.error)
    return result.data
}
function notify(value,sticky=false) {
    clearTimeout(noticeTimer)
    text('noticeText',value)
    $('notice').hidden=!value
    if(value&&!sticky) noticeTimer=setTimeout(()=>notify(''),6000)
}
function failed(e){
    if(!$('preferences').hidden) text('prefError',e.message)
    else notify(e.message,true)
}
function controls(){
    for(const id of ['settings','openKeys','account','seal','openMods','authAction','save','upgrade']) $(id).disabled=busy
    for(const id of ['verify','repair','upgrade','play']) $(id).disabled=busy||!!state.running
    keyGuide.running(!!state.running)
    text('playText',state.running?'실행 중':'PLAY')
    $('preparing').hidden=!busy
    $('launchActions').hidden=busy
}
function render(data){
    const oldPack=state.pack
    state={...state,...data}
    const {username,pack,version,configured,update,mrsLogin}=state
    text('user',username||'Microsoft 로그인')
    text('avatarEdit',username?'편집':'로그인')
    $('account').setAttribute('aria-label',username?username+' 계정 설정':'Microsoft 로그인')
    $('account').title=username?'계정 설정':mrsLogin?'Microsoft 로그인 · MRS Launcher 앱 ID':'Microsoft 로그인'
    portrait(username?state.skin:null)
    text('player',username||'로그인하지 않음')
    text('playerLabel',username?'사용자 이름':'Minecraft Java Edition')
    text('explain',username?'선택된 계정 ✓':'게임 시작 시에도 로그인할 수 있습니다.')
    text('provider',mrsLogin?'Microsoft 로그인 화면에 MRS Launcher가 표시될 수 있습니다.':'NightSky에 설정된 공개 앱 ID를 사용합니다.')
    text('authHint',configured?$('provider').textContent:'운영자가 Microsoft 앱을 설정해야 로그인할 수 있습니다.')
    text('authAction',username?'로그아웃':'+ Microsoft 로그인')
    $('authAction').hidden=!configured
    $('setup').hidden=!!configured
    $('operator').hidden=!!state.published
    text('version','NightSky Launcher  v'+version)
    text('current','NightSky Launcher  v'+version)
    text('total',state.totalGB+'G')
    text('free',state.freeGB+'G')
    $('seal').classList.toggle('available',!!update)
    $('seal').title=update?'런처 v'+update+' 업데이트':'런처 정보'
    $('seal').setAttribute('aria-label',$('seal').title)
    $('upgrade').hidden=!update
    if(update) text('upgrade','런처 v'+update+' 설치')
    text('updateState',update?'새 버전이 있습니다.':state.connected===false?'배포 서버에 연결할 수 없습니다.':'새로 확인된 런처 업데이트가 없습니다.')
    if(pack){
        const title=pack.version+' · 모드 '+pack.mods+'개'
        text('count','모드 '+pack.mods+'개')
        text('pack',pack.version)
        text('edition',title)
        text('release',title)
        text('news',pack.news)
        text('changes',pack.news)
        text('source',state.connected===false?'배포 서버에 연결할 수 없어 저장된 목록을 표시합니다.':'Minecraft 1.20.1 · Forge 47.4.10')
        $('fixedPack').title='서버 자동 접속 · '+title
        if(oldPack?.version!==pack.version||oldPack?.files?.join()!==pack.files.join()){
            $('modList').replaceChildren(...pack.files.map(name=>{
                const li=document.createElement('li')
                li.textContent=name
                return li
            }))
        }
    }
    controls()
}
async function refresh(){
    if(checking||busy)return
    checking=$('refresh').disabled=true
    text('updateState','배포 목록을 확인하고 있습니다.')
    try{
        const data=await call('refresh')
        if(!busy)render(data)
    }catch(e){failed(e)}
    finally{checking=$('refresh').disabled=false}
}
async function ping(){
    if(pinging)return
    pinging=true
    const s=await call('server').catch(()=>null)
    const count=s?.online&&Number.isFinite(s.players)
    text('serverLabel',count?'접속자':'서버')
    text('online',count?s.players+'명':s?.online?'온라인':'오프라인')
    $('server').title=(count?s.players+' / '+s.limit+'명 · ':'')+'서버 상태 새로 고침'
    pinging=false
}
async function services(){
    const list=await call('services').catch(()=>[])
    const colors=['red','yellow','green','grey']
    const dot=colors.find(color=>list.some(s=>s.status===color))||'grey'
    $('mojang').querySelector('.dot').className='dot '+dot
    $('services').replaceChildren(...list.map(s=>{
        const row=document.createElement('span'),lamp=document.createElement('i')
        lamp.className='dot '+(colors.includes(s.status)?s.status:'grey')
        row.append(lamp,s.name)
        return row
    }))
    if(!list.length)text('services','서비스 상태 확인 실패')
}
function news(open){
    reading=open
    $('landing').classList.toggle('reading',open)
    $('newsButton').setAttribute('aria-expanded',String(open))
    $('article').inert=!open
    $('upper').inert=$('lower').inert=open
    $('newsButton').focus({preventScroll:true})
}
function tab(id){
    if(id==='keybinds')keyGuide.load()
    for(const el of document.querySelectorAll('#pages section')) {
        el.hidden=el.id!==id
        if(!el.hidden)el.scrollTop=0
    }
    for(const button of document.querySelectorAll('[data-tab]')){
        if(button.dataset.tab===id)button.setAttribute('aria-current','page')
        else button.removeAttribute('aria-current')
    }
}
function settings(page='profile'){
    if(busy)return
    focusBefore=document.activeElement
    $('clientId').value=state.clientId||''
    $('memory').max=state.maxMemory
    $('memory').value=state.memory
    memory()
    text('prefError','')
    $('landing').hidden=true
    $('preferences').hidden=false
    tab(page)
    document.querySelector('[aria-current]').focus({preventScroll:true})
}
function back(){
    $('preferences').hidden=true
    $('landing').hidden=false
    focusBefore?.focus({preventScroll:true})
}
function memory(){
    text('mem',Number($('memory').value).toFixed(1)+'G')
}
function progress({label,value,detail}){
    text('step',label)
    text('percent',value?value+'%':'')
    text('detail',detail||'')
    $('meter').value=value
    if(!value){
        notify([label,detail].filter(Boolean).join(' · '),!!detail)
        call('read').then(render).catch(failed)
    }
}
async function action(key,value){
    if(busy)return
    if(!$('preferences').hidden)back()
    if(reading)news(false)
    busy=true
    notify('')
    progress({label:'준비 중',value:1})
    controls()
    try{
        const data=await call(key,value)
        if(data){
            render(data)
            if(value==='verify')notify(data.text)
            if(key==='login'||key==='logout')notify(data.username?data.username+' 로그인 완료':'로그아웃했습니다.')
        }
    }catch(e){failed(e)}
    finally{busy=false;controls()}
}
function click(id,fn){$(id).onclick=fn}
$('memory').oninput=memory
$('preferences').onsubmit=async e=>{
    e.preventDefault()
    if(busy)return
    const memory=Number($('memory').value),clientId=$('clientId').value
    if(memory===state.memory&&clientId===state.clientId)return back()
    $('save').disabled=true
    try{
        render(await call('save',{memory,clientId}))
        back()
    }catch(e){tab('launcher');failed(e)}
    finally{$('save').disabled=false}
}
for(const button of document.querySelectorAll('[data-tab]'))button.onclick=()=>tab(button.dataset.tab)
for(const [id,method] of Object.entries({min:'minimize',max:'maximize',close:'close',guide:'help',folder:'folder',openGame:'folder',repository:'repository',github:'repository'})){
    click(id,()=>call(method).catch(failed))
}
click('seal',()=>settings(state.update?'updates':'about'))
const keyGuide=createKeyGuide($,text,call)
click('openKeys',()=>settings('keybinds'))
click('settings',()=>settings())
click('account',()=>state.configured&&!state.username?action('login'):settings())
click('authAction',()=>action(state.username?'logout':'login'))
click('setup',()=>tab('launcher'))
click('cancel',back)
click('dismiss',()=>notify(''))
click('newsButton',()=>news(!reading))
click('home',()=>news(true))
click('openMods',()=>settings('mods'))
click('server',ping)
click('mojang',services)
click('refresh',refresh)
click('upgrade',()=>action('update'))
click('play',()=>state.configured?action('run','play'):settings())
for(const id of ['verify','repair'])click(id,()=>action('run','verify'))
document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||$('confirmKeys').open)return
    if(!$('preferences').hidden)back()
    else if(reading)news(false)
    else notify('')
})
window.sky.onMaximize(maximized=>{
    $('max').title=maximized?'이전 크기로 복원':'최대화'
    $('max').setAttribute('aria-label',$('max').title)
    $('maxIcon').setAttribute('d',maximized?'M1 4h7v7H1zM4 3V1h7v7H9':'M1.5 1.5h9v9h-9z')
})
window.sky.onProgress(progress)
portrait(null)
call('read').then(s=>{
    render(s)
    refresh()
    ping()
    services()
}).catch(failed)
setInterval(()=>{if(!document.hidden){refresh();ping()}},60000)
setInterval(()=>{if(!document.hidden)services()},3600000)
