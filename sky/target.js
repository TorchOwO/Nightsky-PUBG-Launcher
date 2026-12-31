'use strict'
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {BlockList}=require('node:net')
const {sha}=require('./channel')
const bundled=require('../channel/distribution.json')
const PUBLIC=bundled.servers.find(s=>s.id==='nightsky-mk11').address
// Only the operator's local file can select the one approved LAN endpoint.
// No saved server preference, IPC message or online manifest can override it.
const LAN_SHA256='0f81bf35acba33fadfa021162e390bb88bb1d385f501e17bf5c27bba439e3a3b'

async function destination(base,interfaces=os.networkInterfaces) {
    try {
        const file=path.join(base,'mk11.lan')
        const info=await fs.lstat(file)
        if(!info.isFile()||info.size>64) return PUBLIC
        const lan=(await fs.readFile(file,'utf8')).trim()
        if(sha(lan)!==LAN_SHA256) return PUBLIC
        const host=lan.split(':')[0]
        for(const nic of Object.values(interfaces()).flat()) {
            if(nic?.family!=='IPv4'||nic.internal||!nic.cidr) continue
            const bits=Number(nic.cidr.split('/')[1])
            if(!Number.isInteger(bits)||bits<8||bits>32) continue
            const network=new BlockList()
            network.addSubnet(nic.address,bits)
            if(network.check(host)) return lan
        }
    } catch { /* A normal participant install has no private route. */ }
    return PUBLIC
}
module.exports={PUBLIC,destination}
