"""Build one of eight patches of the genus-four wheel, with a flat heptagon chart."""
import json
import numpy as np
from scipy.sparse import coo_matrix,diags
from scipy.sparse.linalg import spsolve
from collections import Counter
from math import pi,cos,sin,asin,sqrt
R=1.22
r=.243
N=10
L=14
A=.325
B=.914
coords=[]
lookup={}
faces=[]
def point(x,y,z):
    key=tuple(np.round([x,y,z],8))
    if key not in lookup:
        lookup[key]=len(coords)
        coords.append([x,y,z])
    return lookup[key]
def grid(f,m,n):
    ids=np.array([[f(i/m,j/n) for j in range(n+1)] for i in range(m+1)])
    for i in range(m):
        for j in range(n):
            a,b,c,d=ids[i,j],ids[i+1,j],ids[i+1,j+1],ids[i,j+1]
            if (i+j)%2: faces.extend([(a,b,d),(b,c,d)])
            else: faces.extend([(a,b,c),(a,c,d)])
    return ids
def spoke(u,v):
    x=r*sin(pi*(u-.5))
    z=r*cos(pi*(u-.5))
    end=sqrt(R**2-2*R*abs(x))
    y=np.interp(v,[0,4/(L+8),(4+L)/(L+8),1],[abs(x),A,B,end])
    return point(x,y,z)
arm=grid(spoke,N*2,L+8)
def rim(u,v):
    a=pi*(v-.5)
    rad=R+r*sin(a)
    gap=asin(max(0,(R-rad)/rad))
    theta=(u-.5)*2*(pi/4-gap)+(1 if u>=.5 else -1)*gap
    return point(rad*sin(theta),rad*cos(theta),r*cos(a))
left=grid(lambda u,v:rim(u*.5 if u<1 else .5-1e-12,v),L,2*N)
right=grid(lambda u,v:rim(.5+u*.5,v),L,2*N)
# The chart boundary follows the cyclic order in the diagonal plane.
paths=[right[-1,::-1],np.r_[right[::-1,0],arm[-1,-2::-1]],arm[-1:N-1:-1,0],
       arm[N::-1,0],np.r_[arm[0,:],left[-2::-1,0]],left[0,:],np.r_[left[:,-1],right[1:,-1]]]
edges=Counter(tuple(sorted((a,b))) for f in faces for a,b in zip(f,(*f[1:],f[0])))
assert set(e for e,c in edges.items() if c==1)==set(tuple(sorted((a,b))) for p in paths for a,b in zip(p,p[1:]))
assert len(coords)-len(edges)+len(faces)==1
def adjacency(n,edges):
    I,J=np.array(list(edges)).T
    s=coo_matrix((np.ones(len(I)),(I,J)),shape=(n,n)).tocsr()
    return s+s.T
# All 7 barycentric weights allow the starting polygon to follow the length controls.
adj=adjacency(len(coords),edges)
weights=np.zeros((len(coords),7))
for i,path in enumerate(paths):
    weights[path,i]=np.linspace(1,0,len(path))
    weights[path,(i+1)%7]=np.linspace(0,1,len(path))
interior=weights.sum(axis=1)==0
D=diags(np.array(adj.sum(axis=1)).ravel())-adj
weights[interior]=spsolve(D[interior,:][:,interior],(adj@weights)[interior])
assert np.max(np.abs(weights.sum(axis=1)-1))<1e-8
# Weld all charts before relaxing creases, preserving reflection symmetry.
base=np.array(coords)
verts=[]
keys={}
edgesAll=set()
for turn in range(4):
    for side in [1,-1]:
        ids=[]
        for x,y,z in base:
            for _ in range(turn): x,y=y,-x
            key=tuple(np.round([x,y,z*side],7))
            if key not in keys:
                keys[key]=len(verts)
                verts.append(key)
            ids.append(keys[key])
        for a,b in edges: edgesAll.add(tuple(sorted((ids[a],ids[b]))))
print(len(coords),len(faces),len(verts),len(edgesAll),len(faces)*8)
assert len(verts)-len(edgesAll)+len(faces)*8==-6
M=adjacency(len(verts),edgesAll)
T=diags(1/np.array(M.sum(axis=1)).ravel())@M
q=np.array(verts)
for i in range(38):
    q+=.52*(T@q-q)
    q-=.314*(T@q-q)
q=q[:len(coords)]
# Factorization into a half-twist on the cylindrical part, identity on the rim.
tw=np.clip((B-base[:,1])/(B-A),0,1)
tw[len(set(arm.ravel())):]=0
tw[base[:,1]>B-1e-6]=0
tw=tw**2*(3-2*tw)
assert all(tw[p].max()==0 for p in [paths[0],paths[5]])
assert all(tw[p].min()>.999999 for p in [paths[2],paths[3]])
payload=dict(p=np.column_stack([q,tw]).round(6).tolist(),tri=np.array(faces).ravel().tolist(),paths=[p.tolist() for p in paths],w=weights.round(7).tolist())
with open('dist/chart.js','w') as f:
    f.write('export default '+json.dumps(payload,separators=(',',':'))+'\n')
