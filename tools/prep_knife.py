from prep import *
js,b,P=read_prims('knife');p=P[0];nc,tl=comps(p['pos'],p['tri'])
# blade = component with highest mean (x+y+z)
sc=[(p['pos'][np.unique(p['tri'][tl==c])].mean(0).sum(),c) for c in range(nc)];bc=max(sc)[1]
bp=p['pos'][np.unique(p['tri'][tl==bc])];allp=p['pos']
c0=bp.mean(0);u,sv,vt=np.linalg.svd(bp-c0,full_matrices=False);e1,e2,e3=vt  # length,width,thickness
# direction handle->tip: blade centroid minus overall farthest handle end
if np.dot(bp.mean(0)-allp.mean(0),e1)<0:e1=-e1
# thickness vs width
w=(bp-c0)@e2;th=np.abs((bp-c0)@e3)
lo=th[w<np.percentile(w,25)].mean();hi=th[w>np.percentile(w,75)].mean()
edge=-e2 if lo<hi else e2   # direction toward the sharp edge (thin side)... sharp edge is thin
# if low-w side thinner, edge direction = -e2
if lo<hi:edge=-e2
else:edge=e2
up=-edge  # spine up, edge down
f=e1;right=np.cross(up,-f)
R=np.array([right,up,-f])
if np.linalg.det(R)<0:print('det<0!')
t=(allp-allp.mean(0))@f;L=t.max()-t.min();s=0.30/L
# origin: grip = 25% from handle end along f, centered on cross-section of handle comps
hand=allp[tl[np.repeat(np.arange(len(tl)),1)]==-1] if False else None
hp=p['pos'][np.unique(p['tri'][tl!=bc])]
O=allp.mean(0)+f*(t.min()+0.22*L)
O=O-np.dot(O-hp.mean(0),f)*f-np.dot(O-hp.mean(0),up)*up-np.dot(O-hp.mean(0),right)*right+0  # snap to handle axis
O=hp.mean(0)+f*(np.dot(allp.mean(0)+f*(t.min()+0.22*L)-hp.mean(0),f))
print('L',L,'s',s,'lo/hi',lo,hi,'f',f.round(2),'up',up.round(2),'right',right.round(2))
mt=js['materials'][0]['pbrMetallicRoughness']
imgs=[img_jpeg(js,b,texsrc:=js['textures'][mt['baseColorTexture']['index']]['source']),img_jpeg(js,b,js['textures'][mt['metallicRoughnessTexture']['index']]['source']),img_jpeg(js,b,js['textures'][js['materials'][0]['normalTexture']['index']]['source'])]
mats=[dict(name='knife',map=0,mr=1,normal=2,metal=1,rough=1)]
q=dict(p);q['mat']=0
write_glb(OUT+'knife.glb',{'body':xform([q],R,s,O)},mats,imgs,None,{'weapon':'knife'})
