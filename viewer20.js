
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

import {applyWebMaterials} from './web-assets/garden-materials.js?v=1';
const $=id=>document.getElementById(id);
const FULL='web-assets/courtyard_v12_web_fixed.glb?v=20261208-repair1';
const hd=new URLSearchParams(location.search).has('hd');const MODEL=hd?FULL:'web-assets/fast/court.glb?v=19';if(hd)$('quality').value='1.5';let renderer;try{renderer=new THREE.WebGLRenderer({canvas:$('canvas'),antialias:hd,powerPreference:'high-performance'});}catch(e){$('status').textContent='WebGL недоступен. Открой ракурсы сада по ссылке выше. '+e.message;throw e}
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
let dirty=true,ready=false,lastFrame=-Infinity;function invalidate(){dirty=true}
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9ca9b0);const pmrem=new THREE.PMREMGenerator(renderer);const room=new RoomEnvironment();scene.environment=pmrem.fromScene(room,.05).texture;room.dispose();
const camera=new THREE.PerspectiveCamera(55,1,.04,180);camera.position.set(13,10,19);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.075;controls.minDistance=.12;controls.maxDistance=100;controls.maxPolarAngle=Math.PI-.03;controls.target.set(0,1.5,0);
controls.addEventListener('change',invalidate);window.addEventListener('input',invalidate);window.addEventListener('click',invalidate);
const hemi=new THREE.HemisphereLight(0xe4efff,0x746e60,1.15);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff3df,2.4);sun.position.set(12,14,7);sun.target.position.set(0,0,0);sun.castShadow=true;sun.shadow.mapSize.set(hd?2048:1024,hd?2048:1024);Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:.1,far:65});sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;sun.shadow.normalBias=.009;sun.shadow.bias=-.00015;sun.shadow.camera.updateProjectionMatrix();scene.add(sun,sun.target);
const fill=new THREE.DirectionalLight(0xb7d1ff,.3);fill.position.set(8,9,-12);scene.add(fill);
const pendant=new THREE.PointLight(0xffcf96,4.2,3.8,2);pendant.position.set(5.67,2.52,-7.2);scene.add(pendant);
let root=null,cams=[],active=4,mode=new URLSearchParams(location.search).has('night')?'night':'day',walking=false,envs={},originalLights=[],emissives=[],keys=new Set(),drag=null;const clock=new THREE.Clock();
function resize(){invalidate();const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,+$('quality').value));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}window.addEventListener('resize',resize);$('quality').onchange=()=>{resize();const enable=$('shadows').checked;$('shadows').checked=enable;renderer.shadowMap.enabled=enable;sun.castShadow=enable;sun.shadow.needsUpdate=true;refreshElements()};resize();
function setMode(m){invalidate();mode=m;sky(m);root?.traverse(o=>{if(o.material?.name==='Opal')o.material.emissiveIntensity=m==='day'?.15:2.1});sun.shadow.needsUpdate=true;const day=m==='day';pendant.intensity=day?6.4:8.6;scene.background.set(day?0xd4e1e4:0x273342);if(envs[m])scene.environment=envs[m];scene.environmentIntensity=day?.43:.29;hemi.intensity=day?.27:.12;sun.intensity=day?2.65:.15;fill.intensity=day?.09:.04;for(const [l,i] of originalLights){l.visible=!day&&!l.isDirectionalLight;l.intensity=i*.50;}for(const [mat,i] of emissives)mat.emissiveIntensity=day?i*.18:i;renderer.toneMappingExposure=day?1:1.12;$('exposure').value=renderer.toneMappingExposure;$('expVal').textContent=renderer.toneMappingExposure.toFixed(2);$('day').classList.toggle('active',day);$('night').classList.toggle('active',!day)}
$('day').onclick=()=>setMode('day');$('night').onclick=()=>setMode('night');$('exposure').oninput=e=>{renderer.toneMappingExposure=+e.target.value;$('expVal').textContent=(+e.target.value).toFixed(2)};$('shadows').onchange=e=>{renderer.shadowMap.enabled=e.target.checked;sun.castShadow=e.target.checked;sun.shadow.needsUpdate=true};
function stopWalk(){walking=false;controls.enabled=true;keys.clear();drag=null}
const gardenViews=[{"position":[1,1.76,7.7],"target":[0.5,1.8,-2.1],"fov":44},{"position":[-10.89,1.22,2.77],"target":[-7.15,.94,-.98],"fov":54},{"position":[3.19,1.12,8.29],"target":[5.32,.32,-1.52],"fov":51},{"position":[16,25,18],"target":[0,0,0],"fov":37},{"position":[1.64,1.74,4.87],"target":[-1.42,1.72,-1.15],"fov":42},{"position":[3.72,1.36,-6.32],"target":[5.88,1.34,-7.80],"fov":63}];
function setGardenView(v,i){
 stopWalk();const damping=controls.enableDamping;controls.enableDamping=false;controls.update();
 camera.position.fromArray(v.position);controls.target.fromArray(v.target);camera.fov=v.fov;
 camera.up.set(0,1,0);camera.updateProjectionMatrix();controls.update();controls.enableDamping=damping;
 active=i;document.querySelector('a[href*="hd="]').href='?v=20&hd=1&cam='+(i??4)+(mode==='night'?'&night=1':'');document.querySelectorAll('[data-cam]').forEach(b=>b.classList.toggle('active',+b.dataset.cam===i));
 window.courtyardCameraReport={active:i,position:camera.position.toArray(),target:controls.target.toArray()};
}
gardenViews.push({position:[.28,.94,.13],target:[-1.78,.53,-1.27],fov:47},{position:[2.47,5.25,-2.16],target:[5.05,4.27,-6.27],fov:39});
gardenViews.push({position:[6.85,5.48,1.53],target:[-.84,1.33,-2.36],fov:44},{position:[1.65,1.44,.55],target:[1.655,1.34,-6.69],fov:49});
function choose(i){if(!root)return;const v=gardenViews[i];if(v)setGardenView(v,i);else fit()}
function fit(){if(!root)return;setGardenView({position:[19,17,21],target:[0,1.4,0],fov:44},null)}
document.querySelectorAll('[data-cam]').forEach(b=>b.onclick=()=>choose(+b.dataset.cam));

window.addEventListener('keydown',e=>{if(walking&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){keys.add(e.code);e.preventDefault()}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
renderer.domElement.addEventListener('pointerdown',e=>{if(walking&&e.button===0){drag=[e.clientX,e.clientY];renderer.domElement.setPointerCapture(e.pointerId)}});
renderer.domElement.addEventListener('pointermove',e=>{if(walking&&drag){camera.rotation.y-=(e.clientX-drag[0])*.003;camera.rotation.x=THREE.MathUtils.clamp(camera.rotation.x-(e.clientY-drag[1])*.003,-1.45,1.45);drag=[e.clientX,e.clientY]}});
for(const k of ['pointerup','pointercancel'])renderer.domElement.addEventListener(k,()=>drag=null);
function zoom(s){if(walking){camera.position.addScaledVector(camera.getWorldDirection(new THREE.Vector3()),s*.5);return}camera.position.sub(controls.target).multiplyScalar(s>0?.8:1.25).add(controls.target);controls.update()}
$('plus').onclick=()=>zoom(1);$('minus').onclick=()=>zoom(-1);$('close').onclick=()=>document.body.classList.add('collapsed');$('openPanel').onclick=()=>document.body.classList.remove('collapsed');$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
const hdr=new RGBELoader();
const textures=new THREE.TextureLoader(),humus=textures.load('web-assets/pbr-v12/soil-color.jpg',invalidate),relief=textures.load('web-assets/pbr-v12/soil-height.jpg',invalidate);
humus.colorSpace=THREE.SRGBColorSpace;
for(const t of [humus,relief])t.wrapS=t.wrapT=THREE.RepeatWrapping;

const requested=new Set();
function sky(k){if(requested.has(k))return;requested.add(k);hdr.load('web-assets/courtyard_'+k+'.hdr',t=>{envs[k]=pmrem.fromEquirectangular(t).texture;t.dispose();if(mode===k){scene.environment=envs[k];invalidate()}},undefined,e=>{requested.delete(k);console.warn('HDRI '+k,e)})}sky(mode);
function kelvin(k){const t=k/100;return new THREE.Color().setRGB(Math.min(1,t<=66?1:1.292936*Math.pow(t-60,-.133205)),Math.min(1,Math.max(0,t<=66?.390082*Math.log(t)-.631841:1.129891*Math.pow(t-60,-.075515))),Math.min(1,Math.max(0,t>=66?1:t<=19?0:.543206*Math.log(t-10)-1.196254)),THREE.SRGBColorSpace)}
fetch('web-assets/courtyard_lights.json?v=18').then(r=>{if(!r.ok)throw Error('lights');return r.json()}).then(data=>{for(const d of data){if(!hd&&/upper|rear warm|lounge ceiling warm 0[13]/.test(d.name))continue;const col=d.use_temperature?kelvin(d.temperature):new THREE.Color(...d.color);const l=new THREE.SpotLight(col,d.watts*.9,8,Math.PI*.40,.65,2);l.position.fromArray(d.position);l.target.position.copy(l.position).add(new THREE.Vector3().fromArray(d.direction));scene.add(l,l.target);originalLights.push([l,l.intensity]);}setMode(mode)}).catch(e=>console.warn('Web light mapping',e));

const draco=new DRACOLoader();draco.setWorkerLimit(2);draco.setDecoderPath('web-assets/fast/');draco.preload();const loader=new GLTFLoader().setDRACOLoader(draco);

const baseByName=new Map(), elementLayers=new Map();
let refreshBusy=false,refreshQueued=false;
window.courtyardElements={loads:0,checks:0,versions:{},errors:[]};
function indexBase(gltf){
 const defs=gltf.parser.json.nodes||[];
 root.traverse(o=>{const a=gltf.parser.associations.get(o),n=a&&Number.isInteger(a.nodes)?defs[a.nodes]?.name:null;
 if(n&&!baseByName.has(n))baseByName.set(n,o);
 if(o.userData?.name&&!baseByName.has(o.userData.name))baseByName.set(o.userData.name,o);
 if(o.name&&!baseByName.has(o.name))baseByName.set(o.name,o)});
}
function disposeElement(obj){
 const geo=new Set(),mats=new Set(),tex=new Set();
 obj.traverse(o=>{if(o.geometry)geo.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){mats.add(m);for(const v of Object.values(m))if(v?.isTexture)tex.add(v)}});
 for(const t of tex)t.dispose();for(const m of mats)m.dispose();for(const g of geo)g.dispose();obj.removeFromParent();
}
const obsoleteGardenObjects=["Sculptural pine — trunk","Sculptural pine — needle pads","V04 overhead garden canopy","V04 distant garden canopy","V07 maple fine branch network","V09 side garden tree — rooted trunk and branches","V09 rear garden tree — rooted trunk and branches","V09 side garden rooting soil","V09 rear external rooting soil","Acer V12 photographic leaf QA"];
function hideObsoleteTrees(){for(const n of obsoleteGardenObjects){const o=baseByName.get(n);if(o)o.visible=false}}
function syncBaseVisibility(){
 for(const o of new Set(baseByName.values()))if(o.userData._elementHidden){o.visible=true;delete o.userData._elementHidden}
 for(const layer of elementLayers.values())for(const name of layer.replace){const o=baseByName.get(name);if(o){o.visible=false;o.userData._elementHidden=true}}
 hideObsoleteTrees();
}
function connectGate(){
 const gate=elementLayers.get('gate20')?.obj,arch=elementLayers.get('tea-architecture')?.obj,garden=elementLayers.get('natural-garden')?.obj;
 if(!gate||!arch||!garden)return;
 const floor=baseByName.get('V03 rear gallery floor');if(floor)floor.position.y=-.006;
 arch.traverse(o=>{if(o.isMesh&&/V03 basalt|V12 paving/.test(o.material.name))o.visible=false});
 let tile;
 garden.traverse(o=>{if(o.isMesh&&o.geometry.index&&o.material.name.startsWith('V12 paving'))tile=o});
 if(!tile||tile.userData.runout)return;
 const g=tile.geometry,a=g.attributes.position,idx=g.index.array;
 const row=[];for(let i=0;i<idx.length;i+=3){
  if(a.getZ(idx[i]) < -4.012 && a.getZ(idx[i+1]) < -4.012 && a.getZ(idx[i+2]) < -4.012)row.push(idx[i],idx[i+1],idx[i+2]);
 }
 if(!row.length)throw Error('Missing end tile');
 tile.userData.runout=true;
 for(const [from,to] of [[5.389,6.476],[6.494,7.573]]){
  const geom=new THREE.BufferGeometry();
  for(const name of ['position','normal','uv']){
   const attr=g.attributes[name];if(!attr)continue;
   const data=new Float32Array(row.length*attr.itemSize);
   row.forEach((v,i)=>{for(let j=0;j<attr.itemSize;j++)data[i*attr.itemSize+j]=attr.array[v*attr.itemSize+j];
    if(name==='position')data[i*3+2]=-from+(a.getZ(v)+4.021)*(to-from)/1.35;
    if(name==='uv')data[i*2+1]+=from/1.5;
   });
   geom.setAttribute(name,new THREE.BufferAttribute(data,attr.itemSize));
  }
  geom.computeBoundingBox();const end=new THREE.Mesh(geom,tile.material);end.name='Gate landing';end.receiveShadow=true;tile.add(end);
 }
}

async function refreshElements(){
 if(!root)return;if(refreshBusy){refreshQueued=true;return;}refreshBusy=true;window.courtyardElements.checks++;
 try{
  const manifestPath='web-assets/elements/manifest.json?format=3&v=20';
  
  let response;
  response=await fetch(manifestPath,{cache:'no-cache'});
  if(!response.ok)throw Error('manifest '+response.status);
  const manifest=await response.json();if(!Array.isArray(manifest.layers))throw Error('invalid manifest');
  const low=+$('quality').value<=1;
  const layers=manifest.layers.flatMap(e=>low&&e.lowVersion===e.version&&e.lowParts?[e,...e.lowParts]:[e]);
  const fast=+$('quality').value<1&&!hd;
  const buffers=new Map();let loaded=0;
  if(!ready){
   for(const e of layers){
    const path=fast&&e.fast&&e.fastVersion===e.version?e.fast:low&&e.lowFile&&(!e.lowVersion||e.lowVersion===e.version)?e.lowFile:e.file;
    const url=new URL(path,location.href);if(url.origin!==location.origin)continue;url.searchParams.set('v',e.version);
    buffers.set(url.href,fetch(url,{signal:AbortSignal.timeout(60000)}).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(b=>{loaded++;$('fill').style.width=(20+loaded*5)+'%';$('status').textContent='Загружено моделей '+loaded+' из '+layers.length;return b}).catch(()=>null));
   }
  }
  const present=new Set();let updates=0,failures=0;
  for(const entry of layers){
   if(!entry.id||!entry.version||!entry.file||!Array.isArray(entry.replace)){failures++;continue}
   present.add(entry.id);const file=fast&&entry.fast&&entry.fastVersion===entry.version?entry.fast:low&&entry.lowFile&&(!entry.lowVersion||entry.lowVersion===entry.version)?entry.lowFile:entry.file;
   const signature=entry.version+'|'+file;const previous=elementLayers.get(entry.id);
   if(previous?.signature===signature){if(JSON.stringify(previous.replace)!==JSON.stringify(entry.replace)&&entry.replace.every(n=>baseByName.has(n))){previous.replace=entry.replace;updates++}continue;}
   try{
    if(!entry.replace.every(n=>baseByName.has(n)))throw Error('base object missing: '+entry.replace.filter(n=>!baseByName.has(n)).join(', '));
    const u=new URL(file,location.href);if(u.origin!==location.origin)throw Error('external element');
    u.searchParams.set('v',entry.version);
    let gltf;
    try{const bytes=await buffers.get(u.href);buffers.delete(u.href);gltf=bytes?await loader.parseAsync(bytes,new URL('.',u).href):await loader.loadAsync(u.href);
    if(!ready&&loaded===layers.length){$('status').textContent='Сборка сада · '+(elementLayers.size+1)+' из '+layers.length;$('fill').style.width=(70+2*elementLayers.size)+'%'}}catch(e){if(file===entry.file||!/^web-assets\/elements\/[\w.-]+\.glb$/.test(entry.file))throw e;gltf=await loader.loadAsync(entry.file+'?v='+encodeURIComponent(entry.version))}
    const obj=gltf.scene;
    if(entry.id==='gate20'){
     obj.traverse(o=>{
      const m=o.material;if(!m)return;
      if(m.name==='Glazing'){
       o.material=new THREE.MeshPhysicalMaterial({color:0xbadad7,roughness:.08,transparent:true,opacity:.155,depthWrite:false,side:THREE.DoubleSide,metalness:.15,envMapIntensity:1.75,clearcoat:1,clearcoatRoughness:.06});o.material.name='Garden door glass';
      }
      if(m.name==='Walnut')m.name='vertical timber';
      if(m.name==='Passage')m.name='honed plinth arch';
      if(m.name==='Brass'||m.name==='Reveal'){m.metalness=.72;m.roughness=.38}
     });
     await applyWebMaterials(obj,{water:false});
     obj.traverse(o=>{if(o.material?.name==='honed plinth arch')o.material.color.setRGB(.145,.168,.161)});
    }
    
    if(entry.id==='natural-garden')obj.traverse(o=>{
     const m=o.material;if(!m)return;
     if(m.name.includes('flower_heliophila')){m.color.setRGB(.39,.45,.28);m.roughness=.92}
     if(m.name.includes('moss living shoot')){m.color.setRGB(.22,.31,.095);m.roughness=.92}
     if(m.name.startsWith('V12 paving')){m.color.setRGB(.55,.53,.49);m.roughness=.86}
     if(m.name.includes('rock_moss_set')){
      m.roughness=.76;m.clearcoat=.025;m.normalScale?.multiplyScalar(1.45);
      const a=o.geometry.attributes.position,cols=new Float32Array(3*a.count);
      for(let i=0;i<a.count;i++){
       const x=a.getX(i),y=a.getY(i),z=a.getZ(i),v=.61+.12*Math.sin(16*y+3*x+Math.sin(z*12))+.08*Math.sin(46*x-14*z+y*15);
       const b=v*(.51+.49*THREE.MathUtils.smoothstep(y,-.04,.22));
       cols.set([b*.93,b,b*.96],3*i)
      }
      o.geometry.setAttribute('color',new THREE.BufferAttribute(cols,3));m.vertexColors=true;
     }
    });
    if(entry.id==='bank19'||entry.id==='acer19'){
     obj.traverse(o=>{
      const m=o.material;if(!m)return;
      if(m.name==='Root')m.name='Acer bark — grey brown';
      if(m.name.startsWith('Moss')){
       const a=o.geometry.attributes.position,uv=new Float32Array(a.count*2);
       for(let i=0;i<a.count;i++){uv[2*i]=a.getX(i)*2.1;uv[2*i+1]=a.getZ(i)*2.1}
       o.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
       m.map=humus;m.bumpMap=relief;m.bumpScale=.008;m.color.multiplyScalar(2.4);m.roughness=.94
      }
      if(/Wine|Red|Copper$|Coral/.test(m.name)){m.emissive.copy(m.color);m.emissiveIntensity=.041}
     });
     if(entry.id==='acer19')await applyWebMaterials(obj,{water:false})
    }
    if(entry.id==='maple'||entry.id==='acer_growth18')polishAcer(obj);
    if(entry.id==='tea-architecture')obj.traverse(o=>{if(/woven rush|igusa/i.test(o.material?.name))rush(o)});
    if(entry.id==='roji18'){
     obj.traverse(o=>{if(o.material?.name==='Basalt')o.material.name='honed plinth natural';});
     await applyWebMaterials(obj,{water:false});
     obj.traverse(o=>{if(o.material?.name==='honed plinth natural')o.material.color.setRGB(.14,.16,.135)});
    }
    if(entry.id==='maple')obj.traverse(o=>{
     const m=o.material;if(!m?.name?.includes('aged bark'))return;
     m.normalScale?.multiplyScalar(1.64);m.color.multiplyScalar(1.09);m.roughness=.91
    });
    if(entry.id==='roji18')obj.traverse(o=>{
     if(o.material?.name==='Opal'){o.material.emissiveIntensity=mode==='day'?.15:2.1;o.castShadow=false}
    });
    if(entry.id==='tea-architecture'){
     obj.traverse(o=>{const m=o.material;if(!m)return;
      if(/celadon|porcelain|stoneware/.test(m.name)){m.roughness=.28;m.envMapIntensity=1.28}
      if(/flax linen|Murazome/.test(m.name)){m.roughness=.89}
     });
     const transfer=await applyWebMaterials(obj,{water:false});if(transfer.errors.length)window.courtyardElements.errors.push(...transfer.errors)}obj.name='element:'+entry.id;
    if(entry.id==='tea-architecture'){
      obj.traverse(o=>{if(o.isMesh&&o.material?.name?.includes('clear glazing')){const m=o.material;m.transmission=0;m.transparent=true;m.opacity=.135;m.depthWrite=false;m.roughness=.14;m.metalness=.22}});
    }
    obj.traverse(o=>{if(o.isMesh){o.castShadow=entry.id!=="tsuki"&&!(o.material?.transmission>.45||o.material?.opacity<.55);o.receiveShadow=true}});
    if(entry.id==='koi-pond'){
     const fish=[];obj.traverse(o=>{if(Array.isArray(o.userData?.koi_path))fish.push(o)});
     for(const o of fish)o.removeFromParent();
     window.courtyardKoiCount=0;window.courtyardFishRemoved=fish.length;
     trimOutsideFoundation(obj);
    }
    root.add(obj);elementLayers.set(entry.id,{obj,signature,replace:entry.replace,label:entry.id==='koi-pond'?'Пруд · без рыб':entry.label||entry.id});
    syncBaseVisibility();connectGate();if(previous)disposeElement(previous.obj);
    window.courtyardElements.loads++;window.courtyardElements.versions[entry.id]=entry.version;updates++;
   }catch(e){failures++;window.courtyardElements.errors.push(String(e));console.warn('Element '+entry.id,e)}
  }
  for(const [id,layer] of elementLayers)if(!present.has(id)){updates++;disposeElement(layer.obj);elementLayers.delete(id);delete window.courtyardElements.versions[id]}
  syncBaseVisibility();connectGate();
  if(updates||failures||!ready){sun.shadow.needsUpdate=true;invalidate();$('status').textContent=failures?'Не загрузилось слоёв: '+failures:'Сад · '+elementLayers.size+' слоёв'}
 }catch(e){window.courtyardElements.errors.push(String(e));$('status').textContent='Ошибка загрузки слоёв';console.warn('Элементы: '+e.message+' (основная сцена сохранена)')}
 finally{refreshBusy=false;if(refreshQueued){refreshQueued=false;queueMicrotask(refreshElements)}}
}

setInterval(()=>{if(ready&&!document.hidden)refreshElements()},60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){invalidate();if(ready)refreshElements()}});

loader.load(MODEL,async gltf=>{try{root=gltf.scene;
 root.traverse(o=>{
  if(o.isMesh&&/V03 lounge floor$/.test(o.name.replace(/_/g,' '))){
   const pos=o.geometry.attributes.position;
   for(let i=0;i<pos.count;i++)if(pos.getY(i)>.03)pos.setY(i,pos.getY(i)+.01967);
   pos.needsUpdate=true;o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere()
  }
 });$('status').textContent='Перенос PBR-материалов…';const report=await applyWebMaterials(root);scene.add(root);indexBase(gltf);hideObsoleteTrees();installGardenWaterCorrection(root);const seen=new Set();root.traverse(o=>{if(o.isMesh){o.castShadow=!o.userData.webWater;o.receiveShadow=!o.userData.webWater;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;if(m.transmission>0.5)o.castShadow=false;if(seen.has(m))continue;seen.add(m);if(m.emissive&&m.emissive.getHex()!==0)emissives.push([m,m.emissiveIntensity]);if(m.transmission>0.5)o.castShadow=false;}}if(o.isLight)originalLights.push([o,o.intensity]);});cams=gltf.cameras;setMode(mode);choose(Number(new URLSearchParams(location.search).get('cam')??4));$('fill').style.width='20%';$('status').textContent='Подключаю слои · '+gardenViews.length+' камер · PBR '+report.materials+(report.errors.length?' · ошибки '+report.errors.length:'');await refreshElements();ready=true;$('fill').style.width='95%';$('status').textContent='Подготовка первого кадра…';invalidate();}catch(e){$('status').textContent='Ошибка PBR: '+e.message;console.error(e)}},e=>{$('status').textContent='Загрузка 3D: '+(e.loaded/1048576).toFixed(1)+' МБ';if(e.total)$('fill').style.width=(Math.min(1,e.loaded/e.total)*18)+'%'},e=>{$('status').textContent='Ошибка загрузки 3D: '+(e.message||e.error||e.type||'неизвестная ошибка');console.error(e)});
renderer.domElement.addEventListener('webglcontextlost',e=>{$('status').textContent='Потерян контекст WebGL. Перезагрузи страницу.'});

let gardenPond=null, wallFilm=null, wallFlowNormal=null;
const wakeTime={value:0};
const outerFoundationPlane=new THREE.Plane(new THREE.Vector3(-1,0,0),8.18);
function trimOutsideFoundation(obj){
 renderer.localClippingEnabled=true;
 obj.traverse(o=>{
  if(!o.isMesh)return;
  for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(!m)continue;m.clippingPlanes=[outerFoundationPlane,new THREE.Plane(new THREE.Vector3(1,0,0),11.66),new THREE.Plane(new THREE.Vector3(0,0,1),8.8)];m.clipShadows=true;m.needsUpdate=true;
  }
 });
}
function polishAcer(obj){
 obj.updateMatrixWorld(true);
 const v=new THREE.Vector3();
 obj.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry, a=g.attributes.position, inv=o.matrixWorld.clone().invert();
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);
   const {x,y,z}=v,b=Math.min(1,Math.max(0,y*2.7));
   v.x+=b*(.108*Math.sin(y*4.6+.55*z)+.031*Math.sin(z*3+y*8)+.008*Math.sin(z*18+y*14));
   v.z+=b*(.096*Math.cos(x*2.7+y*3)+.033*Math.sin(y*8.2-x*3)+.009*Math.cos(x*16+z*13));
   v.y+=b*(.054*Math.sin(x*3.6+z*2.3)+.013*Math.sin(z*10+x*9));
   v.applyMatrix4(inv);a.setXYZ(i,v.x,v.y,v.z);
  }
  a.needsUpdate=true;g.computeBoundingSphere();g.computeBoundingBox();
  if(o.material.name.includes('aged bark')){g.computeVertexNormals();o.material.color.setRGB(.63,.53,.44)}
  if(o.material.name.includes('photo leaf')){o.material.alphaToCoverage=true;o.material.map.anisotropy=4}
 });
}
function rush(o){
 const g=o.geometry,a=g.attributes.position,uv=new Float32Array(a.count*2);
 for(let i=0;i<a.count;i++){uv[i*2]=a.getX(i)*3.2;uv[i*2+1]=a.getZ(i)*3.2}
 g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
 const data=new Uint8Array(512*512*4);
 for(let j=0;j<512;j++)for(let i=0;i<512;i++){
  const w=Math.sin(i*Math.PI/16),v=Math.sin(j*Math.PI/4+.4*w),t=205+21*v+9*w+6*Math.cos(i*.025+j*.61);
  data.set([t,t,t,255],4*(512*j+i))
 }
 const m=o.material,t=new THREE.DataTexture(data,512,512);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;
 m.map=m.bumpMap=t;m.bumpScale=.00065;m.roughness=.91
}

function installWallFilm(root){
 const old=[];root.traverse(o=>{
  if(o.isMesh&&/cascading water ribbons|irregular waterfall stream filaments|splash microdroplets/i.test(o.name.replace(/_/g,' ')))old.push(o)
 });
 for(const o of old){o.visible=false;o.userData.webWater=true}
 const ny=300,nz=44,positions=[],uv=[],indices=[];
 for(let j=0;j<=nz;j++){
  const u=j/nz,z=-.110+4.31*u;
  for(let i=0;i<=ny;i++){
   const y=-8.12+14.70*i/ny;
   const x=7.766-.069*Math.exp(-u*30)+.0015*Math.sin(y*37+z*2.9)+.0008*Math.sin(y*71-z*8);
   positions.push(x,z,-y);uv.push((y+8.12)/14.7,(z+.11)/4.31);
  }
 }
 for(let j=0;j<nz;j++)for(let i=0;i<ny;i++){
  const k=j*(ny+1)+i;indices.push(k,k+ny+1,k+ny+2,k,k+ny+2,k+1);
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
 // Small anisotropic normal variation, translated down the wall continuously.
 const N=128,data=new Uint8Array(N*N*4);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const u=x/N*2*Math.PI,v=y/N*2*Math.PI;
  const dx=.065*Math.sin(7*u+v+.9*Math.sin(3*u-2*v))+.035*Math.sin(13*u-2*v);
  const dy=.018*Math.sin(3*v+4*u)+.012*Math.cos(5*v-9*u);
  const n=1/Math.hypot(dx,dy,1),k=4*(y*N+x);
  data[k]=Math.round(127.5*(1+dx*n));data[k+1]=Math.round(127.5*(1+dy*n));data[k+2]=Math.round(127.5*(1+n));data[k+3]=255;
 }
 wallFlowNormal=new THREE.DataTexture(data,N,N,THREE.RGBAFormat);
 wallFlowNormal.wrapS=wallFlowNormal.wrapT=THREE.RepeatWrapping;
 wallFlowNormal.repeat.set(18,2.4);wallFlowNormal.magFilter=THREE.LinearFilter;wallFlowNormal.minFilter=THREE.LinearMipmapLinearFilter;wallFlowNormal.generateMipmaps=true;wallFlowNormal.needsUpdate=true;
 const material=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.024,metalness:0,transmission:.94,ior:1.333,thickness:.006,normalMap:wallFlowNormal,normalScale:new THREE.Vector2(.64,.39),side:THREE.FrontSide,envMapIntensity:1.0});
 if(!hd){material.transmission=0;material.transparent=true;material.opacity=.29;material.depthWrite=false;material.metalness=.42}
 wallFilm=new THREE.Mesh(geometry,material);wallFilm.name='Continuous descending water film';wallFilm.userData.webWater=true;wallFilm.castShadow=false;wallFilm.receiveShadow=false;root.add(wallFilm);
 // Visible origin under the stone coping; a slim dark distributor lip.
 const lip=new THREE.Mesh(new THREE.BoxGeometry(.115,.052,14.77),new THREE.MeshStandardMaterial({color:0x303732,roughness:.4}));
 lip.position.set(7.751,4.225,.77);lip.name='Water film distributor';root.add(lip);
 window.courtyardWaterFilmReport={vertices:positions.length/3,legacyHidden:old.length,downwardSpeed:1.10};
}
function installGardenWaterCorrection(root){
 window.courtyardWaterReport={mode:'mirror pond without fish',shader:'not found',surfaceCount:0};
 root.traverse(o=>{
  if(o.isMesh && /waterfall (dark stone|stone panels)|wet streaked waterfall stone/i.test(o.name.replace(/_/g,' '))){
   for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.color)m.color.setRGB(.075,.085,.081);
  }
  if(o.isMesh&&/site foundation/i.test(o.name.replace(/_/g,' ')))trimOutsideFoundation(o);
  const m=o.material;
  if(!m?.uniforms||!o.userData?.webWater)return;
  if(!m.uniforms.tRefractionMap){
    if(m.uniforms.tDiffuse&&m.fragmentShader?.includes('*.0018')){
      m.fragmentShader=m.fragmentShader.replace('*.0018','*.000025');m.needsUpdate=true;
      window.courtyardWaterReport.shader='calm reflection fallback';
    }
    return;
  }
  const pattern=/vec3 normal\s*=\s*normalize\(\s*vec3\(\s*normalColor\.r\s*\*\s*2\.0\s*-\s*1\.0,\s*normalColor\.b,\s*normalColor\.g\s*\*\s*2\.0\s*-\s*1\.0\s*\)\s*\)\s*;/;
  if(!pattern.test(m.fragmentShader)){window.courtyardWaterReport.shader='unmatched';return}
  m.uniforms.teaWakeTime=wakeTime;
  m.fragmentShader='uniform float teaWakeTime;\n'+m.fragmentShader.replace(pattern,"\n  vec2 pondP=(cameraPosition-vToEye).xz;\n  float t=teaWakeTime;\n  vec2 gradient=vec2(0.0016*sin(pondP.y*1.9-t*.39),0.0018*cos(pondP.x*1.4+t*.31));\n  float edge=max(0.0,7.71-pondP.x);\n  float mask=exp(-edge*4.6)*smoothstep(-.03,.025,edge);\n  gradient.x+=.038*mask*sin(edge*40.0-t*4.8+1.4*sin(pondP.y*2.0));\n  gradient.y+=.012*mask*cos(pondP.y*17.0+t*1.3);\n  vec3 normal=normalize(vec3(gradient.x,1.0,gradient.y));\n");
  m.fragmentShader=m.fragmentShader.replace(/coord\.z\s*\*\s*normal\.xz\s*\*\s*(?:0\.05|0\.016)/,'coord.z * normal.xz * 0.015');
  m.fragmentShader=m.fragmentShader.replace('mix( refractColor, reflectColor, reflectance )','mix( vec4(mix(refractColor.rgb,vec3(dot(refractColor.rgb,vec3(.2126,.7152,.0722))),.55)*vec3(.78,.93,1.02),1.), reflectColor, reflectance )');
  m.uniforms.color.value.set(0xd3e4ee);m.uniforms.reflectivity.value=.078;
  m.needsUpdate=true;gardenPond=o;
  window.courtyardWaterReport.shader='mirror reflection + refraction';window.courtyardWaterReport.surfaceCount++;
 });
 installWallFilm(root);
}
function updateGardenWater(t){
 wakeTime.value=t;
 if(wallFlowNormal)wallFlowNormal.offset.y=(t*1.10/4.31*2.4)%1;
}

function updateFallSpray(t){
 const layer=elementLayers.get('natural-garden')?.obj;
 if(!layer)return;
 if(!layer.userData.sprayNodes){const a=[];layer.traverse(o=>{if(Number.isFinite(o.userData?.spray_phase))a.push(o)});layer.userData.sprayNodes=a}
 for(const o of layer.userData.sprayNodes){const u=(t*3.1+o.userData.spray_phase)%1;o.position.x=-.15*u-(o.userData.spray_base_x||0);o.position.y=.34*u*(1-u)-(o.userData.spray_base_z||0)}
}
function frame(){requestAnimationFrame(frame);if(!ready||document.hidden)return;
 const now=performance.now(),preview=+$('quality').value<1;
 if(!dirty&&!walking&&(preview||now-lastFrame<1000/(+$('quality').value===1?12:24)))return;
 dirty=false;lastFrame=now;const dt=Math.min(.05,clock.getDelta());if(walking){const dir=camera.getWorldDirection(new THREE.Vector3());dir.y=0;dir.normalize();const right=new THREE.Vector3().crossVectors(dir,new THREE.Vector3(0,1,0));let a=0,b=0;if(keys.has('KeyW')||keys.has('ArrowUp'))a++;if(keys.has('KeyS')||keys.has('ArrowDown'))a--;if(keys.has('KeyD')||keys.has('ArrowRight'))b++;if(keys.has('KeyA')||keys.has('ArrowLeft'))b--;camera.position.addScaledVector(dir,a*dt*2).addScaledVector(right,b*dt*2)}else controls.update();updateGardenWater(performance.now()/1000);updateFallSpray(performance.now()/1000);renderer.render(scene,camera);if(!window.gardenDrawn){window.gardenDrawn=true;window.courtyardReady=true;$('still').hidden=true;$('slow').hidden=true;$('fill').style.width='100%';$('status').textContent='Сад · '+elementLayers.size+' слоёв'+(window.courtyardElements.errors.length?' · часть деталей недоступна':'');}}frame();
