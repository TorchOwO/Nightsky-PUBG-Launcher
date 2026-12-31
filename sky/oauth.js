'use strict'
const AUTHORITY='https://login.microsoftonline.com/consumers/oauth2/v2.0/'
const REDIRECT='https://login.microsoftonline.com/common/oauth2/nativeclient'
const mrsClientId=clientId(require('../app/assets/js/ipcconstants').AZURE_CLIENT_ID)
function effectiveClientId(published='') {
    return clientId(published)||clientId(require('../channel/distribution.json').microsoftClientId)||mrsClientId
}
function clientId(value) {
    if(typeof value!=='string') throw Error('Microsoft 앱 ID 형식을 확인해 주세요.')
    const id=value.trim().toLowerCase()
    if(id && (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(id) || !/[1-9a-f]/.test(id)))
        throw Error('Microsoft 앱의 공개 클라이언트 ID를 입력해 주세요. 비밀 키는 사용하지 않습니다.')
    return id
}
async function exchange(id,grant,request=fetch) {
    const form=new URLSearchParams({client_id:clientId(id),scope:'XboxLive.signin offline_access',redirect_uri:REDIRECT})
    if (grant.refresh) {
        form.set('grant_type','refresh_token')
        form.set('refresh_token',grant.refresh)
    } else {
        form.set('grant_type','authorization_code')
        form.set('code',grant.code)
        form.set('code_verifier',grant.verifier)
    }
    let data
    try {
        const response=await request(AUTHORITY+'token',{method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),
            headers:{'content-type':'application/x-www-form-urlencoded'},body:form})
        data=await response.json()
        if (!response.ok && !data.error) throw Error()
    } catch { throw Error('Microsoft 인증 서버에 연결하지 못했습니다.') }
    if(grant.refresh && ['invalid_grant','interaction_required','login_required'].includes(data.error)) return null
    if(!data.access_token || data.error) throw Error('Microsoft 인증에 실패했습니다. 앱 ID와 데스크톱 리디렉션 URI를 확인해 주세요.')
    return {access:data.access_token,refresh:data.refresh_token||grant.refresh}
}
module.exports={AUTHORITY,REDIRECT,clientId,exchange,mrsClientId,effectiveClientId}
