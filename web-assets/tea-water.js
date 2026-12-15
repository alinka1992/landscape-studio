import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water2.js';
// Water2 (three.js, MIT); the periodic normal fields and waterfall motion are original.
function normals(seed) {
 const N=128, data=new Uint8Array(N*N*4);
 const waves=[[2,3,.065,seed],[5,-2,.044,seed+1.1],[7,4,.023,seed+2.7],[-3,8,.018,seed+4.0]];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  let dx=0,dz=0;
  for(const [a,b,h,q] of waves){const v=Math.cos(2*Math.PI*(a*x+b*y)/N+q)*h;dx+=a*v;dz+=b*v}
  const n=1/Math.hypot(dx,1,dz),i=(y*N+x)*4;
  data[i]=Math.round(127.5*(1-dx*n));data[i+1]=Math.round(127.5*(1-dz*n));data[i+2]=Math.round(255*n);data[i+3]=255;
 }
 const t=new THREE.DataTexture(data,N,N,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
export function installPond(mesh){
 const g=mesh.geometry;g.computeBoundingBox();const b=g.boundingBox;
 const w=b.max.x-b.min.x,h=b.max.z-b.min.z;
 if(!(w>0&&h>0))throw Error('Invalid pond bounds');
 const geometry=new THREE.PlaneGeometry(w,h,1,1);
 const shader={...Water.WaterShader,
  vertexShader:Water.WaterShader.vertexShader.replace('vUv = uv;', 'vUv = uv * vec2('+w.toFixed(5)+','+h.toFixed(5)+');'),
  fragmentShader:Water.WaterShader.fragmentShader.replace('coord.z * normal.xz * 0.05','coord.z * normal.xz * 0.016')
 };
 const quality=Number(document.getElementById('quality')?.value||.65);
 const res=quality>1?512:256;
 const water=new Water(geometry,{shader,textureWidth:res,textureHeight:res,color:0xe2eddf,reflectivity:.0204,flowDirection:new THREE.Vector2(-.82,.31),flowSpeed:.035,scale:1.75,normalMap0:normals(.42),normalMap1:normals(2.4),clipBias:.001});
 // Base GLB contains the old depressed edge; actual water level is -0.100 m in MASTER.
 mesh.updateMatrix();
 water.matrix.copy(mesh.matrix).multiply(new THREE.Matrix4().makeTranslation((b.min.x+b.max.x)/2,-.100,(b.min.z+b.max.z)/2)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI/2));
 water.matrixAutoUpdate=false;water.name='TEA pond — animated reflection and refraction';water.userData.webWater=true;water.castShadow=false;water.receiveShadow=false;
 const before=water.onBeforeRender;let last=-Infinity;
 water.onBeforeRender=function(renderer,scene,camera,...args){
  const now=performance.now();if(now-last<65)return;last=now;
  before.call(this,renderer,scene,camera,...args);
 };
 mesh.visible=false;mesh.userData.webWater=true;mesh.parent.add(water);
 return water;
}
export function installFallMotion(root){
 let count=0;
 root.traverse(o=>{
  const name=o.name.replace(/_/g,' ');
  if(!o.isMesh||!(/irregular waterfall stream filaments|splash microdroplets/i.test(name)))return;
  const splash=/splash/i.test(o.name),u={value:0};
  const source=Array.isArray(o.material)?o.material[0]:o.material;
  const m=source.clone();
  m.onBeforeCompile=s=>{
   s.uniforms.teaFlowTime=u;
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float teaFlowTime;');
   s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+(splash?'transformed.y += 0.018 * sin(position.z*17.3+position.x*21.1-teaFlowTime*8.4);':'transformed.x += 0.004 * sin(position.z*13.7+position.y*28.3-teaFlowTime*8.4);'));
  };
  m.customProgramCacheKey=()=>splash?'tea-splash-motion-1':'tea-film-motion-1';
  m.needsUpdate=true;o.material=m;o.userData.webWater=true;o.castShadow=false;o.receiveShadow=false;
  const prev=o.onBeforeRender;o.onBeforeRender=function(...a){u.value=performance.now()/1000;prev?.apply(this,a);};
  count++;
 });
 return count;
}
