'use strict'
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {spawn}=require('node:child_process')
const {exists}=require('./game')
const {get,sha,ROOT,REPO}=require('./channel')
const OFFICIAL='https://launcher.mojang.com/download/Minecraft.exe'
const MOJANG='60c59edec70f5cd7d1cf880e7a1475de6f73932dc23ae913f9c7dfeaf52489e1'
const MICROSOFT='59a76da442d8cf0018f046e7b58380d8baed86d93b0bd394a98de0c8b5fdba20'
async function official(base) {
    const target=path.join(base,'official','Minecraft.exe')
    const cf=path.join(os.homedir(),'curseforge/minecraft/Install/minecraft.exe')
    await fs.mkdir(path.dirname(target),{recursive:true})
    for (const candidate of [target,cf]) {
        if (!await exists(candidate)) continue
        const data=await fs.readFile(candidate)
        if (![MOJANG,MICROSOFT].includes(sha(data))) continue
        if(candidate!==target) await fs.writeFile(target,data)
        return target
    }
    const data=await get(OFFICIAL,12*1024**2)
    if (sha(data)!==MOJANG) throw Error('공식 런처 파일이 변경되었습니다. 밤하늘 런처 업데이트를 확인해 주세요.')
    await fs.writeFile(target,data)
    return target
}
function launchOfficial(exe,root) {
    return new Promise((resolve,reject)=>{
        const proc=spawn(exe,['--workDir',root],{cwd:root,detached:true,windowsHide:false,stdio:'ignore'})
        proc.once('error',()=>reject(Error('공식 런처를 열 수 없습니다. 실행 중인 런처를 닫고 다시 시도해 주세요.')))
        proc.once('spawn',()=>{proc.unref();resolve()})
    })
}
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
module.exports={official,launchOfficial,upgrade,fetchUpgrade,newer}
