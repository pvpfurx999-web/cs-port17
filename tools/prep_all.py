from prep import *
def texsrc(js,i):return js['textures'][i]['source']
# ---------------- AK-47 ----------------
js,b,P=read_prims('ak47');p=P[0]
nc,tl=comps(p['pos'],p['tri'])
MAG={12,19};BOLT={5,6,15}
m_mag=np.isin(tl,list(MAG));m_bolt=np.isin(tl,list(BOLT));m_body=~(m_mag|m_bolt)
mt=js['materials'][0]
imgs=[img_jpeg(js,b,texsrc(js,mt['pbrMetallicRoughness']['baseColorTexture']['index'])),img_jpeg(js,b,texsrc(js,mt['pbrMetallicRoughness']['metallicRoughnessTexture']['index'])),img_jpeg(js,b,texsrc(js,mt['normalTexture']['index']))]
mats=[dict(name='ak',map=0,mr=1,normal=2,metal=1,rough=1)]
R=Rm((0,0,1),(0,1,0),(-1,0,0));O=np.array([-0.545,0.10,0]);s=0.87/6.8
parts={}
for nm,m in(('body',m_body),('mag',m_mag),('bolt',m_bolt)):
    q=subset(p,m);q['mat']=0;parts[nm]=xform([q],R,s,O)
write_glb(OUT+'ak47.glb',parts,mats,imgs,None,{'weapon':'ak47'})
# ---------------- AWM ----------------
js,b,P=read_prims('awm')
def sg(i):
    e=js['materials'][i]['extensions']['KHR_materials_pbrSpecularGlossiness'];return texsrc(js,e['diffuseTexture']['index']) if 'diffuseTexture' in e else None
imgs=[img_jpeg(js,b,sg(0)),img_jpeg(js,b,sg(1))]
mats=[dict(name='awm_a',map=0,metal=.45,rough=.5),dict(name='awm_scope',map=1,metal=.4,rough=.5),dict(name='glass',color=[.05,.12,.18],metal=.9,rough=.05,alpha=.55)]
R=Rm((0,0,-1),(0,1,0),(1,0,0));O=np.array([24.5,-7.5,2.64]);s=0.01
# model (x_m, z_m)->game: x_g=-z_m, z_g=x_m  (muzzle at -X_m -> -Z_g)
Rn=Rm((0,0,-1),(0,1,0),(1,0,0))
grp={'trigger_lambert3_0':'body','fuse_lambert3_0':'body','frame_lambert3_0':'body','scope_lambert2_0':'body','lenses_lambert1_0':'lens','bolt_lambert3_0':'bolt','bolt_handle_lambert3_0':'bolt','mag_lambert3_0':'mag'}
parts={}
for q in P:
    parts.setdefault(grp[q['name']],[]).extend(xform([q],Rn,s,O))
write_glb(OUT+'awm.glb',parts,mats,imgs,None,{'weapon':'awm'})
# ---------------- Desert Eagle ----------------
js,b,P=read_prims('desert_eagle_gun')
need=set()
for m in js['materials']:
    pr=m['pbrMetallicRoughness']
    for k in('baseColorTexture','metallicRoughnessTexture'):
        if k in pr:need.add(texsrc(js,pr[k]['index']))
need=sorted(need);imap={i:k for k,i in enumerate(need)}
imgs=[img_jpeg(js,b,i,1024) for i in need]
mats=[]
for m in js['materials']:
    pr=m['pbrMetallicRoughness'];d=dict(name=m['name'],color=pr.get('baseColorFactor',[1,1,1,1])[:3],metal=pr.get('metallicFactor',1),rough=pr.get('roughnessFactor',1))
    if 'baseColorTexture' in pr:d['map']=imap[texsrc(js,pr['baseColorTexture']['index'])]
    if 'metallicRoughnessTexture' in pr:d['mr']=imap[texsrc(js,pr['metallicRoughnessTexture']['index'])]
    mats.append(d)
R=Rm((-1,0,0),(0,1,0),(0,0,-1));O=np.array([0,-20,-105]);s=0.267/364
parts={'body':[],'mag':[]}
for q in P:
    parts['mag' if q['name']=='Gun__Metal_Body_Black_Paint_0' else 'body'].extend(xform([q],R,s,O))
write_glb(OUT+'deagle.glb',parts,mats,imgs,None,{'weapon':'deagle'})
