'use strict'
// Development only. The installer does not include the preview runner.
const path=require('node:path')
const fs=require('node:fs/promises')
const {setTimeout:sleep}=require('node:timers/promises')
const assert=require('node:assert/strict')
module.exports=async function preview(win){
    const evaluate=js=>win.webContents.executeJavaScript(js)
    await evaluate('document.fonts.ready.then(()=>true)')
    for(let n=0;n<45;n++){
        if(await evaluate('!document.getElementById("play").disabled && document.getElementById("online").textContent!=="확인 중" && !checking'))break
        await sleep(125)
    }
    assert(await evaluate('!document.getElementById("play").disabled'))
    const shots=[
        ['home',[]],['options',['#settings']],['mods',['[data-tab=mods]']],
        ['memory',['[data-tab=java]']],['operator',['[data-tab=launcher]']],
        ['news',['#cancel','#newsButton']]
    ]
    for(const [name,selectors] of shots){
        for(const q of selectors)await evaluate('document.querySelector('+JSON.stringify(q)+').click()')
        await evaluate('document.getAnimations().forEach(a=>a.finish())')
        win.webContents.invalidate()
        await sleep(220)
        await win.webContents.capturePage()
        await sleep(130)
        await fs.writeFile(path.resolve('.work/'+name+'.png'),(await win.webContents.capturePage()).toPNG())
    }
}
