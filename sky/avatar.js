'use strict'
// A small local player portrait. Only the logged-in profile's official texture is used.
const portrait=(()=>{
    const canvases=document.querySelectorAll('canvas')
    const guest=document.createElement('canvas')
    guest.width=guest.height=64
    const paint=guest.getContext('2d')
    const palette={k:'#172239',d:'#233355',b:'#35557e',s:'#7596b7',w:'#d9efff',g:'#ffad40',o:'#d56227',y:'#ffe898'}
    function tile(x,y,rows){
        rows.forEach((row,j)=>[...row].forEach((key,i)=>{
            paint.fillStyle=palette[key]
            paint.fillRect(x+i,y+j,1,1)
        }))
    }
    tile(8,0,['bbbbbbbb','bssssssb','bsssssbb','bsbbbbbb','bbbbbbbb','bbbbbbbb','bbbbbbbd','bbbbbbbd'])
    tile(0,8,['bbbbbsbb','bbdbbsbb','ddkgkkdd','dkgssgkd','dkkbbkkd','ddkkkdbb','bdddddbd','ddkkkkdd'])
    tile(8,8,['bbbbssbb','dkkkkkkd','kyyygggk','kyggggok','kgggoook','dkkkkkkd','bdssssdb','ddbbbbdd'])
    tile(16,20,['bbbb','bbbb','dddd','dddd','dddd','dddd','dddd','dddd','dddd','dddd','kkkk','kkkk'])
    tile(20,20,['gdkkkkdg','ogddddgo','ogdssdgo','ogddddgo','ogdbbdgo','ogdkbdgo','ogddddgo','ggdooodg','kkdkkdkk','bbdssdbb','dkdkkdkd','kddddddk'])
    for(const x of [40,32]){
        const y=x===40?20:52
        for(const u of [x,x+4])tile(u,y,['gggg','ggog','oogo','dddd','wwss','ggog','oggg','oggo','oooo','kkdk','ddbd','kkdd'])
    }
    for(const x of [0,16]){
        const y=x===0?20:52
        for(const u of [x,x+4])tile(u,y,['bbdd','bbdd','kbkd','dbbd','dddd','bbdd','bbdd','gggg','kkkd','dbbd','ddbd','kkkk'])
    }
    function draw(img,slim=false){
        for(const canvas of canvases){
            const ctx=canvas.getContext('2d'),scale=canvas.width/36
            ctx.resetTransform()
            ctx.clearRect(0,0,canvas.width,canvas.height)
            ctx.imageSmoothingEnabled=false
            // Project the top, right and front of each cuboid from the Minecraft skin atlas.
            function face(u,v,w,h,x,y,a,b,c,d,shade,mirror=false){
                ctx.setTransform(a*scale,b*scale,c*scale,d*scale,(x+18)*scale,(y+18)*scale)
                if(mirror){ctx.translate(w,0);ctx.scale(-1,1)}
                ctx.drawImage(img,u,v,w,h,0,0,w,h)
                if(shade){ctx.fillStyle='rgba(4,8,27,'+shade+')';ctx.fillRect(0,0,w,h)}
            }
            function box(u,v,w,h,d,x,y,z,outer,mirror){
                const left=x*.91+z*.43,top=y-x*.135+z*.27
                const layers=outer?[ [u,v],outer ]:[[u,v]]
                for(const [i,j] of layers)face(i+d,j,w,d,left,top,.91,-.135,.43,.27,0,mirror)
                for(const [i,j] of layers)face(i,j+d,d,h,left,top,.43,.27,0,1,j===v?.23:0,mirror)
                for(const [i,j] of layers)face(i+d,j+d,w,h,left+d*.43,top+d*.27,.91,-.135,0,1,0,mirror)
            }
            const modern=img.height===64,arm=modern&&slim?3:4
            box(modern?16:0,modern?48:16,4,12,4,0,4,-2,modern&&[0,48],!modern)
            box(0,16,4,12,4,-4,4,-2,modern&&[0,32])
            box(modern?32:40,modern?48:16,arm,12,4,4,-8,-2,modern&&[48,48],!modern)
            box(16,16,8,12,4,-4,-8,-2,modern&&[16,32])
            box(40,16,arm,12,4,-4-arm,-8,-2,modern&&[40,32])
            box(0,0,8,8,8,-4,-16,-4,[32,0])
        }
    }
    let current
    return skin=>{
        if(current===(skin?.url||''))return
        current=skin?.url||''
        draw(guest)
        if(!current)return
        const img=new Image()
        img.referrerPolicy='no-referrer'
        img.onload=()=>{
            if(img.src===current&&img.width===64&&(img.height===64||img.height===32))draw(img,skin.variant==='SLIM')
        }
        img.src=current
    }
})()
