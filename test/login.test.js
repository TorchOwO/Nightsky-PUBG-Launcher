'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {clientId,REDIRECT,exchange,effectiveClientId,mrsClientId}=require('../sky/oauth')
const {authorization,callback}=require('../sky/login-window')
const {microsoft,authenticate}=require('../sky/auth')
const {launchOptions}=require('../sky/game')
const {serverInfo}=require('../sky/channel')
const distro=require('../channel/distribution.json')
const app='00000000-0000-0000-0000-000000000001'
function fixture() {
    const calls=[]
    const services={
        async getXBLToken(a){calls.push('xbox');assert.equal(a,'ms');return {data:{Token:'xbl'}}},
        async getXSTSToken(x){calls.push('xsts');assert.equal(x.Token,'xbl');return {data:{Token:'xsts',DisplayClaims:{xui:[{xid:'111'}]}}}},
        async getMCAccessToken(x){calls.push('minecraft');assert.equal(x.Token,'xsts');return {data:{access_token:'mc',expires_in:600}}},
        async getMCProfile(t){calls.push('profile');assert.equal(t,'mc');return {data:{name:'PlayerQA',id:'f'.repeat(32)}}}
    }
    let remembered=null,time=1000
    const deps={
        services,now:()=>time,
        store:{load:async()=>remembered,save:async x=>{remembered=x},clear:async()=>{remembered=null}},
        prompt:async()=>{calls.push('interactive');return {code:'interactive-code',verifier:'verifier'}},
        exchange:async(_id,g)=>{calls.push(g.refresh?'silent':'code');return {access:'ms',refresh:'rotated'}}
    }
    return {deps,calls,elapsed:()=>{time+=601000},saved:()=>remembered}
}
test('clean installs can begin Microsoft sign-in when the GitHub app ID is blank',async()=>{
    assert.ok(mrsClientId)
    assert.equal(mrsClientId,require('../app/assets/js/ipcconstants').AZURE_CLIENT_ID)
    assert.equal(effectiveClientId(),mrsClientId)
    assert.equal(effectiveClientId(serverInfo({...distro,microsoftClientId:''}).clientId),mrsClientId)
    const request=new URL(authorization(effectiveClientId()).url)
    assert.equal(request.searchParams.get('client_id'),mrsClientId)
    assert.equal(request.searchParams.get('redirect_uri'),REDIRECT)
    assert.equal(request.searchParams.has('client_secret'),false)
    const t=fixture()
    const login=microsoft('',effectiveClientId(),null,t.deps)
    assert.equal(await login.remembered(),'')
    assert.equal((await login.login()).name,'PlayerQA')
    assert.equal(t.saved().clientId,mrsClientId)
    const next=microsoft('',effectiveClientId(app),null,t.deps)
    assert.equal(await next.remembered(),'')
    assert.equal(effectiveClientId(app),app)
    assert.throws(()=>effectiveClientId('malformed'))
})
test('a separate login attempt always gets fresh PKCE and state',()=>{
    const x=authorization(app), y=authorization(app)
    const url=new URL(x.url)
    assert.equal(url.hostname,'login.microsoftonline.com')
    assert.equal(url.searchParams.get('redirect_uri'),REDIRECT)
    assert.equal(url.searchParams.get('scope'),'XboxLive.signin offline_access')
    assert.equal(url.searchParams.get('code_challenge_method'),'S256')
    assert.notEqual(x.state,y.state)
    assert.notEqual(x.verifier,y.verifier)
    assert.equal(callback(REDIRECT+'?code=qa&state='+x.state,x.state),'qa')
    assert.equal(callback('https://example.com/common/oauth2/nativeclient?code=qa&state='+x.state,x.state),null)
    assert.throws(()=>callback(REDIRECT+'?code=qa&state='+x.state,y.state))
    assert.throws(()=>callback(REDIRECT+'?error=access_denied&state='+x.state,x.state))
})
test('token exchange has no application secret and accepts an invalidated refresh only as a new login',async()=>{
    const reply=await exchange(app,{code:'test-code',verifier:'test-verifier'},async(url,options)=>{
        assert.equal(options.body.get('code_verifier'),'test-verifier')
        assert.equal(options.body.has('client_secret'),false)
        assert.equal(options.body.get('redirect_uri'),REDIRECT)
        assert.equal(options.redirect,'error')
        return {ok:true,json:async()=>({access_token:'ms',refresh_token:'r1'})}
    })
    assert.deepEqual(reply,{access:'ms',refresh:'r1'})
    assert.equal(await exchange(app,{refresh:'old'},async()=>({ok:false,json:async()=>({error:'invalid_grant'})})),null)
})
test('interactive sign in, session reuse, silent refresh, persisted username and logout',async()=>{
    const t=fixture()
    const a=microsoft('',app,null,t.deps)
    assert.equal(await a.remembered(),'')
    const session=await a.login()
    assert.equal(session.xuid,'111')
    assert.equal(session.name,'PlayerQA')
    assert.deepEqual(t.calls,['interactive','code','xbox','xsts','minecraft','profile'])
    assert.equal(await a.login(),session)
    assert.equal(t.calls.length,6)
    assert.deepEqual(Object.keys(t.saved()).sort(),['clientId','name','refresh'])
    t.elapsed()
    await a.login()
    assert.equal(t.calls[6],'silent')
    const b=microsoft('',app,null,t.deps)
    assert.equal(await b.remembered(),'PlayerQA')
    await b.login()
    assert.equal(t.calls.filter(n=>n==='interactive').length,1)
    await b.logout()
    assert.equal(t.saved(),null)
    await b.login()
    assert.equal(t.calls.filter(n=>n==='interactive').length,2)
})
test('expired grant prompts again, distinct app never reads the old session',async()=>{
    const t=fixture()
    const a=microsoft('',app,null,t.deps)
    await a.login()
    const b=microsoft('',app.slice(0,-1)+'2',null,t.deps)
    assert.equal(await b.remembered(),'')
    const token=t.deps.exchange
    t.deps.exchange=async(id,g)=>g.refresh?null:token(id,g)
    const c=microsoft('',app,null,t.deps)
    await c.login()
    assert.equal(t.calls.filter(n=>n==='interactive').length,2)
})
test('cancel, missing app registration, or failed Java entitlement checks cannot launch',async()=>{
    const t=fixture()
    t.deps.prompt=async()=>{throw Error('cancelled')}
    await assert.rejects(microsoft('',app,null,t.deps).login(),/cancelled/)
    assert.equal(t.saved(),null)
    assert.equal(microsoft('',''),null)
    assert.throws(()=>clientId('not-an-id'))
    assert.throws(()=>launchOptions({},{server:'example.com'},{}))
    t.deps.services.getMCProfile=async()=>({microsoftErrorCode:1})
    await assert.rejects(authenticate('ms',t.deps.services),/프로필/)
    t.deps.services.getMCAccessToken=async()=>({data:null})
    await assert.rejects(authenticate('ms',t.deps.services),/Minecraft/)
})
test('GitHub distribution enables a registered client and cannot inject executable options',()=>{
    assert.equal(serverInfo({...distro,microsoftClientId:app}).clientId,app)
    assert.throws(()=>serverInfo({...distro,microsoftClientId:'invalid'}))
    assert.throws(()=>serverInfo({...distro,servers:[{...distro.servers[0],autoconnect:false}]}))
    assert.throws(()=>serverInfo({...distro,servers:[{...distro.servers[0],modpack:'https://example.com/x'}]}))
})
test('only the official active texture is exposed to the portrait and survives a restart',async()=>{
    const t=fixture()
    const url='https://textures.minecraft.net/texture/'+'a'.repeat(64)
    const profile={name:'PlayerQA',id:'f'.repeat(32),skins:[
        {state:'INACTIVE',url:url.replace(/aa$/,'bc')},
        {state:'ACTIVE',url:url.replace('https:', 'http:'),variant:'SLIM'}
    ]}
    t.deps.services.getMCProfile=async()=>({data:profile})
    const login=microsoft('',app,null,t.deps)
    await login.login()
    assert.deepEqual(login.skin(),{url,variant:'SLIM'})
    const restart=microsoft('',app,null,t.deps)
    await restart.remembered()
    assert.deepEqual(restart.skin(),login.skin())
    await restart.logout()
    assert.equal(restart.skin(),null)
    for(const candidate of [url+'?test=1',url.replace('.net/', '.net.example/'),'file:///local/file',undefined]){
        profile.skins=[{state:'ACTIVE',url:candidate}]
        assert.equal((await authenticate('ms',t.deps.services)).skin,null)
    }
})
test('no official or CurseForge launcher delegation in shipped JS',()=>{
    for(const file of fs.readdirSync('sky').filter(f=>f.endsWith('.js'))) {
        const text=fs.readFileSync('sky/'+file,'utf8')
        assert.doesNotMatch(text,/Minecraft\.exe|launchOfficial|officialProfile|launcher_profiles\.json|--workDir|curseforge\/minecraft/i)
    }
})
