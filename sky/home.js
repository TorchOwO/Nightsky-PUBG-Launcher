'use strict'
const $=id=>document.getElementById(id)
let state={},busy=false,checking=false,pending=false
async function call(name,value) {
    const result=await window.sky[name](value)
    if(!result.ok) throw Error(result.error)
    return result.data
}
function message(title,text,hint='') {
    $('headline').textContent=title
    $('news').textContent=text
    $('hint').textContent=hint
}
function lock(flag) {
    busy=flag
    for (const name of ['play','verify','account','settings','upgrade']) $(name).disabled=flag
    $('playText').textContent=flag?'준비 중':'플레이'
    $('meter').hidden=!flag
    $('meter').value=0
}
function render(data) {
    state={...state,...data}
    $('user').textContent=state.username||'Microsoft 계정'
    $('version').textContent='NightSky Launcher  v'+state.version
    $('upgrade').hidden=!state.update
    $('upgrade').textContent='런처 v'+state.update+' 설치'
    if(state.pack) {
        $('count').textContent='모드 '+state.pack.mods+'개'
        $('pack').textContent=state.pack.version
    }
    $('server').title=state.server?state.server+' · 상태 새로 고침':'서버 주소 설정'
    const s=state.serverStatus
    $('server').className=!state.server||!s?'':s.online?'on':'off'
    $('online').textContent=!state.server?'서버 주소 설정':!s?'서버 확인 중':!s.online?'응답 없음':
        Number.isFinite(s.players)&&Number.isFinite(s.limit)?'온라인  ·  '+s.players+' / '+s.limit+'명':'온라인'
}
function failed(e){message('확인이 필요해요',e.message)}
async function refresh(news=true) {
    if (checking||busy) return
    checking=true
    $('server').disabled=true
    if(state.server) $('online').textContent='서버 확인 중'
    try {
        const s=await call('refresh')
        if(s.server!==state.server) {setTimeout(()=>refresh(news),100);return}
        render(s)
        if (news&&!busy){
            if(s.connected) message('업데이트 소식',s.pack.news)
            else message('배포 서버에 연결할 수 없어요','인터넷 연결을 확인한 뒤 파일 검사를 눌러 주세요.')
        }
    } catch(e){failed(e)}
    finally {checking=false;$('server').disabled=false}
}
function settings(play=false) {
    if(busy) return
    pending=play
    $('host').value=state.server||''
    $('memory').max=state.maxMemory
    $('memory').value=state.memory
    $('mem').textContent=state.memory+' GB'
    $('prefError').textContent=''
    $('save').textContent=play?'저장 후 플레이':'저장'
    $('preferences').showModal()
    $('host').focus()
}
function account(launched=false) {
    const standard=!state.direct
    $('authTitle').textContent=standard?'공식 런처에서 플레이':'Microsoft 계정'
    $('explain').textContent=standard?
        (launched?'공식 Minecraft Launcher가 열리면 Microsoft 계정으로 로그인해 주세요.':'현재 버전은 공식 Minecraft Launcher에서 로그인합니다. 플레이를 누르면 설치와 업데이트를 마친 뒤 공식 런처가 열립니다.')+
        '\n\n‘밤하늘 배그 · mk11’ 프로필을 선택하고 플레이를 한 번 더 누르면 설정한 서버에 자동으로 접속합니다.':
        state.username?state.username+' 계정으로 로그인되어 있습니다.':'기본 브라우저에서 Microsoft 계정으로 로그인합니다.'
    $('authAction').textContent=standard?'확인':state.username?'로그아웃':'로그인'
    $('profile').showModal()
}
async function action(key,value) {
    if (busy) return
    lock(true)
    try {
        const s=await call(key,value)
        if (s) {
            render(s)
            if(key==='run'){
                message(value==='verify'?'파일 검사 완료':'플레이 준비 완료',s.text)
                if (s.official) account(true)
            } else if(key==='login'||key==='logout') message('Microsoft 계정',s.username?s.username+' 로그인 완료':'로그아웃했습니다.')
        }
    } catch(e){failed(e)}
    finally {lock(false)}
}
$('memory').oninput=()=>$('mem').textContent=$('memory').value+' GB'
$('prefs').onsubmit=async e=>{
    e.preventDefault()
    if (pending&&!$('host').value.trim()) {$('prefError').textContent='서버 주소를 입력해 주세요.';return}
    try {
        const s=await call('save',{memory:Number($('memory').value),server:$('host').value})
        $('preferences').close()
        render({...s,serverStatus:null})
        if(pending) await action('run','play')
        await refresh(false)
    } catch(e){$('prefError').textContent=e.message}
}
$('settings').onclick=()=>settings()
$('server').onclick=()=>state.server?refresh():settings()
$('play').onclick=()=>state.server?action('run','play'):settings(true)
$('verify').onclick=()=>action('run','verify')
$('account').onclick=()=>account()
$('authAction').onclick=()=>{$('profile').close();if(state.direct) action(state.username?'logout':'login')}
$('folder').onclick=()=>call('folder').catch(failed)
$('upgrade').onclick=()=>action('update')
$('close').onclick=()=>call('close')
$('min').onclick=()=>call('minimize')
for(const button of document.querySelectorAll('[data-back]')) button.onclick=()=>button.closest('dialog').close()
window.sky.onProgress(({label,value,detail})=>{
    $('meter').value=value
    message(label,detail)
})
call('read').then(s=>{render(s);return refresh()}).catch(failed)
setInterval(()=>{if(!document.hidden&&state.server) refresh(false)},60000)
