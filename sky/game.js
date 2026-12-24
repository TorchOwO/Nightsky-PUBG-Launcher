'use strict'
const fs = require('node:fs/promises')
const path = require('node:path')
const { spawn } = require('node:child_process')
const core = require('@xmcl/core')
const install = require('@xmcl/installer')
const net = require('node:net')
const { domainToASCII } = require('node:url')
const { getStatus } = require('../app/assets/js/serverstatus')
const { createHash } = require('node:crypto')
const {get}=require('./channel')
const MC='1.20.1', FORGE='47.4.10', VERSION=MC+'-forge-'+FORGE
const profileId='nightsky-mk11'
const forgeFile='net/minecraftforge/forge/1.20.1-47.4.10/forge-1.20.1-47.4.10-installer.jar'
const maven='https://maven.minecraftforge.net'
const options={ librariesDownloadConcurrency:5,assetsDownloadConcurrency:10,
    mavenHost:[maven],libraryHost:lib=>lib.download.url.replace(/^http:\/\/files\.minecraftforge\.net\/maven/,maven) }

function address(value) {
    if (typeof value!=='string') throw Error('서버 주소가 필요합니다.')
    const m=/^(?:\[([0-9a-f:]+)\]|([^:\s/?#@\\]+))(?::(\d{1,5}))?$/i.exec(value.trim())
    const port=Number(m?.[3]||25565)
    const host=m && (m[1] || domainToASCII(m[2]))
    const label=/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i
    if (!host || port < 1 || port>65535 || host.length>253 ||
        (m[1] ? net.isIP(host)!==6 : !host.split('.').every(l=>label.test(l)))) throw Error('주소를 확인해 주세요. 예) play.example.com:25565')
    return {host,port,join:(m[1]?'['+host+']':host)+':'+port}
}
async function ping(value) {
    const {host,port}=address(value)
    try {
        const s=await getStatus(host,port)
        if (!s.online) throw Error()
        return {online:true,players:Number(s.onlinePlayers),limit:Number(s.maxPlayers)}
    } catch { return {online:false} }
}
async function exists(file) {
    try { await fs.access(file); return true } catch { return false }
}
async function retry(fn) {
    let failure
    for(let n=0;n<3;n++) {
        try { return await fn() } catch(e) { failure=e }
    }
    throw failure
}
async function runtime(base,report) {
    const home=path.join(base,'jre')
    const exe=path.join(home,'bin/java.exe')
    report('Java 17 확인',5)
    if (!await exists(exe) || !await exists(path.join(home,'ready.json')) || !await exists(path.join(home,'lib/modules'))) {
        report('Java 17 설치',9)
        const manifest=await install.fetchJavaRuntimeManifest({target:'java-runtime-gamma'})
        if (!manifest.version.name.startsWith('17.')) throw Error('Java 버전이 맞지 않습니다.')
        await retry(()=>install.installJavaRuntimeTask({manifest,destination:home}).startAndWait())
        await fs.writeFile(path.join(home,'ready.json'),JSON.stringify(manifest.version))
    }
    return exe
}
async function prepare(base,report,repaired=false) {
    const root=path.join(base,'game')
    await fs.mkdir(root,{recursive:true})
    const java=await runtime(base,report)
    const versionJson=path.join(root,'versions',VERSION,VERSION+'.json')
    const marker=path.join(base,'forge.ready')
    report('Minecraft 1.20.1 확인',16)
    if (!await exists(marker) || !await exists(versionJson) || !await exists(path.join(root,'versions',MC,MC+'.jar'))) {
        const hash='7d22ec1fc932b4fcd0606ad7d076e47c31bb98c9'
        const url='https://piston-meta.mojang.com/v1/packages/'+hash+'/'+MC+'.json'
        const data=await get(url,4*1024**2)
        if (createHash('sha1').update(data).digest('hex')!==hash) throw Error('Minecraft 버전 정보 확인 실패')
        report('Minecraft 리소스 설치',22)
        await retry(()=>install.install({id:MC,url,sha1:hash},root,{...options,mavenHost:[]}))
        report('Forge 47.4.10 설치',39)
        const installer={path:maven+'/'+forgeFile,sha1:'66bfea9963bfa60d88bab6b2750e74a958392715'}
        const result=await retry(()=>install.installForge({mcversion:MC,version:FORGE,installer},root,{...options,java}))
        if (result!==VERSION) throw Error('Forge 버전이 맞지 않습니다.')
        await fs.writeFile(marker,VERSION)
    }
    report('라이브러리 확인',52)
    const version=await core.Version.parse(root,VERSION)
    const missing=await Promise.all(version.libraries.map(async l=>!await exists(path.join(root,'libraries',l.download.path))))
    if (missing.some(Boolean)) {
        if (repaired) throw Error('Forge 라이브러리 설치에 실패했습니다.')
        await fs.unlink(marker)
        return prepare(base,report,true)
    }
    return {root,java,version}
}
function launchOptions({root,java,version},settings,session) {
    const join=address(settings.server).join
    if (!session?.token || !session.name || !/^[0-9a-f]{32}$/i.test(session.id)) throw Error('Microsoft 로그인이 필요합니다.')
    return {
        gamePath:root,version,javaPath:java,launcherName:'NightSky',launcherBrand:'NightSky',
        userType:'msa',gameProfile:{name:session.name,id:session.id},accessToken:session.token,
        minMemory:1024,maxMemory:settings.memory*1024,
        extraJVMArgs:['-Djdk.net.unixdomain.tmpdir=NUL:', '-Dfile.encoding=UTF-8'],
        extraMCArgs:['--quickPlayMultiplayer',join],
        extraExecOption:{stdio:'ignore',windowsHide:true},
        spawn:(exe,args,opts)=>spawn(exe,args.map(a=>a==='$'+'{clientid}' ? settings.clientId :
            a==='$'+'{auth_xuid}' ? session.xuid||'0' : a),opts)
    }
}
async function play(prepared,settings,session) {
    return core.launch(launchOptions(prepared,settings,session))
}
// A standalone official launcher gets an isolated workDir, with no copied accounts.
async function officialProfile({root,java},settings) {
    const join=address(settings.server).join
    const src=path.join(root,'versions',VERSION,VERSION+'.json')
    const json=JSON.parse(await fs.readFile(src,'utf8'))
    json.id=profileId
    json.arguments.game.push('--quickPlayMultiplayer',join)
    const folder=path.join(root,'versions',profileId)
    await fs.mkdir(folder,{recursive:true})
    await fs.writeFile(path.join(folder,profileId+'.json'),JSON.stringify(json,null,2))
    const file=path.join(root,'launcher_profiles.json')
    const profiles=await exists(file) ? JSON.parse(await fs.readFile(file,'utf8')) : {profiles:{},version:3}
    const now=new Date().toISOString()
    profiles.profiles[profileId]={type:'custom',name:'밤하늘 배그 · mk11',created:now,lastUsed:now,
        lastVersionId:profileId,gameDir:root,javaDir:java.replace(/java\.exe$/,'javaw.exe'),
        javaArgs:'-Xms1G -Xmx'+settings.memory+'G -Djdk.net.unixdomain.tmpdir=NUL: -Dfile.encoding=UTF-8',icon:'Grass'}
    profiles.selectedProfile=profileId
    await fs.writeFile(file+'.tmp',JSON.stringify(profiles,null,2))
    await fs.rename(file+'.tmp',file)
}
module.exports={prepare,play,officialProfile,address,ping,launchOptions,VERSION,exists}
