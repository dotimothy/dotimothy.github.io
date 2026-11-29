import * as T from './vendor/three/three.module.js';

// Low, tilted interpretive panels keep the landscape visible above the exhibit.
export function wayside(scene, stop, x, y, z, redraw) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 480;
  const ink = canvas.getContext('2d');
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  function print(photo) {
    ink.fillStyle = '#e6e1cb';
    ink.fillRect(0, 0, 1024, 480);
    ink.fillStyle = '#172b27';
    ink.fillRect(0, 0, 1024, 94);
    ink.fillStyle = '#f5efdc';
    ink.font = 'bold 49px Georgia';
    ink.fillText(stop.name.toUpperCase(), 26, 65, 970);
    if (photo) {
      const scale = Math.max(471/photo.width, 338/photo.height);
      ink.save();
      ink.beginPath(); ink.rect(25, 117, 471, 338); ink.clip();
      const w = photo.width*scale, h = photo.height*scale;
      ink.drawImage(photo, 25+(471-w)/2, 117+(338-h)/2, w, h);
      ink.restore();
    }
    ink.fillStyle = '#253a30';
    ink.font = 'bold 26px sans-serif';
    ink.fillText(stop.label.toUpperCase(), 524, 158, 470);
    ink.fillStyle = '#74663f';
    ink.fillRect(524, 179, 450, 3);
    ink.font = '23px sans-serif';
    let line = '', baseline = 221;
    for (const word of stop.note.toUpperCase().split(' ')) {
      const candidate = line ? line+' '+word : word;
      if (line && ink.measureText(candidate).width>451) {
        ink.fillText(line, 524, baseline);
        baseline+=30;
        line=word;
      } else line=candidate;
    }
    ink.fillText(line,524,baseline);
    texture.needsUpdate=true;
    redraw();
  }
  const panel = new T.Mesh(new T.BoxGeometry(3,.12,1.43), new T.MeshStandardMaterial({color:0x574737,roughness:.9}));
  panel.position.set(x,y+1.28,z);
  panel.rotation.x=.63;
  scene.add(panel);
  const page = new T.Mesh(new T.PlaneGeometry(2.92,1.37),new T.MeshBasicMaterial({map:texture,color:0xd5d0bd}));
  page.rotation.x=-Math.PI/2;
  page.position.y=.065;
  panel.add(page);
  // Draw after the caller has finished constructing the renderer.
  queueMicrotask(()=>print());
  const photo=new Image();
  photo.onload=()=>print(photo);
  photo.src=new URL('./scenes/'+stop.id+'.webp',import.meta.url).href;
  return page;
}
