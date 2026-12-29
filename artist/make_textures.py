"""Generate original, tile-aware PBR food microtexture maps. No photos are embedded."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
P=Path(__file__).resolve().parent/'textures'; P.mkdir(exist_ok=True)
N=1024; rng=np.random.default_rng(20261229)
Y,X=np.mgrid[:N,:N].astype(np.float32)/(N-1)
def noise(s):
    a=gaussian_filter(rng.standard_normal((N,N)).astype('float32'), float(s), mode='wrap')
    return a/(np.std(a)+1e-7)
def smooth(a,b,x):
    x=np.clip((x-a)/(b-a),0,1);return x*x*(3-2*x)
def lerp(a,b,f):
    return np.array(a)[None,None,:]*(1-f[...,None])+np.array(b)[None,None,:]*f[...,None]
def write_rgb(name,c):
    Image.fromarray(np.uint8(np.clip(c,0,255)),'RGB').save(P/(name+'.jpg'),quality=91,subsampling=0)
def maps(name,c,h,rough):
    write_rgb(name+'_color',c)
    # derivative-based tangent-space normal map; green points up in Blender convention
    gy,gx=np.gradient(h)
    nz=np.ones_like(gx)
    n=np.stack([-gx,gy,nz],axis=-1);n/=np.linalg.norm(n,axis=-1,keepdims=True)
    Image.fromarray(np.uint8(np.clip((n*.5+.5)*255,0,255)),'RGB').resize((768,768),Image.Resampling.LANCZOS).save(P/(name+'_normal.png'),optimize=True)
    if np.ndim(rough)==0: rough=np.full((N,N),rough)
    Image.fromarray(np.uint8(np.clip(rough*255,0,255)),'L').resize((512,512),Image.Resampling.LANCZOS).save(P/(name+'_rough.jpg'),quality=90)
# Bun: mottled, golden toasted crust with tiny baked pores. V describes profile (base -> crown).
for name,top in [('bun_top',True),('bun_bottom',False)]:
    a,b,c,d=noise(40),noise(8),noise(2.0),noise(.6)
    v=1-Y
    if top:
        burn=smooth(.17,.70,v)*.82+.08*a
        col=lerp([211,118,38],[137,51,12],np.clip(burn,0,1))
        crumb=1-smooth(.09,.20,v)
    else:
        burn=smooth(.05,.48,v)*.48+.10*a
        col=lerp([206,115,42],[153,65,18],np.clip(burn,0,1))
        crumb=smooth(.80,.94,v)
    p=smooth(1.1,2.55,-c)
    col+= (8*b+4*c-26*p+2*d)[...,None]*np.array([1,.82,.48])
    cr=lerp([232,188,113],[173,108,49],np.clip(.22+.18*b+.24*p,0,1))
    col=col*(1-crumb[...,None])+cr*crumb[...,None]
    maps(name,col,.38*b+.65*c+.25*d-1.2*p,.35+.09*p+.22*crumb+.035*b)
# Beef: multi-scale crisp browned meat clusters, char and fat marbling.
a,b,c,d,e=noise(18),noise(5.5),noise(2.0),noise(.65),noise(48)
char=smooth(.44,1.44,.62*a+.65*b+.16*e)
fat=smooth(1.35,2.5,b*.72+c*.38)
marble=np.clip(.45+.20*a+.14*b+.12*c,0,1)
col=lerp([81,33,17],[159,86,46],marble)
col=col*(1-char[...,None]*.72)+np.array([21,12,9])*char[...,None]*.72
col+=fat[...,None]*np.array([50,36,19])
col+=d[...,None]*np.array([5,3,1])
maps('patty',col,4*b+3*c+1.5*d+1.6*a,.48-.10*fat+.17*char+.06*c)
# Cheese: deep golden/orange, subtle tiny variation, glossy warm surface
a,b,c=noise(35),noise(5),noise(.8)
col=lerp([242,123,8],[255,181,43],np.clip(.47+.11*a+.03*b,0,1))
maps('cheese',col,.65*b+.24*c,.38+.03*b)
# Sauce: creamy with irregular pepper and herbs, visible small speckles
a,b,c,d=noise(30),noise(5),noise(1.2),noise(.55)
fleck=smooth(1.5,2.8,c+.15*b)
col=lerp([232,135,68],[248,190,120],np.clip(.45+.10*a+.06*b,0,1))
col=col*(1-fleck[...,None]*.70)+np.array([78,56,24])*fleck[...,None]*.70
maps('sauce',col,.9*b+.5*d+1.1*fleck,.29+.055*b)
# Lettuce: leafy fiber network built in UV, with branching main and secondary ribs.
a,b,c,d=noise(22),noise(7),noise(1.5),noise(.65)
v=1-Y
center=np.abs(X-.5-.016*np.sin(v*17))
rib=np.exp(-(center/(.016-.007*v))**2)*(.8-.29*v)
# branch veins upward/outward from center
phase=(v-0.67*center+0.021*np.sin(X*45+Y*14))*10
branch=np.exp(-(np.abs(np.sin(np.pi*phase))/.10)**2)*(.4+.6*center)
finephase=(v+1.48*center+.016*b)*29
fine=np.exp(-(abs(np.sin(np.pi*finephase))/.18)**2)*.22
veins=np.clip(rib+.68*branch+fine,0,1)
colorblend=np.clip(.42+.29*v+.13*a+.08*b+.04*c,0,1)
col=lerp([32,67,8],[115,159,36],colorblend)
col=col*(1-veins[...,None]*.62)+np.array([166,193,85])*veins[...,None]*.62
maps('lettuce',col,1.9*b+1.3*c+.7*d+4.4*veins,.40+.04*b-.04*veins)
# Pickle cross section. Radial translucent interior, skin ring and subtle seeds.
r=np.sqrt(((X-.5)*2)**2+((Y-.5)*2)**2);theta=np.arctan2(Y-.5,X-.5)
a,b,c,d=noise(32),noise(7),noise(2),noise(.7)
skin=smooth(.84,.98,r+.018*np.sin(theta*16))
core=smooth(.20,.52,r)
col=lerp([190,183,71],[141,159,35],np.clip(core*.70+.11*a+.07*b,0,1))
col=col*(1-skin[...,None]) + lerp([64,84,18],[94,118,32],np.clip(.4+.15*b,0,1))*skin[...,None]
seed=np.zeros_like(X)
for i in range(13):
    ang=i*2*np.pi/13+float(rng.uniform(-.1,.1)); rr=float(rng.uniform(.17,.31))
    cx=.5+rr*np.cos(ang);cy=.5+rr*np.sin(ang)
    dx=X-cx;dy=Y-cy
    along=dx*np.cos(ang)+dy*np.sin(ang);across=-dx*np.sin(ang)+dy*np.cos(ang)
    seed=np.maximum(seed,np.exp(-((along/.026)**2+(across/.010)**2)*1.9))
col=col*(1-seed[...,None]*.73)+np.array([231,221,129])*seed[...,None]*.73
maps('pickle',col,2.1*b+.8*c+.5*d+2*skin+1.4*seed,.30+.10*skin+.04*b)
