const period = 7.2;
const tau = Math.PI * 2;
const radians = Math.PI / 180;
const grainByContext = new WeakMap();

function paperGrain(ctx) {
  if (grainByContext.has(ctx)) return grainByContext.get(ctx);
  const side = 144;
  let tile;
  if (typeof OffscreenCanvas === 'function') tile = new OffscreenCanvas(side, side);
  else if (typeof document !== 'undefined') tile = document.createElement('canvas');
  else tile = new ctx.canvas.constructor(side, side);
  tile.width = tile.height = side;
  const g = tile.getContext('2d');
  const pixels = g.createImageData(side, side);
  let seed = 319;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < pixels.data.length; i += 4) {
    const light = random() < .51;
    pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = light ? 255 : 12;
    pixels.data[i+3] = Math.round(random() * (light ? 25 : 19));
  }
  g.putImageData(pixels, 0, 0);
  for (let i = 0; i < 130; i++) {
    const x = random()*side, y = random()*side;
    g.strokeStyle = i%3 ? 'rgba(255,246,237,.13)' : 'rgba(65,24,32,.10)';
    g.lineWidth = .36 + random()*.33;
    g.beginPath();
    g.moveTo(x,y);
    g.lineTo(x + 1 + random()*2.2, y + (random()-.5)*2);
    g.stroke();
  }
  const result = ctx.createPattern(tile,'repeat');
  grainByContext.set(ctx,result);
  return result;
}

// Fold vertices are shared. The two wing roots form a deep keel beneath the point.
const tip = [315,0,1], keelTail = [-212,0,-63];
const faces = [];
for (const side of [-1,1]) {
  const root = [-113,side*8,6];
  const ridge = [-150,side*62,20];
  const hem = [-196,side*150,26];
  const corner = [-208,side*178,31];
  const lip = [-210,side*176,28.3];
  const front = side === 1;
  const panel = (outer,inner,colors) => faces.push({points:[tip,outer,inner], colors});
  panel(keelTail,root, front ? ['#7a152b','#b22b40','#63162b'] : ['#e1bfc0','#f2dbce','#ba6773']);
  panel(root,ridge, front ? ['#a81e36','#d9374a','#b92740'] : ['#fb7777','#ed5260','#c83c4c']);
  panel(ridge,hem, front ? ['#e34050','#ed5b61','#ce344c'] : ['#f47679','#f56669','#e94455']);
  panel(hem,corner, front ? ['#f56e72','#f17272','#df4658'] : ['#ff8985','#fd8281','#ec5963']);
  panel(corner,lip, ['#e9b7b1','#ffe4d9','#ecb8b1']);
}

export function draw(ctx, seconds, width, height, pointerX=0, pointerY=0) {
  const phase = tau * seconds / period;
  const bank = (-5 + 19*Math.sin(phase+.37) + pointerY*9)*radians;
  const pitch = (6 + 5*Math.sin(phase*2+.4) - pointerY*2)*radians;
  const yaw = (3 + 8*Math.cos(phase-.28) + pointerX*8)*radians;
  const cb=Math.cos(bank), sb=Math.sin(bank), cp=Math.cos(pitch), sp=Math.sin(pitch);
  const cy=Math.cos(yaw), sy=Math.sin(yaw);
  const az=32*radians, el=38*radians;
  const ca=Math.cos(az), sa=Math.sin(az), ce=Math.cos(el), se=Math.sin(el);
  const tilt=-7*radians, ct=Math.cos(tilt), st=Math.sin(tilt);
  const centerX=418+43*Math.sin(phase-.52);
  const centerY=336-25*Math.sin(phase-.52)-12*Math.sin(2*phase+.15);
  function project([x,y,z]) {
    const across=cb*y-sb*z, lifted=sb*y+cb*z;
    const forward=cp*x-sp*lifted, up=sp*x+cp*lifted;
    const east=cy*forward-sy*across, north=sy*forward+cy*across;
    const horizontal=-sa*east+ca*north;
    const side=ca*east+sa*north;
    const screenY=se*horizontal-ce*up, depth=ce*horizontal+se*up;
    const scale=1.23*1550/(1550-depth);
    return {x:centerX+(ct*side-st*screenY)*scale, y:centerY+(st*side+ct*screenY)*scale, depth};
  }
  function triangle(p) {
    ctx.beginPath();
    ctx.moveTo(p[0].x,p[0].y);
    ctx.lineTo(p[1].x,p[1].y);
    ctx.lineTo(p[2].x,p[2].y);
    ctx.closePath();
  }
  ctx.save();
  ctx.clearRect(0,0,width,height);
  const scale=Math.min(width/800,height/680);
  ctx.translate((width-800*scale)/2,(height-680*scale)/2);
  ctx.scale(scale,scale);

  const shadowX=centerX-13, shadowY=552+8*Math.sin(phase+.4);
  ctx.save();
  ctx.translate(shadowX,shadowY);
  ctx.scale(1,.108);
  const shadow=ctx.createRadialGradient(0,0,0,0,0,225);
  shadow.addColorStop(0,'rgba(4,2,5,.43)');
  shadow.addColorStop(.56,'rgba(4,2,5,.19)');
  shadow.addColorStop(1,'rgba(4,2,5,0)');
  ctx.fillStyle=shadow;
  ctx.fillRect(-225,-225,450,450);
  ctx.restore();

  const visible=faces.map(face=>{
    const projected=face.points.map(project);
    return {face,projected,depth:projected.reduce((total,p)=>total+p.depth,0)/3};
  }).sort((a,b)=>a.depth-b.depth);
  const grain=paperGrain(ctx);
  ctx.lineCap='round';
  for (const {face,projected:p} of visible) {
    const [point,outer,inner]=p;
    const light=ctx.createLinearGradient(point.x,point.y,outer.x,outer.y);
    light.addColorStop(0,face.colors[0]);
    light.addColorStop(.60+.07*Math.sin(phase),face.colors[1]);
    light.addColorStop(1,face.colors[2]);
    triangle(p);
    ctx.fillStyle=light;
    ctx.fill();
    // Cover antialiasing seams where two panels meet along the same fold.
    ctx.strokeStyle=light;
    ctx.lineWidth=.64;
    ctx.lineJoin='round';
    ctx.stroke();

    // Register the fibres to the sheet so they bank along with it.
    ctx.save();
    triangle(p);
    ctx.clip();
    ctx.transform((outer.x-point.x)/510,(outer.y-point.y)/510,
                  (inner.x-outer.x)/130,(inner.y-outer.y)/130,point.x,point.y);
    ctx.fillStyle=grain;
    ctx.fillRect(-1,-1,513,134);
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(outer.x,outer.y);
    ctx.lineTo(inner.x,inner.y);
    ctx.lineWidth=.85;
    ctx.strokeStyle='rgba(255,221,204,.62)';
    ctx.stroke();
  }
  ctx.restore();
}
