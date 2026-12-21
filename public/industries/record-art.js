// Original procedural record illustrations. These are conceptual diagrams, not live records.
// Each composition is deliberately drawn to communicate a different industry rather than reuse
// a generic AI animation. All meaningful copy remains in the surrounding HTML.
const canvas=document.querySelector('.record-art');
if(canvas){
 const ctx=canvas.getContext('2d');
 if(ctx){
 const W=700,H=345,C={bg:'#151a15',grid:'#283128',dim:'#455044',line:'#76856f',ink:'#cbd1bc',accent:'#ff6b3c',pale:'#e4e4d8',shade:'#242d23'};
 const path=(points,color=C.line,width=1,close=false,fill=null)=>{ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(close)ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()};
 const rect=(x,y,w,h,stroke=C.line,fill=null,width=1)=>{if(fill){ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)}ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.strokeRect(x,y,w,h)};
 const circle=(x,y,r,stroke=C.line,fill=null,width=1)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill()}ctx.lineWidth=width;ctx.strokeStyle=stroke;ctx.stroke()};
 const line=(x1,y1,x2,y2,color=C.line,width=1)=>path([[x1,y1],[x2,y2]],color,width);
 const dot=(x,y,r=2,color=C.accent)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()};
 function field(x,y,w,h,color=C.line){
  rect(x,y,w,h,C.dim,null);line(x,y+h/2,x+w*.3,y+h/2,color,2);line(x+w*.38,y+h/2,x+w*.88,y+h/2,C.line,2);
 }
 function table(x,y,w,h,rows=6,active=2){
  rect(x,y,w,h,C.ink,C.bg,1.15);let rh=h/(rows+1);
  ctx.fillStyle='#293326';ctx.fillRect(x+1,y+1,w-2,rh-1);
  for(let i=1;i<=rows;i++){
   let yy=y+rh*i;line(x,yy,x+w,yy,C.dim);
   if(i===active){ctx.fillStyle='#543225';ctx.fillRect(x+1,yy+1,w-2,rh-2);line(x,yy,x,yy+rh,C.accent,3)}
   for(let j=0;j<3;j++){
    let xx=x+12+j*w/3;line(xx,yy+rh*.5,xx+w*(.10+(i+j)%3*.025),yy+rh*.5,i===active?C.accent:C.line,2)
   }
  }
  for(let j=1;j<3;j++)line(x+w*j/3,y,x+w*j/3,y+h,C.dim);
  for(let j=0;j<3;j++)line(x+12+j*w/3,y+rh*.5,x+12+j*w/3+w*.11,y+rh*.5,C.ink,2);
 }
 function doc(x,y,w,h,active=false){
  let fold=20;path([[x,y],[x+w-fold,y],[x+w,y+fold],[x+w,y+h],[x,y+h]],active?C.accent:C.line,active?1.7:1,true,C.shade);
  path([[x+w-fold,y],[x+w-fold,y+fold],[x+w,y+fold]],active?C.accent:C.line);
  rect(x+15,y+17,19,18,active?C.accent:C.ink,null);line(x+44,y+21,x+w-30,y+21,C.ink,2);line(x+44,y+29,x+w-46,y+29,C.line,1.5);
  for(let i=0;i<7;i++){let yy=y+49+i*13;line(x+15,yy,x+w-17-((i*13)%28),yy,active&&i===3?C.accent:C.line, i===3?2:1.5)}
 }
 function government(){
  // Offset document sheets, source-line junctions, and an ordered record grid.
  doc(83,78,155,191);doc(105,63,155,191);doc(128,48,155,191,true);
  const fromX=283,fromY=136,toX=401,toY=153;
  path([[fromX,fromY],[325,fromY],[325,toY],[toX,toY]],C.accent,1.8);
  for(const [y,to] of [[186,203],[211,235]]){path([[283,y],[343,y],[343,to],[401,to]],C.line,1.1);dot(343,to,2,C.line)}
  dot(fromX,fromY,3);dot(325,toY,3);dot(toX,toY,3);
  table(401,81,225,183,6,2);
  line(128,272,283,272,C.dim);line(401,280,626,280,C.dim);
  for(const x of [128,283,401,626])line(x,269,x,285,C.line);
 }
 function energy(){
  // Abstract public well records presented as a geological cross-section and record grid.
  const terrain=[[46,137],[95,125],[154,136],[212,106],[270,111],[326,96],[378,112],[430,103],[470,114]];
  path(terrain,C.ink,1.5);
  for(let j=0;j<6;j++){const pts=terrain.map(([x,y],i)=>[x,y+20+j*27+Math.sin(i*.9+j*.75)*13]);path(pts,j===2?C.accent:C.dim,j===2?1.5:1)}
  const wells=[[147,137,213],[264,111,264],[382,112,235]];
  wells.forEach(([x,y,bottom],i)=>{let col=i===1?C.accent:C.line;line(x,y,x,bottom,col,i===1?2.2:1.5);path([[x-18,y],[x,y-54],[x+18,y]],col,1.6);line(x-12,y-18,x+12,y-18,col);line(x-7,y-35,x+7,y-35,col);circle(x,bottom,4,col,C.bg);if(i===1){path([[x,bottom],[x+34,bottom+17],[x+132,bottom+17]],col,2);dot(x+132,bottom+17,3)}});
  path([[396,281],[473,281],[473,175],[502,175]],C.accent,1.5);table(502,84,155,164,5,3);
  for(let x of [46,470])line(x,119,x,295,C.dim);
 }
 function construction(){
  // Axonometric building drawing with an emphasized structural bay.
  const origin=[211,214],iso=(x,y,z=0)=>[origin[0]+(x-y)*1.7,origin[1]+(x+y)*.48-z*2.1];
  const poly=(p,col,fill=null,width=1)=>path(p.map(v=>iso(...v)),col,width,true,fill);
  for(let i=0;i<=5;i++){path([iso(i*22,0),iso(i*22,98)],C.dim);path([iso(0,i*19.6),iso(110,i*19.6)],C.dim)}
  for(let z of [0,25,50,75]){
   poly([[10,10,z],[92,10,z],[92,72,z],[10,72,z]],C.line,z===75?'#263327':null,1.2);
   for(let x of [10,51,92])path([iso(x,10,z),iso(x,72,z)],C.dim);
   for(let y of [10,41,72])path([iso(10,y,z),iso(92,y,z)],C.dim);
  }
  for(let x of [10,51,92])for(let y of [10,41,72])path([iso(x,y,0),iso(x,y,75)],(x===92&&y===10)?C.accent:C.line,1.3);
  poly([[51,10,25],[92,10,25],[92,10,50],[51,10,50]],C.accent,'#4a2d23',1.8);
  const anchor=iso(92,10,37);path([anchor,[445,anchor[1]],[445,160],[480,160]],C.accent,1.6);dot(...anchor,3);
  table(480,75,174,193,6,3);
  path([iso(10,10,-7),iso(92,10,-7)],C.ink);path([iso(10,10,-10),iso(10,10,-4)],C.ink);path([iso(92,10,-10),iso(92,10,-4)],C.ink);
 }
 function realestate(){
  // Plan-view parcels and building footprints, with one illustrative parcel selected.
  const blocks=[[60,62,117,89],[188,62,113,89],[312,62,110,89],[60,162,117,115],[188,162,113,115],[312,162,110,115]];
  for(let [i,[x,y,w,h]] of blocks.entries()){
   rect(x,y,w,h,C.line,'#20281e');let selected=i===4;
   line(x+w/2,y,x+w/2,y+h,C.dim);line(x,y+h/2,x+w,y+h/2,C.dim);
   for(let j=0;j<4;j++){let bx=x+7+(j%2)*w/2,by=y+7+Math.floor(j/2)*h/2;
    let bw=w*.36,bh=h*.33;rect(bx,by,bw,bh,selected&&j===1?C.accent:C.line,selected&&j===1?'#5e3426':'#384338',selected&&j===1?1.6:1);
    for(let k=1;k<4;k++)line(bx+4,by+k*bh/4,bx+bw-4,by+k*bh/4,selected&&j===1?C.accent:C.dim,.7)
   }
  }
  rect(188,162,113,115,C.accent,null,2);
  line(44,156,432,156,C.ink,.85);line(182,48,182,291,C.ink,.85);line(307,48,307,291,C.ink,.85);
  path([[301,220],[448,220],[448,170],[479,170]],C.accent,1.6);dot(301,220,3);
  table(479,76,171,190,6,3);
 }
 function health(){
  // A public inspection record form and a row-level data representation.
  rect(90,54,232,230,C.ink,'#20291f',1.3);rect(104,69,203,35,C.dim,C.bg);
  rect(115,78,14,14,C.accent,null,1.4);path([[118,84],[121,88],[126,81]],C.accent,1.8);
  line(140,80,281,80,C.ink,2);line(140,90,242,90,C.line,1.7);
  for(let i=0;i<5;i++){let y=119+i*28;rect(111,y,17,17,i===2?C.accent:C.line,null,1.2);path([[115,y+8],[119,y+12],[125,y+4]],i===2?C.accent:C.ink,1.5);line(140,y+5,289-(i%3)*14,y+5,i===2?C.accent:C.line,2);line(140,y+13,238-(i%3)*9,y+13,C.dim,1.5)}
  path([[322,184],[373,184],[373,153],[398,153]],C.accent,1.8);dot(322,184,3);
  table(398,76,222,203,6,2);
 }
 function environment(){
  // An abstract monitoring geography with contour lines and observation points.
  ctx.save();ctx.beginPath();ctx.rect(49,54,392,233);ctx.clip();
  for(let k=0;k<15;k++){
   let pts=[];for(let i=0;i<=90;i++){let a=i/90*2*Math.PI;let rr=10+k*13+Math.sin(a*3+k*.25)*7+Math.cos(a*5)*3;pts.push([195+Math.cos(a)*rr*1.55,172+Math.sin(a)*rr*.92])}
   path(pts,k%4===0?C.line:C.dim,1,true);
  }
  let river=[];for(let i=0;i<=50;i++){let y=45+i*5.3;river.push([326+Math.sin(i*.16)*31+Math.cos(i*.07)*22,y])}
  path(river,C.bg,11);path(river,C.ink,1.4);
  ctx.restore();rect(49,54,392,233,C.line,null);
  let points=[[161,109],[240,204],[319,139],[382,241],[108,229]];
  points.forEach(([x,y],i)=>{circle(x,y,11,i===2?C.accent:C.line,C.bg);circle(x,y,5,i===2?C.accent:C.ink);dot(x,y,2,i===2?C.accent:C.ink)});
  path([[319,139],[465,139],[465,166],[492,166]],C.accent,1.6);table(492,81,157,187,6,3);
 }
 const diagrams={'government-public-records':government,'energy':energy,'construction':construction,'commercial-real-estate':realestate,'public-health-safety':health,'environment':environment};
 function draw(){
  const r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);if(!r.width||!r.height)return;
  canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  ctx.fillStyle=C.bg;ctx.fillRect(0,0,W,H);
  // Fine drafting grid with no faux metrics or decorative text.
  for(let x=20;x<W;x+=20)for(let y=42;y<H-12;y+=20)dot(x,y,.7,C.grid);
  line(20,42,W-20,42,C.dim,.7);line(20,H-19,W-20,H-19,C.dim,.7);
  for(const x of [20,W-20]){line(x,38,x,46,C.line);line(x,H-23,x,H-15,C.line)}
  (diagrams[canvas.dataset.art]||government)();
 }
 draw();if('ResizeObserver'in window)new ResizeObserver(draw).observe(canvas.parentElement);
 }
}
