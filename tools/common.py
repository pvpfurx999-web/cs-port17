import json,struct,sys
def load(p):
    d=open(p,'rb').read()
    magic,ver,ln=struct.unpack('<III',d[:12])
    off=12;js=None;bin=None
    while off<ln:
        cl,ct=struct.unpack('<II',d[off:off+8]);off+=8
        ch=d[off:off+cl];off+=cl
        if ct==0x4E4F534A:js=json.loads(ch)
        elif ct==0x004E4942:bin=ch
    return js,bin

import numpy as np
def mat(n):
    M=np.eye(4)
    if 'matrix' in n: M=np.array(n['matrix']).reshape(4,4).T
    else:
        t=np.array(n.get('translation',[0,0,0]));s=np.array(n.get('scale',[1,1,1]));q=n.get('rotation',[0,0,0,1])
        x,y,z,w=q;R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
        M[:3,:3]=R*s;M[:3,3]=t
    return M

def acc(js,b,i):
    a=js['accessors'][i];bv=js['bufferViews'][a['bufferView']]
    nc={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];dt={5126:'f4',5123:'u2',5125:'u4',5121:'u1'}[a['componentType']]
    off=bv.get('byteOffset',0)+a.get('byteOffset',0);st=bv.get('byteStride',0)
    isz=np.dtype(dt).itemsize*nc
    if st and st!=isz:
        raw=np.frombuffer(b,dtype='u1',count=st*a['count'],offset=off).reshape(a['count'],st)[:,:isz].copy()
        return raw.view(dt).reshape(a['count'],nc)
    return np.frombuffer(b,dtype=dt,count=a['count']*nc,offset=off).reshape(a['count'],nc)
