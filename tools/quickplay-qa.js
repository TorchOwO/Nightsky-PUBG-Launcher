// Test harness only. The packaged app excludes this file. No login or remote server.
const net=require('node:net')
const path=require('node:path')
const game=require('../sky/game')
const {Version}=require('@xmcl/core')
const base=path.resolve('.work/second')
const dir=path.join(base,'game')
let child
const server=net.createServer(socket=>{
    socket.on('error',()=>{})
    socket.once('data',data=>{
        if(!data.includes('127.0.0.1')) return socket.destroy()
        console.log('Loopback handshake',data.length)
        socket.destroy()
        setTimeout(()=>stop(0),500)
    })
})
function stop(status) {
    child?.kill()
    server.close()
    process.exitCode=status
    setTimeout(()=>process.exit(status),1000)
}
server.listen(0,'127.0.0.1',async()=>{
    try {
        const prepared={root:dir,java:path.join(base,'jre/bin/java.exe'),version:await Version.parse(dir,game.VERSION)}
        const settings={server:'127.0.0.1:'+server.address().port,clientId:'0',memory:5}
        const session={name:'LauncherQA',id:'1234567890abcdef1234567890abcdef',token:'0'}
        child=await game.play(prepared,settings,session)
        console.log('Local QA started via production game.play()')
        child.once('exit',code=>{ if(!child.killed) {console.error('Exit before connection',code);stop(1)} })
    } catch(e) {console.error(e);stop(1)}
})
setTimeout(()=>stop(1),180000).unref()
