/* Wordside's one-second star-pulled velvet transition. No runtime dependencies. */
const cloth=new Image(),starArt=new Image();
cloth.src=new URL("../assets/auth-curtain.webp",import.meta.url).href;
starArt.src=new URL("../assets/auth-star.webp",import.meta.url).href;
const preloaded=Promise.all([cloth.decode?.().catch(()=>{}),starArt.decode?.().catch(()=>{})]);
const smooth=t=>t*t*(3-2*t);
const DURATION=1000;
function canvasSize(canvas){
  const r=canvas.parentElement.getBoundingClientRect();
  const dpr=Math.min(devicePixelRatio||1,1.25);
  canvas.width=Math.max(1,Math.round(r.width*dpr));canvas.height=Math.max(1,Math.round(r.height*dpr));
  return {w:r.width,h:r.height,dpr};
}
/* Material is pinned at the upper and lower hems while a star grabs its middle.
   A deformable mesh (not a sliding rectangle) distributes the pull through the artwork. */
const SWAP=.58;
function clothPoint(w,h,t,u,v){
  const margin=Math.max(72,w*.095), textileW=w+2*margin, overscan=14;
  const phase=t<SWAP?.5*smooth(t/SWAP):.5+.5*smooth((t-SWAP)/(1-SWAP));
  const left=w+margin-(2*w+4*margin)*phase;
  const grabV=.49+.035*Math.sin(t*7), grabY=grabV*h;
  const dist=(v-grabV)/.235;
  const first=t<SWAP?Math.sin(Math.PI*t/SWAP):0;
  const tail=t>SWAP?Math.sin(Math.PI*(t-SWAP)/(1-SWAP)):0;
  const tension=Math.min(w*.22,195)*Math.pow(Math.max(0,first),.72);
  const near=Math.exp(-dist*dist),edgeFade=Math.exp(-u*4.0),tailFade=Math.exp(-(1-u)*4.0);
  // A single grip advances first; the top and bottom retain their inertia.
  const lag=tension*(1-near*.98)*edgeFade;
  const pointed=tension*.20*near*edgeFade;
  const motion=Math.sin(Math.PI*t);
  const edgeRelax=t<SWAP?1:Math.sin(Math.PI*u);
  const folds=motion*edgeRelax*(9*Math.sin(v*14+u*8-t*16)+7*Math.sin(u*19-v*7+t*11));
  const x=left+u*textileW+lag-pointed+folds;
  const y0=v*(h+overscan*2)-overscan;
  const bunch=(grabY-y0)*Math.sin(Math.PI*v)*(.37*first*edgeFade+.08*tail*tailFade*Math.sin(Math.PI*u));
  const flutter=motion*5*Math.sin(u*15+v*11-t*18)*Math.sin(Math.PI*v)*edgeRelax;
  return {x,y:y0+bunch+flutter};
}
function meshTriangle(ctx,texture,sx,sy,sw,sh,a,b,c,flip){
  // Affine-map each painted fabric cell to two triangles; mapping permits both shear and bunching.
  ctx.save();
  if(!flip){
    ctx.transform(b.x-a.x,b.y-a.y,c.x-b.x,c.y-b.y,a.x,a.y);
    ctx.beginPath();ctx.moveTo(-.015,-.015);ctx.lineTo(1.015,-.015);ctx.lineTo(1.015,1.025);ctx.closePath();
  }else{
    ctx.transform(b.x-c.x,b.y-c.y,c.x-a.x,c.y-a.y,a.x,a.y);
    ctx.beginPath();ctx.moveTo(-.015,-.015);ctx.lineTo(1.025,1.015);ctx.lineTo(-.015,1.015);ctx.closePath();
  }
  ctx.clip();
  ctx.drawImage(texture,sx,sy,sw,sh,-.006,-.006,1.012,1.012);
  ctx.restore();
}
function drawCurtain(ctx,box,t,direction){
  const {w,h,dpr}=box;
  const rows=w<580?18:24,cols=w<580?10:14;
  const point=(u,v)=>clothPoint(w,h,t,u,v);
  const grid=Array.from({length:rows+1},(_,j)=>Array.from({length:cols+1},(_,i)=>point(i/cols,j/rows)));
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.save();
  if(direction<0){ctx.translate(w,0);ctx.scale(-1,1)}
  const outlines=grid.map(row=>row[0]);
  const far=grid.map(row=>row[cols]);
  ctx.save();
  ctx.beginPath();ctx.moveTo(outlines[0].x,outlines[0].y);
  for(let j=1;j<=rows;j++)ctx.lineTo(outlines[j].x,outlines[j].y);
  for(let j=rows;j>=0;j--)ctx.lineTo(far[j].x,far[j].y);
  ctx.closePath();ctx.clip();
  if(cloth.complete&&cloth.naturalWidth){
    // Underpaint prevents transparent hairline seams at the triangle borders.
    const minX=Math.min(...outlines.map(q=>q.x)),maxX=Math.max(...far.map(q=>q.x));
    ctx.drawImage(cloth,minX,-14,maxX-minX,h+28);
    const sw=cloth.naturalWidth/cols,sh=cloth.naturalHeight/rows;
    for(let j=0;j<rows;j++){
      for(let i=0;i<cols;i++){
        const a=grid[j][i],b=grid[j][i+1],c=grid[j+1][i+1],d=grid[j+1][i];
        if(Math.max(a.x,b.x,c.x,d.x)<-3||Math.min(a.x,b.x,c.x,d.x)>w+3)continue;
        meshTriangle(ctx,cloth,i*sw,j*sh,sw,sh,a,b,c,false);
        meshTriangle(ctx,cloth,i*sw,j*sh,sw,sh,a,c,d,true);
      }
    }
  }else{ctx.fillStyle='#744583';ctx.fillRect(0,0,w,h)}
  ctx.restore();
  const grabV=.49+.035*Math.sin(t*7),held=point(0,grabV);
  const starX=held.x-27,starY=held.y-1.5*Math.sin(t*18);
  // A moving warm highlight follows the point of tension on the fabric.
  ctx.save();ctx.globalCompositeOperation='source-atop';
  const glow=ctx.createRadialGradient(held.x+5,held.y,2,held.x+5,held.y,Math.min(240,w*.6));
  glow.addColorStop(0,'rgba(255,220,151,.28)');glow.addColorStop(.45,'rgba(225,185,255,.09)');glow.addColorStop(1,'rgba(225,185,255,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);ctx.restore();
  if(starX>-120&&starX<w+120){
    // The star is visually fixed to the exact moving hem point, rather than simply floating over it.
    ctx.save();ctx.strokeStyle='#ffd983';ctx.lineWidth=2.6;ctx.shadowColor='#fbc275';ctx.shadowBlur=8;
    ctx.beginPath();ctx.moveTo(starX+12,starY);ctx.quadraticCurveTo(starX+22,held.y-5*Math.sin(t*15),held.x,held.y);ctx.stroke();
    ctx.beginPath();ctx.fillStyle='#ffdb89';ctx.arc(held.x,held.y,3.1,0,Math.PI*2);ctx.fill();ctx.restore();
    for(let i=0;i<24;i++){
      const q=i/24,px=starX+10+q*142,py=starY+Math.sin(i*1.82+t*13)*(4+30*q);
      ctx.globalAlpha=(1-q)*(.2+.7*Math.pow(Math.sin(i*2.2+t*28),2));
      ctx.fillStyle=i%4===0?'#fff8dd':'#fbcf7b';
      ctx.beginPath();ctx.arc(px,py,1.1+2*(1-q),0,Math.PI*2);ctx.fill();
    }ctx.globalAlpha=1;
    const size=w<580?66:86;
    ctx.save();ctx.translate(starX,starY);ctx.rotate(-.16+.20*Math.sin(t*14));
    ctx.shadowColor='#ffd785';ctx.shadowBlur=16;
    if(starArt.complete&&starArt.naturalWidth)ctx.drawImage(starArt,-size/2,-size/2,size,size);
    else{ctx.font=size+'px Georgia';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffdf89';ctx.fillText('✦',0,0)}
    ctx.restore();
  }
  ctx.restore();
}

/** Retain the same canvas through the mode swap. Both forms are inert until the fabric exits. */
export async function playCurtain({canvas,direction,midpoint,active}){
  if(!canvas||!active())return false;
  // The assets normally finish decoding long before a person switches tabs.
  // Avoid an indefinite wait on a slow network; an immediate mode change is safer.
  await Promise.race([preloaded,new Promise(r=>setTimeout(r,200))]);
  if(!active()||!cloth.naturalWidth||!starArt.naturalWidth)return false;
  const ctx=canvas.getContext("2d");
  if(!ctx)return false;
  let box=canvasSize(canvas),switched=false,start=null;
  canvas.classList.add("running");
  try{
    await new Promise((resolve,reject)=>{
      function frame(now){
        try{
          if(!active()){resolve();return}
          if(start===null)start=now;
          const t=Math.min(1,(now-start)/DURATION);
          if(t>=SWAP&&!switched){
            drawCurtain(ctx,box,SWAP,direction);
            midpoint();
            switched=true;
            box=canvasSize(canvas);
          }
          drawCurtain(ctx,box,t,direction);
          if(t<1&&active())requestAnimationFrame(frame);else resolve();
        }catch(error){reject(error)}
      }
      requestAnimationFrame(frame);
    });
    return switched;
  }finally{
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    canvas.classList.remove("running");
  }
}
