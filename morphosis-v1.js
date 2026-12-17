'use strict';
(() => {
const VS=`attribute vec2 a;varying vec2 p;void main(){p=vec2((a.x+1.)*.5,(1.-a.y)*.5);gl_Position=vec4(a,0.,1.);}`;
const FS=`
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 p;
uniform sampler2D A,B;
uniform vec2 fitA,fitB,origin,metric,drag;
uniform float progress,phase,amp,reach,ripple,force,turbulence,swirl,mode;
vec4 picture(sampler2D s,vec2 xy,vec2 fit) {
 vec2 v=(xy-.5)/fit+.5;vec2 k=step(vec2(0.),v)*(1.-step(vec2(1.),v));
 vec4 c=texture2D(s,clamp(v,0.,1.));vec3 ground=vec3(0.);
 return vec4(mix(ground,c.rgb,c.a*k.x*k.y),1.);
}
float h(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 x){
 vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1)),f.x),f.y);
}
float fBm(vec2 x){
 return .58*noise(x)+.28*noise(x*2.06+6.)+.14*noise(x*4.13-7.);
}
float pigment(vec2 x){
 vec2 i=floor(x),f=fract(x);float nearest=6.,second=6.;
 for(int y=-1;y<=1;y++){for(int z=-1;z<=1;z++){
 vec2 k=vec2(float(z),float(y));vec2 j=i+k;
 vec2 pt=k+.15+.7*vec2(h(j),h(j+13.2));float d=length(pt-f);
 if(d<nearest){second=nearest;nearest=d;}else{second=min(second,d);}
 }}
 return (nearest-.35)*.16+(second-nearest)*.085;
}
void main(){
 if(progress<=0.){gl_FragColor=picture(A,p,fitA);return;}
 if(progress>=1.){gl_FragColor=picture(B,p,fitB);return;}
 vec2 q=(p-origin)*metric;float d=length(q);
 // A local angular shear, not rotation of the frame. The warp winds up from
 // contact and is eased to zero before the reveal is fully resolved.
 float area=exp(-d*d*8.5)*(1.-smoothstep(.44,.66,d));
 float timing=smoothstep(0.,.11,progress)*(1.-smoothstep(.44,.98,progress));
 float angular=(mode<.5?1.28:(mode<1.5?1.78:1.10))*swirl*force*area*timing*clamp(amp,.0,1.18);
 float c=cos(angular),s=sin(angular);
 vec2 curled=vec2(c*q.x-s*q.y,s*q.x+c*q.y);
 vec2 twist=curled-q;
 vec2 n=curled/max(.0001,d);vec2 tangent=vec2(-n.y,n.x);
 float front=mix(-.078,reach*(mode>1.5?1.11:1.)+.27,progress*(1.35-.35*progress));
 float rr=d-front, width=.024, lead=0.;
 float quiet=.27+(.1+d*.11)*turbulence;
 if(d>.65 && abs(rr)>quiet){gl_FragColor=rr>0.?picture(A,p,fitA):picture(B,p,fitB);return;}
 vec2 flow=vec2(0.);
 if(mode<.5){
   // A: a radial impulse/reveal. No external noise or overlay.
   rr=d-front;
 }else if(mode<1.5){
   // B: advected fBm contour plus curl-like velocity from the scalar gradient.
   vec2 g=curled*3.05+vec2(-phase*.29,phase*.22)-drag*1.1;
   float b=fBm(g)-.5;
   vec2 slope=vec2(noise(g+vec2(.061,0))-noise(g-vec2(.061,0)),noise(g+vec2(0,.061))-noise(g-vec2(0,.061)));
   flow=vec2(-slope.y,slope.x)*.37*turbulence;
   rr=d-front+b*.32*turbulence*min(1.,d*6.);
   width=.039; lead=b;
 }else{
   // C: anisotropic pigment travel with a cellular capillary edge and wet fringe.
   float a=atan(curled.y,curled.x);vec2 s=curled*vec2(5.4,7.7)+vec2(phase*-.18,.13);
   float patch=pigment(s);
   float fingers=sin(a*5.+1.7*noise(q*4.))*sin(a*2.-phase)*.091*turbulence;
   rr=length(curled*vec2(.92,1.11))-front+(patch+fingers)*min(1.,d*6.);
   flow=(n*.32+tangent*.6)*(patch+fingers)*.47*turbulence;
   width=.055;lead=patch*3.;
 }
 float envelope=exp(-abs(rr)*11.);
 float wake=max(0.,1.-abs(rr)*7.);
 float displacement=sin(rr*36.-phase*2.4)*envelope*.033*ripple;
 float core=exp(-d*8.)*sin(d*33.-phase*7.)*.012*ripple*(1.-progress);
 vec2 share=(n*(displacement+core)+flow*wake+drag*.024*wake)*(amp*force);
 float m=1.-smoothstep(-width,width,rr);
 vec2 aShift=(twist+share)/metric, bShift=(twist*.88+share*.75+tangent*(lead*.018)*wake*amp*force)/metric;
 vec4 old=picture(A,p+aShift,fitA), fresh=picture(B,p+bShift,fitB);
 gl_FragColor=mix(old,fresh,m);
 if(mode>1.5){
   float rim=exp(-abs(rr)*32.)*amp*.075*min(1.,turbulence);
   gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*vec3(.73,.82,.96),rim);
 }
}`;
const el=id=>document.getElementById('morph-'+id);
const room=el('room'), stage=el('stage'), canvas=el('paint');
let still=el('still');
const exit=el('exit'), open=el('open'), credit=el('credit'), note=el('note');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const logo={logo:true,img:'morphosis-logo.jpg'};
let gl,program,buffer,u, tried=false, lost=false;
let generation=0,raf=0,list=[],index=-1,current,next,pending,queued;
let savedOverflow='',tier=0, slow=0;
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
  gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
  if(!gl)return;
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('Shader compilation failed');}return s;}
  const a=shader(gl.VERTEX_SHADER,VS), b=shader(gl.FRAGMENT_SHADER,FS);
  program=gl.createProgram();gl.attachShader(program,a);gl.attachShader(program,b);gl.linkProgram(program);gl.deleteShader(a);gl.deleteShader(b);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Shader link failed');
  gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const at=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
  u=Object.fromEntries('A B fitA fitB origin metric drag progress phase amp reach ripple force turbulence swirl mode'.split(' ').map(k=>[k,gl.getUniformLocation(program,k)]));
  gl.uniform1i(u.A,0);gl.uniform1i(u.B,1);
 }catch{gl=null;}
}
function texture(r){
 if(!gl||lost||!r.safe)return false;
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
function dispose(r){if(r?.tex&&gl&&!lost)gl.deleteTexture(r.tex);if(r)r.tex=null;}
function paint(t,p,amp){
 const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight),m=Math.min(w,h);
 const scale=Math.min(devicePixelRatio||1,[1.55,1.10,.78][tier],Math.sqrt(1200000/(w*h)));
 const nw=Math.max(1,Math.round(w*scale)),nh=Math.max(1,Math.round(h*scale));
 if(canvas.width!==nw||canvas.height!==nh){canvas.width=nw;canvas.height=nh;}
 const metric=[w/m,h/m],fit=r=>{const v=r.img.naturalWidth/r.img.naturalHeight*h/w;return v>=1?[1,1/v]:[v,1];};
 const vec=(k,v)=>gl.uniform2f(u[k],v[0],v[1]),fl=(k,v)=>gl.uniform1f(u[k],v);
 gl.viewport(0,0,nw,nh);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,current.tex);
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,next.tex);
 vec('fitA',fit(current));vec('fitB',fit(next));vec('origin',t.origin);vec('metric',metric);vec('drag',[0,0]);
 fl('reach',Math.hypot(Math.max(t.origin[0],1-t.origin[0])*metric[0],Math.max(t.origin[1],1-t.origin[1])*metric[1]));
 fl('progress',p);fl('phase',t.elapsed);fl('amp',amp);fl('mode',1);fl('ripple',.93);fl('force',.9);fl('turbulence',.72);fl('swirl',1.22);
 gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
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
   if(queued){const c=queued;queued=null;advance(c);}
   return;
  }catch{if(session!==generation)return;}
 }
 if(session===generation){pending=false;queued=null;note.textContent=list.length===1&&index===0?'':'Artwork couldn’t load. Tap to retry.';}
}
function commit(){
 if(!next)return;
 raf=0;dispose(current);current=next;index=next.index;next=null;
 show();canvas.hidden=true;note.textContent='';prepare();
}
function advance(origin){
 if(room.hidden||raf)return;
 if(!current||!next){queued=origin;if(!current)return;if(list.length){note.textContent='Loading artwork…';prepare();}return;}
 if(reduce.matches||!gl||lost||!texture(current)||!texture(next)){commit();return;}
 const t={origin,last:null,elapsed:0,amp:.59,v:3.4};
 paint(t,0,t.amp);canvas.hidden=false;
 function tick(ts){
  const delta=t.last===null?0:Math.max(0,ts-t.last);t.last=ts;t.elapsed+=delta/1000;
  const p=Math.min(1,t.elapsed/1.48);
  let left=Math.min(.10,delta/1000);const goal=p<.45?1:Math.pow((1-p)/.55,1.22);
  while(left>0){const d=Math.min(left,1/90);left-=d;t.v=(t.v+(goal-t.amp)*169*d)/(1+19*d);t.amp+=t.v*d;}
  if(delta>25)slow++;else slow=Math.max(0,slow-1);
  if(slow>=7&&tier<2){tier++;slow=0;}
  if(p>=1){commit();return;}
  paint(t,Math.max(.0001,p),t.amp);raf=requestAnimationFrame(tick);
 }
 raf=requestAnimationFrame(tick);
}
async function enter(){
 if(!room.hidden)return;
 const session=++generation;
 index=-1;current=next=null;queued=null;pending=false;list=[];tier=slow=0;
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
 raf=0;dispose(current);dispose(next);current=next=null;queued=null;pending=false;list=[];
 still.removeAttribute('src');canvas.hidden=true;canvas.width=canvas.height=1;
 room.hidden=true;document.body.style.overflow=savedOverflow;
 document.getElementById('splash').inert=false;open.focus({preventScroll:true});
}
stage.addEventListener('click',e=>{
 const box=stage.getBoundingClientRect();
 advance(e.detail===0?[.5,.5]:[Math.max(0,Math.min(1,(e.clientX-box.left)/box.width)),Math.max(0,Math.min(1,(e.clientY-box.top)/box.height))]);
});
open.addEventListener('click',enter);
exit.addEventListener('click',leave);
room.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();leave();}
 if(e.key==='Tab'){e.preventDefault();(document.activeElement===stage?exit:stage).focus();}
});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;canvas.hidden=true;if(current)current.tex=null;if(next)next.tex=null;if(raf){cancelAnimationFrame(raf);commit();}});
canvas.addEventListener('webglcontextrestored',()=>{lost=false;tried=false;init();});
})();
