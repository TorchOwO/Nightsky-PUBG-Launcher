'use strict'
const { PublicClientApplication }=require('@azure/msal-node')
const { MicrosoftAuth }=require('helios-core/microsoft')
const { shell,safeStorage }=require('electron')
const fs=require('node:fs/promises')
const path=require('node:path')

// Use the fork's own public client registration. Never ship an app secret.
function microsoft(base,clientId) {
    if (!clientId) return null
    const file=path.join(base,'microsoft.bin')
    const scopes=['XboxLive.signin']
    const msal=new PublicClientApplication({auth:{clientId,authority:'https://login.microsoftonline.com/consumers'}})
    const cache=msal.getTokenCache()
    async function login() {
        if (!safeStorage.isEncryptionAvailable()) throw Error('Windows 계정 저장소를 사용할 수 없습니다.')
        let result
        try {
            cache.deserialize(safeStorage.decryptString(await fs.readFile(file)))
            const [account]=await cache.getAllAccounts()
            if (account) result=await msal.acquireTokenSilent({account,scopes})
        } catch { /* Missing or expired session. Sign in with the system browser. */ }
        if (!result) {
            try {
                result=await msal.acquireTokenInteractive({scopes,openBrowser:async url=>{
                    if (new URL(url).origin!=='https://login.microsoftonline.com') throw Error()
                    await shell.openExternal(url)
                }})
            } catch { throw Error('Microsoft 로그인을 완료하지 못했습니다. 다시 시도해 주세요.') }
        }
        async function check(p,where) {
            const response=await p
            if (!response?.data) throw Error(where+' 인증에 실패했습니다. 계정과 Java 에디션 보유 여부를 확인해 주세요.')
            return response.data
        }
        // Preserve MRS / Helios' Xbox → XSTS → Minecraft Services authentication chain.
        const xbox=await check(MicrosoftAuth.getXBLToken(result.accessToken),'Xbox')
        const xsts=await check(MicrosoftAuth.getXSTSToken(xbox),'XSTS')
        const mc=await check(MicrosoftAuth.getMCAccessToken(xsts),'Minecraft')
        const profile=await check(MicrosoftAuth.getMCProfile(mc.access_token),'Minecraft 프로필')
        await fs.writeFile(file,safeStorage.encryptString(cache.serialize()))
        return {token:mc.access_token,id:profile.id,name:profile.name,xuid:xsts.DisplayClaims?.xui?.[0]?.xid}
    }
    async function logout() {
        for (const account of await cache.getAllAccounts()) await cache.removeAccount(account)
        await fs.rm(file,{force:true})
    }
    return {login,logout}
}
module.exports={microsoft}
