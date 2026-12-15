// Original koi geometry and deterministic swimming paths.
export function installKoi(root){
 const fish=[];
 root.traverse(o=>{
  const path=o.userData?.koi_path;
  if(!Array.isArray(path)||path.length!==7)return;
  const L=Number(o.userData.koi_length),seed=Number(o.userData.koi_seed),time={value:0};
  if(!Number.isFinite(L)||L<=0)return;
  o.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const update=source=>{
    const m=source.clone();
    m.onBeforeCompile=s=>{
     s.uniforms.koiTime=time;s.uniforms.koiLength={value:L};s.uniforms.koiPhase={value:seed*1.7};
     s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float koiTime;uniform float koiLength;uniform float koiPhase;');
     s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat kw=pow(clamp((.19*koiLength-position.x)/(.78*koiLength),0.,1.),1.65);transformed.z-=koiLength*.085*kw*sin(position.x/koiLength*6.8-koiTime*5.3407075111-koiPhase);');
    };
    m.customProgramCacheKey=()=> 'tea-koi-swim-v2';m.needsUpdate=true;
    return m;
   };
   mesh.material=Array.isArray(mesh.material)?mesh.material.map(update):update(mesh.material);
   mesh.castShadow=false;mesh.receiveShadow=false;
  });
  fish.push({o,path,time});
 });
 root.userData.koiSwimming=fish;return fish.length;
}
export function updateKoi(root,t){
 for(const {o,path,time} of root?.userData?.koiSwimming||[]){
  const [cx,cy,rx,ry,z,T,phase]=path,a=t*Math.PI*2/T+phase;
  o.position.set(cx+rx*Math.cos(a),z+.022*Math.sin(2*a),-(cy+ry*Math.sin(a)));
  o.rotation.set(0,Math.atan2(ry*Math.cos(a),-rx*Math.sin(a)),0);time.value=t;
 }
}
