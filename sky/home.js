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
    $('play').disabled=flag || !!state.running
    $('playText').textContent=flag?'준비 중':state.running?'게임 실행 중':'플레이'
    $('meter').hidden=!flag
    $('meter').value=0
}
function render(data) {
    state={...state,...data}
    $('user').textContent=state.username||'Microsoft 로그인'
    if(!busy) {
        $('play').disabled=!!state.running
        $('playText').textContent=state.running?'게임 실행 중':'플레이'
    }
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
    $('server').disabled=!!state.server
    if(state.server) $('online').textContent='서버 확인 중'
    try {
        const s=await call('refresh')
        if(busy) return
        render(s)
        if (news&&!busy){
            if(s.connected) message('업데이트 소식',s.pack.news)
            else message('배포 서버에 연결할 수 없어요','인터넷 연결을 확인한 뒤 파일 검사를 눌러 주세요.')
        }
    } catch(e){failed(e)}
    finally {checking=false;$('server').disabled=false}
}
function settings(play=false,operator=false) {
    if(busy) return
    pending=play
    $('host').value=state.server||''
    $('operator').hidden=!!state.published
    $('operator').open=operator&&!state.published
    $('clientId').value=state.clientId||''
    $('memory').max=state.maxMemory
    $('memory').value=state.memory
    $('mem').textContent=state.memory+' GB'
    $('prefError').textContent=''
    $('save').textContent=play?'저장 후 플레이':'저장'
    $('preferences').showModal()
    $(operator?'clientId':'host').focus()
}
function account() {
    if(state.configured&&!state.username) return action('login')
    $('authTitle').textContent=state.configured?'Microsoft 계정':'로그인 준비 중'
    $('explain').textContent=state.configured?
        state.username+' 계정이 연결되어 있습니다. 플레이를 누르면 Java Edition이 열리고 mk11 서버에 자동 접속합니다.':
        '운영자가 밤하늘 런처용 Microsoft 앱을 등록해야 게임을 시작할 수 있습니다.\n\n참가자는 파일 검사로 모드팩을 먼저 설치할 수 있습니다. 로그인 준비가 끝나면 런처를 다시 열어 주세요.'
    $('setup').hidden=!!state.configured
    $('authAction').textContent=state.configured?'로그아웃':'확인'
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
        const s=await call('save',{memory:Number($('memory').value),server:$('host').value,clientId:$('clientId').value})
        $('preferences').close()
        render({...s,serverStatus:null})
        if(pending) await action('run','play')
        await refresh(false)
    } catch(e){$('prefError').textContent=e.message}
}
$('settings').onclick=()=>settings()
$('server').onclick=()=>state.server?refresh():settings()
$('play').onclick=()=>!state.configured?account():state.server?action('run','play'):settings(true)
$('verify').onclick=()=>action('run','verify')
$('account').onclick=()=>account()
$('authAction').onclick=()=>{$('profile').close();if(state.configured&&state.username) action('logout')}
$('setup').onclick=()=>{$('profile').close();settings(false,true)}
$('guide').onclick=()=>call('help').catch(failed)
$('folder').onclick=()=>call('folder').catch(failed)
$('upgrade').onclick=()=>action('update')
$('close').onclick=()=>call('close')
$('min').onclick=()=>call('minimize')
for(const button of document.querySelectorAll('[data-back]')) button.onclick=()=>button.closest('dialog').close()
window.sky.onProgress(({label,value,detail})=>{
    $('meter').value=value
    message(label,detail)
    if(value===0) call('read').then(render).catch(failed)
})
call('read').then(s=>{render(s);return refresh()}).catch(failed)
setInterval(()=>{if(!document.hidden) refresh(false)},60000)
