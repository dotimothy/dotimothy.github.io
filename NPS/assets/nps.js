import * as T from './vendor/three/three.module.js';
import { buildLandscape, ground, stationX, stationZ } from './park-landscape.js';
import { trailAudio } from './trail-audio.js';
import { trailMap } from './trail-map.js';
import { createTraveler } from './traveler/traveler.js';
import { stops } from './trail-stops.js';

const stage = document.querySelector('#terrain');
const enter = document.querySelector('#enter-trail');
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
  renderer.shadowMap.autoUpdate=false;
  let shadowX=Infinity, shadowZ=Infinity;
  world.add(light,light.target);
  const {markers,canStand,updateAtmosphere} = buildLandscape(world,wake);
  const camera = new T.PerspectiveCamera(62,1,.08,750);
  camera.rotation.order = 'YXZ';
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label','Park explorer. WASD moves, arrows move and turn, F toggles flight. Space rises, C descends. Drag to look around.');
  stage.append(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  const cameraButton=document.querySelector('#camera-view');
  let ranger, thirdPerson=false, facing=Math.PI;
  function switchCamera(){
    if(!ranger){
      ranger=createTraveler(T,wake,new URL('./traveler/portrait.webp',import.meta.url),true);
      ranger.body.scale.setScalar(1);
      ranger.glide(flying);
      world.add(ranger.body);
    }
    thirdPerson=!thirdPerson;
    ranger.body.visible=thirdPerson;
    cameraButton.setAttribute('aria-pressed', String(thirdPerson));
    cameraButton.textContent=thirdPerson?'Third-person view · on':'Third-person view';
    toolsMenu.open=false;
    canvas.focus({preventScroll:true});
    wake();
  }
  cameraButton.hidden=false;
  cameraButton.onclick=switchCamera;
  const keys=new Set();
  const gestures=new Map();
  const flightButton=document.querySelector('#flight');
  const controls=document.querySelector('.trail-controls');
  const toolsMenu=document.querySelector('#trail-tools');
  const audio=trailAudio(document.querySelector('#sound'));
  const inspect=document.querySelector('#inspect-stop');
  const field=document.querySelector('#field-note');
  const look=document.querySelector('#look');
  let closeStop=-1;
  let freeLook=false;
  look.hidden=!matchMedia('(any-pointer: fine)').matches;
  function mouseLook(on){
    freeLook=on;
    stage.parentElement.classList.toggle('mouse-look',on);
    look.textContent=on?'Release mouse':'Mouse look';
    look.setAttribute('aria-pressed',String(on));
  }
  look.onclick=async()=>{
    toolsMenu.open=false;
    canvas.focus({preventScroll:true});
    if(freeLook){leaveLook();return;}
    mouseLook(true);
    // Browsers can decline cursor capture. Movement over the canvas still works.
    try { await canvas.requestPointerLock?.(); } catch { canvas.focus({preventScroll:true}); }
  };
  document.addEventListener('pointerlockchange',()=>{
    mouseLook(document.pointerLockElement===canvas);
    clearMotion();
  });
  function leaveLook(){
    mouseLook(false);
    if(document.pointerLockElement===canvas)document.exitPointerLock();
  }
  window.addEventListener('keydown',e=>{if(e.key==='Escape' && freeLook)leaveLook();});
  function readField(i){
    if(i<0 || field.open)return;
    leaveLook();
    toolsMenu.open=false;
    clearMotion();
    travel=null;
    const stop=stops[i];
    document.querySelector('#field-photo').src='assets/scenes/'+stop.id+'.webp';
    document.querySelector('#field-photo').alt='Timothy visiting '+stop.name;
    document.querySelector('#field-title').textContent=stop.name;
    document.querySelector('#field-label').textContent=stop.habitat+' / '+stop.label;
    document.querySelector('#field-text').textContent=stop.note;
    document.querySelector('#read-stop').href='blogs/'+stop.id+'.html';
    document.querySelector('#field-note [data-inspector]').dataset.stop=stop.id;
    field.showModal();
  }
  inspect.onclick=()=>readField(closeStop);
  field.addEventListener('close',()=>{canvas.focus({preventScroll:true});wake();});

  let x=0, z=entranceZ, altitude=0, yaw=0, pitch=.055;
  let travel, active=-1, entered=false, flying=false, vertical=0;
  let stride=0, stepFromLast=0;
  let tideTimer, side=0, forward=0, visible=true, frame=0, last=0;
  const guidedZ=i=>stationZ(i)+(camera.aspect<.8?6.5:4.9);
  stops.forEach((stop,i)=>select.add(new Option(stop.name,i)));

  function station(i) {
    if(i===active) return;
    active=i;
    select.value=String(i);
    document.querySelector('#trail-tools [data-inspector]').dataset.stop=stops[i].id;
    const stop=stops[i];
    document.body.dataset.habitat=stop.region;
    document.querySelector('#flat-trail').href='trail-2d.html?park='+stop.id;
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
  function glide(toX,toZ,angle,duration,lookPitch=.05) {
    travel={x,z,yaw,pitch,altitude,toX,toZ,angle,lookPitch,start:performance.now(),duration:reduced.matches?0:duration};
    wake();
  }
  function destination(i) {
    toolsMenu.open=false;
    station(i);
    const offset=camera.aspect<.8 ? .8 : 1.55;
    const shore=i>=1 && i<=4;
    const toX=stationX(i)+(shore?-offset:offset), toZ=guidedZ(i);
    const heading=Math.atan2(toX-stationX(i),toZ-stationZ(i));
    const elevation=ground(stationX(i),stationZ(i))+1.8 - (Math.max(ground(toX,toZ),-.38)+1.78);
    glide(toX,toZ,heading,1500,Math.atan2(elevation,toZ-stationZ(i)));
    canvas.focus({preventScroll:true});
  }
  const mapDialog=document.querySelector('#park-map');
  const drawMap=trailMap(mapDialog,destination);
  document.querySelector('#open-map').onclick=()=>{
    leaveLook();toolsMenu.open=false;clearMotion();travel=null;drawMap(x,z,yaw);mapDialog.showModal();
  };
  mapDialog.addEventListener('close',()=>{canvas.focus({preventScroll:true});wake();});
  function setFlight(on) {
    flying=on;
    ranger?.glide(on);
    altitude=on?Math.max(altitude,3):0;
    flightButton.setAttribute('aria-pressed',String(on));
    flightButton.textContent=on?'Land':'Fly';
    controls.querySelector('.altitude').hidden=!on;
    wake();
  }
  function setExploring(on) {
    entered=on;
    document.querySelector('.arrival').hidden=on;
    controls.hidden=!on;
    toolsMenu.open=false;
    audio.visible(on&&visible);
    if(!on){inspect.hidden=true;leaveLook();}
    stage.parentElement.classList.toggle('exploring',on);
  }
  function walkIn(){
    if(!entered){setExploring(true);station(0);}
    canvas.focus({preventScroll:true});
    wake();
  }
  enter.onclick=event=>{event.preventDefault();walkIn();};
  window.addEventListener('keydown',event=>{
    if(entered||toolsMenu.open||document.querySelector('dialog[open]'))return;
    if(![document.body,canvas,enter].includes(event.target))return;
    if(event.code==='KeyV'&&!event.repeat){event.preventDefault();switchCamera();return;}
    if(event.code==='KeyW'||event.code==='ArrowUp'){
      event.preventDefault();walkIn();keys.add(event.code);wake();
    }
  });
  select.onchange=()=>destination(Number(select.value));
  document.querySelector('#next-stop').onclick=()=>destination((active+1)%stops.length);
  flightButton.onclick=()=>{toolsMenu.open=false;travel=null;setFlight(!flying);canvas.focus({preventScroll:true});};
  document.querySelector('#gate-reset').onclick=()=>{
    travel=null;setFlight(false);active=-1;
    delete document.querySelector('#trail-tools [data-inspector]').dataset.stop;
    const chat=new URL(document.querySelector('#park-chat').href);
    chat.searchParams.delete('stop');document.querySelector('#park-chat').href=chat.href;
    document.querySelector('#flat-trail').href='trail-2d.html';
    x=0;z=entranceZ;yaw=0;facing=Math.PI;pitch=.055;
    delete document.body.dataset.habitat;
    setExploring(false);wake();enter.focus({preventScroll:true});
  };
  function clearMotion(){keys.clear();gestures.clear();side=forward=vertical=0;}
  window.addEventListener('blur',clearMotion);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearMotion();else wake();});
  for(const button of controls.querySelectorAll('[data-lift]')){
    button.onpointerdown=e=>{travel=null;button.setPointerCapture(e.pointerId);vertical=Number(button.dataset.lift);wake();};
    button.onlostpointercapture=()=>{vertical=0;};
    button.onclick=e=>{if(!e.detail){altitude=T.MathUtils.clamp(altitude+Number(button.dataset.lift)*2,0,36);wake();}};
  }
  const ray=new T.Raycaster();
  function tapSign(e) {
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera({x:(e.clientX-rect.left)/rect.width*2-1,y:1-(e.clientY-rect.top)/rect.height*2},camera);
    const hit=ray.intersectObjects(markers)[0];
    if(hit && hit.distance<14)readField(hit.object.userData.stop);
    else if(hit)destination(hit.object.userData.stop);
  }
  canvas.onpointerdown=e=>{
    if(toolsMenu.open){toolsMenu.open=false;return;}
    if(freeLook||(!entered && e.pointerType!=='touch'))return;
    const move=e.pointerType==='touch' && e.clientX<canvas.getBoundingClientRect().left+canvas.clientWidth/2;
    gestures.set(e.pointerId,{move,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,moved:false});
    canvas.setPointerCapture(e.pointerId);
    canvas.focus({preventScroll:true});
  };
  canvas.onpointermove=e=>{
    if(freeLook){
      travel=null;yaw-=e.movementX*.0025;pitch=T.MathUtils.clamp(pitch-e.movementY*.0025,-1.35,1.35);wake();return;
    }
    const drag=gestures.get(e.pointerId);
    if(!drag)return;
    const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY;
    if(!drag.moved && Math.hypot(dx,dy)<5)return;
    if(!entered){
      if(!drag.move || dy>=-5)return;
      walkIn();
    }
    drag.moved=true;
    travel=null;
    if(drag.move){
      const scale=Math.max(46,Math.hypot(dx,dy));
      side=dx/scale;forward=-dy/scale;
    }else{
      yaw-=(e.clientX-drag.x)*.004;
      pitch=T.MathUtils.clamp(pitch-(e.clientY-drag.y)*.004,-1.35,1.35);
    }
    drag.x=e.clientX;drag.y=e.clientY;wake();
  };
  function release(e){
    if(gestures.get(e.pointerId)?.move){side=forward=0;}
    gestures.delete(e.pointerId);
  }
  canvas.onpointerup=e=>{
    const drag=gestures.get(e.pointerId);
    release(e);
    if(freeLook)readField(closeStop);
    else if(entered && drag && !drag.moved)tapSign(e);
  };
  canvas.onlostpointercapture=release;
  toolsMenu.addEventListener('keydown',e=>{
    if(e.key==='Escape'){toolsMenu.open=false;toolsMenu.querySelector('summary').focus();}
  });
  window.addEventListener('nps-inspecting',()=>{
    leaveLook();clearMotion();travel=null;toolsMenu.open=false;
  });
  const allowed=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyQ','KeyE','KeyF','Space','KeyC','ShiftLeft','ShiftRight']);
  canvas.onkeydown=e=>{
    if(entered && e.code==='KeyV'){
      e.preventDefault();if(!e.repeat)switchCamera();return;
    }
    if(entered && e.code==='Enter' && closeStop>=0){e.preventDefault();readField(closeStop);return;}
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
    const nextX=T.MathUtils.clamp(x+step*(s*Math.cos(yaw)-f*Math.sin(yaw)),-65,65);
    const nextZ=T.MathUtils.clamp(z-step*(f*Math.cos(yaw)+s*Math.sin(yaw)),-257,32);
    const oldX=x, oldZ=z;
    if(canStand(nextX,z,altitude))x=nextX;
    if(canStand(x,nextZ,altitude))z=nextZ;
    if(flying)altitude=T.MathUtils.clamp(altitude+dt*11*(vertical+held('Space')-held('KeyC')),0,36);
    const distance=Math.hypot(x-oldX,z-oldZ);
    if(distance){
      facing=Math.atan2(x-oldX,z-oldZ);
      station(nearest());
      if(!flying){
        stride+=distance*2.6;
        stepFromLast+=distance;
        if(stepFromLast>1.7){stepFromLast%=1.7;audio.step();}
      }
    }
  }
  let firstFrame=true;
  function render(now){
    frame=0;
    const dt=Math.min(.09,(now-last)/1000);last=now;
    const previousStride=stride;
    if(travel){
      facing=travel.angle+Math.PI;
      const t=travel.duration?Math.min(1,(now-travel.start)/travel.duration):1;
      const ease=t*t*(3-2*t);
      x=T.MathUtils.lerp(travel.x,travel.toX,ease);z=T.MathUtils.lerp(travel.z,travel.toZ,ease);
      yaw=travel.yaw+Math.atan2(Math.sin(travel.angle-travel.yaw),Math.cos(travel.angle-travel.yaw))*ease;
      pitch=T.MathUtils.lerp(travel.pitch,travel.lookPitch,ease);altitude=travel.altitude*(1-ease);
      if(t===1){travel=null;if(flying)setFlight(false);}
    }else if(entered)walk(dt);
    const moving=previousStride!==stride;
    const bob=entered && !flying && !travel && !reduced.matches ? Math.sin(stride)*.022 : 0;
    camera.position.set(x,Math.max(ground(x,z),-.38)+1.78+altitude+bob,z);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    if(thirdPerson){
      const feet=camera.position.y-1.78-bob;
      ranger.body.position.set(x,feet,z);
      ranger.body.rotation.y=facing;
      if(flying)ranger.animateFlight(dt,side,forward,vertical,false,reduced.matches);
      else ranger.stride(moving&&!reduced.matches?Math.sin(stride):0);
      const targetY=feet+1.25;
      const tilt=T.MathUtils.clamp(.22-pitch,-.48,.9);
      let boom=.4;
      for(let d=.6;d<=3.6;d+=.2){
        const bx=x+Math.sin(yaw)*Math.cos(tilt)*d, bz=z+Math.cos(yaw)*Math.cos(tilt)*d;
        const by=targetY+Math.sin(tilt)*d;
        if(by<ground(bx,bz)+.22||!canStand(bx,bz,by-ground(bx,bz)))break;
        boom=d;
      }
      camera.position.set(x+Math.sin(yaw)*Math.cos(tilt)*boom,targetY+Math.sin(tilt)*boom,z+Math.cos(yaw)*Math.cos(tilt)*boom);
      camera.lookAt(x,targetY,z);
    }
    const closest=nearest();
    audio.region(closest);
    const nextClose=entered && !travel && Math.hypot(x-stationX(closest),z-stationZ(closest),altitude)<14 ? closest : -1;
    if(closeStop!==nextClose){
      closeStop=nextClose;
      inspect.hidden=closeStop<0;
      if(closeStop>=0)inspect.textContent=stops[closeStop].name+' · Field note';
    }
    updateAtmosphere(x,z,now/1000);
    if(Math.hypot(x-shadowX,z-shadowZ)>4){
      light.target.position.set(x,0,z-15);
      light.position.set(x-38,56,z+7);
      shadowX=x;shadowZ=z;
      renderer.shadowMap.needsUpdate=true;
    }
    renderer.render(world,camera);
    if(firstFrame){
      firstFrame=false;
      window.dispatchEvent(new Event('explore-rendered'));
    }
    if(travel||keys.size||side||forward||vertical)wake();
    else if(entered && z < -32 && z > -139 && !reduced.matches && !field.open && !mapDialog.open && !document.hidden) {
      clearTimeout(tideTimer);
      tideTimer=setTimeout(wake,120);
    }
  }
  function wake(){if(visible&&!frame)frame=requestAnimationFrame(render);}
  new ResizeObserver(()=>{
    const {width,height}=stage.getBoundingClientRect();
    renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();wake();
  }).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;audio.visible(visible&&entered);if(visible)wake();else clearMotion();}).observe(stage);
  canvas.addEventListener('webglcontextlost',()=>{
    visible=false;cancelAnimationFrame(frame);
    location.replace(document.querySelector('#flat-trail').href);
  });
  const requestedPark=new URL(location.href).searchParams.get('park');
  const requestedIndex=stops.findIndex(stop=>stop.id===requestedPark);
  if(requestedIndex>=0){setExploring(true);destination(requestedIndex);}
  wake();
}
try { start(new T.WebGLRenderer({antialias:true,powerPreference:'low-power'})); }
catch(error){
  console.warn('Park trail unavailable',error);
  const url=new URL('trail-2d.html',location.href);
  const parkId=new URL(location.href).searchParams.get('park');
  if(stops.some(stop=>stop.id===parkId))url.searchParams.set('park',parkId);
  location.replace(url);
}
