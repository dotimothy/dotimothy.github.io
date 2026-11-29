import * as T from './vendor/three/three.module.js';
import { wayside } from './wayside.js';
import { redwoodBough } from './redwood-bough.js';
import { stops } from './trail-stops.js';

export const center = z => 3.5 * Math.sin(z * .073) + 2.5 * Math.sin(z * .026);
export const stationZ = i => -20 - 27 * i;
export const stationX = i => center(stationZ(i)) + [-9, 8, 10, 9, 8, -12, -15, 17][i];
const noise = (x,z) => Math.sin(x * .31 + z * .17) * Math.cos(z * .21 - x * .09);
const water = (x,z) => x > 12 + 4 * Math.sin(z * .09) && z < -32 && z > -139;
export function ground(x,z) {
  const side = Math.min(1, Math.max(0,(Math.abs(x-center(z))-3)/12));
  const bank = T.MathUtils.smoothstep(x - 12 - 4 * Math.sin(z * .09), -3, 4)
    * T.MathUtils.smoothstep(-z, 30, 39) * T.MathUtils.smoothstep(z, -144, -132);
  const elevation = .24*Math.sin(z*.081) + side*(1.2 + 1.1*noise(x,z) + .8*Math.cos(z*.17));
  return T.MathUtils.lerp(elevation, -1.25, bank);
}

export function buildLandscape(scene, invalidate) {
  let seed = 8403;
  function random() { seed = (Math.imul(1664525,seed)+1013904223) >>> 0; return seed / 4294967296; }
  const loader = new T.TextureLoader();
  function surface(name) {
    const texture = loader.load(new URL('./terrain/' + name + '.webp', import.meta.url).href, invalidate);
    texture.colorSpace = T.SRGBColorSpace;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  }
  const bark = surface('metasequoia_bark');
  const timber = surface('weathered_planks');
  const forestFloor = surface('forest_floor');
  const dirt = surface('brown_mud_dry');
  const gravel = surface('sandy_gravel');
  const stone = surface('rock_face_03');
  const color = new T.Color();
  const material = new T.MeshLambertMaterial({vertexColors:true, flatShading:true, side:T.DoubleSide});
  function facets(rows,cols,point,tint,map) {
    const positions=[], colors=[], uv=[];
    const vertices=Array.from({length:rows+1},(_,r)=>Array.from({length:cols+1},(_,c)=>point(r,c)));
    for(let r=0;r<rows;r++) for(let c=0;c<cols;c++) {
      const [a,b,d,e]=[vertices[r][c],vertices[r][c+1],vertices[r+1][c],vertices[r+1][c+1]];
      for(const tri of [[a,b,d],[d,b,e]]) {
        color.set(tint(...tri[0])).multiplyScalar(.93+random()*.12);
        for(const vertex of tri){positions.push(...vertex);uv.push(vertex[0]/5, vertex[2]/5);colors.push(color.r,color.g,color.b);}
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    const mesh=new T.Mesh(g,map ? new T.MeshLambertMaterial({map, vertexColors:true,side:T.DoubleSide}) : material);mesh.receiveShadow=true;scene.add(mesh);
  }
  const sky=new T.Mesh(new T.SphereGeometry(620,40,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 direction; void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 direction; void main(){
      vec3 n=normalize(direction); float h=smoothstep(-.05,.78,n.y);
      vec3 sky=mix(vec3(.19,.25,.29),vec3(.025,.06,.11),pow(h,.65));
      float sun=distance(n,normalize(vec3(.47,.28,-1.)));
      sky+=vec3(.30,.17,.04)*exp(-sun*6.);
      sky=mix(sky,vec3(.88,.89,.76),1.-smoothstep(.014,.015,sun));
      gl_FragColor=vec4(sky,1.);}`
  }));
  scene.add(sky);
  // Both terrain strips meet at the same vertices along the desert boundary.
  function terrain(start,rows,map,tint) {
    facets(rows,96,(r,c)=>{
      const z=start-r*1.5, x=(c-48)*1.5;
      return [x,ground(x,z)-.02,z];
    },()=>tint,map);
  }
  terrain(35,146,forestFloor,'#d2d6b2');
  terrain(-184,58,gravel,'#e6c7a2');
  facets(155,2,(r,c)=>{const z=35-r*2;return [center(z)+(c-1)*(2.5+.35*Math.sin(z*.43)),ground(center(z),z)+.09,z];},()=> '#e1c7ae',dirt);
  const tide=new T.ShaderMaterial({
    uniforms:{time:{value:0}},
    vertexShader:`varying vec3 shore; void main(){
      shore=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(shore,1.);
    }`,
    fragmentShader:`varying vec3 shore; uniform float time; void main(){
      vec2 p=shore.xz;
      float bend=sin(p.y*.37+p.x*.13);
      float phase=p.x*3.2+p.y*.56+bend-time*1.5;
      float fine=sin(p.x*7.+p.y*.94+time*.8);
      float ripple=sin(phase)*.5+.5;
      float distanceToBank=p.x-12.-4.*sin(p.y*.09);
      float shallows=1.-smoothstep(-1.,6.,distanceToBank);
      vec3 base=mix(vec3(.038,.105,.145),vec3(.085,.17,.175),shallows);
      base+=vec3(.11,.14,.16)*pow(ripple,12.)*(.4+.3*fine);
      base+=vec3(.12,.13,.12)*shallows*pow(ripple,4.);
      gl_FragColor=vec4(base,1.);
    }`
  });
  const pond=new T.Mesh(new T.PlaneGeometry(140,118),tide);
  pond.rotation.x=-Math.PI/2; pond.position.set(64,-.40,-85);scene.add(pond);

  // Panoramas supply the distant landscape. Nearby exhibits and terrain remain navigable.
  const sphere=new T.SphereGeometry(450,48,24);
  function horizon(name, rotation, order) {
    const material=new T.MeshBasicMaterial({
      side:T.BackSide, fog:false, transparent:true, depthWrite:false, color:0x8a97a6
    });
    const dome=new T.Mesh(sphere,material);
    dome.rotation.y=rotation;
    dome.renderOrder=order;
    dome.visible=false;
    scene.add(dome);
    return {name,dome,material};
  }
  const woods=horizon('misty_pines',2.4,-3);
  const coast=horizon('secluded_beach',1.1,-2);
  const desert=horizon('goegap',.2,-1);
  function blend(layer,opacity,x,z) {
    if(opacity>0 && !layer.material.map){
      layer.material.map=surface(layer.name);
      layer.material.needsUpdate=true;
    }
    layer.dome.visible=opacity>0 && Boolean(layer.material.map?.image);
    layer.material.opacity=opacity;
    layer.dome.position.set(x,0,z);
  }
  const shapes={
    trunk:new T.CylinderGeometry(.74,1,1,8), masonry:new T.CylinderGeometry(.78,1,1,24), crown:new T.ConeGeometry(1,1,13,2),
    rock:new T.IcosahedronGeometry(1,0), bough:new T.IcosahedronGeometry(1,0),
    needles:new T.PlaneGeometry(1,1), beam:new T.BoxGeometry(1,1,1)
  };
  const blade=new T.BufferGeometry();
  blade.setAttribute('position',new T.Float32BufferAttribute([
    -1,-.5,0, 1,-.5,0, .55,.5,.1,
    0,-.5,-1, 0,-.5,1, .55,.5,.1
  ],3));
  blade.computeVertexNormals();
  shapes.blade=blade;
  const foliage=shapes.crown.attributes.position;
  for(let i=0;i<foliage.count;i++){
    const x=foliage.getX(i),z=foliage.getZ(i),h=foliage.getY(i);
    const angle=Math.atan2(z,x);
    const ripple=1+.14*Math.sin(5*angle+h*2);
    foliage.setXYZ(i,x*ripple,h+(h<.4?.09*Math.cos(6*angle):0),z*ripple);
  }
  shapes.crown.computeVertexNormals();
  const obstacles=[];
  const batches = new Map(), dummy=new T.Object3D();
  function put(shape,x,y,z,w,h,d,paint,rx=0,ry=0,rz=0){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();
    if(!batches.has(shape)) batches.set(shape,[]);
    batches.get(shape).push([dummy.matrix.clone(),paint]);
  }
  function pine(x,z,h){
    const y=ground(x,z);
    const height=h*1.9;
    const radius=height*.031;
    obstacles.push({x,z,radius:radius*1.18,height});
    put('trunk',x,y+height/2,z,radius,height,radius,'#c4a58c',0,random()*6);
    put('trunk',x,y+1.6,z,radius*1.3,3.3,radius*1.3,'#baa087');
    for(let j=0;j<21;j++) {
      const angle=j*2.4+random()*.75;
      const span=(1-j*.033)*height*.15;
      const bx=x+span*Math.cos(angle),bz=z+span*Math.sin(angle),by=y+height*(.48+j*.024);
      put('needles',bx,by,bz,span*2.6,span*1.25,1,'#bbcbbb',-.68,-angle,-.08);
      put('needles',bx,by,bz,span*2.6,span*1.15,1,'#d3dfc5',.62,-angle,.06);
    }
  }
  for(let i=0;i<2350;i++){
    const z=30-random()*278, x=(random()-.5)*137, dist=Math.abs(x-center(z));
    if(stops.some((_,i)=>Math.abs(x-stationX(i))<7 && z>stationZ(i)-4 && z<stationZ(i)+9)) continue;
    if(dist<5.6 || water(x,z) || (z>2 && z<26 && Math.abs(x)<9)) continue;
    const y=ground(x,z);
    if(i%4===0) put('rock',x,y,z,1+random()*2,1+random()*1.5,1+random()*2,z < -180?'#ac7855':'#949384',0,random()*5);
    else if(z > -42 || (x< -14 && z> -170)) pine(x,z,5+random()*12);
    else if(z < -180 && i%3===0){
      put('trunk',x,y+2,z,.23,4,.23,'#76563a');
      for(let k=0;k<3;k++){
        const dx=(k-1)*.95;
        put('trunk',x+dx*.55,y+3.6,z,.16,1.8,.16,'#796044',0,0,-dx*.7);
        put('bough',x+dx,y+4.5,z,.8,.8,.7,'#62744d',0,k);
      }
    } else put('bough',x,y+.35,z,1.2,.8,1.4,'#7c8952',0,random()*6);
  }
  // Narrow grass blades and flower heads give the trail verge a human scale.
  for(let i=0;i<2700;i++){
    const z=30-random()*260, side=random()<.5?-1:1;
    const x=center(z)+side*(3.1+random()**2*18), y=ground(x,z);
    if(water(x,z)) continue;
    const dry=z < -175;
    for(let j=0;j<3;j++){
      const h=.18+random()*.44;
      put('blade',x+j*.09,y+h*.43,z,.045,h,.045,dry?'#ae915e':'#63834e',0,0,(j-1)*.35);
    }
    if(!dry && i%5===0){
      const paint=i%3===0?'#bc99c4':'#edbd50';
      for(let j=0;j<3;j++)put('bough',x+j*.09,y+.36+j*.035,z,.09,.075,.08,paint);
    }
  }
  // Silhouettes beyond the trail markers echo landmarks in the journal.
  for (let i=0;i<7;i++) {
    const z=stationZ(2)-7-i*2;
    put('rock',22+i*1.9,-.8,z,5+i*.25,2+Math.sin(i*.5)*2.4,4.7,'#9b9980',0,i);
  }
  const headland=stationZ(3)-4;
  put('rock',23,0,headland,7,2.8,6,'#a29b79');
  put('masonry',23,5,headland,1.25,6.6,1.25,'#faf0ce');
  for(let level=0;level<3;level++){
    put('beam',23,3.8+level*1.6,headland+1.12-level*.08,.25,.43,.08,'#313e41');
  }
  put('masonry',23,8.35,headland,1.4,.35,1.4,'#34504a');
  const beacon=new T.Mesh(new T.CylinderGeometry(.78,.78,1.25,16),new T.MeshBasicMaterial({color:0xffe8ad}));
  beacon.position.set(23,9.08,headland);scene.add(beacon);
  for(let n=0;n<8;n++){
    const angle=n*Math.PI/4;
    put('beam',23+Math.cos(angle)*.82,9.08,headland+Math.sin(angle)*.82,.08,1.35,.08,'#394244');
  }
  put('crown',23,10.3,headland,1.5,1.2,1.5,'#68513c');
  const harbor=stationZ(4)+6;
  put('rock',26,.25,harbor,6.3,1.3,2,'#414f4a');
  put('beam',27,1.65,harbor,4.4,1.9,2.4,'#b3b0a0');
  put('trunk',27,3.5,harbor,.43,2.1,.43,'#735043');
  for (const i of [5,6]) {
    const x=-14,z=stationZ(i)-3, y=ground(x,z);
    put('beam',x,y+2,z,6.4,4,4.4,i===5?'#e7d6b4':'#bcb29b');
    put('crown',x,y+4.5,z,5.3,2.9,3.8,'#645042',0,.6);
    put('beam',x,y+1.2,z+2.25,1.1,2.4,.15,'#77563d');
    for (const dx of [-2,2]) put('beam',x+dx,y+2.6,z+2.26,1.15,1.4,.1,'#476d69');
  }
  // Weathered gateway, stone footings and diagonal timber braces.
  for(const x of [-5.6,5.6]){
    obstacles.push({x,z:6,radius:.7,height:7.5});
    put('rock',x,.6,6,1.35,1.25,1.2,'#827e69');
    put('trunk',x,4,6,.48,7.6,.48,'#765038');
    put('beam',x*.82,5.95,6,.34,2.9,.42,'#9c7048',0,0,-Math.sign(x)*.75);
  }
  put('beam',0,7.1,6,13.7,.70,.82,'#795336');
  function sign(lines,width,height,x,y,z) {
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=Math.round(1024*height/width);
    const c=canvas.getContext('2d'), h=canvas.height;
    c.fillStyle='#4b3324';c.fillRect(0,0,1024,h);
    for(let i=0;i<220;i++){
      c.strokeStyle=random()>.5?'#ffffff0c':'#0000001f'; const v=random()*h;
      c.beginPath();c.moveTo(0,v);c.bezierCurveTo(260,v-4,610,v+5,1024,v+random()*3);c.stroke();
    }
    c.strokeStyle='#ddc086';c.lineWidth=4;c.strokeRect(16,12,992,h-24);
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#ffe7af';
    c.font='bold '+Math.round(h*.34)+'px Georgia';c.fillText(lines[0].toUpperCase(),512,h*.43,930);
    c.font='600 '+Math.round(h*.15)+'px sans-serif';c.fillText(lines[1].toUpperCase(),512,h*.76,920);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const panel=new T.Mesh(new T.BoxGeometry(width,height,.32),new T.MeshLambertMaterial({color:'#65472e'}));
    panel.position.set(x,y,z);scene.add(panel);
    const face=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map}));
    face.position.set(x,y,z+.17);scene.add(face);return face;
  }
  sign(['Visitor Entrance','T H E   N A T I O N A L   P A R K S   J O U R N A L'],7.5,1.65,0,6.72,6.46);
  // Warm lamps on the entrance and exhibit posts lead the eye through the dark.
  function lantern(x,y,z) {
    const globe=new T.Mesh(new T.CylinderGeometry(.19,.22,.56,8),new T.MeshBasicMaterial({color:0xffda8c}));
    globe.position.set(x,y,z);scene.add(globe);
    put('trunk',x,y-.33,z,.25,.13,.25,'#333536');
    put('crown',x,y+.38,z,.34,.22,.34,'#474641');
    for(const dx of [-.19,.19]) put('beam',x+dx,y,z,.035,.62,.055,'#464136');
  }
  for(const x of [-5.6,5.6]){
    lantern(x,3.2,6.64);
    const lamp=new T.PointLight(0xffb660,38,11);lamp.position.set(x,3.2,7);scene.add(lamp);
  }
  const markers=stops.map((stop,i)=>{
    const z=stationZ(i),x=stationX(i),y=ground(x,z);
    const page=wayside(scene,stop,x,y,z,invalidate);
    page.userData.stop=i;
    for(const dx of [-1,1]){
      const base=ground(x+dx,z)-.12;
      const top=y+1.29;
      put('beam',x+dx,(base+top)/2,z,.14,top-base,.14,'#b49a7c');
    }
    put('trunk',x-1.85,y+.85,z,.16,1.7,.16,'#bc9f74');
    lantern(x-1.85,y+1.98,z);
    return page;
  });
  for(const [shape,items] of batches){
    const surfaceMaterial=shape==='needles' ? redwoodBough(random) : new T.MeshLambertMaterial({
      flatShading:shape==='rock',map:shape==='rock'?stone:shape==='trunk'?bark:shape==='beam'?timber:null
    });
    // Short batches let the frustum cull the forest behind the player.
    const cells=new Map();
    for(const item of items) {
      const matrix=item[0].elements;
      const key=Math.floor(matrix[12]/32)+','+Math.floor(matrix[14]/36);
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(item);
    }
    for(const cell of cells.values()){
      const mesh=new T.InstancedMesh(shapes[shape],surfaceMaterial,cell.length);
      mesh.castShadow=!['needles','blade'].includes(shape);
      mesh.receiveShadow=true;
      cell.forEach(([matrix,paint],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(paint));});
      scene.add(mesh);
    }
  }
  return {
    markers:markers.flat(),
    canStand(x,z,altitude) {
      return !obstacles.some(p=>altitude<p.height && Math.abs(x-p.x)<p.radius+.32 && Math.hypot(x-p.x,z-p.z)<p.radius+.32);
    },
    updateAtmosphere(x,z,time) {
      tide.uniforms.time.value=time;
      const clearing=1-T.MathUtils.smoothstep(z,-56,-29);
      const inland=1-T.MathUtils.smoothstep(z,-185,-142);
      blend(woods,1-clearing,x,z);
      blend(coast,clearing*(1-inland),x,z);
      blend(desert,inland,x,z);
    }
  };
}
