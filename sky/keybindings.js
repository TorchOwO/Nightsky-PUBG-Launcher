'use strict'

const fs=require('node:fs/promises')
const path=require('node:path')
const {createHash,randomUUID}=require('node:crypto')
const {defaults,guide}=require('./keymap')
const optionFile=root=>path.join(root,'options.txt')
const changedError=()=>Error('게임 설정이 변경됐어요. 조작키 설명서를 다시 열어 현재 키를 확인해 주세요.')

// Preserve the original byte sequence of all unrelated lines, even mixed line endings.
function patch(source) {
    const values=new Map(),changed=new Set()
    const newline=source.match(/\r\n|\r|\n/)?.[0]||'\n'
    const pieces=source.split(/(\r\n|\r|\n)/)
    for(let i=0;i<pieces.length;i+=2){
        const line=pieces[i],colon=line.indexOf(':')
        if(colon<0)continue
        const id=line.slice(0,colon),value=line.slice(colon+1)
        if(!defaults.has(id))continue
        values.set(id,value)
        if(defaults.get(id)!==value){
            pieces[i]=id+':'+defaults.get(id)
            changed.add(id)
        }
    }
    let output=pieces.join('')
    const add=[]
    for(const [id,value] of defaults){
        if(values.has(id))continue
        changed.add(id)
        add.push(id+':'+value)
    }
    if(add.length){
        const trailing=/[\r\n]$/.test(output)
        if(output&&!trailing)output+=newline
        output+=add.join(newline)+(trailing?newline:'')
    }
    return {values,count:changed.size,output}
}
const fresh=patch('version:3465\n').output

// PLAY is strictly create-only. An existing file (including an empty or old one)
// always belongs to the player. Validation/repair never calls this function.
async function firstPlay(root) {
    await fs.mkdir(root,{recursive:true})
    try {await fs.lstat(optionFile(root));return false}
    catch(e){if(e.code!=='ENOENT')throw e}
    const temp=path.join(root,'.nightsky-'+randomUUID()+'.tmp')
    await fs.writeFile(temp,fresh,{flag:'wx'})
    try {
        // Publish a complete file without replacing one that appeared concurrently.
        await fs.link(temp,optionFile(root))
        return true
    } catch(e){
        if(e.code==='EEXIST')return false
        if(!['ENOSYS','ENOTSUP','EPERM','EINVAL'].includes(e.code))throw e
        try {await fs.writeFile(optionFile(root),fresh,{flag:'wx'});return true}
        catch(err){if(err.code==='EEXIST')return false;throw err}
    } finally {await fs.unlink(temp).catch(()=>{})}
}
async function snapshot(root) {
    const file=optionFile(root)
    let stat
    try {stat=await fs.lstat(file)}catch(e){if(e.code==='ENOENT')return null;throw e}
    if(!stat.isFile()||stat.isSymbolicLink()||stat.size>4*1024*1024)
        throw Error('안전하게 읽을 수 있는 일반 options.txt 파일이 필요합니다.')
    const bytes=await fs.readFile(file)
    if(!bytes.length||bytes.includes(0)||!Buffer.from(bytes.toString()).equals(bytes))
        throw Error('게임 설정 파일이 비어 있거나 손상됐어요. 게임을 종료한 후 다시 확인해 주세요.')
    return {bytes,revision:createHash('sha256').update(bytes).digest('hex')}
}
function parse(bytes) {
    const text=bytes.toString('utf8')
    const bom=text.startsWith('\ufeff')?'\ufeff':''
    const result=patch(text.slice(bom.length))
    return {...result,output:bom+result.output}
}
async function inspect(root) {
    const data=await snapshot(root)
    const result=data&&parse(data.bytes)
    return {revision:data?.revision||null,count:result?.count||0,groups:guide(result?.values)}
}

// A launcher can be closed and reopened during a game. Windows locks the
// installed runtime image against writes while it runs. Never write to the exe.
async function assertIdle(root) {
    if(process.platform!=='win32')return
    const java=path.join(root,'..','jre','bin','java.exe')
    try {const handle=await fs.open(java,'r+');await handle.close()}
    catch(e){
        if(e.code!=='ENOENT')throw Error('NightSky 게임이 실행 중이거나 사용 중입니다. 종료 후 다시 시도해 주세요.')
    }
}
async function reset(root,revision) {
    await assertIdle(root)
    const data=await snapshot(root)
    if(!data||data.revision!==revision)throw changedError()
    const {count,output}=parse(data.bytes)
    if(!count)return {count:0}
    const folder=path.join(root,'.nightsky-backups')
    await fs.mkdir(folder,{recursive:true})
    const stat=await fs.lstat(folder)
    if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('조작키 백업 폴더를 확인해 주세요.')
    const name='options-'+new Date().toISOString().replace(/[:.]/g,'-')+'.txt'
    await fs.writeFile(path.join(folder,name),data.bytes,{flag:'wx'})
    const temp=path.join(root,'.nightsky-'+randomUUID()+'.tmp')
    try {
        await fs.writeFile(temp,output,{flag:'wx'})
        await assertIdle(root)
        if((await snapshot(root))?.revision!==revision)throw changedError()
        await fs.rename(temp,optionFile(root))
    } finally {await fs.unlink(temp).catch(()=>{})}
    return {count,backup:path.join('.nightsky-backups',name)}
}
module.exports={inspect,firstPlay,reset}
