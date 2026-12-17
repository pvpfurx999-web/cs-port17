from common import *
import sys
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def meshes(f):
    js,b=load(f'/mnt/user-data/uploads/{f}.glb');out=[]
    def walk(i,M):
        n=js['nodes'][i];M=M@mat(n)
        if 'mesh' in n:
            for k,p in enumerate(js['meshes'][n['mesh']]['primitives']):
                v=acc(js,b,p['attributes']['POSITION']).astype(float);w=(M@np.c_[v,np.ones(len(v))].T).T[:,:3]
                idx=acc(js,b,p['indices']).reshape(-1) if 'indices' in p else np.arange(len(v))
                out.append((n['name'],w,idx.reshape(-1,3).astype(np.int64),p.get('material')))
        for c in n.get('children',[]):walk(c,M)
    for r in js['scenes'][0]['nodes']:walk(r,np.eye(4))
    return out
def comps(w,tri):
    q=np.round(w*1e4).astype(np.int64);_,inv=np.unique(q,axis=0,return_inverse=True)
    a=inv[tri[:,0]];b=inv[tri[:,1]];c=inv[tri[:,2]];n=inv.max()+1
    G=coo_matrix((np.ones(len(a)*3),(np.r_[a,b,c],np.r_[b,c,a])),shape=(n,n))
    nc,lab=connected_components(G,directed=False);return nc,lab[a]
if __name__=='__main__':
    for f in sys.argv[1:]:
        for name,w,tri,m in meshes(f):
            nc,tl=comps(w,tri);print('==',f,name,'tris',len(tri),'components',nc)
            rows=[]
            for c in range(nc):
                t=tri[tl==c];pts=w[np.unique(t)];rows.append((len(t),pts.min(0).round(2),pts.max(0).round(2)))
            rows.sort(key=lambda r:-r[0])
            for r in rows[:14]:print('   tris',r[0],r[1],r[2])
