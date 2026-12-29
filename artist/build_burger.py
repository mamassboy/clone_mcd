"""Original, non-destructive Blender asset builder.
Run: blender -b -t 8 --python build_burger.py
All ingredients are individually transformable under named layer empties.
"""
import bpy, math, random, os, sys
from pathlib import Path
from mathutils import Vector, noise
from math import sin,cos,pi,sqrt
P=Path(__file__).resolve().parent
(P/'renders').mkdir(exist_ok=True)
random.seed(6307)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for c in list(bpy.data.collections):
    if c.name != "Collection": bpy.data.collections.remove(c)
scene=bpy.context.scene
scene.render.fps=25
scene.frame_start=1;scene.frame_end=151
asset=bpy.data.collections.new('BURGER • editable ingredient hierarchy');scene.collection.children.link(asset)
studio=bpy.data.collections.new('STUDIO • preview only');scene.collection.children.link(studio)
def link(o,col=asset):
    col.objects.link(o);return o
def empty(n,loc=(0,0,0),parent=None):
    o=link(bpy.data.objects.new(n,None));o.empty_display_type='PLAIN_AXES';o.empty_display_size=.15;o.parent=parent;o.location=loc;return o
root=empty('Burger_Root')
def layer(n,z):
    o=empty(n,(0,0,z),root);o['assembled_height']=z;return o
L={
'Bottom_Bun':layer('01_Bottom_Bun',0),
'Lettuce':layer('02_Fresh_Lettuce',.340),
'Patty':layer('03_Grilled_Beef_Patty',.502),
'Cheese':layer('04_Melted_Cheddar',.846),
'Pickles':layer('05_Dill_Pickles',.913),
'Sauce':layer('06_Burger_Sauce',1.042),
'Top_Bun':layer('07_Top_Sesame_Bun',1.152)}
def pbr(name,tex=None,base=(.5,.5,.5,1),rough=.45,sub=.025,coat=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=base
    ns=m.node_tree.nodes;ls=m.node_tree.links;b=ns.get('Principled BSDF')
    b.inputs['Base Color'].default_value=base;b.inputs['Roughness'].default_value=rough
    b.inputs['Subsurface Weight'].default_value=sub;b.inputs['Subsurface Radius'].default_value=(1,.45,.22)
    b.inputs['Coat Weight'].default_value=coat;b.inputs['Coat Roughness'].default_value=.28
    if tex:
        for typ in ('color','normal','rough'):
            fp=P/'textures'/(tex+'_'+typ+('.png' if typ=='normal' else '.jpg'))
            im=bpy.data.images.load(str(fp),check_existing=True);im.pack()
            n=ns.new('ShaderNodeTexImage');n.name=typ.upper();n.label=fp.name;n.image=im;n.location=(-680,200-typ.__len__()*110)
            if typ!='color':im.colorspace_settings.name='Non-Color'
            if typ=='color':ls.new(n.outputs['Color'],b.inputs['Base Color'])
            elif typ=='rough':ls.new(n.outputs['Color'],b.inputs['Roughness'])
            else:
                norm=ns.new('ShaderNodeNormalMap');norm.inputs['Strength'].default_value={'bun_top':.24,'bun_bottom':.28,'patty':.48,'lettuce':.38,'cheese':.12,'sauce':.20,'pickle':.26}[tex];ls.new(n.outputs['Color'],norm.inputs['Color']);ls.new(norm.outputs['Normal'],b.inputs['Normal'])
    return m
M={
'top':pbr('PBR | toasted brioche crust','bun_top',(.60,.23,.04,1),sub=.020,coat=.10),
'bottom':pbr('PBR | golden bottom bun','bun_bottom',(.64,.29,.07,1),sub=.018,coat=.08),
'sesame':pbr('PBR | natural sesame seed',base=(.86,.65,.31,1),rough=.44,sub=.04,coat=.07),
'patty':pbr('PBR | chargrilled beef','patty',(.19,.056,.023,1),sub=.012,coat=.02),
'cheese':pbr('PBR | melted cheddar','cheese',(1,.42,.04,1),sub=.025,coat=.10),
'sauce':pbr('PBR | creamy signature sauce','sauce',(.85,.36,.13,1),sub=.025,coat=.12),
'lettuce':pbr('PBR | crisp green leaf veins','lettuce',(.18,.40,.025,1),sub=.09,coat=.13),
'pickle':pbr('PBR | dill pickle cross-section','pickle',(.49,.50,.06,1),sub=.07,coat=.20),
'skin':pbr('PBR | ridged pickle skin',base=(.20,.27,.025,1),rough=.39,sub=.04,coat=.16)
}
def mesh(name,verts,faces,uvs,parent,mat,mi=None,faceuv=None):
    d=bpy.data.meshes.new(name+'_Mesh');d.from_pydata(verts,[],faces);d.update()
    o=link(bpy.data.objects.new(name,d));o.parent=parent
    mats=mat if isinstance(mat,list) else [mat]
    for m in mats:d.materials.append(m)
    uv=d.uv_layers.new(name='UVMap')
    for k,p in enumerate(d.polygons):
        p.use_smooth=True
        if mi:p.material_index=mi[k]
        vals=faceuv[k] if faceuv else [uvs[i] for i in p.vertices]
        for li,val in zip(p.loop_indices, vals):uv.data[li].uv=val
    return o
def radial(name,profile,N,parent,mat,warp=None):
    V=[];U=[];F=[];FU=[]
    dist=[0]
    for i in range(1,len(profile)):
        dist.append(dist[-1]+math.hypot(profile[i][0]-profile[i-1][0],profile[i][1]-profile[i-1][1]))
    vs=[d/dist[-1] for d in dist] if 'Patty' in name or 'Sauce' in name else [i/(len(profile)-1) for i in range(len(profile))]
    tile=2.4 if 'Patty' in name else 2 if 'Bun' in name else 1.8
    for i,(r,z) in enumerate(profile):
        v=i/(len(profile)-1)
        for j in range(N):
            a=2*pi*j/N; rr,zz=(warp(r,z,a,v) if warp else (r,z))
            V.append((rr*cos(a),rr*sin(a),zz));U.append((j/N*tile,vs[i]))
    for i in range(len(profile)-1):
        for j in range(N):
            k=(j+1)%N;F.append((i*N+j,i*N+k,(i+1)*N+k,(i+1)*N+j))
            FU.append(((j/N*tile,vs[i]),((j+1)/N*tile,vs[i]),((j+1)/N*tile,vs[i+1]),(j/N*tile,vs[i+1])))
    return mesh(name,V,F,U,parent,mat,faceuv=FU)
def sz(r,z,a,v):
    w=sin(pi*v)**.55
    rr=r*(1+.012*sin(a*3+.4)+.008*sin(a*7-1)+.007*sin(a*13+z*7)+.003*sin(a*21))
    zz=z+w*(.012*sin(a*5+.4)+.006*sin(a*16+v*9))*(r/1.2)
    return rr,zz
# Bottom bun rounded, flat cut face with dense UV rings.
profile=[]
for i in range(9):
    t=i/8;profile.append((max(.001,.93*t),.008+.012*t*t))
for i in range(1,17):
    a=(pi/2)*i/16;profile.append((.93+.245*sin(a),.02+.17*(1-cos(a))))
for i in range(1,12):
    a=(pi/2)*i/11;profile.append((1.175-.085*(1-cos(a)),.19+.13*sin(a)))
for i in range(1,12):
    t=i/11;profile.append((max(.001,1.09*(1-t)),.32+.004*sin(t*pi)))
radial('BottomBun_Brioche',profile,128,L['Bottom_Bun'],M['bottom'],sz)
# Lettuce: overlapping ruffled leaves with irregular silhouette, no single disc.
for i in range(9):
    ang=2*pi*i/9+random.uniform(-.11,.11);seed=random.random()*10
    width=random.uniform(.86,1.18);radius=random.uniform(1.21,1.36)
    V=[];UV=[];F=[];A=28;B=38
    for a in range(A+1):
        v=a/A
        for b in range(B+1):
            u=b/B;side=2*u-1
            edge=abs(side)**1.6
            span=width*(.16+.84*sin(v*pi/2)**.82)
            theta=ang+side*span*.5+.035*sin(v*8+seed)
            lobes=.045*sin(side*14+seed)+.030*sin(side*25+seed)+.013*sin(side*45)
            r=.13+(radius-.13)*v+v**3*(lobes-.045*edge)
            z=.025+.032*v+.032*sin(v*pi)+.025*sin(side*9+v*8+seed)*v
            z+=v**3*(.055*sin(side*15+seed)+.018*sin(side*32+v*8))+.025*edge*v
            z=max(.006,min(.152,z))
            V.append((r*cos(theta),r*sin(theta),z));UV.append((u,v))
    for a in range(A):
        for b in range(B):
            j=a*(B+1)+b;F.append((j,j+B+1,j+B+2,j+1))
    leaf=mesh(f'Lettuce_Leaf_{i+1:02d}',V,F,UV,L['Lettuce'],M['lettuce'])
    mod=leaf.modifiers.new('Natural leaf thickness','SOLIDIFY');mod.thickness=.006;mod.offset=-.5
# Ground patty: physically irregular radial profile; UV texture carries fine browning and char.
profile=[]
for i in range(12):
    t=i/11;profile.append((max(.001,1.015*t),.010+.018*t*t))
for i in range(1,12):
    a=pi/2*i/11;profile.append((1.015+.12*sin(a),.028+.10*(1-cos(a))))
for i in range(1,12):
    t=i/11;profile.append((1.135-.014*sin(t*pi),.128+.092*t))
for i in range(1,12):
    a=pi/2*i/11;profile.append((1.135-.095*(1-cos(a)),.22+.108*sin(a)))
for i in range(1,15):
    t=i/14;profile.append((max(.001,1.04*(1-t)),.328+.002*sin(t*pi)))
def beefwarp(r,z,a,v):
    f=min(1,r/.63)
    pos=Vector((r*cos(a),r*sin(a),z))
    def n(fq,off):
        return noise.noise_vector(pos*fq+Vector(off),noise_basis='PERLIN_ORIGINAL').x
    broad=n(8,(1,3,5))*.065+n(19,(9,4,1))*.041+n(37,(4,7,2))*.018
    zr=n(11,(6,9,1))*.028+n(26,(1,4,7))*.015
    rr=r+f*broad*(.25+.75*sin(pi*v)**.55)
    zz=z+f*zr
    return max(.001,rr),max(.002,min(.335,zz))

radial('Patty_Handformed_Grilled',profile,160,L['Patty'],M['patty'],beefwarp)
# Cheese: rounded square sheet with floppy drooped corners outside patty radius.
V=[];UV=[];F=[];n=144;R=35
for i in range(R+1):
    t=i/R
    for j in range(n):
        a=j/n*2*pi+pi/9
        boundary=1.08/(max(abs(cos(a-pi/9)),abs(sin(a-pi/9)))**.82)
        boundary+=.012*sin(a*10)+.011*sin(a*17+.5)
        r=max(.001,boundary*t)
        sag=max(0,min(1,(r-1.168)/.25));sag=sag*sag*(3-2*sag)
        z=.020+.013*sin(a*7+t*9)*t+.014*(1-t)-(.22+.055*sin(a*4+.9))*sag
        V.append((r*cos(a),r*sin(a),z));UV.append((.5+r*cos(a)/3,.5+r*sin(a)/3))
for i in range(R):
    for j in range(n):
        k=(j+1)%n;F.append((i*n+j,(i+1)*n+j,(i+1)*n+k,i*n+k))
o=mesh('Cheddar_Draped_Sheet',V,F,UV,L['Cheese'],M['cheese'])
mod=o.modifiers.new('Soft cheese edge thickness','SOLIDIFY');mod.thickness=.025;mod.offset=0
mod=o.modifiers.new('Soft rounded perimeter','BEVEL');mod.width=.012;mod.segments=2
# Pickle slices: ridged peel, wet green cross section. Separate mesh per slice, same layer.
positions=[(-.52,-.43,.33,0),(.23,-.52,.36,.75),(.59,.21,.32,1.5),(-.20,.50,.36,2.1)]
for i,(cx,cy,R,phase) in enumerate(positions):
    N=88;V=[];UV=[];F=[];FU=[];MI=[]
    profile=[(.001,0),(.45,0),(.85,.006),(.97,.012),(1,.027),(1,.072),(.98,.100),(.91,.108),(.82,.110),(.65,.112),(.40,.111),(.15,.110),(.001,.11)]
    for k,(rt,z) in enumerate(profile):
        for j in range(N):
            a=2*pi*j/N
            r=R*rt*(1+.048*sin(a*13+phase)+.022*sin(a*6+phase)+.014*sin(a*19))
            zz=z+.004*rt*sin(a*7+phase)
            V.append((cx+r*cos(a),cy+r*sin(a),zz));UV.append((.5+rt*.49*cos(a),.5+rt*.49*sin(a)))
    for k in range(len(profile)-1):
        for j in range(N):
            q=(j+1)%N;f=(k*N+j,k*N+q,(k+1)*N+q,(k+1)*N+j);F.append(f);MI.append(1 if 3<=k<=6 else 0)
    mesh(f'Pickle_Slice_{i+1:02d}',V,F,UV,L['Pickles'],[M['pickle'],M['skin']],mi=MI)
# Sauce: thin irregular dollop with drips around perimeter, not a hard disc.
profile=[]
for i in range(9):
    t=i/8;profile.append((max(.001,1.025*t),.008+.012*t))
for i in range(1,8):
    a=pi/2*i/7;profile.append((1.025+.075*sin(a),.02+.041*(1-cos(a))))
for i in range(1,9):
    t=i/8;profile.append((max(.001,1.1*(1-t)),.066+.035*sin(pi*t/2)))
def saucewarp(r,z,a,v):
    rr=r*(1+.032*sin(a*7+.4)+.026*sin(a*12)+.016*sin(a*19-1))
    zz=z+.008*sin(a*10+v*9)*r
    return rr,max(.008,min(.099,zz))
radial('Sauce_Creamy_Dollop',profile,128,L['Sauce'],M['sauce'],saucewarp)
# Upper brioche, asymmetric toasted dome with a flattened cut base.
profile=[]
for i in range(12):
    t=i/11;profile.append((max(.001,1.11*t),.007+.008*t*t))
for i in range(1,10):
    a=pi/2*i/9;profile.append((1.11+.10*sin(a),.015+.064*(1-cos(a))))
for i in range(1,38):
    a=pi/2*i/37;profile.append((max(.001,1.21*cos(a)),.079+.625*sin(a)))
radial('TopBun_Brioche_Dome',profile,160,L['Top_Bun'],M['top'],sz)
# Model each sesame as a curved asymmetric seed. Combined as one mesh, independent of bun.
V=[];F=[];UV=[]
seeds=[]
for tries in range(3000):
    if len(seeds)>=146:break
    a=random.uniform(0,2*pi);phi=random.uniform(.27,pi/2-.025)
    if random.random()>cos(phi)*.8+.14:continue
    rr=1.21*cos(phi);zz=.079+.625*sin(phi)
    v=(20+37*phi/(pi/2))/57
    rr,zz=sz(rr,zz,a,min(.999,v))
    p=Vector((rr*cos(a),rr*sin(a),zz))
    if any((p-q).length<.095 for q in seeds):continue
    seeds.append(p)
    normal=Vector((p.x/(1.21**2),p.y/(1.21**2),(.625*sin(phi))/(.625**2))).normalized()
    tangent=normal.cross(Vector((0,0,1))).normalized()
    if tangent.length<.1:tangent=Vector((1,0,0))
    bitan=normal.cross(tangent).normalized();ang=random.uniform(0,2*pi)
    t1=tangent*cos(ang)+bitan*sin(ang);t2=normal.cross(t1)
    length=random.uniform(.039,.056);width=random.uniform(.018,.026);h=random.uniform(.010,.017)
    cen=p+normal*.008
    off=len(V);S=12;T=7
    for i in range(T+1):
        th=pi*i/T
        for j in range(S):
            a2=2*pi*j/S
            long=cos(th)*length
            wid=sin(th)*cos(a2)*width*(.85+.15*cos(th))
            thick=sin(th)*sin(a2)*h
            pos=cen+t1*long+t2*wid+normal*thick
            V.append(tuple(pos));UV.append((j/S,i/T))
    for i in range(T):
        for j in range(S):
            q=(j+1)%S;F.append((off+i*S+j,off+(i+1)*S+j,off+(i+1)*S+q,off+i*S+q))
mesh('TopBun_Individual_Sesame_Seeds',V,F,UV,L['Top_Bun'],M['sesame'])
# Smooth animation at named states. Origins stay fixed to ingredient-specific assembly height.
# Rig motion uses a root bob plus individual ingredient offsets. Symmetric expansion around middle.
for i,(k,o) in enumerate(L.items()):
    z=o['assembled_height'];offset=(i-3)*.47
    # First and last assembled holds; midpoint exploded. Animation can be scrubbed.
    for fr,d in [(1,0),(22,0),(76,offset),(94,offset),(144,0),(151,0)]:
        o.location=(0,0,z+d);o.keyframe_insert(data_path='location',frame=fr,group='Ingredient separation')
    if o.animation_data:o.animation_data.action.name=f'Explode | {o.name}'
for fr,z in [(1,0),(22,.015),(49,-.004),(76,.010),(94,0),(118,.014),(151,0)]:
    root.location.z=z;root.keyframe_insert(data_path='location',frame=fr,group='Gentle root float')
root['clip_description']='Assembled frames 1–22; exploded 76–94; reassembled 144–151.'
for o in [root]+list(L.values()):
    a=o.animation_data.action
    for fc in a.fcurves:
        for k in fc.keyframe_points:k.interpolation='BEZIER';k.handle_left_type='AUTO_CLAMPED';k.handle_right_type='AUTO_CLAMPED'
for n,f in [('ASSEMBLED',1),('EXPLODED',76),('REASSEMBLED',151)]:scene.timeline_markers.new(n,frame=f)
# Preview studio camera, soft area light and environment.
world=bpy.data.worlds.new('Studio soft environment');scene.world=world;world.use_nodes=True
nodes=world.node_tree.nodes;links=world.node_tree.links
bg=nodes.get('Background');bg.inputs['Strength'].default_value=.35
env=nodes.new('ShaderNodeTexEnvironment');env_path=Path(bpy.utils.system_resource('DATAFILES'))/'studiolights'/'world'/'studio.exr'
if env_path.exists():
    env.image=bpy.data.images.load(str(env_path));env.image.pack()
else:
    env.image=None
if env.image:links.new(env.outputs['Color'],bg.inputs['Color'])
else:bg.inputs['Color'].default_value=(.45,.45,.45,1)
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def area(n,pos,power,sz,color,target=(0,0,.9),shape='DISK',sy=None):
    d=bpy.data.lights.new(n,'AREA');d.energy=power;d.shape=shape;d.size=sz;d.color=color
    if sy is not None:d.size_y=sy
    o=link(bpy.data.objects.new(n,d),studio);o.location=pos;aim(o,target)
area('Key | warm large softbox',(-3.8,-4.6,6.2),515,4.8,(1,.88,.74))
area('Fill | cream strip',(3.6,-2.2,3.2),265,3.8,(1,.93,.82))
area('Rim | amber upper back',(1.3,3.0,4.6),570,3.5,(1,.73,.42))
area('Bounce | soft front',(-.7,-6.0,1.4),155,3.8,(.83,.90,1))
cam=link(bpy.data.objects.new('Camera_ThreeQuarter',bpy.data.cameras.new('Camera_ThreeQuarter')),studio);scene.camera=cam
cam.data.type='ORTHO';cam.data.ortho_scale=3.60
cam.location=(4.4,-7.8,3.22);aim(cam,(0,0,.87))
# Camera is not exported. Preview motion subtle, and widens only enough to frame separation.
for fr,loc,scale,target in [(1,(4.4,-7.8,3.22),3.60,(0,0,.88)),(22,(4.4,-7.8,3.22),3.60,(0,0,.88)),(76,(4.0,-8.2,3.06),5.55,(0,0,.90)),(94,(4.0,-8.2,3.06),5.55,(0,0,.90)),(151,(4.4,-7.8,3.22),3.60,(0,0,.88))]:
    cam.location=loc;aim(cam,target);cam.data.ortho_scale=scale
    cam.keyframe_insert(data_path='location',frame=fr);cam.keyframe_insert(data_path='rotation_euler',frame=fr);cam.data.keyframe_insert(data_path='ortho_scale',frame=fr)
scene.render.engine='CYCLES';scene.cycles.samples=180;scene.cycles.use_denoising=False;scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_threshold=.025
scene.render.resolution_x=960;scene.render.resolution_y=960;scene.render.resolution_percentage=75
scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGBA';scene.render.film_transparent=True
scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
scene.render.threads_mode='FIXED';scene.render.threads=8
scene.frame_set(1)
# Pack source mats and save scene with original hierarchy.
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Burger_Prototype.blend'),compress=True)
# Export asset collection only, animation baked from scene. Studio excluded.
bpy.ops.object.select_all(action='DESELECT')
for o in asset.all_objects:o.select_set(True)
bpy.context.view_layer.objects.active=root
print('EXPORT_GLB',flush=True)
bpy.ops.export_scene.gltf(filepath=str(P/'burger.glb'),export_format='GLB',use_selection=True,
    export_apply=True,export_animations=True,export_animation_mode='SCENE',export_frame_range=True,export_force_sampling=True,
    export_materials='EXPORT',export_texcoords=True,export_normals=True,export_tangents=False,export_cameras=False,export_lights=False)
scene.render.engine='CYCLES'
for fr,s in [(1,'Burger_Assembled'),(76,'Burger_Exploded')]:
    scene.frame_set(fr);scene.render.filepath=str(P/'renders'/f'{s}.png');bpy.ops.render.render(write_still=True)
print('DONE',flush=True)
