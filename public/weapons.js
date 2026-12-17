/* ===== Оружие: модели, виды от первого лица, анимации, третье лицо ===== */
'use strict';
const WD=[
 {id:0,key:'ak47',name:'AK-47',file:'ak47',mag:30,res:90,cool:.1,auto:true,reload:2.4,draw:.85,spread:.004,kick:1,
  base:{p:[.13,-.15,-.36],r:[0,.05,0]},muzzle:[0,.095,-.60],tp:[0,0,.12],
  rh:{p:[0,-.005,.02],r:[0,0,0]},lh:{p:[0,.09,-.40],r:[1.05,-.4,0]},
  pts:{mag:[0,-.045,-.17],low:[-.12,-.5,-.05],bolt:[.06,.12,.0]},boltBack:.08,tilt:[-.03,.01,.05,.12,0,.22]},
 {id:1,key:'awm',name:'AWM',file:'awm',mag:5,res:30,cool:1.45,auto:false,reload:3.4,draw:1.1,spread:.003,kick:2.6,scope:true,
  base:{p:[.15,-.19,-.38],r:[0,.04,0]},muzzle:[0,.085,-.86],tp:[0,0,.15],
  rh:{p:[0,0,.02],r:[0,0,0]},lh:{p:[0,-.01,-.30],r:[1.05,-.4,0]},
  pts:{mag:[0,-.15,-.16],low:[-.12,-.55,-.05],bolt:[.075,.085,.0]},boltBack:0,tilt:[-.03,.01,.05,.1,0,.2]},
 {id:2,key:'deagle',name:'Desert Eagle',file:'deagle',mag:7,res:35,cool:.27,auto:false,reload:2.2,draw:.7,spread:.004,kick:2.2,
  base:{p:[.10,-.13,-.28],r:[0,.03,0]},muzzle:[0,.076,-.215],tp:[0,0,.18],
  rh:{p:[0,0,.02],r:[0,0,0]},lh:{p:[-.01,-.05,-.01],r:[0,0,0],mirror:true},
  pts:{mag:[0,-.12,-.03],low:[-.1,-.5,.0]},boltBack:0,tilt:[-.01,.03,.04,.22,0,-.28]},
 {id:3,key:'knife',name:'Нож',file:'knife',mag:0,res:0,cool:.5,auto:true,melee:true,reload:0,draw:.65,
  base:{p:[.07,-.10,-.30],r:[-.1,.3,.1]},muzzle:null,tp:[0,.02,.25],
  rh:{p:[0,0,.0],r:[Math.PI/2,0,0]},lh:null,pts:{}},
];
const WP={};WD.forEach(d=>WP[d.key]=d);
const _V=(x,y,z)=>new THREE.Vector3(x,y,z);
const E=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
// интерполяция ключей: K(t,[[t0,[..]],[t1,[..]],...])
function K(t,ks){if(t<=ks[0][0])return ks[0][1].slice();const n=ks.length;if(t>=ks[n-1][0])return ks[n-1][1].slice();
 for(let i=0;i<n-1;i++)if(t<ks[i+1][0]){const u=E((t-ks[i][0])/(ks[i+1][0]-ks[i][0]));return ks[i][1].map((v,j)=>v+(ks[i+1][1][j]-v)*u)}}
const add=(a,b)=>a.map((v,i)=>v+b[i]);const sub=(a,b)=>a.map((v,i)=>v-b[i]);
// ---------- перчатки ----------
const cloth=new THREE.MeshStandardMaterial({color:0x000000,roughness:1,envMapIntensity:0}),leather=new THREE.MeshStandardMaterial({color:0x000000,roughness:1,envMapIntensity:0});
function seg(g,a,b,r,m){const d=b.clone().sub(a),s=new THREE.Mesh(new THREE.CapsuleGeometry(r,d.length(),4,10),m);s.position.copy(a).addScaledVector(d,.5);s.quaternion.setFromUnitVectors(_V(0,1,0),d.normalize());g.add(s)}
// склеивает все сегменты перчатки в по одному мешу на материал (было ~22 draw call на руку)
function mergeByMat(g){g.updateMatrixWorld(true);const by=new Map();g.traverse(o=>{if(o.isMesh){let a=by.get(o.material);if(!a)by.set(o.material,a=[]);a.push(o)}});
 const out=new THREE.Group(),v=new THREE.Vector3(),nm=new THREE.Matrix3();
 for(const[mat,list]of by){let nv=0,ni=0;for(const m of list){const ge=m.geometry;nv+=ge.attributes.position.count;ni+=ge.index?ge.index.count:ge.attributes.position.count}
  const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2),I=new Uint32Array(ni);let vo=0,io=0;
  for(const m of list){const ge=m.geometry,pa=ge.attributes.position,na=ge.attributes.normal,ua=ge.attributes.uv,ix=ge.index;nm.getNormalMatrix(m.matrixWorld);
   for(let i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i).applyMatrix4(m.matrixWorld);P[(vo+i)*3]=v.x;P[(vo+i)*3+1]=v.y;P[(vo+i)*3+2]=v.z;
    v.fromBufferAttribute(na,i).applyMatrix3(nm).normalize();N[(vo+i)*3]=v.x;N[(vo+i)*3+1]=v.y;N[(vo+i)*3+2]=v.z;if(ua){U[(vo+i)*2]=ua.getX(i);U[(vo+i)*2+1]=ua.getY(i)}}
   const cnt=ix?ix.count:pa.count;for(let i=0;i<cnt;i++)I[io+i]=(ix?ix.getX(i):i)+vo;vo+=pa.count;io+=cnt;ge.dispose()}
  const ge=new THREE.BufferGeometry();ge.setAttribute('position',new THREE.BufferAttribute(P,3));ge.setAttribute('normal',new THREE.BufferAttribute(N,3));ge.setAttribute('uv',new THREE.BufferAttribute(U,2));ge.setIndex(new THREE.BufferAttribute(I,1));ge.computeBoundingSphere();
  const mesh=new THREE.Mesh(ge,mat);mesh.frustumCulled=false;out.add(mesh)}
 return out}
function glove(side){const g=new THREE.Group(),P=(x,y,z)=>_V(x*side,y,z),wrist=P(.042,-.012,.07);
 for(let i=0;i<4;i++){const y=.028-i*.018,pts=[P(.033,y,-.012),P(.016,y,-.034),P(-.012,y,-.037),P(-.029,y,-.019)];for(let j=0;j<3;j++)seg(g,pts[j],pts[j+1],.0095-j*.0008,j===2?leather:cloth);seg(g,P(.036,y*.7,.03),pts[0],.011,cloth)}
 seg(g,P(.035,.018,.035),P(.006,.04,.018),.013,cloth);seg(g,P(.006,.04,.018),P(-.022,.038,-.008),.01,leather);seg(g,P(.038,0,.028),wrist,.027,cloth);
 seg(g,wrist,wrist.clone().add(P(.004,-.004,.025)),.032,leather);
 seg(g,wrist.clone().add(P(.004,-.004,.025)),wrist.clone().add(P(.05,-.02,.62)),.042,cloth); // рукав
 return mergeByMat(g)}
// ---------- окружение для металла ----------
function makeEnv(ren){const s=new THREE.Scene(),c=document.createElement('canvas');c.width=2;c.height=128;const g=c.getContext('2d'),gr=g.createLinearGradient(0,0,0,128);
 gr.addColorStop(0,'#8fb4e0');gr.addColorStop(.5,'#cfd8e0');gr.addColorStop(1,'#7d7462');g.fillStyle=gr;g.fillRect(0,0,2,128);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;
 s.add(new THREE.Mesh(new THREE.SphereGeometry(10,24,12),new THREE.MeshBasicMaterial({map:t,side:THREE.BackSide})));
 for(const[x,y,z,w,h]of[[4,6,3,5,2.5],[-5,3,-4,3,2],[0,8,-6,6,2]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:new THREE.Color(5,5,4.6),side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)}
 const pm=new THREE.PMREMGenerator(ren),rt=pm.fromScene(s,.03);pm.dispose();return rt.texture}
// ---------- общий загрузчик ----------
const WG={};let ENV=null;
async function loadWeapons(ren,onTick){ENV=makeEnv(ren);
 await Promise.all(WD.map(async d=>{const r=await loadGLB('assets/weapons/'+d.file+'.glb');WG[d.id]=r;onTick&&onTick()}))}
// ---------- вид от первого лица ----------
class ViewModel{
 constructor(){this.scene=new THREE.Scene();this.cam=new THREE.PerspectiveCamera(58,1,.01,6);this.scene.add(this.cam);
  this.scene.environment=ENV;this.scene.add(new THREE.HemisphereLight(0xdfeaff,0x6b6454,.45));const dl=new THREE.DirectionalLight(0xfff2d6,.8);dl.position.set(-1,2,1.5);this.scene.add(dl);
  this.items={};this.cur=-1;this.sw=[0,0];this.swV=[0,0];this.bob=0;this.landK=0;this.override=null;
  for(const d of WD)this.items[d.id]=this.build(d)}
 build(d){const root=new THREE.Group(),src=WG[d.id],w=new THREE.Group(),P={};src.root.traverse(o=>{if(o.isMesh)o.material.envMapIntensity=(WD[d.id].key==='deagle'?.4:.7)});
  for(const[name,part]of Object.entries(src.parts)){const c=part.clone(true);c.userData=part.userData;P[name]=c}
  const piv=(name,pv)=>{const c=P[name];if(!c)return null;const g=new THREE.Group();g.position.set(...pv);c.position.set(-pv[0],-pv[1],-pv[2]);g.add(c);return g};
  const bb=n=>P[n]&&P[n].userData;let magG=null,boltG=null;
  if(P.mag){const b=bb('mag');magG=piv('mag',[(b.min[0]+b.max[0])/2,b.max[1],(b.min[2]+b.max[2])/2])}
  if(P.bolt){boltG=piv('bolt',d.key==='awm'?[0,.086,-.026]:[0,0,0])}
  for(const[n,p]of Object.entries(P)){if(n==='mag')w.add(magG);else if(n==='bolt')w.add(boltG);else w.add(p)}
  root.add(w);
  let mf=null;if(d.muzzle){mf=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),new THREE.MeshBasicMaterial({color:0xffd070,transparent:true,opacity:.9}));mf.scale.set(1,1,1.8);mf.position.set(...d.muzzle);mf.visible=false;w.add(mf)}
  const mk=(h,side,keyPre)=>{const g=glove(side);const e=h;g.position.set(...e.p);g.rotation.set(...e.r);root.add(g);return g};
  const rh=mk(d.rh,1),lh=d.lh?mk(d.lh,d.lh.mirror?-1:-1):null;
  root.visible=false;this.scene.add(root);return{d,root,w,rh,lh,mag:magG,bolt:boltG,mf,magBox:P.mag&&P.mag.userData,vis:true}}
 set(id){if(this.cur>=0)this.items[this.cur].root.visible=false;this.cur=id;if(id>=0)this.items[id].root.visible=true}
 resize(a){this.cam.aspect=a;this.cam.updateProjectionMatrix()}
 // состояние: act = {name,t,T}; kick - отдача
 pose(act,ctx){const it=this.items[this.cur],d=it.d,Z=[0,0,0,0,0,0];
  const P={g:Z.slice(),rh:Z.slice(),lh:Z.slice(),mag:[0,0,0,0,1],bolt:[0,0,0,0]};
  const n=act?act.name:'idle',t=act?act.t:0,T=act?act.T:1;
  if(n==='draw'){const u=t/T;P.g=K(u,[[0,[0,-.34,.12,-.9,.1,.5]],[.55,[0,-.06,.03,-.18,0,.08]],[1,[0,0,0,0,0,0]]]);
   if(d.key==='knife')P.g=K(u,[[0,[.05,-.3,.1,-.9,.4,.9]],[.5,[0,-.05,.0,.1,-.2,-.35]],[1,[0,0,0,0,0,0]]]);
   if(d.key==='awm'&&u>.6){const v=(u-.6)/.4;P.bolt=K(v,[[0,[0,0,0,0]],[.25,[0,0,0,1.1]],[.5,[0,0,.07,1.1]],[.75,[0,0,0,1.1]],[1,[0,0,0,0]]]);P.rh=K(v,[[0,Z],[.25,[.065,.065,-.05,0,0,0]],[.75,[.065,.065,-.05,0,0,0]],[1,Z]])}}
  else if(n==='holster'){const u=t/T;P.g=K(u,[[0,Z],[1,[0,-.34,.12,-.9,.1,.5]]])}
  else if(n==='reload'&&d.mag)this.reloadPose(P,d,t,T);
  else if(n==='cycle'){// затвор AWM
   const u=t/T;P.bolt=K(u,[[0,[0,0,0,0]],[.12,[0,0,0,0]],[.3,[0,0,0,1.15]],[.52,[0,0,.085,1.15]],[.72,[0,0,0,1.15]],[.88,[0,0,0,0]],[1,[0,0,0,0]]]);
   P.rh=K(u,[[0,Z],[.12,Z],[.3,[.07,.07,-.045,0,0,0]],[.72,[.07,.07,-.045,0,0,0]],[.9,Z],[1,Z]]);P.g=K(u,[[0,Z],[.3,[0,0,.01,0,0,-.05]],[.75,[0,0,.01,0,0,-.05]],[1,Z]])}
  else if(n==='slash'){const u=t/T;P.g=K(u,[[0,Z],[.25,[.1,.06,.1,.1,.5,-.9]],[.45,[-.18,-.1,-.2,-.3,-.7,.9]],[1,Z]]);P.rh=K(u,[[0,Z],[1,Z]])}
  else if(n==='stab'){const u=t/T;P.g=K(u,[[0,Z],[.18,[.05,-.03,.12,.2,.1,.2]],[.3,[-.04,.03,-.34,-.1,-.15,-.1]],[.5,[-.04,.03,-.34,-.1,-.15,-.1]],[1,Z]])}
  return P}
 reloadPose(P,d,t,T){const f=t/T,pt=d.pts,hold=d.lh?d.lh.p:[0,0,0],H=[],Z=[0,0,0,0,0,0];
  const magRest=this.items[d.id].magBox,magC=[pt.mag[0],pt.mag[1],pt.mag[2]];
  const out=add(magC,[0,-.13,.03]),below=add(magC,[0,-.2,.04]);
  // наклон оружия
  P.g=K(f,[[0,Z],[.12,d.tilt],[.86,d.tilt],[1,Z]]);
  // путь левой руки (абсолютные точки)
  const path=[[0,hold],[.13,pt.mag],[.2,pt.mag],[.3,out],[.4,pt.low],[.5,pt.low],[.6,below],[.72,below],[.78,pt.mag],[.82,pt.mag]];
  let steps=path;if(pt.bolt){steps=steps.concat([[.88,pt.bolt],[.93,pt.bolt],[1,hold]])}else steps=steps.concat([[.9,hold],[1,hold]]);
  if(d.key==='deagle'){}
  const hp=K(f,steps.map(s=>[s[0],s[1].concat([0])])).slice(0,3);
  if(d.lh){P.lh=[...sub(hp,hold),0,0,0]}
  // магазин
  const rest=[0,0,0];let mp=[0,0,0],mr=0,vis=1;
  if(f<.2){mp=[0,0,0]}else if(f<.4){mp=sub(hp,pt.mag);mr=E((f-.2)/.1)*.25;if(f>.36)vis=0}
  else if(f<.52){vis=0}else if(f<.78){mp=sub(hp,pt.mag);mr=-.35*(1-E((f-.6)/.18)) +.0;vis=f>.58?1:0}
  P.mag=[mp[0],mp[1],mp[2],mr,vis];
  if(f>=.78&&f<.82){P.g=add(P.g,[0,0,.02*Math.sin((f-.78)/.04*Math.PI),.03*Math.sin((f-.78)/.04*Math.PI),0,0])}
  if(d.key==='ak47'&&f>.88&&f<.99){const u=(f-.88)/.11;P.bolt=K(u,[[0,[0,0,0,0]],[.45,[0,0,d.boltBack,0]],[1,[0,0,0,0]]])}
  if(d.key==='awm'&&f>.86){}}
 // кадр: ctx={dt,moving,walk,air,look:[dx,dy],kick,t}
 update(act,ctx){if(this.cur<0)return;const it=this.items[this.cur],d=it.d,P=this.pose(act,ctx),dt=ctx.dt;
  // покачивание и инерция
  const bobA=ctx.moving?(ctx.walk?.004:.009):0;this.bob+=dt*(ctx.moving?(ctx.walk?6:10):0);
  const tx=Math.max(-.06,Math.min(.06,-ctx.look[0]*.0009)),ty=Math.max(-.05,Math.min(.05,ctx.look[1]*.0009));
  this.swV[0]+=(tx-this.sw[0])*60*dt;this.swV[1]+=(ty-this.sw[1])*60*dt;this.swV[0]*=Math.pow(.02,dt);this.swV[1]*=Math.pow(.02,dt);this.sw[0]+=this.swV[0]*dt;this.sw[1]+=this.swV[1]*dt;
  const br=Math.sin(ctx.time*1.6)*.0015,ka=ctx.kick;
  const b=d.base,g=P.g,kz=ka*.045*(d.kick||0),kr=ka*.05*(d.kick||0);
  it.root.position.set(b.p[0]+g[0]+Math.cos(this.bob*.5)*bobA*.7+this.sw[0]*.4,b.p[1]+g[1]+Math.abs(Math.sin(this.bob*.5))*bobA-(ctx.air?.015:0)+br+this.sw[1]*.4,b.p[2]+g[2]+kz);
  it.root.rotation.set(b.r[0]+g[3]+kr+this.sw[1],b.r[1]+g[4]+this.sw[0]+(d.key==='deagle'?ka*.03*(Math.sin(ctx.time*31)):0),b.r[2]+g[5]);
  const place=(h,e,o)=>{if(!h)return;h.position.set(e.p[0]+o[0],e.p[1]+o[1],e.p[2]+o[2]);h.rotation.set(e.r[0]+o[3],e.r[1]+o[4],e.r[2]+o[5])};
  place(it.rh,d.rh,P.rh);place(it.lh,d.lh||{p:[0,0,0],r:[0,0,0]},P.lh);
  if(it.mag){it.mag.position.set(...it.mag.userData.p0||(it.mag.userData.p0=it.mag.position.toArray()));const m=P.mag;it.mag.position.x+=m[0];it.mag.position.y+=m[1];it.mag.position.z+=m[2];it.mag.rotation.x=m[3];it.mag.visible=m[4]>0}
  if(it.bolt){const q=P.bolt;it.bolt.position.set(...(it.bolt.userData.p0||(it.bolt.userData.p0=it.bolt.position.toArray())));it.bolt.position.x+=q[0];it.bolt.position.y+=q[1];it.bolt.position.z+=q[2];it.bolt.rotation.z=q[3]}
  if(it.mf)it.mf.visible=ka>.8}
}
// ---------- третье лицо ----------
function makeTP(id){const src=WG[id],g=new THREE.Group();for(const p of Object.values(src.parts)){const c=p.clone(true);c.traverse(o=>{if(o.isMesh)o.castShadow=true});g.add(c)}
 const d=WD[id],h=new THREE.Group();h.rotation.y=Math.PI;h.position.set(...d.tp);h.add(g);
 if(d.muzzle){const f=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),new THREE.MeshBasicMaterial({color:0xffd070}));f.position.set(...d.muzzle);f.visible=false;g.add(f);h.userData.flash=f}
 h.visible=false;return h}
