'use strict'
const fs=require('node:fs/promises')
const path=require('node:path')
const {MicrosoftAuth,MicrosoftErrorCode}=require('helios-core/microsoft')
const {loginWindow}=require('./login-window')
const oauth=require('./oauth')

function check(response,label) {
    if(response?.data) return response.data
    switch(response?.microsoftErrorCode) {
    case MicrosoftErrorCode.NO_PROFILE: throw Error('이 계정의 Minecraft Java Edition 프로필을 찾을 수 없습니다.')
    case MicrosoftErrorCode.NO_XBOX_ACCOUNT: throw Error('Microsoft 계정에 Xbox 프로필이 필요합니다.')
    case MicrosoftErrorCode.UNDER_18: throw Error('Xbox 가족 그룹의 멀티플레이 권한을 확인해 주세요.')
    case MicrosoftErrorCode.XBL_BANNED: throw Error('Xbox 계정이 제한되어 있습니다.')
    }
    if(label==='Minecraft') throw Error('Minecraft 인증을 완료하지 못했습니다. 서버 상태와 런처 앱의 Minecraft API 승인을 확인해 주세요.')
    throw Error(label+' 인증 실패 · 계정 권한과 네트워크 연결을 확인해 주세요.')
}
function appearance(skin) {
    const match=/^https?:\/\/textures\.minecraft\.net\/texture\/([a-f0-9]{32,64})$/i.exec(skin?.url)
    if (!match) return null
    return {url:'https://textures.minecraft.net/texture/'+match[1],variant:skin.variant==='SLIM'?'SLIM':'CLASSIC'}
}
async function authenticate(access,service=MicrosoftAuth,now=Date.now()) {
    // Same Xbox Live → XSTS → Minecraft Services chain as MRS authmanager.js.
    const xbox=check(await service.getXBLToken(access),'Xbox Live')
    const xsts=check(await service.getXSTSToken(xbox),'XSTS')
    const mc=check(await service.getMCAccessToken(xsts),'Minecraft')
    if(!mc.access_token) throw Error('Minecraft 로그인 세션을 발급받지 못했습니다.')
    const profile=check(await service.getMCProfile(mc.access_token),'Java Edition 프로필')
    if(!/^[a-zA-Z0-9_]{1,16}$/.test(profile.name||'')||!/^[\da-f]{32}$/i.test(profile.id||'')) throw Error('유효한 Java Edition 프로필이 필요합니다.')
    const skin=Array.isArray(profile.skins)?appearance(profile.skins.find(s=>s?.state==='ACTIVE')):null
    return {id:profile.id,name:profile.name,skin,token:mc.access_token,xuid:xsts.DisplayClaims?.xui?.[0]?.xid,
        expires:now+Math.min(86400,Number(mc.expires_in)||0)*1000}
}
function encryptedStore(base) {
    const {safeStorage}=require('electron')
    const file=path.join(base,'microsoft-session.bin')
    return {
        async load() {
            if(!safeStorage.isEncryptionAvailable()) throw Error('Windows 계정 저장소를 열 수 없습니다.')
            try {return JSON.parse(safeStorage.decryptString(await fs.readFile(file)))}
            catch {return null}
        },
        async save(data) {
            if(!safeStorage.isEncryptionAvailable()) throw Error('Windows 계정 저장소에 안전하게 저장할 수 없습니다.')
            await fs.writeFile(file+'.tmp',safeStorage.encryptString(JSON.stringify(data)))
            await fs.rename(file+'.tmp',file)
        },
        async clear() {
            for (const p of [file,file+'.tmp']) await fs.rm(p,{force:true})
        }
    }
}
function microsoft(base,clientId,parent,deps={}) {
    const id=oauth.clientId(clientId)
    if(!id) return null
    const store=deps.store||encryptedStore(base)
    const prompt=deps.prompt||(()=>loginWindow(parent,id))
    const exchange=deps.exchange||oauth.exchange
    const services=deps.services||MicrosoftAuth
    const now=deps.now||Date.now
    let session,skin=null
    async function stored() {
        const data=await store.load()
        return data?.clientId===id && data.refresh ? data : null
    }
    async function login() {
        if (session && session.expires>now()+120000) return session
        const previous=await stored()
        let grant=previous?await exchange(id,{refresh:previous.refresh}):null
        if(!grant) {
            if(previous) await store.clear()
            grant=await exchange(id,await prompt())
        }
        if (grant.refresh) await store.save({clientId:id,refresh:grant.refresh})
        const current=await authenticate(grant.access,services,now())
        skin=current.skin
        if (grant.refresh) await store.save({clientId:id,refresh:grant.refresh,name:current.name,...(skin?{skin}:{})})
        session=current
        return current
    }
    async function remembered(){
        const saved=await stored()
        skin=appearance(saved?.skin)
        return saved?.name||''
    }
    return {login,remembered,skin:()=>skin,logout:async()=>{session=null;skin=null;await store.clear()}}
}
module.exports={microsoft,authenticate}
