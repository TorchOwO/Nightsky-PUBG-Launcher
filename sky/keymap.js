'use strict'

// One source for both the launcher guide and the Forge 1.20.1 options allowlist.
// A row without an option is a fixed, contextual game control.
const key=(label,id,name,note='')=>({
    label,id:'key_'+id,value:name.startsWith('mouse.')?'key.'+name:'key.keyboard.'+name,note
})
const gun=(label,id,name,note)=>key(label,'key.tacz.'+id+'.desc',name,note)
const map=(label,id,name,note)=>key(label,'key.journeymap.'+id,name,note)
const fixed=(label,display,note)=>({label,display,note})
const groups=[
    {name:'전투',rows:[
        gun('사격','shoot','mouse.left','총을 들었을 때'),
        gun('조준','aim','mouse.right'),
        gun('재장전','reload','r','인벤토리의 JEI 조합법 조회 키는 별도 유지'),
        gun('사격 모드 전환','fire_select','g'),
        gun('조준경 배율 변경','zoom','x','가변 배율 조준경 사용 시'),
        gun('근접 공격','melee','v','총을 들었을 때'),
        gun('총기 개조','refit','z'),
        gun('총기 살펴보기','inspect','h'),
        gun('총기 상호작용','interact','o')
    ]},
    {name:'이동·아이템',rows:[
        key('달리기','key.sprint','left.control'),
        key('앉기','key.sneak','left.shift'),
        gun('엎드리기','crawl','c'),
        key('점프','key.jump','space'),
        key('수송기 하차','key.swapOffhand','f','평소에는 양손 아이템 교체'),
        key('인벤토리','key.inventory','e'),
        key('아이템 버리기','key.drop','q'),
        key('앞으로','key.forward','w'),key('왼쪽으로','key.left','a'),
        key('뒤로','key.back','s'),key('오른쪽으로','key.right','d'),
        key('공격 · 블록 파괴','key.attack','mouse.left'),
        key('사용 · 블록 설치','key.use','mouse.right'),
        ...Array.from({length:9},(_,i)=>key('단축바 '+(i+1),'key.hotbar.'+(i+1),String(i+1)))
    ]},
    {name:'지도·핑',rows:[
        key('전장 지도','key.pubgflight.map','m','로비에서는 지도 준비 화면 표시 · 숨기기'),
        key('조준 핑','key.pubgflight.ping','mouse.middle','바라보는 위치에 팀 핑 찍기'),
        fixed('지도 핑','우클릭','전장 지도에서 찍기 · 내 핑을 다시 눌러 삭제'),
        fixed('지도 확대 · 축소','휠','전장 지도에서 사용'),
        fixed('지도 시점 초기화','Space','전장 지도에서 사용'),
        map('JourneyMap 전체 지도','map_toggle_alt','j'),
        map('미니맵 확대','zoom_in','equal'),
        map('미니맵 축소','zoom_out','minus'),
        map('개인 웨이포인트','create_waypoint','b','팀 핑과 별도로 저장'),
        map('웨이포인트 표시 전환','toggle_waypoints','right.bracket')
    ]},
    {name:'소통',rows:[
        key('눌러서 말하기','key.push_to_talk','y','음성 채팅에서 해당 모드를 선택한 경우'),
        key('음성 채팅 메뉴','key.voice_chat','f6'),
        key('음성 채팅 켜기 · 끄기','key.disable_voice_chat','n'),
        key('마이크 음소거','key.mute_microphone','comma','음성 감지 모드에서 사용'),
        key('접속자 목록','key.playerlist','tab')
    ]},
    {name:'화면',rows:[
        key('스크린샷','key.screenshot','f2'),
        fixed('디버그 정보','F3','마인크래프트 고정 키'),
        key('시점 전환','key.togglePerspective','f5'),
        key('셰이더 메뉴','iris.keybind.shaderPackSelection','f7'),
        key('셰이더 새로고침','iris.keybind.reload','f8'),
        key('셰이더 켜기 · 끄기','iris.keybind.toggleShaders','k'),
        key('전체 화면','key.fullscreen','f11')
    ]},
    {name:'미지정',rows:[
        key('블록 선택','key.pickItem','unknown','휠 클릭을 팀 핑에 사용'),
        key('크리에이티브 단축바 저장','key.saveToolbarActivator','unknown'),
        key('크리에이티브 단축바 불러오기','key.loadToolbarActivator','unknown'),
        key('음성 채팅 그룹','key.voice_chat_group','unknown'),
        key('음성 아이콘 표시 전환','key.hide_icons','unknown'),
        key('Talking Heads 전환','talkingheads.keybinding.modToggle','unknown')
    ]}
]
const defaults=new Map(groups.flatMap(group=>group.rows.filter(r=>r.id).map(r=>[r.id,r.value])))
const labels={
    'mouse.4':'마우스 4','mouse.5':'마우스 5','mouse.6':'마우스 6',
    'mouse.left':'좌클릭','mouse.right':'우클릭','mouse.middle':'휠 클릭',
    'left.shift':'왼쪽 Shift','left.control':'왼쪽 Ctrl','left.alt':'왼쪽 Alt',
    'right.shift':'오른쪽 Shift','right.control':'오른쪽 Ctrl','right.alt':'오른쪽 Alt',
    'right.bracket':']','left.bracket':'[',equal:'= / +',minus:'−',comma:',',period:'.',slash:'/',
    space:'Space',tab:'Tab',unknown:'미지정',enter:'Enter',backspace:'Backspace',escape:'Esc',
    CONTROL:'Ctrl',SHIFT:'Shift',ALT:'Alt'
}
function display(value) {
    if(!value)return '저장값 없음'
    const [key,...mods]=value.split(':')
    const code=key.replace(/^key\.(?:keyboard\.)?/,'')
    return [...mods.filter(m=>m!=='NONE').map(m=>Object.hasOwn(labels,m)?labels[m]:m),Object.hasOwn(labels,code)?labels[code]:code.toUpperCase()].join(' + ')
}
function guide(values) {
    return groups.map(({name,rows})=>({name,rows:rows.map(row=>{
        const {id,label,note}=row
        if(!id)return {label,note,current:row.display,standard:row.display,changed:false}
        const saved=values?values.get(id):row.value
        return {label,note,current:display(saved),standard:display(row.value),changed:saved!==row.value}
    })}))
}
module.exports={defaults,guide}
