'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {PUBLIC,destination}=require('../sky/target')
const {selectChannel,serverInfo}=require('../sky/channel')
const {launchOptions}=require('../sky/game')
const distribution=require('../channel/distribution.json')
const bundled=require('../channel/stable.json')

test('a new install and legacy preferences use the fixed public Quick Play target',async t=>{
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'nightsky-route-'))
    t.after(()=>fs.rm(dir,{recursive:true,force:true}))
    assert.equal(PUBLIC,'TorchMK.ze.am:25565')
    assert.equal(await destination(dir),PUBLIC)
    await fs.writeFile(path.join(dir,'settings.json'),JSON.stringify({memory:6,server:'localhost:12345'}))
    assert.equal(await destination(dir),PUBLIC)
    await fs.writeFile(path.join(dir,'mk11.lan'),'192.168.1.10:25565')
    const target=await destination(dir,()=>({wifi:[{family:'IPv4',cidr:'192.168.1.2/24',address:'192.168.1.2'}]}))
    assert.equal(target,PUBLIC)
    const opts=launchOptions({root:'game',java:'java'},{memory:6,server:target},
        {name:'QA',token:'test-only',id:'1'.repeat(32)})
    assert.deepEqual(opts.extraMCArgs,['--quickPlayMultiplayer','TorchMK.ze.am:25565'])
})

test('server selection is absent from the UI and remote distribution cannot redirect the game',async()=>{
    const remote={...distribution,servers:[{...distribution.servers[0],address:'other.example:2345'}]}
    assert.equal('address' in serverInfo(remote),false)
    const ui=await fs.readFile('sky/home.html','utf8')+await fs.readFile('sky/home.js','utf8')
    assert.doesNotMatch(ui,/id="host"|서버 주소|\$\('host'\)|state\.server\b/)
    assert.match(ui,/click\('server',ping\)/)
    assert.match(ui,/async function ping\(\)[^}]*await call\('server'\)/)
    assert.match(await fs.readFile('sky/main.js','utf8'),/handle\('server',async\(\)=>game\.ping\(await destination\(base\)\)\)/)
    assert.doesNotMatch(await fs.readFile('sky/main.js','utf8'),/(?:saved|settings|distribution)\.(?:address|server)\b/)
})

test('a mk13.1 bundle rejects rollbacks and accepts equal or newer GitHub packs',()=>{
    assert.equal(bundled.version,'mk13.1')
    const earlier={...bundled,version:'mk10.1',files:bundled.files.filter(f=>!f.path.includes('SmoothPlayerAnimations'))}
    assert.equal(earlier.files.filter(f=>!f.default).length,33)
    assert.equal(selectChannel(earlier).files.filter(f=>!f.default).length,34)
    for(const version of ['mk10.1','mk10.7','mk10.10','mk11.0','mk12.3','mk13.0']){
        assert.equal(selectChannel({...earlier,version}),bundled)
    }
    for(const version of ['mk13.1','mk13.2','mk13.10','mk14.0']){
        const later={...bundled,version}
        assert.equal(selectChannel(later),later)
    }
    assert.throws(()=>selectChannel({...earlier,files:[]}))
})
