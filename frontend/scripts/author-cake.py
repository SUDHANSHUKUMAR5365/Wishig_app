"""Author the original patisserie meshes. Coordinates are in cake-radius units."""
import json, math, struct, gzip
from pathlib import Path
from math import sin,cos,pi
from itertools import chain
binary=bytearray()
doc={k:[] for k in ('bufferViews','accessors','meshes','nodes','materials')}
doc.update(asset={'version':'2.0','generator':'Celebration QR patisserie'},scene=0,scenes=[{'nodes':[]}])
def acc(values,dim,indices=False):
    while len(binary)%4:binary.append(0)
    start=len(binary); flat=list(chain.from_iterable(values))
    binary.extend(struct.pack('<'+str(len(flat))+('H' if indices else 'f'),*flat))
    view=len(doc['bufferViews']);doc['bufferViews'].append(dict(buffer=0,byteOffset=start,byteLength=len(binary)-start))
    a=dict(bufferView=view,componentType=5123 if indices else 5126,count=len(values),type={1:'SCALAR',3:'VEC3'}[dim])
    if not indices:a.update(min=list(map(min,zip(*values))),max=list(map(max,zip(*values))))
    doc['accessors'].append(a);return len(doc['accessors'])-1
def grid(rows,cols,point):
    pos=[point(i/rows,j/cols) for i in range(rows+1) for j in range(cols+1)]
    idx=[]
    for i in range(rows):
        for j in range(cols):
            a=i*(cols+1)+j;b=a+cols+1;idx.extend((a,a+1,b,b,a+1,b+1))
    return pos,idx
def node(name,geo):
    pos,idx=geo; p=acc(pos,3); indices=acc([(v,) for v in idx],1,True)
    mesh=len(doc['meshes']);doc['meshes'].append(dict(name=name,primitives=[dict(attributes={'POSITION':p},indices=indices)]))
    doc['scenes'][0]['nodes'].append(len(doc['nodes']));doc['nodes'].append(dict(mesh=mesh,name=name))
def polar(r,h,a):return(r*sin(a),h,r*cos(a))
def sector(label,start,end):
    for layer,(y,h,r) in enumerate([(0,.18,.986),(.18,.052,.986),(.232,.13,.986),(.362,.044,.986),(.406,.18,.986)]):
        # Two radial cut faces and the curved shell form each baked layer.
        def side(u,v):return polar(r,y+h*u,start+(end-start)*v)
        node(label+'Layer'+str(layer),grid(1,48,side))
        for k,a in enumerate([start,end]):
            node(label+'Face'+str(layer)+str(k),grid(1,1,lambda u,v:polar(r*v,y+h*u,a)))
    def icing(u,v):
        a=start+(end-start)*v
        drip=.048*(.5+.5*cos(17*a))**5+.034*(.5+.5*sin(11*a))**7
        profile=[(.982,.015),(1.002,.026),(1.009,.055),(1.009,.48-drip),(1.022,.50-drip),(1.021,.544),(1.009,.579),(.988,.602),(.95,.611),(.60,.615),(.001,.615)]
        r,h=profile[round(u*(len(profile)-1))];return polar(r,h,a)
    node(label+'Coat',grid(10,max(24,int((end-start)*20)),icing))
    for k,a in enumerate([start,end]):
        node(label+'CreamCap'+str(k),grid(1,1,lambda u,v:polar(v,.584+.029*u,a)))
sector('Body',.91,2*pi+.05);sector('Slice',.05,.91)
def swirl(u,v):
    a=v*2*pi
    r=(.105*(1-u)**.68+.001)*(1+.18*cos(8*a-6*u))
    return (r*cos(a)+.025*u*u,u*.138,r*sin(a))
node('Rosette',grid(12,48,swirl))
def berry(u,v):
    a=2*pi*v;t=pi*u;r=.094*sin(t)*(.7+.55*u)
    return (r*cos(a),.22*(1-u),r*sin(a))
node('Strawberry',grid(18,28,berry))
doc['buffers']=[{'byteLength':len(binary)}]; raw=json.dumps(doc,separators=(',',':')).encode();raw+=b' '*(-len(raw)%4);binary+=b'\0'*(-len(binary)%4)
glb=b'glTF'+struct.pack('<II',2,28+len(raw)+len(binary))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(binary),b'BIN\0')+binary
dest=Path(__file__).resolve().parents[1]/'src/components/cake/patisserie.glb.gz'
dest.write_bytes(gzip.compress(glb,compresslevel=9,mtime=0))
