// Test harness only. The packaged app excludes this file. No login or remote server.
const net=require('node:net')
const path=require('node:path')
const fs=require('node:fs')
const game=require('../sky/game')
const {Version}=require('@xmcl/core')
const profile=process.argv.includes('--profile')
const base=path.resolve(profile?'.work/second':'.work')
const dir=path.join(base,'game')
const out=fs.createWriteStream(path.resolve('.work/qa-output.log'))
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
        const opts=game.launchOptions(prepared,settings,{name:'LauncherQA',id:'1234567890abcdef1234567890abcdef',token:'0'})
        if (profile) {
            await game.officialProfile(prepared,settings)
            opts.version=await Version.parse(dir,'nightsky-mk11')
            opts.extraMCArgs=[]
        }
        opts.extraExecOption.stdio=['ignore','pipe','pipe']
        child=await require('@xmcl/core').launch(opts)
        console.log('Local QA child started')
        child.stdout.pipe(out,{end:false})
        child.stderr.pipe(out,{end:false})
        child.once('exit',code=>{ if(!child.killed) {console.error('Exit before connection',code);stop(1)} })
    } catch(e) {console.error(e);stop(1)}
})
setTimeout(()=>stop(1),180000).unref()
