'use strict'
const {randomBytes,createHash}=require('node:crypto')
const {REDIRECT,AUTHORITY,mrsClientId}=require('./oauth')
function authorization(clientId) {
    const verifier=randomBytes(48).toString('base64url')
    const state=randomBytes(24).toString('base64url')
    const url=new URL(AUTHORITY+'authorize')
    url.search=new URLSearchParams({
        prompt:'select_account',client_id:clientId,response_type:'code',response_mode:'query',
        scope:'XboxLive.signin offline_access',redirect_uri:REDIRECT,state,
        code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256'
    })
    return {url:url.href,state,verifier}
}
function callback(raw,state) {
    const url=new URL(raw)
    if (url.origin+url.pathname!==REDIRECT) return null
    if (url.searchParams.get('state')!==state) throw Error('Microsoft 로그인 요청이 일치하지 않습니다. 다시 시도해 주세요.')
    const code=url.searchParams.get('code')
    if (url.searchParams.has('error')||!code) throw Error('Microsoft 로그인이 취소되었거나 허용되지 않았습니다.')
    return code
}
// The parent and its preload never see the Microsoft password or the authorization code.
function loginWindow(parent,clientId) {
    const {BrowserWindow}=require('electron')
    const request=authorization(clientId)
    return new Promise((resolve,reject)=>{
        const popup=new BrowserWindow({parent,modal:true,width:530,height:720,show:false,
            title:clientId===mrsClientId?'NightSky · Microsoft 로그인 (MRS Launcher 앱 ID)':'NightSky · Microsoft 로그인',
            autoHideMenuBar:true,backgroundColor:'#fff',
            webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true,webSecurity:true,
                partition:'nightsky-login-'+randomBytes(12).toString('hex')}})
        const wc=popup.webContents
        popup.on('page-title-updated',e=>e.preventDefault())
        wc.session.setPermissionRequestHandler((_wc,_perm,reply)=>reply(false))
        wc.setWindowOpenHandler(()=>({action:'deny'}))
        let finished=false
        const timeout=setTimeout(()=>finish(Error('Microsoft 로그인 시간이 초과되었습니다.')),300000)
        function finish(error,code) {
            if(finished) return
            finished=true
            clearTimeout(timeout)
            if(error) reject(error)
            else resolve({code,verifier:request.verifier})
            if(!popup.isDestroyed()) popup.destroy()
        }
        function navigate(event,uri) {
            if(finished) return
            try {
                const code=callback(uri,request.state)
                if(code) {event.preventDefault?.();finish(null,code);return}
                const u=new URL(uri)
                if (u.protocol!=='https:' || !/(^|\.)(microsoftonline\.com|live\.com|microsoft\.com|microsoftonline-p\.com|msauth\.net|msftauth\.net|xbox\.com|xboxlive\.com)$/.test(u.hostname)) {
                    event.preventDefault?.()
                    finish(Error('로그인 페이지의 주소를 확인할 수 없습니다.'))
                }
            } catch(e) {event.preventDefault?.();finish(e)}
        }
        wc.on('will-redirect',navigate)
        wc.on('will-navigate',navigate)
        wc.on('did-navigate',navigate)
        popup.once('ready-to-show',()=>{if(!finished)popup.show()})
        popup.on('closed',()=>finish(Error('Microsoft 로그인을 취소했습니다.')))
        popup.removeMenu()
        popup.loadURL(request.url).catch(()=>finish(Error('Microsoft에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.')))
    })
}
module.exports={authorization,callback,loginWindow}
