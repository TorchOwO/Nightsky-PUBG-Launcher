'use strict'
// MRS server list status, updated for Minecraft Java 1.20.1 (protocol 763).
const net = require('node:net')
function varInt(value) {
    const result=[]
    do {
        let b=value&127
        value >>>= 7
        if (value) b |= 128
        result.push(b)
    } while(value)
    return Buffer.from(result)
}
function parseIntAt(buf,offset) {
    let n=0
    for (let i=0;i<5;i++) {
        if(offset>=buf.length) return null
        const b=buf[offset++]
        n |= (b&127) << (7*i)
        if (!(b&128)) return {n,offset}
    }
    throw Error('Bad status packet')
}
exports.getStatus=function(host, port=25565) {
    return new Promise((resolve,reject)=>{
        const socket=net.connect({port,host})
        let data=Buffer.alloc(0)
        const timer=setTimeout(()=>finish(Error('Status timeout')),3800)
        let ended=false
        function finish(err,s) {
            if (ended) return
            ended=true
            clearTimeout(timer)
            socket.destroy()
            if (err) reject(err)
            else resolve(s)
        }
        socket.on('error',finish)
        socket.on('end',()=>finish(Error('No status')))
        socket.on('connect',()=>{
            const address=Buffer.from(host)
            const request=Buffer.concat([varInt(0),varInt(763),varInt(address.length),address,Buffer.from([port>>8,port&255,1])])
            socket.write(Buffer.concat([varInt(request.length),request,Buffer.from([1,0])]))
        })
        socket.on('data',b=>{
            try {
                if (data.length+b.length>2097152) throw Error('Oversize packet')
                data=Buffer.concat([data,b])
                const size=parseIntAt(data,0)
                if (!size || data.length<size.offset+size.n) return
                if (data[size.offset]!==0) throw Error('Bad packet id')
                const length=parseIntAt(data,size.offset+1)
                if (!length || length.n<2 || length.offset+length.n!==size.offset+size.n) throw Error('Invalid payload')
                const s=JSON.parse(data.toString('utf8',length.offset,length.offset+length.n))
                finish(null,{online:true,onlinePlayers:s.players?.online,maxPlayers:s.players?.max})
            } catch (err) { finish(err) }
        })
    })
}
