'use strict'
// An original, deterministic night scene. Draw once at high resolution.
{
    const canvas=document.getElementById('night')
    const ctx=canvas.getContext('2d')
    canvas.width=2240
    canvas.height=1060
    ctx.scale(2,2)
    const tau=Math.PI*2
    let seed=4318
    function rand() {seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296}
    function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
    function orb(x,y,r,c){ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fillStyle=c;ctx.fill()}
    function glow(x,y,r,c) {
        const g=ctx.createRadialGradient(x,y,0,x,y,r)
        g.addColorStop(0,c); g.addColorStop(1,c.substring(0,7)+'00')
        orb(x,y,r,g)
    }
    function path(d,c,stroke,w=1){
        const p=new Path2D(d)
        if(c){ctx.fillStyle=c;ctx.fill(p)}
        if(stroke){ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke(p)}
    }
    function linear(end,colors) {
        const g=ctx.createLinearGradient(0,0,0,end)
        for (const [k,c] of colors) g.addColorStop(k,c)
        return g
    }
    rect(0,0,1120,530,linear(530,[[0,'#060e27'],[.32,'#243d79'],[.61,'#6c70b1'],[.77,'#f2998c'],[1,'#253655']]))
    glow(832,264,324,'#ed94af77')
    glow(566,176,249,'#6288fc41')
    // Fine ribbons of high cloud, lit from below.
    for(let i=0;i<62;i++){
        const x=rand()*1160,y=87+rand()*270,w=30+rand()*170
        ctx.save();ctx.translate(x,y);ctx.rotate(-.13);ctx.scale(1,.013+rand()*.06)
        glow(0,0,w,y>230?'#ffd9b425':'#acbdff12')
        ctx.restore()
    }
    for(let i=0;i<1350;i++) {
        const x=rand()*1120,y=rand()*335,r=.14+Math.pow(rand(),6)*.94
        ctx.globalAlpha=(.35+rand()*.64)*(1-Math.pow(y/335,2))
        if(i%36===0) {
            glow(x,y,8,'#bddaff77')
            path('M'+x+' '+(y-4)+'l.62 3.4 2.8 .6-2.8 .6-.62 3.4-.62-3.4-2.8-.6 2.8-.6Z','#fbf5eb')
        } else orb(x,y,r,i%4===0?'#ffe8bd':'#d9edff')
    }
    ctx.globalAlpha=1
    for(const [x,y,w] of [[520,116,104],[983,141,61],[389,162,28]]) {
        const trail=ctx.createLinearGradient(x,y,x+w,y-w*.38)
        trail.addColorStop(0,'#fffdfa');trail.addColorStop(1,'#d7e8ff00')
        path('M'+x+' '+y+'l'+w+' '+(-w*.38)+' -1 -2Z',trail)
        glow(x,y,5,'#e4f4ff88')
    }
    const mx=846,my=199,r=99
    glow(mx,my,215,'#fac69688');glow(mx,my,133,'#ffe6a68a')
    orb(mx,my,r,linear(303,[[0,'#fffef6'],[.6,'#fff3ce'],[1,'#ffc38d']]))
    ctx.save();ctx.beginPath();ctx.arc(mx,my,r,0,tau);ctx.clip()
    for(let i=0;i<130;i++) {
        const x=mx+Math.cos(i*2.7)*(35+rand()*76),y=my-96+rand()*190
        glow(x,y,rand()*25,'#e18e5b26')
    }
    for(let i=0;i<6500;i++) rect(mx-r+rand()*2*r,my-r+rand()*2*r,rand()*2,1,'#ffba7120')
    ctx.restore()
    for(let j=0;j<6;j++) {
        const x=612+rand()*435,y=237+j*16
        path('M'+x+' '+y+'q31 -4 57 -5q18 -10 47 -6 q41 -12 67 -3 l70 5 -51 2 -180 8Z','#ffd1b73d')
    }
    // Mountain ranges with fractured, moonlit faces.
    function range(pts,color,light,rough) {
        const heights=[]
        function split(x,a,y,b,scale) {
            if(y-x<=2) { heights.push([x,a]);return }
            const m=(x+y)/2,k=(a+b)/2+(rand()-.5)*scale
            split(x,a,m,k,scale*.59); split(m,k,y,b,scale*.59)
        }
        for(let i=1;i<pts.length;i++) split(...pts[i-1],...pts[i],rough)
        heights.push(pts.at(-1))
        path('M0 540L'+heights.map(a=>a.join(' ')).join('L')+'L1120 540Z',color)
        for(let i=1;i<heights.length;i++) {
            const [x,y]=heights[i], [prev,a]=heights[i-1]
            if ((x<mx?1:-1)*(y-a)>0 && rand()<.94) {
                const h=rand()*28+2
                path('M'+prev+' '+a+'L'+x+' '+y+'l'+(x>mx?-h:h)*.45+' '+h+'Z',light)
            }
        }
    }
    range([[0,296],[180,322],[341,234],[490,331],[597,269],[708,342],[756,313],[790,337],[923,264],[952,287],[1008,236],[1120,314]],'#63659c','#f8acc038',31)
    range([[0,292],[170,230],[320,365],[410,276],[524,354],[650,315],[781,379],[861,338],[921,352],[1049,254],[1120,270]],'#414e86','#c795c436',28)
    range([[0,255],[160,312],[312,264],[456,364],[579,334],[684,385],[801,397],[922,370],[1006,324],[1120,277]],'#303c70','#987bae4a',28)
    glow(762,420,164,'#ffbc8957')
    rect(0,410,1120,130,linear(520,[[0,'#626f9e'],[.86,'#394873'],[1,'#0f1932']]))
    for(let i=0;i<1000;i++){
        const x=800+(rand()-.5)*rand()*700
        rect(x,410+rand()*91,rand()*19,rand()*1.4,'#ffc39c2b')
    }
    for(let i=0;i<249;i++) {
        const x=356+rand()*724, y=409-Math.abs(x-765)*.112+rand()*12
        const w=5+rand()*12,h=5+rand()*13
        rect(x,y-h,w,h+5,'#243258')
        if (i%3===1) path('M'+x+' '+(y-h)+'l'+w*.6+' -4 '+w*.4+' 4Z','#243258')
        for(let k=0;k<4;k++) if(rand()<.54) {
            const a=x+rand()*w,b=y-rand()*h
            rect(a,b,rand()*1.7+1,1.35,'#ffc580')
            glow(a,b,6,'#ffad5552')
        }
    }
    function tree(x,y,h,c) {
        ctx.save();ctx.translate(x,y);ctx.scale(h/100,h/100)
        rect(-1.4,-100,2.8,100,c)
        for(let k=0;k<9;k++){
            const w=4+k*2.05, v=-100+k*8.3
            path('M0 '+v+'l'+w+' 22 -4 -2 4 6 -'+(w+1)+' -6 -'+w+' 6 3 -7 -4 3Z',c)
        }
        ctx.restore()
    }
    function forest(ybase,shift,span,c,h) {
        const y=x=>ybase-Math.pow(Math.abs(x-shift)/span,1.5)*96+Math.sin(x/58)*7+Math.cos(x/46)*3
        for(let x=0;x<1124;x+=3) {
            rect(x,y(x),4,500,c)
            if (rand()<.8) tree(x,y(x)+6,(rand()*.83+.17)*h,c)
        }
    }
    forest(462,781,390,'#182549',29)
    forest(503,763,340,'#0c1732',54)
    forest(555,689,327,'#070f22',64)
    for(const [x,y,h] of [[1103,452,223],[1045,491,159],[991,502,111],[163,411,164],[371,482,121],[455,498,90],[514,516,79]]) tree(x,y,h,'#080f22')
    // Supply drops on individual canopies.
    function drop(x,y,q,angle){
        ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(q,q)
        path('M-28 0C-27 -33 25 -33 28 0 Q21 -6 14 0 Q7 -6 0 0 Q-7 -6 -14 0 Q-21 -6 -28 0','#112043')
        path('M-14 -1Q-13 -24 0 -24Q-9 -20 -7 -3ZM3 -24Q14 -19 14 -1L9 -3Q9 -18 3 -24','#3d4a75')
        for(const n of [-28,-14,0,14,28]) path('M'+n+' 0L'+(n*.15)+' 34',null,'#151e3b',.95)
        rect(-6,32,12,10,'#0c1731');rect(-6,32,12,2,'#b5715e');rect(0,32,1,10,'#f1b074')
        ctx.restore()
    }
    drop(548,235,.75,.17);drop(606,293,.48,-.15);drop(509,302,.36,.16)
    // Original four-engine transport aircraft.
    ctx.save();ctx.translate(773,193);ctx.rotate(-.17);ctx.scale(1.15,1.15)
    const metal='#0a142b'
    path('M-105 -2L-156 -22L-167 -20L-141 -2L-160 10L-148 12L-104 6Z',metal)
    path('M-46 -6L-117 -72L-103 -74L22 -13L41 -4Z',metal)
    for (const [x,y] of [[-62,-43],[-30,-27]]) {
        path('M'+x+' '+y+'l21 0 5 2 0 6 -25 0 -4 -3Z',metal)
        rect(x+24,y-6,1.4,23,metal)
    }
    path('M-147 -5L-167 -50L-150 -51L-113 -9L-51 -8L51 -12Q84 -13 100 -5L110 0Q122 4 125 12Q119 20 77 19L-49 15L-119 4L-146 2Z',metal)
    path('M-107 4L-53 12L105 16L115 13L96 19L-51 16Z','#b17667')
    path('M-35 0L-125 72L-103 71L40 8L47 -1Z','#111f3c')
    path('M-111 68L29 6L-13 9L-110 67Z','#263356')
    for (const [x,y] of [[-70,38],[-25,19]]) {
        path('M'+x+' '+y+'l31 -1 6 4 -1 9 -28 0 -9 -7Z',metal)
        rect(x+37,y-14,1.5,41,metal)
        rect(x+35,y+3,7,3,metal)
        glow(x+36,y+6,18,'#10193558')
    }
    path('M84 -7L94 -6L102 -2L90 -2ZM81 -7L85 -2L78 -2L76 -7Z','#f0bf87')
    for(let j=0;j<8;j++) rect(25+j*6,1,2.9,2.6,'#cc9b6a')
    glow(-160,-50,8,'#fa4747ed');orb(-160,-50,1.4,'#ff7864')
    glow(-118,70,11,'#ffc166dd');orb(-118,70,1.3,'#ffffff')
    ctx.restore()
    const shade=ctx.createLinearGradient(0,0,790,0)
    shade.addColorStop(0,'#060d21ee');shade.addColorStop(.38,'#08132bba');shade.addColorStop(.75,'#0c122807');shade.addColorStop(1,'#080e2000')
    rect(0,0,1120,530,shade)
    rect(0,0,1120,530,linear(530,[[0,'#050a1b65'],[.22,'#080c1800'],[.76,'#080c1800'],[1,'#080f1ef0']]))
}
