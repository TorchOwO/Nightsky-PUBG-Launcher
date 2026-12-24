'use strict'
const fs=require('node:fs/promises')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {get,ROOT,REPO}=require('./channel')
function newer(v,current) {
    if(!/^\d+\.\d+\.\d+$/.test(v)) return false
    const other=current.split('.').map(Number)
    for(const [i,part] of v.split('.').entries()) {
        const d=Number(part)-other[i]
        if(d) return d>0
    }
    return false
}
async function upgrade(current) {
    const candidate=JSON.parse((await get(ROOT+'launcher.json',4096)).toString('utf8'))
    if(!newer(candidate.version,current) || !/^[a-f0-9]{64}$/.test(candidate.sha256)) return null
    return candidate
}
async function fetchUpgrade(base,release) {
    const filename='NightSky-Setup-'+release.version+'.exe'
    const url='https://github.com/'+REPO+'/releases/download/v'+release.version+'/'+filename
    const res=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(240000)})
    if (!res.ok || !['release-assets.githubusercontent.com','objects.githubusercontent.com','github.com'].includes(new URL(res.url).hostname)) throw Error('설치 파일을 찾을 수 없습니다.')
    const dest=path.join(base,filename)
    const temp=dest+'.part'
    const fd=await fs.open(temp,'w')
    const check=createHash('sha256')
    let n=0
    try {
        for await (const data of res.body) {
            if((n+=data.length)>300*1024**2) throw Error('파일 크기 초과')
            check.update(data)
            await fd.writeFile(data)
        }
    } finally { await fd.close() }
    if (check.digest('hex')!==release.sha256) throw Error('런처 업데이트 파일 검증 실패')
    await fs.rename(temp,dest)
    return dest
}
module.exports={upgrade,fetchUpgrade,newer}
