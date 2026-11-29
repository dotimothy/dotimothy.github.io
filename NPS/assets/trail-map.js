import { center, stationX, stationZ } from './park-landscape.js';
import { stops } from './trail-stops.js';

// The map uses the same coordinates as the camera, trail and journal boards.
export function trailMap(dialog, travel) {
  const canvas=dialog.querySelector('canvas');
  const ink=canvas.getContext('2d');
  const px=x=>(x+72)*2, py=z=>(z+267)*1.48;
  const choices=dialog.querySelector('ol');
  stops.forEach((stop,i)=>{
    const row=document.createElement('li'), button=document.createElement('button');
    button.type='button';button.textContent=stop.name;
    button.onclick=()=>{dialog.close();travel(i);};
    row.append(button);choices.append(row);
  });
  return (x,z,yaw)=>{
    ink.fillStyle='#111f20';ink.fillRect(0,0,canvas.width,canvas.height);
    ink.fillStyle='#1c393e';ink.fillRect(px(15),py(-139),115,155);
    ink.strokeStyle='#54655c';ink.lineWidth=1;
    for(let i=-60;i<=60;i+=20){ink.beginPath();ink.moveTo(px(i),0);ink.lineTo(px(i),canvas.height);ink.stroke();}
    for(let i=-240;i<=30;i+=30){ink.beginPath();ink.moveTo(0,py(i));ink.lineTo(canvas.width,py(i));ink.stroke();}
    ink.beginPath();
    for(let i=-245;i<=23;i++)ink.lineTo(px(center(i)),py(i));
    ink.strokeStyle='#ccaf76';ink.lineWidth=2;ink.stroke();
    ink.font='bold 13px system-ui';ink.textAlign='center';ink.textBaseline='middle';
    stops.forEach((_,i)=>{
      const bx=px(stationX(i)),by=py(stationZ(i));
      ink.beginPath();ink.arc(bx,by,10,0,Math.PI*2);ink.fillStyle='#d6c7a0';ink.fill();
      ink.fillStyle='#1c2825';ink.fillText(String(i+1),bx,by);
    });
    ink.save();ink.translate(px(x),py(z));ink.rotate(-yaw);
    ink.beginPath();ink.moveTo(0,-9);ink.lineTo(6,6);ink.lineTo(0,3);ink.lineTo(-6,6);ink.closePath();
    ink.strokeStyle='#061a1d';ink.lineWidth=4;ink.stroke();ink.fillStyle='#95f9ea';ink.fill();ink.restore();
  };
}
