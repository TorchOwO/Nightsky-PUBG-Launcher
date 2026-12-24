'use strict'
const fs = require('node:fs/promises')
const { createHash, randomUUID } = require('node:crypto')
const path = require('node:path')

const REPO = 'TorchOwO/Nightsky-PUBG-Launcher'
const ROOT = 'https://raw.githubusercontent.com/' + REPO + '/codex/night-sky-launcher/channel/'
const sha = b => createHash('sha256').update(b).digest('hex')
const isMod = s => /^mods\/[a-z0-9_+.()-][a-z0-9_+.() -]*\.jar$/i.test(s)
const isDefault = s => /^(config|journeymap\/config)\/([a-z0-9_.-]+\/)*[a-z0-9_.-]+\.(json5?|properties|toml|config)$/i.test(s)
function validate(m) {
    const seen = new Set()
    if (m?.schema !== 1 || m.minecraft !== '1.20.1' || m.forge !== '47.4.10' ||
        !/^[\w.-]{1,40}$/.test(m.version) || typeof m.news !== 'string' || m.news.length > 240 ||
        !Array.isArray(m.files) || !m.files.some(f=>isMod(f.path)) || m.files.length > 400)
        throw Error('배포 목록의 형식 또는 게임 버전이 맞지 않습니다.')
    let total = 0
    for (const f of m.files) {
        if (typeof f.path !== 'string' || f.path.length > 180 ||
            !(f.default === true ? isDefault(f.path) : f.default == null && isMod(f.path)) ||
            f.path.split('/').some(p=>/^\.+$|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)\./i.test(p)) ||
            seen.has(f.path.toLowerCase()) || !/^[0-9a-f]{64}$/.test(f.sha256) ||
            !Number.isSafeInteger(f.bytes) || f.bytes < 1 || f.bytes > 400*1024**2 ||
            (total += f.bytes) > 3*1024**3) throw Error('허용되지 않는 배포 파일입니다.')
        const u = new URL(f.url)
        const local = ROOT + 'files/' + f.sha256 + path.posix.extname(f.path)
        const cdn = u.origin === 'https://edge.forgecdn.net' && /^\/files\/\d+\/\d+\//.test(u.pathname)
        const mr = u.origin === 'https://cdn.modrinth.com' && u.pathname.startsWith('/data/')
        if (u.href !== local && (!(cdn || mr) || u.username || u.password || u.search || u.hash ||
            !isMod(f.path) || decodeURIComponent(u.pathname.split('/').pop()) !== f.path.split('/')[1]))
            throw Error('허용되지 않는 파일 출처입니다.')
        seen.add(f.path.toLowerCase())
    }
    return m
}
async function get(url, limit, digest) {
    for (let attempt=0; ; attempt++) {
        try {
            const signal = AbortSignal.timeout(digest ? 180000 : 12000)
            let response
            for (let hop=0; hop<5; hop++) {
                response = await fetch(url, { signal, redirect:'manual',cache:'no-store' })
                if (![301,302,303,307,308].includes(response.status)) break
                const dest = new URL(response.headers.get('location'), url)
                if (!/^https:\/\/([a-z0-9-]+\.)*forgecdn\.net$/.test(dest.origin)) throw Error('다운로드 주소 오류')
                url = dest.href
            }
            if (!response.ok) throw Error('HTTP '+response.status)
            const chunks = []
            let bytes = 0
            for await (const chunk of response.body) {
                bytes += chunk.length
                if (bytes > limit) throw Error('파일 크기 초과')
                chunks.push(chunk)
            }
            const b = Buffer.concat(chunks)
            if (digest && (limit !== bytes || sha(b) !== digest)) throw Error('SHA-256 불일치')
            return b
        } catch (e) {
            if (attempt >= 2) throw e
            await new Promise(r=>setTimeout(r,700*(attempt+1)))
        }
    }
}
async function channel() {
    return validate(JSON.parse((await get(ROOT + 'stable.json',512*1024)).toString('utf8')))
}
function serverInfo(data) {
    const s=data?.servers?.find(item=>item.id==='nightsky-mk11')
    if(!s || !s.mainServer || s.autoconnect!==true || s.minecraftVersion!=='1.20.1' ||
        s.forgeVersion!=='47.4.10' || s.modpack!=='stable.json' || typeof s.address!=='string')
        throw Error('mk11 서버 배포 설정을 확인해 주세요.')
    return {address:s.address,clientId:require('./oauth').clientId(data.microsoftClientId)}
}
async function distribution() {
    return serverInfo(JSON.parse((await get(ROOT+'distribution.json',16384)).toString('utf8')))
}
async function stat(p) {
    try { return await fs.lstat(p) } catch (e) { if (e.code !== 'ENOENT') throw e }
}
async function safe(base, name) {
    let current = base
    for (const part of name.split('/')) {
        current = path.join(current,part)
        if ((await stat(current))?.isSymbolicLink()) throw Error('연결된 폴더는 수정할 수 없습니다.')
    }
    return current
}
async function pool(items, fn, count=4) {
    const remaining = [...items]
    let error
    await Promise.all(Array.from({length:count},async()=>{
        while (!error && remaining.length) {
            try { await fn(remaining.shift()) } catch(e) { error=e }
        }
    }))
    if (error) throw error
}
async function sync(base, manifest, progress=()=>{}, download=get) {
    const m = validate(manifest)
    await fs.mkdir(base,{recursive:true})
    const receipt = '.nightsky.json'
    const record = await safe(base,receipt)
    const old = await stat(record) ? validate(JSON.parse(await fs.readFile(record,'utf8'))) : null
    const wanted = new Set(m.files.map(f=>f.path.toLowerCase()))
    const stale = (old?.files || []).filter(f=>isMod(f.path) && !wanted.has(f.path.toLowerCase()))
    const stage = await fs.mkdtemp(path.join(base,'.update-'))
    const pending = []
    try {
        let done=0
        await pool(m.files, async f=>{
            const dest=await safe(base,f.path)
            const existing=await stat(dest)
            if (existing && !existing.isFile()) throw Error('기존 경로 충돌 · '+f.path)
            if (!existing || (!f.default && (existing.size !== f.bytes || sha(await fs.readFile(dest)) !== f.sha256))) {
                const temp = path.join(stage,randomUUID())
                try {
                    const b=await download(f.url,f.bytes,f.sha256)
                    if (b.length !== f.bytes || sha(b) !== f.sha256) throw Error('SHA-256 불일치')
                    await fs.writeFile(temp,b)
                } catch (e) { throw Error(f.path.split('/').pop()+' · '+e.message) }
                pending.push({dest,temp})
            }
            progress(++done,m.files.length,f.path)
        })
        const changed = pending.length
        for (const f of stale) {
            const dest=await safe(base,f.path)
            const s=await stat(dest)
            if (!s) continue
            if (!s.isFile() || sha(await fs.readFile(dest)) !== f.sha256) throw Error('이전 모드가 변경되었습니다. 다른 곳으로 옮겨 주세요 · '+f.path)
            pending.push({dest})
        }
        const temp=path.join(stage,'receipt')
        await fs.writeFile(temp,JSON.stringify(m))
        pending.push({dest:record,temp})
        const undo=[]
        try {
            for (const {dest,temp} of pending) {
                await fs.mkdir(path.dirname(dest),{recursive:true})
                if (await stat(dest)) {
                    const backup=path.join(stage,randomUUID())
                    await fs.rename(dest,backup)
                    undo.push(()=>fs.rename(backup,dest))
                }
                if (temp) {
                    await fs.rename(temp,dest)
                    undo.push(()=>fs.unlink(dest))
                }
            }
        } catch (err) {
            for (const restore of undo.reverse()) {
                try { await restore() } catch { throw Object.assign(Error('백업을 확인해 주세요 · '+stage),{keep:true}) }
            }
            throw err
        }
        await fs.rm(stage,{recursive:true,force:true})
        return {changed,mods:m.files.filter(f=>isMod(f.path)).length,version:m.version}
    } catch(e) {
        if (!e.keep) await fs.rm(stage,{recursive:true,force:true})
        throw e
    }
}
module.exports={channel,sync,validate,sha,REPO,ROOT,get,distribution,serverInfo}
