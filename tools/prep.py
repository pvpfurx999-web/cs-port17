import json,struct,io,sys,numpy as np
from PIL import Image
from common import *
from comps import comps
OUT='/home/claude/proj/public/assets/weapons/'
def read_prims(f):
    """-> list of dict(name,pos,nrm,uv,idx,mat) in model-world space"""
    js,b=load(f'/mnt/user-data/uploads/{f}.glb');out=[]
    def walk(i,M):
        n=js['nodes'][i];M=M@mat(n)
        if 'mesh' in n:
            for p in js['meshes'][n['mesh']]['primitives']:
                A=p['attributes'];v=acc(js,b,A['POSITION']).astype(float)
                w=(M@np.c_[v,np.ones(len(v))].T).T[:,:3]
                R=np.linalg.inv(M[:3,:3]).T
                nr=acc(js,b,A['NORMAL']).astype(float)@R.T if 'NORMAL' in A else np.tile([0,1,0.],(len(v),1))
                nr/=np.linalg.norm(nr,axis=1,keepdims=True)+1e-12
                uv=acc(js,b,A['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in A else np.zeros((len(v),2))
                idx=acc(js,b,p['indices']).reshape(-1).astype(np.int64) if 'indices' in p else np.arange(len(v))
                out.append(dict(name=n['name'],pos=w,nrm=nr,uv=uv,tri=idx.reshape(-1,3),mat=p.get('material')))
        for c in n.get('children',[]):walk(c,M)
    for r in js['scenes'][0]['nodes']:walk(r,np.eye(4))
    return js,b,out
def img_jpeg(js,b,i,maxs=1024,q=86):
    im=js['images'][i];bv=js['bufferViews'][im['bufferView']];raw=b[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]
    I=Image.open(io.BytesIO(raw)).convert('RGB')
    if max(I.size)>maxs:I.thumbnail((maxs,maxs),Image.LANCZOS)
    o=io.BytesIO();I.save(o,'JPEG',quality=q);return o.getvalue()
def subset(p,mask):
    t=p['tri'][mask];u,inv=np.unique(t,return_inverse=True)
    return dict(name=p['name'],pos=p['pos'][u],nrm=p['nrm'][u],uv=p['uv'][u],tri=inv.reshape(-1,3),mat=p['mat'])
def write_glb(path,parts,materials,images,T,extras_asset):
    """parts: {name:[prim]} prims already in game space. materials: list of dicts. images: list of jpeg bytes"""
    chunks=[];bvs=[];accs=[];nodes=[];meshes=[]
    def addbv(data,target=None):
        while len(b''.join(chunks))%4:pass
        off=sum(len(c) for c in chunks);chunks.append(data);pad=(-len(data))%4
        if pad:chunks.append(b'\0'*pad)
        d={'buffer':0,'byteOffset':off,'byteLength':len(data)}
        if target:d['target']=target
        bvs.append(d);return len(bvs)-1
    imgs=[{'bufferView':addbv(d),'mimeType':'image/jpeg'} for d in images]
    for name,prims in parts.items():
        pl=[];allp=np.vstack([p['pos'] for p in prims])
        for p in prims:
            pos=p['pos'].astype('<f4');nr=np.clip(np.round(p['nrm']*127),-127,127).astype('i1');nr4=np.zeros((len(nr),4),'i1');nr4[:,:3]=nr
            uv=p['uv'].astype('<f4');tri=p['tri'].reshape(-1)
            ia=tri.astype('<u2') if len(pos)<65536 else tri.astype('<u4')
            a=[]
            for data,ct,ty,cnt,tg,extra in((pos.tobytes(),5126,'VEC3',len(pos),34962,{'min':pos.min(0).tolist(),'max':pos.max(0).tolist()}),
                (nr4.tobytes(),5120,'VEC4',len(pos),34962,{'normalized':True}),(uv.tobytes(),5126,'VEC2',len(pos),34962,{}),
                (ia.tobytes(),5123 if ia.dtype=='<u2' else 5125,'SCALAR',len(tri),34963,{})):
                accs.append({'bufferView':addbv(data,tg),'componentType':ct,'type':ty,'count':cnt,**extra});a.append(len(accs)-1)
            pl.append({'attributes':{'POSITION':a[0],'NORMAL':a[1],'TEXCOORD_0':a[2]},'indices':a[3],'material':p['mat']})
        meshes.append({'name':name,'primitives':pl});nodes.append({'name':name,'mesh':len(meshes)-1,'extras':{'min':allp.min(0).round(5).tolist(),'max':allp.max(0).round(5).tolist()}})
    mats=[]
    for m in materials:
        d={'name':m['name'],'pbrMetallicRoughness':{'baseColorFactor':m.get('color',[1,1,1])+[m.get('alpha',1)],'metallicFactor':m.get('metal',.3),'roughnessFactor':m.get('rough',.5)}}
        tx=[]
        def T_(i):
            tx.append({'source':i});return len(tx)-1
        d['_tex']={k:m[k] for k in('map','mr','normal') if m.get(k) is not None}
        mats.append(d)
    textures=[];tmap={}
    for d in mats:
        for k,i in d.pop('_tex').items():
            if (i) not in tmap:textures.append({'source':i});tmap[i]=len(textures)-1
            if k=='map':d['pbrMetallicRoughness']['baseColorTexture']={'index':tmap[i]}
            elif k=='mr':d['pbrMetallicRoughness']['metallicRoughnessTexture']={'index':tmap[i]}
            else:d['normalTexture']={'index':tmap[i]}
    blob=b''.join(chunks)
    js={'asset':{'version':'2.0','generator':'port17-prep','extras':extras_asset},'scene':0,'scenes':[{'nodes':list(range(len(nodes)))}],'nodes':nodes,'meshes':meshes,'materials':mats,'accessors':accs,'bufferViews':bvs,'buffers':[{'byteLength':len(blob)}]}
    if textures:js['textures']=textures;js['images']=imgs
    j=json.dumps(js,separators=(',',':')).encode();j+=b' '*((-len(j))%4)
    with open(path,'wb') as fh:
        fh.write(struct.pack('<III',0x46546C67,2,12+8+len(j)+8+len(blob)))
        fh.write(struct.pack('<II',len(j),0x4E4F534A));fh.write(j)
        fh.write(struct.pack('<II',len(blob),0x004E4942));fh.write(blob)
    import os;print(path,os.path.getsize(path)//1024,'KB')
def xform(prims,R,s,O):
    out=[]
    for p in prims:
        q=dict(p);q['pos']=((p['pos']-O)@R.T)*s;q['nrm']=p['nrm']@R.T;out.append(q)
    return out
def Rm(x,y,z):return np.array([x,y,z],float)   # rows: game x,y,z in terms of model (x,y,z)
