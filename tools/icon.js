const fs=require('node:fs')
const {Resvg}=require('@resvg/resvg-js')
async function icon() {
    const convert=(await import('png-to-ico')).default
    const svg=fs.readFileSync('sky/mark.svg')
    fs.mkdirSync('build-resources',{recursive:true})
    const layers=[16,32,48,64,128,256].map(value=>Buffer.from(new Resvg(svg,{fitTo:{mode:'width',value}}).render().asPng()))
    fs.writeFileSync('build-resources/mark.ico',await convert(layers))
    fs.writeFileSync('sky/mark.png',layers.at(-1))
}
icon().catch(e=>{console.error(e);process.exitCode=1})
