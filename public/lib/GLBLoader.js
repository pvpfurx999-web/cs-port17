/* Мини-загрузчик GLB для оружия (формат, который выдаёт tools/prep_weapons.py).
   Каждый узел сцены -> отдельная деталь (Group) с userData.min/max (габариты в метрах). */
(function(){
const T=THREE;
async function loadGLB(url){
 const buf=await (await fetch(url)).arrayBuffer(),dv=new DataView(buf);
 if(dv.getUint32(0,true)!==0x46546C67)throw new Error('не GLB: '+url);
 let off=12,json,bin;
 while(off<buf.byteLength){const len=dv.getUint32(off,true),type=dv.getUint32(off+4,true);off+=8;
  if(type===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,off,len)));
  else if(type===0x004E4942)bin=buf.slice(off,off+len);off+=len}
 const view=i=>{const v=json.bufferViews[i];return[v.byteOffset||0,v.byteLength]};
 const acc=i=>{const a=json.accessors[i],[o]=view(a.bufferView),n={VEC2:2,VEC3:3,VEC4:4,SCALAR:1}[a.type],C={5126:Float32Array,5120:Int8Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
  return{arr:new C(bin,o+(a.byteOffset||0),a.count*n),n,a}};
 const images=(json.images||[]).map(im=>{const[o,l]=view(im.bufferView),url=URL.createObjectURL(new Blob([new Uint8Array(bin,o,l)],{type:im.mimeType}));
  return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url})});
 const imgs=await Promise.all(images),texCache={};
 const tex=(ti,srgb)=>{const k=ti+':'+srgb;if(texCache[k])return texCache[k];const t=new T.Texture(imgs[json.textures[ti].source]);t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=window.MAXANISO||8;
  if(srgb)t.encoding=T.sRGBEncoding;t.needsUpdate=true;return texCache[k]=t};
 const mats=(json.materials||[]).map(m=>{const p=m.pbrMetallicRoughness||{},c=p.baseColorFactor||[1,1,1,1];
  const o={color:new T.Color(c[0],c[1],c[2]),metalness:p.metallicFactor??1,roughness:p.roughnessFactor??1,side:T.DoubleSide};
  if(c[3]<1){o.transparent=true;o.opacity=c[3];o.depthWrite=false}
  if(p.baseColorTexture)o.map=tex(p.baseColorTexture.index,true);
  if(p.metallicRoughnessTexture){o.metalnessMap=o.roughnessMap=tex(p.metallicRoughnessTexture.index,false)}
  if(m.normalTexture)o.normalMap=tex(m.normalTexture.index,false);
  return new T.MeshStandardMaterial(o)});
 const parts={},root=new T.Group();
 for(const n of json.nodes){const g=new T.Group();g.name=n.name;g.userData=n.extras||{};
  for(const p of json.meshes[n.mesh].primitives){
   const pos=acc(p.attributes.POSITION),nr=acc(p.attributes.NORMAL),uv=acc(p.attributes.TEXCOORD_0),ix=acc(p.indices),geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.BufferAttribute(pos.arr,3));
   const nn=new Float32Array(nr.arr.length/4*3);for(let i=0,j=0;i<nr.arr.length;i+=4,j+=3){nn[j]=nr.arr[i]/127;nn[j+1]=nr.arr[i+1]/127;nn[j+2]=nr.arr[i+2]/127}
   geo.setAttribute('normal',new T.BufferAttribute(nn,3));geo.setAttribute('uv',new T.BufferAttribute(uv.arr,2));geo.setIndex(new T.BufferAttribute(ix.arr,1));
   geo.computeBoundingSphere();const m=new T.Mesh(geo,mats[p.material]);m.frustumCulled=false;g.add(m)}
  parts[n.name]=g;root.add(g)}
 return{root,parts,meta:json.asset.extras};
}
window.loadGLB=loadGLB;
})();
