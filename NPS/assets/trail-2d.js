import { stops } from './trail-stops.js';

const map = document.querySelector('.flat-map');
const pins = document.querySelector('#flat-pins');
const hiker = document.querySelector('#flat-hiker');
const select = document.querySelector('#flat-stop');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// Coordinates in the illustrated trail map, in walking order from the entrance.
const positions = [[115,490],[278,439],[403,535],[511,396],[644,321],[477,224],[610,133],[778,93]];
const canvas = map.querySelector('canvas');
const ctx = canvas.getContext('2d');
const width = canvas.width, height = canvas.height;
function area(points, color) {
  ctx.fillStyle=color;
  ctx.beginPath();
  for(const [x,y] of points)ctx.lineTo(x,y);
  ctx.closePath();ctx.fill();
}
function drawTerrain() {
  ctx.fillStyle='#273d32';ctx.fillRect(0,0,width,height);
  area([[0,560],[164,513],[284,490],[351,549],[431,566],[515,484],[635,435],[736,349],[900,310],[900,630],[0,630]],'#27505a');
  area([[415,0],[900,0],[900,305],[785,333],[680,268],[619,164],[480,124]],'#544936');
  ctx.lineWidth=1;
  for(let i=-2;i<21;i++){
    ctx.strokeStyle='rgba(211,225,183,.12)';ctx.beginPath();
    for(let x=0;x<=width;x+=6){
      const y=i*39+Math.sin(x/106+i*.4)*26+Math.cos(x/76-i*.3)*8;
      ctx.lineTo(x,y);
    }
    ctx.stroke();
  }
  for(let i=0;i<110;i++){
    const x=(i*109+17)%400, y=(i*67+12)%490;
    if(Math.hypot(x-246,y-307)<77)continue;
    area([[x,y-6],[x-4,y+3],[x+4,y+3]],'#799479');
  }
  ctx.strokeStyle='#dec9a0';ctx.lineWidth=4;ctx.setLineDash([9,6]);
  ctx.beginPath();ctx.moveTo(45,580);for(const [x,y] of positions)ctx.lineTo(x,y);
  ctx.stroke();ctx.setLineDash([]);
  ctx.font='600 19px system-ui';ctx.fillStyle='#ccd6bb';ctx.fillText('REDWOODS',50,339);
  ctx.fillStyle='#bde0dc';ctx.fillText('PACIFIC COAST',555,554);
  ctx.fillStyle='#e5cba0';ctx.fillText('HIGH DESERT',684,44);
  ctx.fillStyle='#d9d2b4';ctx.fillText('HISTORIC SITES',377,156);
}
drawTerrain();

let selected = -1, x = 45, y = 580, target, frame = 0, last = 0;
const keys = new Set();
function place(element, px, py) {
  element.style.left = (100*px/width)+'%';
  element.style.top = (100*py/height)+'%';
}
function showStop(i) {
  if(selected === i)return;
  selected=i;
  const stop=stops[i];
  select.value=String(i);
  document.body.dataset.habitat=stop.region;
  for(const button of pins.children)button.removeAttribute('aria-current');
  pins.children[i].setAttribute('aria-current','location');
  document.querySelector('#flat-habitat').textContent=stop.habitat+' · '+stop.label;
  document.querySelector('#flat-name').textContent=stop.name;
  document.querySelector('#flat-note').textContent=stop.note;
  const image=document.querySelector('#flat-photo');
  image.src='assets/scenes/'+stop.id+'.webp';image.alt='Journal photograph from '+stop.name;
  document.querySelector('#flat-explore').href='index.html?from=2d&park='+stop.id;
  document.querySelector('#flat-story').href='blogs/'+stop.id+'.html';
  for(const button of document.querySelectorAll('[data-inspector]'))button.dataset.stop=stop.id;
  const url=new URL(location.href);url.searchParams.set('park',stop.id);
  history.replaceState(null,'',url);
}
function move(now) {
  frame=0;
  const step=Math.min((now-last)/1000,.08)*260;last=now;
  let dx=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
  let dy=Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number(keys.has('ArrowUp')||keys.has('KeyW'));
  let distance=step;
  if(target){
    dx=target[0]-x;dy=target[1]-y;
    distance=reduced.matches?Math.hypot(dx,dy):Math.min(step,Math.hypot(dx,dy));
    if(distance>=Math.hypot(dx,dy))target=null;
  }
  const length=Math.hypot(dx,dy);
  if(length){
    x=Math.max(4,Math.min(width-4,x+dx/length*distance));
    y=Math.max(4,Math.min(height-4,y+dy/length*distance));
    place(hiker,x,y);
    if(!target){
      const near=positions.findIndex(([px,py])=>Math.hypot(px-x,py-y)<28);
      if(near>=0)showStop(near);
    }
  }
  if(target||keys.size)frame=requestAnimationFrame(move);
}
function wake(){if(!frame){last=performance.now();frame=requestAnimationFrame(move);}}
function travel(i){keys.clear();showStop(i);target=positions[i];wake();}
stops.forEach((stop,i)=>{
  select.add(new Option(stop.name,i));
  const button=document.createElement('button');
  button.type='button';button.setAttribute('aria-label','Visit '+stop.name);button.title=stop.name;
  const number=document.createElement('span');number.textContent=String(i+1);button.append(number);
  button.onclick=()=>travel(i);pins.append(button);place(button,...positions[i]);
});
select.onchange=()=>travel(Number(select.value));
map.addEventListener('click',event=>{
  if(event.target.closest('button'))return;
  const rect=map.getBoundingClientRect();
  target=[(event.clientX-rect.left)*width/rect.width,(event.clientY-rect.top)*height/rect.height];
  map.focus({preventScroll:true});wake();
});
map.addEventListener('keydown',event=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(event.code))return;
  event.preventDefault();target=null;keys.add(event.code);wake();
});
window.addEventListener('keyup',event=>keys.delete(event.code));
map.addEventListener('focusout',()=>keys.clear());
window.addEventListener('blur',()=>keys.clear());
const requested=stops.findIndex(stop=>stop.id===new URL(location.href).searchParams.get('park'));
if(requested>=0)[x,y]=positions[requested];
showStop(Math.max(0,requested));place(hiker,x,y);
