import * as T from './vendor/three/three.module.js';
import { buildLandscape, ground, stationX, stationZ } from './park-landscape.js';
import { trailMap } from './trail-map.js';
import { stops } from './trail-stops.js';

const stage = document.querySelector('#terrain');
const enter = document.querySelector('#enter-trail');
const hint = document.querySelector('#trail-hint');
const select = document.querySelector('#stop-select');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const entranceZ = 23;

function start(renderer) {
  const world = new T.Scene();
  world.fog = new T.FogExp2(0x354953,.009);
  world.add(new T.HemisphereLight(0xc8d8f0,0x68735d,1.25));
  const light = new T.DirectionalLight(0xbccfe4,1.35);
  light.castShadow=true;
  light.shadow.mapSize.set(2048,2048);
  Object.assign(light.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:.5,far:125});
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias=.045;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  world.add(light,light.target);
  const {markers,updateAtmosphere} = buildLandscape(world,wake);
  const camera = new T.PerspectiveCamera(62,1,.08,750);
  camera.rotation.order = 'YXZ';
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label','Park explorer. WASD moves, arrows move and turn, F toggles flight. Space rises, C descends. Drag to look around.');
  stage.append(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  const keys=new Set();
  const pad=document.querySelector('#move-pad');
  const flightButton=document.querySelector('#flight');
  const controls=document.querySelector('.trail-controls');
  const guide=document.querySelector('.trail-guide');
  let x=0, z=entranceZ, altitude=0, yaw=0, pitch=.055;
  let travel, active=-1, entered=false, flying=false, drag, vertical=0;
  let side=0, forward=0, visible=true, frame=0, last=0;
  const guidedZ=i=>stationZ(i)+8.5;
  stops.forEach((stop,i)=>select.add(new Option(stop.name,i)));

  function station(i) {
    if(i===active) return;
    active=i;
    select.value=String(i);
    const stop=stops[i];
    const chat=new URL(document.querySelector('#park-chat').href);
    chat.searchParams.set('stop',stop.id);
    document.querySelector('#park-chat').href=chat.href;
    document.querySelector('#stop-caption').textContent=stop.label+' · '+stop.habitat;
    document.querySelector('#read-stop').href='blogs/'+stop.id+'.html';
    document.querySelector('#next-stop').textContent=i===stops.length-1?'First stop':'Next stop';
  }
  function nearest() {
    let closest=0, distance=Infinity;
    stops.forEach((_,i)=>{
      const d=Math.hypot(x-stationX(i),z-stationZ(i));
      if(d<distance){closest=i;distance=d;}
    });
    return closest;
  }
  function glide(toX,toZ,angle,duration) {
    travel={x,z,yaw,pitch,altitude,toX,toZ,angle,start:performance.now(),duration:reduced.matches?0:duration};
    wake();
  }
  function destination(i) {
    station(i);
    glide(stationX(i),guidedZ(i),0,1500);
    canvas.focus({preventScroll:true});
  }
  const mapDialog=document.querySelector('#park-map');
  const drawMap=trailMap(mapDialog,destination);
  document.querySelector('#open-map').onclick=()=>{
    clearMotion();travel=null;drawMap(x,z,yaw);mapDialog.showModal();
  };
  mapDialog.addEventListener('close',()=>canvas.focus({preventScroll:true}));
  function setFlight(on) {
    flying=on;
    altitude=on?Math.max(altitude,3):0;
    flightButton.setAttribute('aria-pressed',String(on));
    flightButton.textContent=on?'Land':'Fly';
    controls.querySelector('.altitude').hidden=!on;
    wake();
  }
  function setExploring(on) {
    entered=on;
    document.querySelector('.arrival').hidden=on;
    guide.hidden=controls.hidden=pad.hidden=!on;
    stage.parentElement.classList.toggle('exploring',on);
    hint.textContent=on?(matchMedia('(pointer: coarse)').matches?'Move with pad · Drag to look':'WASD move · Drag to look · Shift run · F fly'):'Visitor entrance';
  }
  enter.onclick=()=>{
    setExploring(true);station(0);glide(0,1,0,1400);canvas.focus({preventScroll:true});
  };
  select.onchange=()=>destination(Number(select.value));
  document.querySelector('#next-stop').onclick=()=>destination((active+1)%stops.length);
  flightButton.onclick=()=>{travel=null;setFlight(!flying);canvas.focus({preventScroll:true});};
  document.querySelector('#gate-reset').onclick=()=>{
    travel=null;setFlight(false);active=-1;
    const chat=new URL(document.querySelector('#park-chat').href);
    chat.searchParams.delete('stop');document.querySelector('#park-chat').href=chat.href;
    x=0;z=entranceZ;yaw=0;pitch=.055;
    setExploring(false);wake();enter.focus({preventScroll:true});
  };
  function clearMotion(){keys.clear();side=forward=vertical=0;pad.firstElementChild.style.transform='';}
  window.addEventListener('blur',clearMotion);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearMotion();});
  for(const button of controls.querySelectorAll('[data-lift]')){
    button.onpointerdown=e=>{travel=null;button.setPointerCapture(e.pointerId);vertical=Number(button.dataset.lift);wake();};
    button.onlostpointercapture=()=>{vertical=0;};
    button.onclick=e=>{if(!e.detail){altitude=T.MathUtils.clamp(altitude+Number(button.dataset.lift)*2,0,36);wake();}};
  }
  function steerPad(e){
    const rect=pad.getBoundingClientRect(),radius=rect.width/2;
    const dx=(e.clientX-rect.left-radius)/radius,dy=(e.clientY-rect.top-radius)/radius;
    const mag=Math.max(1,Math.hypot(dx,dy));side=dx/mag;forward=-dy/mag;
    pad.firstElementChild.style.transform='translate('+side*24+'px,'+(-forward*24)+'px)';
    travel=null;wake();
  }
  pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);steerPad(e);};
  pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))steerPad(e);};
  pad.onlostpointercapture=()=>{side=forward=0;pad.firstElementChild.style.transform='';};
  canvas.onpointerdown=e=>{
    if(!entered)return;
    drag={x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.abs(dx)+Math.abs(dy)>1){drag.moved=true;travel=null;yaw-=dx*.004;pitch=T.MathUtils.clamp(pitch-dy*.004,-1.35,1.35);wake();}
    drag.x=e.clientX;drag.y=e.clientY;
  };
  const ray=new T.Raycaster();
  canvas.onpointerup=e=>{
    if(drag && !drag.moved){
      const rect=canvas.getBoundingClientRect();
      ray.setFromCamera({x:(e.clientX-rect.left)/rect.width*2-1,y:1-(e.clientY-rect.top)/rect.height*2},camera);
      const hit=ray.intersectObjects(markers)[0];
      if(hit && hit.distance<14)location.assign('blogs/'+stops[hit.object.userData.stop].id+'.html');
      else if(hit)destination(hit.object.userData.stop);
    }
    drag=null;
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  const allowed=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyQ','KeyE','KeyF','Space','KeyC','ShiftLeft','ShiftRight']);
  canvas.onkeydown=e=>{
    if(!entered||!allowed.has(e.code))return;
    e.preventDefault();travel=null;keys.add(e.code);
    if(e.code==='KeyF'&&!e.repeat)setFlight(!flying);
    wake();
  };
  window.addEventListener('keyup',e=>keys.delete(e.code));
  canvas.onblur=()=>keys.clear();
  function walk(dt){
    const held=(...codes)=>Number(codes.some(code=>keys.has(code)));
    const f=forward+held('KeyW','ArrowUp')-held('KeyS','ArrowDown');
    const s=side+held('KeyD')-held('KeyA');
    const length=Math.max(1,Math.hypot(f,s));
    const step=dt*(flying?13:5.6)*(held('ShiftLeft','ShiftRight')?2.4:1)/length;
    yaw+=dt*1.8*(held('ArrowLeft','KeyQ')-held('ArrowRight','KeyE'));
    x=T.MathUtils.clamp(x+step*(s*Math.cos(yaw)-f*Math.sin(yaw)),-65,65);
    z=T.MathUtils.clamp(z-step*(f*Math.cos(yaw)+s*Math.sin(yaw)),-257,32);
    if(flying)altitude=T.MathUtils.clamp(altitude+dt*11*(vertical+held('Space')-held('KeyC')),0,36);
    if(f||s)station(nearest());
  }
  function render(now){
    frame=0;
    const dt=Math.min(.09,(now-last)/1000);last=now;
    if(travel){
      const t=travel.duration?Math.min(1,(now-travel.start)/travel.duration):1;
      const ease=t*t*(3-2*t);
      x=T.MathUtils.lerp(travel.x,travel.toX,ease);z=T.MathUtils.lerp(travel.z,travel.toZ,ease);
      yaw=travel.yaw+Math.atan2(Math.sin(travel.angle-travel.yaw),Math.cos(travel.angle-travel.yaw))*ease;
      pitch=T.MathUtils.lerp(travel.pitch,.05,ease);altitude=travel.altitude*(1-ease);
      if(t===1){travel=null;if(flying)setFlight(false);}
    }else if(entered)walk(dt);
    camera.position.set(x,Math.max(ground(x,z),-.38)+1.78+altitude,z);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    updateAtmosphere(z);
    light.target.position.set(x,0,z-15);light.position.set(x-38,56,z+7);
    renderer.render(world,camera);
    if(travel||keys.size||side||forward||vertical)wake();
  }
  function wake(){if(visible&&!frame)frame=requestAnimationFrame(render);}
  new ResizeObserver(()=>{
    const {width,height}=stage.getBoundingClientRect();
    renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();wake();
  }).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)wake();else clearMotion();}).observe(stage);
  canvas.addEventListener('webglcontextlost',()=>{
    visible=false;cancelAnimationFrame(frame);canvas.remove();setExploring(false);enter.hidden=true;
    hint.textContent='Field journal available below';
  });
  enter.hidden=false;wake();
}
try { start(new T.WebGLRenderer({antialias:true,powerPreference:'low-power'})); }
catch(error){hint.textContent='Field journal available below';console.warn('Park trail unavailable',error);}
