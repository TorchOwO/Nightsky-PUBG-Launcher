'use strict'

function createKeyGuide($,text,call) {
    let data,active=0,playing=false,loading=false,saving=false,notice='',ticket=0
    const modal=$('confirmKeys')
    function status() {
        $('resetKeys').disabled=loading||playing||saving||!data?.count
        text('keySummary',notice||(loading?'저장된 조작키를 확인하고 있어요.':
            saving?'기존 설정을 백업하고 있어요.':
            playing?'게임 종료 후 초기화할 수 있어요. 마지막으로 저장된 키를 표시합니다.':
            !data?.revision?'첫 PLAY 때 이 배치를 적용합니다. 이후에 바꾼 키는 그대로 유지됩니다.':
            data.count?'기본값과 다른 항목 '+data.count+'개가 있어요. PLAY를 눌러도 내 키는 유지됩니다.':
            '설명서에 있는 조작키가 모두 배그 기본값과 일치합니다.'))
    }
    function showGroup(index) {
        active=index
        const group=data.groups[active]
        for(const [i,button] of Array.from($('keyTabs').children).entries()){
            button.setAttribute('aria-pressed',String(i===index))
        }
        $('keyRows').replaceChildren(...group.rows.map(row=>{
            const tr=document.createElement('tr')
            const title=document.createElement('th')
            title.scope='row'
            title.textContent=row.label
            if(row.note){
                const hint=document.createElement('small')
                hint.textContent=row.note
                title.append(hint)
            }
            tr.append(title)
            const current=document.createElement('td')
            const key=document.createElement('kbd')
            if(row.changed)key.className='personal'
            key.textContent=data.revision?row.current:'—'
            current.append(key)
            const standard=document.createElement('td')
            standard.textContent=row.standard
            tr.append(current,standard)
            return tr
        }))
        $('keyList').scrollTop=0
        text('keyHint',data.revision?'게임 안에서 키를 바꾸려면 설정 → 조작 → 키 설정을 열어 주세요.':
            '조작키는 첫 실행 이후 게임 설정에서 바꿀 수 있어요.')
    }
    async function load(message='') {
        const request=++ticket
        loading=true
        notice=''
        status()
        try {
            const result=await call('keyGuide')
            if(request!==ticket)return
            data=result
            const different=data.groups.flatMap(group=>group.rows.filter(row=>row.changed))
            if(different.length)data.groups.push({name:'다른 키 '+different.length,rows:different})
            if(active>=data.groups.length)active=0
            text('currentKeyLabel',data.revision?'내 키':'설치 전')
            $('keyTabs').replaceChildren(...data.groups.map((group,i)=>{
                const button=document.createElement('button')
                button.type='button'
                button.textContent=group.name
                button.onclick=()=>showGroup(i)
                return button
            }))
            showGroup(active)
            notice=message
        } catch(e){
            if(request!==ticket)return
            data=null
            $('keyRows').replaceChildren()
            $('keyTabs').replaceChildren()
            text('keyHint','')
            notice=e.message
        } finally {if(request===ticket){loading=false;status()}}
    }
    $('resetKeys').onclick=()=>{
        if($('resetKeys').disabled)return
        text('resetInfo','모든 분류에서 기본값과 다른 조작키 '+data.count+'개를 변경합니다. 미지정 항목은 키 연결이 해제됩니다.')
        modal.showModal()
    }
    $('cancelReset').onclick=()=>modal.close()
    $('applyReset').onclick=async()=>{
        if(playing||saving||!modal.open)return
        const revision=data.revision
        modal.close()
        saving=true
        notice=''
        status()
        let message
        try {
            const result=await call('resetKeys',revision)
            message=result.count?'조작키 '+result.count+'개를 초기화했어요. 이전 설정은 게임 폴더의 .nightsky-backups에 보관됩니다.':'이미 기본값입니다.'
        } catch(e){message=e.message}
        finally {saving=false}
        await load(message)
    }
    function running(next) {
        if(playing===next)return
        playing=next
        if(playing&&modal.open)modal.close()
        if(!playing&&!$('keybinds').hidden&&!$('preferences').hidden)load()
        else status()
    }
    return {load,running}
}
