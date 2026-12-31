'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const os=require('node:os')
const {inspect,firstPlay,reset}=require('../sky/keybindings')
const {defaults}=require('../sky/keymap')
const {validate}=require('../sky/channel')
const manifest=require('../channel/stable.json')

async function profile(t){
    const root=await fs.mkdtemp(path.join(os.tmpdir(),'ns-keys-'))
    t.after(()=>fs.rm(root,{recursive:true,force:true}))
    return {root,file:path.join(root,'options.txt')}
}

test('fresh PLAY creates only 1.20.1 key bindings once, even with concurrent requests',async t=>{
    const {root,file}=await profile(t)
    const fresh=await inspect(root)
    assert.equal(fresh.revision,null)
    assert.equal(fresh.groups.length,6)
    await assert.rejects(fs.access(file))
    const results=await Promise.all(Array.from({length:6},()=>firstPlay(root)))
    assert.equal(results.filter(Boolean).length,1)
    const text=await fs.readFile(file,'utf8')
    assert.match(text,/^version:3465\n(?:key_[^\n]+\n)+$/)
    assert.equal(new Set(text.trim().split('\n')).size,defaults.size+1)
    assert.equal((await inspect(root)).count,0)
    assert.deepEqual(await fs.readdir(root),['options.txt'])
})

test('the proposed combat, map, voice, shader and vanilla bindings match the guide',()=>{
    const codes={
        'key.sprint':'left.control','key.sneak':'left.shift','key.swapOffhand':'f',
        'key.tacz.reload.desc':'r','key.tacz.zoom.desc':'x','key.tacz.melee.desc':'v',
        'key.tacz.inspect.desc':'h','key.tacz.interact.desc':'o','key.tacz.fire_select.desc':'g',
        'key.tacz.refit.desc':'z','key.tacz.crawl.desc':'c','key.pubgflight.map':'m',
        'key.journeymap.toggle_waypoints':'right.bracket','key.journeymap.map_toggle_alt':'j',
        'key.voice_chat':'f6','key.push_to_talk':'y','key.disable_voice_chat':'n','key.mute_microphone':'comma',
        'iris.keybind.reload':'f8','iris.keybind.shaderPackSelection':'f7','iris.keybind.toggleShaders':'k',
        'key.pickItem':'unknown','key.loadToolbarActivator':'unknown','key.saveToolbarActivator':'unknown',
        'talkingheads.keybinding.modToggle':'unknown','key.voice_chat_group':'unknown','key.hide_icons':'unknown'
    }
    for(const [id,value] of Object.entries(codes))assert.equal(defaults.get('key_'+id),'key.keyboard.'+value,id)
    assert.equal(defaults.get('key_key.pubgflight.ping'),'key.mouse.middle')
    const bound=[...defaults.values()].filter(v=>v!=='key.keyboard.unknown'&&!['key.mouse.left','key.mouse.right'].includes(v))
    assert.equal(new Set(bound).size,bound.length)
    for(const id of ['key_key.jei.showRecipe','key_key.journeymap.fullscreen_options','key_key.chat'])assert(!defaults.has(id))
})

test('existing, incomplete or invalid settings are never rewritten on PLAY or guide open',async t=>{
    const {root,file}=await profile(t)
    for(const s of ['','version:3465\n','key_key.sprint:key.keyboard.alt:SHIFT\n',Buffer.from([0xff,0,1])]){
        await fs.writeFile(file,s)
        const before=await fs.stat(file)
        assert.equal(await firstPlay(root),false)
        await inspect(root).catch(()=>{})
        assert.deepEqual(await fs.readFile(file),Buffer.from(s))
        assert.equal((await fs.stat(file)).mtimeMs,before.mtimeMs)
    }
    assert.deepEqual(await fs.readdir(root),['options.txt'])
})

test('reset backs up original bytes, preserves non-targets and custom contexts, and is idempotent',async t=>{
    const {root,file}=await profile(t)
    const before='\uFEFFversion:3465\r\nlang:ko_kr\r\nkey_key.sprint:key.keyboard.p:CONTROL\r\nsoundCategory_master:0.25\n'+
        'key_key.jei.showRecipe:key.keyboard.u\r\nkey_key.tacz.zoom.desc:key.mouse.4\r\n'+
        'key_key.external.custom:key.mouse.5:SHIFT\r\nfov:0.4\r\nlastServer:example:25565'
    await fs.writeFile(file,before)
    const data=await inspect(root)
    assert.equal(data.groups[1].rows[0].current,'Ctrl + P')
    assert.equal(data.count,defaults.size)
    const result=await reset(root,data.revision)
    assert.equal(result.count,defaults.size)
    assert.deepEqual(await fs.readFile(path.join(root,result.backup)),Buffer.from(before))
    const after=await fs.readFile(file,'utf8')
    assert(after.startsWith(before.replace('key.keyboard.p:CONTROL','key.keyboard.left.control').replace('key.mouse.4','key.keyboard.x')+'\r\n'))
    assert(!after.endsWith('\n'))
    const changed=await inspect(root)
    assert.equal(changed.count,0)
    assert.equal((await reset(root,changed.revision)).count,0)
    assert.equal((await fs.readdir(path.join(root,'.nightsky-backups'))).length,1)
})

test('stale reset and linked backup destinations cannot overwrite current settings',async t=>{
    const {root,file}=await profile(t)
    await fs.writeFile(file,'version:3465\nfov:0.8\n')
    const {revision}=await inspect(root)
    await fs.appendFile(file,'key_key.sprint:key.keyboard.z\n')
    const bytes=await fs.readFile(file)
    await assert.rejects(reset(root,revision),/변경/)
    await fs.mkdir(path.join(root,'other'))
    await fs.symlink(path.join(root,'other'),path.join(root,'.nightsky-backups'),'junction')
    await assert.rejects(reset(root,(await inspect(root)).revision))
    assert.deepEqual(await fs.readFile(file),bytes)
    assert.deepEqual(await fs.readdir(path.join(root,'other')),[])
})

test('the modpack channel cannot distribute an options.txt overwrite',()=>{
    assert.throws(()=>validate({...manifest,files:[...manifest.files,{...manifest.files[0],default:true,path:'options.txt'}]}))
})
