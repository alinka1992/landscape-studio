import * as THREE from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {installPond,installFallMotion} from './tea-water.js?v=20261215-water2';
const base=new URL('./pbr-v12/',import.meta.url);
const texLoader=new THREE.TextureLoader(), cache=new Map();
async function tex(name,kind){
 const key=name+'-'+kind;if(!cache.has(key))cache.set(key,texLoader.loadAsync(new URL(key+'.jpg',base).href).then(t=>{t.colorSpace=kind==='color'?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.flipY=false;t.anisotropy=4;return t}));
 return cache.get(key);
}
let srcPromise;
const source=()=>srcPromise??=(fetch(new URL('source-materials.json',base)).then(r=>{if(!r.ok)throw Error('PBR '+r.status);return r.json()}));
const rgb=(m,c)=>m.color.setRGB(c[0],c[1],c[2],THREE.LinearSRGBColorSpace);
const projected={
 'Acer bark — grey brown': ['bark',[.43,.37,.31],[2.5,1.3,2.5],[.45,.85],.009],
 'Acer temporary web preview PBR': ['bark',[.43,.37,.31],[2.5,1.3,2.5],[.45,.85],.009],
 'V03 smoked oak': ['wood',[.65,.48,.35],[1.2,.38,1.2],[.22,.55],.002],
 'V03 charcoal gravel and soil': ['soil',[.26,.26,.23],[2.1,2.1,2.1],[.45,.85],.006],
 'V03 basalt — wet honed stone':['stone',[.16,.19,.19],[.6,.6,.6],[.26,.46],.0018],
 'V03 interior mineral stone':['marble',[.68,.62,.53],[.75,.75,.75],[.25,.48],.0018],
 'V05 black submerged basalt':['stone',[.045,.055,.05],[1.2,1.2,1.2],[.5,.75],.002],
 'V03 wet streaked waterfall stone':['stone',[.10,.13,.12],[.8,.65,.8],[.13,.37],.003],
 'V03 waterfall dark stone':['stone',[.10,.13,.12],[.8,.65,.8],[.17,.43],.003],
 'V10 silver grey architectural fascia':['marble',[.58,.58,.55],[.55,.55,.55],[.25,.46],.001],
 'Pine bark — weathered':['bark',[.35,.27,.19],[2.5,1.3,2.5],[.65,.9],.006],
};
const coordsVertex='varying vec3 vPbrPos; varying vec3 vPbrNormal;';
const coordsFrag=coordsVertex+`
vec4 pbrTri(sampler2D t,vec3 p,vec3 n){vec3 w=pow(abs(normalize(n)),vec3(5.0));w/=max(dot(w,vec3(1.0)),0.0001);return texture2D(t,p.zy)*w.x+texture2D(t,p.xz)*w.y+texture2D(t,p.xy)*w.z;}
float pbrNoise(vec3 p){vec3 i=floor(p);vec3 f=fract(p);f=f*f*(3.0-2.0*f);float n=dot(i,vec3(1.,57.,113.));return mix(mix(mix(fract(sin(n)*43758.5453),fract(sin(n+1.)*43758.5453),f.x),mix(fract(sin(n+57.)*43758.5453),fract(sin(n+58.)*43758.5453),f.x),f.y),mix(mix(fract(sin(n+113.)*43758.5453),fract(sin(n+114.)*43758.5453),f.x),mix(fract(sin(n+170.)*43758.5453),fract(sin(n+171.)*43758.5453),f.x),f.y),f.z);}
`;
function installCoords(s){
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+coordsVertex).replace('#include <begin_vertex>','#include <begin_vertex>\nvPbrPos=position;vPbrNormal=normal;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+coordsFrag);
}
function removeMaps(m){m.map=null;m.normalMap=null;m.roughnessMap=null;m.metalnessMap=null;m.bumpMap=null;}
async function tri(m,def){
 const [group,tint,scale,rough,height]=def;
 const [c,r,h]=await Promise.all([tex(group,'color'),tex(group,'rough'),tex(group,'height')]);
 removeMaps(m);rgb(m,tint);m.roughness=1;m.metalness=0;
 m.onBeforeCompile=s=>{
  installCoords(s);
  Object.assign(s.uniforms,{pbrColorMap:{value:c},pbrRoughMap:{value:r},pbrHeightMap:{value:h},pbrScale:{value:new THREE.Vector3(...scale)},pbrRough:{value:new THREE.Vector2(...rough)},pbrBump:{value:height}});
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D pbrColorMap; uniform sampler2D pbrRoughMap; uniform sampler2D pbrHeightMap; uniform vec3 pbrScale; uniform vec2 pbrRough; uniform float pbrBump;');
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=pbrTri(pbrColorMap,vPbrPos*pbrScale,vPbrNormal).rgb;');
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(pbrRough.x,pbrRough.y,pbrTri(pbrRoughMap,vPbrPos*pbrScale,vPbrNormal).r);');
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nfloat hPbr=pbrTri(pbrHeightMap,vPbrPos*pbrScale,vPbrNormal).r*pbrBump;vec3 pbrDx=dFdx(-vViewPosition);vec3 pbrDy=dFdy(-vViewPosition);vec3 pbrR1=cross(pbrDy,normal);vec3 pbrR2=cross(normal,pbrDx);float pbrDet=dot(pbrDx,pbrR1);vec3 pbrGrad=sign(pbrDet)*(dFdx(hPbr)*pbrR1+dFdy(hPbr)*pbrR2);normal=normalize(max(abs(pbrDet),0.0000001)*normal-pbrGrad);');
 };
 m.customProgramCacheKey=()=> 'courtyard-triplanar-v1';
 m.needsUpdate=true;
}
function foliage(m,p){
 removeMaps(m);rgb(m,p.color);m.roughness=p.roughness;m.metalness=0;m.side=THREE.DoubleSide;
 if(m.isMeshPhysicalMaterial){m.sheen=.12;rgb({color:m.sheenColor},p.color);m.sheenRoughness=.8;m.clearcoat=.025;m.clearcoatRoughness=.5;}
 if(p.ramp){m.onBeforeCompile=s=>{
  installCoords(s);
  s.uniforms.leafLow={value:new THREE.Color().setRGB(...p.ramp[0].slice(0,3))};s.uniforms.leafHigh={value:new THREE.Color().setRGB(...p.ramp[1].slice(0,3))};
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 leafLow;uniform vec3 leafHigh;');
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(leafLow,leafHigh,smoothstep(.18,.85,pbrNoise(vPbrPos*35.0)));');
 };m.customProgramCacheKey=()=> 'courtyard-leaf-ramp-v1';}
 m.needsUpdate=true;
}
async function paving(m,slate){
 const [c,n,r]=await Promise.all([tex('stone','color'),tex('stone','normal'),tex('stone','rough')]);
 removeMaps(m);m.map=c;m.normalMap=n;m.normalScale.set(.32,.32);m.roughnessMap=r;rgb(m,slate?[.32,.37,.41]:[.24,.26,.28]);m.roughness=1;m.metalness=0;
 // glTF UV already available. Restore the source roughness remapping instead of using the packed export.
 m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.36,.63,texture2D(roughnessMap,vRoughnessMapUv).r);');};
 m.customProgramCacheKey=()=> 'courtyard-paving-v1';m.needsUpdate=true;
}
function pond(mesh){
 const geom=mesh.geometry.clone();geom.computeBoundingBox();const level=(geom.boundingBox.min.y+geom.boundingBox.max.y)*.5;
 geom.translate(0,-level,0);geom.rotateX(Math.PI/2);
 const shader={
  name:'CourtyardPondReflection',uniforms:{color:{value:new THREE.Color(0x1e403a)},tDiffuse:{value:null},textureMatrix:{value:new THREE.Matrix4()},time:{value:0}},
  vertexShader:'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vWorld;void main(){vUv=textureMatrix*vec4(position,1.0);vWorld=(modelMatrix*vec4(position,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform vec3 color;uniform sampler2D tDiffuse;uniform float time;varying vec4 vUv;varying vec3 vWorld;void main(){vec2 uv=vUv.xy/vUv.w;vec2 p=vWorld.xz;vec2 ripple=vec2(sin(p.x*19.0+p.y*6.1+time*.8)+sin(p.y*11.0-time*.55),cos(p.y*17.0-p.x*5.0+time*.65)+sin(p.x*9.0+time*.35))*.0018;vec3 refl=texture2D(tDiffuse,clamp(uv+ripple,vec2(.001),vec2(.999))).rgb;float f=.02+.98*pow(1.0-clamp(abs(normalize(cameraPosition-vWorld).y),0.0,1.0),5.0);float w=clamp(.24+f*.73,.24,.97);gl_FragColor=vec4(mix(color,refl,w),1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
 };
 const ref=new Reflector(geom,{color:0x1e403a,textureWidth:768,textureHeight:512,clipBias:.003,multisample:0,shader});
 ref.name='V12 Web pond — planar reflection';ref.position.copy(mesh.position);ref.quaternion.copy(mesh.quaternion);ref.scale.copy(mesh.scale);ref.translateY(level);ref.rotateX(-Math.PI/2);ref.userData.webWater=true;ref.castShadow=false;ref.receiveShadow=false;
 const render=ref.onBeforeRender;let prev=0,last=new THREE.Vector3(Infinity,0,0),quat=new THREE.Quaternion(),lastBackground='';
 ref.onBeforeRender=function(renderer,scene,camera,...args){const now=performance.now();this.material.uniforms.time.value=now/1000;const b=scene.background?.getHexString?.()||'';if((now-prev>180||prev===0)&&(last.distanceToSquared(camera.position)>.0001||quat.angleTo(camera.quaternion)>.003||b!==lastBackground)){prev=now;last.copy(camera.position);quat.copy(camera.quaternion);lastBackground=b;render.call(this,renderer,scene,camera,...args)}};
 mesh.visible=false;mesh.userData.webWater=true;mesh.parent.add(ref);return ref;
}
export async function applyWebMaterials(root,{water=true}={}){
 const params=await source(),set=new Set(),ponds=[];
 root.traverse(o=>{if(!o.isMesh)return;for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;set.add(m);if(water&&m.name==='V03 deep reflection water')ponds.push(o)}});
 const changed=[],errors=[];
 await Promise.all([...set].map(async m=>{const name=m.name,p=params[name];try{
  if(projected[name])await tri(m,projected[name]);
  else if(!m.map&&/timber long grain|black walnut|vertical timber|bamboo ribs|dark end grain/i.test(name)){
   const vertical=/vertical|ribs/i.test(name);
   await tri(m,['wood',/walnut/i.test(name)?[.53,.39,.29]:[.86,.71,.55],vertical?[1.9,.34,1.9]:[.36,2,2],[.38,.65],.00065]);
  }
  else if(!m.map&&/honed plinth|wet mineral waterfall/i.test(name)){
   await tri(m,['stone',/wet/i.test(name)?[.16,.19,.18]:[.47,.45,.41],[.75,.75,.75],/wet/i.test(name)?[.14,.32]:[.47,.68],.0012]);
  }
  else if(/glazed charcoal clay/i.test(name)){
   m.roughness=.54;m.metalness=0;if(m.isMeshPhysicalMaterial){m.clearcoat=.09;m.clearcoatRoughness=.36}
  }
  else if(/photographic leaf|lanceolate leaf|grass_medium|shrub_|fern_/i.test(name)){
   m.side=THREE.DoubleSide;m.roughness=.69;m.metalness=0;
   if(m.alphaTest>0){m.alphaToCoverage=true;m.alphaTest=.42}
   if(m.map)m.map.anisotropy=4;
  }
  else if(name==='V12 paving | honed graphite stone'||name==='V03 slate — large format slabs')await paving(m,name.includes('slate'));
  else if(p&&(/^(Acer leaf|Bamboo leaf|V04 canopy leaf)/.test(name)))foliage(m,p);
  else if(p&&!m.map){rgb(m,p.color);m.roughness=p.roughness;m.metalness=p.metalness;if(m.isMeshPhysicalMaterial){m.ior=p.ior;m.transmission=p.transmission;}m.needsUpdate=true;}
  else return;
  changed.push(name);
 }catch(e){errors.push(name+': '+e.message);console.error('PBR transfer',name,e)}}));
 if(water){for(const o of new Set(ponds)){try{installPond(o)}catch(e){console.warn('Water2 fallback',e);pond(o)}}window.courtyardWaterMotion=installFallMotion(root);}
 const report={materials:changed.length,names:[...new Set(changed)].sort(),errors,ponds:ponds.length};console.info('V12 web materials',report);
 if(water)window.courtyardMaterialReport=report;return report;
}

