import bpy,json
from mathutils.bvhtree import BVHTree
from pathlib import Path
P=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(P/'Burger_Prototype.blend'))
s=bpy.context.scene;root=bpy.data.objects['Burger_Root'];layers=sorted(root.children,key=lambda o:o.name)
def check(frame):
    s.frame_set(frame);dep=bpy.context.evaluated_depsgraph_get();geo={}
    for lay in layers:
        geo[lay.name]=[]
        for o in lay.children:
            if o.type!='MESH':continue
            ev=o.evaluated_get(dep);mesh=ev.to_mesh();vertices=[ev.matrix_world@v.co for v in mesh.vertices];polys=[tuple(p.vertices) for p in mesh.polygons]
            tree=BVHTree.FromPolygons(vertices,polys,all_triangles=False,epsilon=0.0)
            geo[lay.name].append((o.name,tree));ev.to_mesh_clear()
    overlaps=[]
    for i in range(len(layers)):
        for j in range(i+1,len(layers)):
            for n1,t1 in geo[layers[i].name]:
                for n2,t2 in geo[layers[j].name]:
                    overlap=t1.overlap(t2)
                    if overlap:overlaps.append([n1,n2,len(overlap)])
    return {'frame':frame,'cross_layer_overlap_triangle_pairs':overlaps}
report=[check(f) for f in range(1,152)]
print('COLLISIONS',json.dumps(report),flush=True)
(P/'collision-report.json').write_text(json.dumps(report,indent=2))
