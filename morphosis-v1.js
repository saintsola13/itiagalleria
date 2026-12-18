'use strict';
(() => {
/* MORPHOSIS v2: liquid touch-origin morph (itiagalleria.xyz).
   Liquid language from stsola.com REANIV_CORE analytic ripples (expanding wave front,
   sin-ring displacement, slope-based glossy specular). v2: swift ~660ms liquid wave
   blooming from the exact touch point, organic multi-frequency front, refraction of
   both artworks across the crest, trailing rings + specular sheen, mid-morph re-tap
   chains from the new point via a framebuffer snapshot, pointer tap/scroll guard,
   reduced-motion crossfade. */
const VS=`attribute vec2 a;varying vec2 p;void main(){p=vec2((a.x+1.)*.5,(1.-a.y)*.5);gl_Position=vec4(a,0.,1.);}`;
const FS=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 p;
uniform sampler2D A,B;
uniform vec2 fitA,fitB,origin,metric;
uniform float progress,phase,reach,flipA,snapA,swirl;
vec4 picture(sampler2D s,vec2 xy,vec2 fit) {
 vec2 v=(xy-.5)/fit+.5;vec2 k=step(vec2(0.),v)*(1.-step(vec2(1.),v));
 vec4 c=texture2D(s,clamp(v,0.,1.));vec3 ground=vec3(0.);
 return vec4(mix(ground,c.rgb,c.a*k.x*k.y),1.);
}
vec4 srcA(vec2 xy){
 if(snapA>.5){vec2 v=clamp(xy,0.,1.);if(flipA>.5)v.y=1.-v.y;return vec4(texture2D(A,v).rgb,1.);}
 return picture(A,xy,fitA);
}
float h(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 x){
 vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1)),f.x),f.y);
}
float fBm(vec2 x){
 return .58*noise(x)+.28*noise(x*2.06+6.)+.14*noise(x*4.13-7.);
}
void main(){
 if(progress<=0.){gl_FragColor=srcA(p);return;}
 if(progress>=1.){gl_FragColor=picture(B,p,fitB);return;}
 vec2 q=(p-origin)*metric;float d=length(q);
 vec2 n=q/max(d,.0001);vec2 tang=vec2(-n.y,n.x);
 // Swift ease-out front: leaves the finger immediately, reaches the far corner, settles.
 float e=1.-pow(1.-progress,2.3);
 float R=reach+.24;
 float front=R*e;
 // Organic multi-frequency liquid contour (small near the touch so it starts dead-on).
 float ang=atan(q.y,q.x);
 vec2 g1;float b1;
 float b2=fBm(q*5.2+vec2(-phase*.8,phase*.6)+3.1)-.5;
 // v2.1 subtle vortex motion of the organic rim: the contour twists slightly as the front expands.
 float swA=swirl*(.42*e+.10*sin(phase*2.2));
 float angS=ang+swA;
 vec2 qs=vec2(cos(swA*.6)*q.x-sin(swA*.6)*q.y,sin(swA*.6)*q.x+cos(swA*.6)*q.y);
 g1=vec2(cos(angS),sin(angS))*2.3+qs*1.4+vec2(phase*.55,-phase*.4);
 b1=fBm(g1)-.5;
 float lobe=sin(angS*3.+phase*1.3)*.5+sin(angS*5.-phase*.9+1.7)*.3;
 float near=smoothstep(0.,.10,d);
 float wob=(b1*.15+b2*.05+lobe*.035)*near;
 float rr=d-front+wob;
 // Soft liquid reveal edge.
 float width=.05+.02*progress;
 float m=1.-smoothstep(-width,width,rr);
 // Envelope dying as the wave settles, so the final frame is razor sharp.
 float settle=1.-smoothstep(.62,1.,progress);
 float bloom=smoothstep(0.,.06,progress);
 // Crest ring + trailing concentric ripples behind the front (REANIV analytic form).
 float crest=exp(-rr*rr*150.);
 float behind=smoothstep(.0,.05,front-d)*exp(-max(front-d,0.)*3.4);
 float ahead=exp(-max(d-front,0.)*9.);
 float ring=sin(rr*34.-phase*11.);
 float trail=sin((front-d)*30.-phase*8.)*.55*behind;
 float ripple=(ring*(crest*.9+ahead*.25)+trail)*settle*bloom;
 // Refraction: bend both artworks along the radial normal, slight tangential flow.
 float flow=(b1*.6+b2*.4)*crest*settle*bloom;
 vec2 disp=n*ripple*.034+tang*flow*.022;
 // v2.1 silky liquid swirl: gentle tangential curl around the exact touch origin,
 // concentrated on the active crest and its soft wake. Outgoing art curls into the wave,
 // incoming art uncurls out of it; settle envelope returns everything to zero twist.
 float wakeSoft=smoothstep(.0,.04,front-d)*exp(-max(front-d,0.)*2.2);
 float swirlBand=crest*.85+wakeSoft*.55+ahead*.30;
 float swirlEnv=swirlBand*settle*bloom*smoothstep(0.,.05,d);
 float curlOut=swirl*.24*swirlEnv;          // radians-equivalent tangential pull (scaled by radius below)
 float curlIn=-swirl*.17*swirlEnv;          // incoming uncurls in the opposite sense
 vec2 swirlA=tang*curlOut*min(d,.9);
 vec2 swirlB=tang*curlIn*min(d,.9);
 // Contact impulse: small droplet swell at the touch point, early only.
 float core=exp(-d*d*90.)*exp(-progress*7.)*sin(d*40.-phase*14.)*.010;
 disp+=n*core;
 vec2 aShift=(disp+swirlA)/metric;
 vec2 bShift=(disp*.8+swirlB)/metric;
 vec4 old=srcA(p+aShift);
 vec4 fresh=picture(B,p+bShift,fitB);
 vec3 col=mix(old.rgb,fresh.rgb,m);
 // Glossy specular sheen along the crest from the ripple slope.
 float slope=cos(rr*34.-phase*11.)*crest;
 vec3 N=normalize(vec3(-n*slope*1.6-tang*flow*2.,1.));
 vec3 L=normalize(vec3(-.45,-.55,.7));
 vec3 H=normalize(L+vec3(0.,0.,1.));
 float sp=max(pow(max(dot(N,H),0.),48.)-pow(H.z,48.),0.);
 float band=(crest*.85+behind*.25)*settle*bloom;
 col+=vec3(.88,.91,.96)*sp*band*.55;
 col+=vec3(.80,.84,.90)*crest*settle*bloom*.16;
 col+=vec3(.70,.74,.80)*abs(trail)*settle*bloom*.10;
 // Soft dark trough just ahead of the crest gives the liquid depth.
 col*=1.-.10*ahead*(1.-crest)*settle*bloom*smoothstep(-.02,.06,rr);
 gl_FragColor=vec4(col,1.);
}`;
const el=id=>document.getElementById('morph-'+id);
const room=el('room'), stage=el('stage'), canvas=el('paint');
let still=el('still');
const exit=el('exit'), open=el('open'), credit=el('credit'), note=el('note');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const logo={logo:true,img:'morphosis-logo.jpg'};
const DUR=660, FADE=220;
let gl,program,buffer,u, tried=false, lost=false;
let generation=0,raf=0,list=[],index=-1,current,next,pending,queued;
let after=null, afterPending=false;
let savedOverflow='',tier=0, slow=0;
let active=null; // running transition {origin,last,elapsed,p}
let fbos=[null,null], fboTexs=[null,null], fboW=0, fboH=0, fboOK=true, snapIdx=-1; // ping-pong snapshots
let fadeEl=null, fadeTimer=0, fading=false;
const clean=(v)=>typeof v==='string'?v.trim().slice(0,220):'';
function imageURL(value){
 if(typeof value!=='string'||!value)return '';
 try { const q=new URL(value,document.baseURI);
 return (q.protocol==='https:'||q.origin===location.origin)&&!q.username&&!q.password?q.href:''; }
 catch {return '';}
}
function load(url,cors=true){
 return new Promise((resolve,reject)=>{
  if(!url)return reject(Error('No image'));
  const img=new Image();
  if(cors&&new URL(url).origin!==location.origin)img.crossOrigin='anonymous';
  img.decoding='async'; img.referrerPolicy='no-referrer';
  const end=(ok)=>{clearTimeout(timer);img.onload=img.onerror=null;
   if(ok&&img.naturalWidth&&img.naturalHeight)resolve(img);else{img.removeAttribute('src');reject(Error('Image unavailable'));}};
  const timer=setTimeout(()=>end(false),9000);
  img.onload=()=>end(true);img.onerror=()=>end(false);img.src=url;
 });
}
async function read(entry){
 const urls=[...new Set([entry.logo?entry.img:pieceSrc(entry),entry.img].map(imageURL).filter(Boolean))];
 for(const url of urls){try{return {entry,url,img:await load(url),safe:true};}catch{}}
 for(const url of urls){if(new URL(url).origin===location.origin)continue;
  try{return {entry,url,img:await load(url,false),safe:false};}catch{}}
 throw Error('Artwork unavailable');
}
function init(){
 if(tried)return; tried=true;
 try{
  gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
  if(!gl)return;
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error('Shader compilation failed: '+log);}return s;}
  const a=shader(gl.VERTEX_SHADER,VS), b=shader(gl.FRAGMENT_SHADER,FS);
  program=gl.createProgram();gl.attachShader(program,a);gl.attachShader(program,b);gl.linkProgram(program);gl.deleteShader(a);gl.deleteShader(b);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Shader link failed');
  gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const at=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
  u=Object.fromEntries('A B fitA fitB origin metric progress phase reach flipA snapA swirl'.split(' ').map(k=>[k,gl.getUniformLocation(program,k)]));
  gl.uniform1i(u.A,0);gl.uniform1i(u.B,1);
 }catch(err){gl=null;try{console.warn('Morphosis WebGL unavailable',err&&err.message);}catch{}}
}
function texture(r){
 if(!gl||lost||!r||!r.safe)return false;
 if(r.tex)return true;
 const cap=Math.min(1800,gl.getParameter(gl.MAX_TEXTURE_SIZE));
 const ratio=Math.min(1,cap/Math.max(r.img.naturalWidth,r.img.naturalHeight));
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(r.img.naturalWidth*ratio));c.height=Math.max(1,Math.round(r.img.naturalHeight*ratio));
 const t=gl.createTexture();
 try{
  const ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(r.img,0,0,c.width,c.height);
  gl.bindTexture(gl.TEXTURE_2D,t);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);
  if(gl.getError()!==gl.NO_ERROR)throw Error('Texture rejected');
  r.tex=t;return true;
 }catch{gl.deleteTexture(t);return false;}
 finally{c.width=c.height=1;}
}
function dispose(r){if(r?.tex&&gl&&!lost&&!r.snap)gl.deleteTexture(r.tex);if(r)r.tex=null;}
function ensureFbo(w,h,i){
 if(!fboOK)return false;
 try{
  const resize=fboW!==w||fboH!==h;
  for(let j=0;j<2;j++){
   if(!fbos[j]){
    fboTexs[j]=gl.createTexture();fbos[j]=gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D,fboTexs[j]);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbos[j]);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,fboTexs[j],0);
    const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    if(!ok){fboOK=false;return false;}
   }else if(resize){
    gl.bindTexture(gl.TEXTURE_2D,fboTexs[j]);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   }
  }
  fboW=w;fboH=h;
  return true;
 }catch{fboOK=false;return false;}
}
function sizeCanvas(){
 const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight),m=Math.min(w,h);
 const scale=Math.min(devicePixelRatio||1,[1.55,1.10,.78][tier],Math.sqrt(1200000/(w*h)));
 const nw=Math.max(1,Math.round(w*scale)),nh=Math.max(1,Math.round(h*scale));
 if(canvas.width!==nw||canvas.height!==nh){canvas.width=nw;canvas.height=nh;}
 return {w,h,m,nw,nh};
}
let snapWritten=-1;
function paint(t,p,toFbo){
 const {w,h,m,nw,nh}=sizeCanvas();
 const snap=!!current.snap;
 const dst=snap?1-snapIdx:0;
 if(toFbo){if(!ensureFbo(nw,nh))return false;gl.bindFramebuffer(gl.FRAMEBUFFER,fbos[dst]);}
 const metric=[w/m,h/m],fit=r=>{const v=r.img.naturalWidth/r.img.naturalHeight*h/w;return v>=1?[1,1/v]:[v,1];};
 const vec=(k,v)=>gl.uniform2f(u[k],v[0],v[1]),fl=(k,v)=>gl.uniform1f(u[k],v);
 gl.viewport(0,0,nw,nh);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,current.tex);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,next.tex);
 vec('fitA',snap?[1,1]:fit(current));vec('fitB',fit(next));vec('origin',t.origin);vec('metric',metric);
 fl('reach',Math.hypot(Math.max(t.origin[0],1-t.origin[0])*metric[0],Math.max(t.origin[1],1-t.origin[1])*metric[1]));
 fl('progress',p);fl('phase',t.elapsed);fl('snapA',snap?1:0);
 fl('flipA',snap?1:0); // FBO rows are stored bottom-up; image uploads top-down
 fl('swirl',t.swirl||1);
 gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 if(toFbo){gl.bindFramebuffer(gl.FRAMEBUFFER,null);snapWritten=dst;}
 return true;
}
function show(){
 if(!current)return;
 if(still!==current.img){
  current.img.id=still.id;current.img.alt='';current.img.draggable=false;
  still.replaceWith(current.img);still=current.img;
 }
 let title=clean(current.entry.name)||'Artwork';
 const by=clean(current.entry.artist)||'I Think It’s Art';
 credit.textContent=current.entry.logo?'':title+' · '+by;
 stage.setAttribute('aria-label',(current.entry.logo?'ITIA logo':title)+'. Reveal the next artwork.');
}
async function prepare(){
 if(next||pending||!list.length)return;
 const session=generation;
 pending=true;
 for(let offset=1;offset<=list.length;offset++){
  const p=(index+offset)%list.length;if(p===index)continue;
  try{
   const r=await read(list[p]);
   if(session!==generation)return;
   next={...r,index:p};pending=false;note.textContent='';
   if(gl&&!lost&&!reduce.matches)texture(next);
   prepareAfter();
   if(queued&&!raf&&!fading){const c=queued;queued=null;advance(c);}
   return;
  }catch{if(session!==generation)return;}
 }
 if(session===generation){pending=false;queued=null;note.textContent=list.length===1&&index===0?'':'Artwork couldn’t load. Tap to retry.';}
}
// Preload the piece after "next" so a re-tap mid-morph has no network stall.
async function prepareAfter(){
 if(after||afterPending||!next||list.length<2)return;
 const session=generation, from=next.index;
 afterPending=true;
 for(let offset=1;offset<=list.length;offset++){
  const p=(from+offset)%list.length;if(p===from)continue;
  try{
   const r=await read(list[p]);
   if(session!==generation)return;
   afterPending=false;
   if(!next||next.index!==from){prepareAfter();return;}
   after={...r,index:p};
   if(gl&&!lost&&!reduce.matches)texture(after);
   if(queued&&raf){const c=queued;queued=null;chain(c);}
   return;
  }catch{if(session!==generation)return;}
 }
 if(session===generation)afterPending=false;
}
function stopFade(){
 if(fadeTimer){clearTimeout(fadeTimer);fadeTimer=0;}
 if(fadeEl){fadeEl.remove();fadeEl=null;}
 fading=false;
}
function commit(){
 if(!next)return;
 raf=0;active=null;stopFade();
 dispose(current);current=next;index=next.index;next=after;after=null;
 show();canvas.hidden=true;note.textContent='';
 if(next){if(gl&&!lost&&!reduce.matches)texture(next);prepareAfter();}else prepare();
 if(queued){const c=queued;queued=null;advance(c);}
}
// Crossfade fallback (reduced motion).
function crossfade(){
 const img=next.img.cloneNode(false);
 img.removeAttribute('id');img.alt='';img.draggable=false;img.setAttribute('aria-hidden','true');
 img.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;object-fit:contain;opacity:0;transition:opacity '+FADE+'ms ease-out';
 stage.appendChild(img);fadeEl=img;fading=true;
 void img.offsetWidth;img.style.opacity='1';
 fadeTimer=setTimeout(()=>{fadeTimer=0;commit();},FADE+20);
}
let swirlDir=1; // v2.1: alternate swirl direction on consecutive morphs
function startGL(origin){
 const t={origin,last:null,elapsed:0,p:0.0001,swirl:swirlDir};swirlDir=-swirlDir;
 active=t;
 paint(t,0.0001);canvas.hidden=false;
 function tick(ts){
  if(active!==t)return;
  const delta=t.last===null?0:Math.max(0,ts-t.last);t.last=ts;t.elapsed+=delta/1000;
  const p=Math.min(1,t.elapsed*1000/DUR);
  if(delta>34)slow++;else slow=Math.max(0,slow-1);
  if(slow>=7&&tier<2){tier++;slow=0;}
  if(p>=1){commit();return;}
  t.p=p;
  paint(t,Math.max(.0001,p));raf=requestAnimationFrame(tick);
 }
 raf=requestAnimationFrame(tick);
}
// Mid-morph re-tap: snapshot the current on-screen mix, then bloom the following piece from the new point.
function chain(origin){
 if(!raf||!active||!next)return;
 if(!after){queued=origin;prepareAfter();return;}
 if(!fboOK||!texture(after)){queued=origin;return;}
 const t=active;
 if(!paint(t,Math.max(.0001,t.p||.0001),true)){queued=origin;return;}
 cancelAnimationFrame(raf);raf=0;
 dispose(current);dispose(next);
 snapIdx=snapWritten;
 current={snap:true,tex:fboTexs[snapIdx],entry:next.entry,img:next.img,safe:true};
 index=next.index;
 next=after;after=null;
 show();
 prepareAfter();
 startGL(origin);
}
function advance(origin){
 if(room.hidden)return;
 if(raf){chain(origin);return;}
 if(fading){queued=origin;return;}
 if(!current||!next){queued=origin;if(!current)return;if(list.length){note.textContent='Loading artwork…';prepare();}return;}
 if(reduce.matches){crossfade();return;}
 if(!gl||lost||!texture(current)||!texture(next)){commit();return;}
 startGL(origin);
}
async function enter(){
 if(!room.hidden)return;
 const session=++generation;
 index=-1;current=next=null;after=null;afterPending=false;queued=null;pending=false;list=[];tier=slow=0;active=null;
 stopFade();
 credit.textContent=note.textContent='';canvas.hidden=true;still.src=logo.img;
 stage.setAttribute('aria-label','ITIA logo. Reveal the next artwork.');
 savedOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
 document.getElementById('splash').inert=true;room.hidden=false;stage.focus({preventScroll:true});
 init();
 const loading=read(logo).then(r=>{if(session===generation){current=r;show();if(next&&queued){const c=queued;queued=null;advance(c);}}});
 try{await window._serverPiecesReady;}catch{}
 if(session!==generation)return;
 const seen=new Set();
 list=NFTS.filter(r=>{const id=String(r.id);if(seen.has(id)||!imageURL(r.img))return false;seen.add(id);return true;});
 if(!list.length)note.textContent='No artwork available.';
 else prepare();
 try{await loading;}catch{if(session===generation)note.textContent='The ITIA logo couldn’t load. Exit and try again.';}
}
function leave(){
 if(room.hidden)return;
 ++generation;if(raf)cancelAnimationFrame(raf);
 raf=0;active=null;stopFade();dispose(current);dispose(next);dispose(after);current=next=after=null;queued=null;pending=false;afterPending=false;list=[];
 still.removeAttribute('src');canvas.hidden=true;canvas.width=canvas.height=1;
 room.hidden=true;document.body.style.overflow=savedOverflow;
 document.getElementById('splash').inert=false;open.focus({preventScroll:true});
}
// Touch hygiene: a clean tap = pointerup within 12px and 700ms of pointerdown. Drags/scrolls are ignored.
let down=null, lastPointerTap=0;
function originOf(x,y){
 const box=stage.getBoundingClientRect();
 return [Math.max(0,Math.min(1,(x-box.left)/Math.max(1,box.width))),Math.max(0,Math.min(1,(y-box.top)/Math.max(1,box.height)))];
}
stage.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'&&e.button!==0){down=null;return;}
 if(!e.isPrimary){down=null;return;}
 down={x:e.clientX,y:e.clientY,t:performance.now(),id:e.pointerId,moved:false};
});
stage.addEventListener('pointermove',e=>{
 if(down&&e.pointerId===down.id&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>=12)down.moved=true;
});
stage.addEventListener('pointerup',e=>{
 if(!down||e.pointerId!==down.id)return;
 const d=down;down=null;
 lastPointerTap=performance.now();
 if(d.moved||Math.hypot(e.clientX-d.x,e.clientY-d.y)>=12||performance.now()-d.t>700)return;
 advance(originOf(d.x,d.y));
});
stage.addEventListener('pointercancel',()=>{down=null;lastPointerTap=performance.now();});
stage.addEventListener('click',e=>{
 if(e.detail===0){advance([.5,.5]);return;} // keyboard activation (Enter/Space)
 if(performance.now()-lastPointerTap<1200)return; // already handled on pointerup
 if(window.PointerEvent)return;
 advance(originOf(e.clientX,e.clientY));
});
open.addEventListener('click',enter);
exit.addEventListener('click',leave);
room.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();leave();}
 if(e.key==='Tab'){e.preventDefault();(document.activeElement===stage?exit:stage).focus();}
});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;canvas.hidden=true;fbos=[null,null];fboTexs=[null,null];fboW=fboH=0;snapIdx=-1;if(current)current.tex=null;if(next)next.tex=null;if(after)after.tex=null;if(raf){cancelAnimationFrame(raf);commit();}});
canvas.addEventListener('webglcontextrestored',()=>{lost=false;tried=false;fboOK=true;init();});
window.__morphosis={version:'2.1.0',state:()=>({index,running:!!raf,fading,hasNext:!!next,hasAfter:!!after,snap:!!(current&&current.snap),fboOK,gl:!!gl,queued:!!queued,credit:credit.textContent,nextName:next&&next.entry&&next.entry.name,swirl:active&&active.swirl,currentName:current&&current.entry&&current.entry.name,progress:active&&active.p,swirl:active&&active.swirl,nextSwirl:swirlDir})};
})();
