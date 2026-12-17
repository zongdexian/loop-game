"""Warm low-poly village and marching soldiers, inspired by the user's diorama.
Run with Blender --factory-startup -b --python art/build_village.py.
"""
import sys
import math
from pathlib import Path
import bpy
from mathutils import Vector, Euler

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'art'))
import sculpt as S
S.PALETTE.update({
    'sand':('#d7b96f','land'), 'sandlight':('#e8ce8b','land'), 'bank':('#c7a16e','land'),
    'olive':('#8c9962','land'), 'leafgold':('#bbb554','land'), 'leaflight':('#d2c56c','land'),
    'roof':('#83936a','stone'), 'rooflight':('#9da477','stone'), 'roofdark':('#708368','stone'),
    'plaster':('#efcc9e','stone'), 'beam':('#98714f','wood'), 'plank':('#b18a69','wood'),
    'planklight':('#c09b78','wood'), 'lilacwater':('#af98bd','water'),
    'waterlight':('#c4b1cb','water'), 'riverfoam':('#f8e6cf','glow'),
    'mountain':('#e9c9b0','land'), 'mountainlight':('#f4ddc5','land'),
    'soldiergold':('#dca94a','cloth'), 'soldierred':('#d8796f','cloth'),
    'soldierblue':('#6199ad','cloth'), 'hairbrown':('#6e513c','cloth'),
})
S.init()
models=[]

def mesh(name,verts,faces,color):
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
    obj=bpy.data.objects.new(name,data);S.collection.objects.link(obj)
    return S.finish(obj,name,color)

def rock(name,loc,scale,color,detail=1):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail,radius=1,location=loc)
    obj=bpy.context.object;obj.scale=scale
    return S.finish(obj,name,color)

def slab(name,points,z0,z1,color):
    n=len(points)
    vertices=[(x,y,z) for z in (z0,z1) for x,y in points]
    faces=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
    faces += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    return mesh(name,vertices,faces,color)

def grass(x,y,z=.16,scale=1):
    for i in range(4):
        dx=(i-1.5)*.11*scale;h=(.32+(i%2)*.16)*scale
        mesh('Angular grass blade',[(x+dx-.07*scale,y,z),(x+dx+.07*scale,y,z),(x+dx+.10*scale,y+.03,z+h),(x+dx-.06*scale,y+.12,z+h*.65)],[(0,1,2,3)],'olive' if i%2 else 'leafgold')

def terrain():
    # Lavender river under the bank and timber paths; warm readable arena above.
    S.cube('Lavender river',(0,0,-.40),(11.5,10,.14),'lilacwater',.25)
    perimeter=[(-4.8,-3.3),(-4.35,-4.05),(-2.6,-3.85),(-.9,-4.2),(1.7,-3.9),(3.4,-4.1),(4.75,-3.0),(4.45,-.8),(4.9,1.8),(4.2,3.65),(2.6,3.95),(.2,3.7),(-2.7,4.1),(-4.6,3.3),(-4.8,1.2)]
    slab('Low poly river bank',perimeter,-.35,.03,'bank')
    slab('Soft ochre grassland',[(x*.99,y*.99) for x,y in perimeter],.03,.12,'sandlight')
    # Small irregular grassy facets along the edge, leaving the combat board clear.
    for i,(x,y) in enumerate(perimeter):
        if i%2==0:
            rock('Soft shore stone',(x*.99,y*.99,.04),(.38,.34,.21),'sand',1)
        if abs(x)>4:grass(x*.93,y,.13,.9)
    for side in (-1,1):
        for j in range(5):
            y=-3.8+j*1.6
            S.curve('Painted water reflection',[(side*5.05,y,-.29),(side*5.32,y+.04,-.29),(side*5.52,y,-.29)],.018,'riverfoam')
    for x,y in [(-4.9,-2.4),(5.0,2.4),(-3.7,-4.4),(2.2,-4.5)]:
        S.ring('River ripple',(x,y,-.30),.28,.009,'waterlight',scale=(1,.55,1))

def house(small=False):
    S.cube('Raised timber base',(0,0,.12),(3.2,2.65,.24),'beam',.12)
    for i in range(11):S.cube('Dock planks',((i-5)*.285,0,.27),(.27,2.65,.10),'plank' if i%3 else 'planklight',.025)
    S.cube('Ochre plaster house',(0,.16,1.1),(2.1,1.65,1.55),'plaster',.10)
    mesh('Front gable',[(-1.05,-.67,1.8),(1.05,-.67,1.8),(0,-.67,2.9)],[(0,1,2)],'plaster')
    mesh('Back gable',[(-1.05,.98,1.8),(1.05,.98,1.8),(0,.98,2.9)],[(2,1,0)],'plaster')
    for s in (-1,1):
        S.cube('House timber upright',(s*.95,-.70,1.1),(.13,.15,1.58),'beam',.03)
        S.cube('Wall cross timber',(s*.58,-.71,.60),(.77,.12,.12),'beam',.03)
    S.cube('Open doorway',(.37,-.73,.84),(.65,.06,1.12),'wood',.12)
    S.cube('Door sill',(.37,-.82,.30),(.82,.44,.12),'planklight',.045)
    S.ell('Round window',(-.51,-.74,1.25),(.27,.035,.31),'cream',16,10)
    S.curve('Window cross vertical',[(-.51,-.79,1.02),(-.51,-.79,1.48)],.025,'beam')
    S.curve('Window cross horizontal',[(-.73,-.79,1.25),(-.29,-.79,1.25)],.025,'beam')
    section=[(-1.38,1.64),(-1.14,1.85),(-.70,2.11),(0,2.98),(.70,2.11),(1.14,1.85),(1.38,1.64)]
    for j in range(7):
        y0=-.98+j*.31;y1=y0+.29
        verts=[(x,y,z) for y in (y0,y1) for x,z in section]
        mesh('Broad green roof tiles',verts,[(i,i+1,i+8,i+7) for i in range(6)],['roof','rooflight','roofdark'][j%3])
    S.curve('Roof ridge',[(0,-1.13,2.98),(0,-.9,3.08),(0,1.16,3.01)],.075,'rooflight')
    for y in (-1.0,1.17):S.curve('Curved eave trim',[(x,y,z-.025) for x,z in section],.045,'roofdark')
    for s in (-1,1):
        S.ell('Paper lantern',(s*1.08,-.88,1.18),(.15,.15,.22),'red',12,8)
        S.tube('Lantern tassel',[(s*1.08,-.88,.98),(s*1.08,-.88,.82)],.022,'saffron',6)
    S.cube('Painted inn sign',(0,-.80,1.97),(.66,.12,.34),'cream',.055)
    S.ring('Cloud sign seal',(0,-.88,1.97),.09,.017,'coral',(math.pi/2,0,0))
    if not small:
        for x,y in [(-1.3,-1.0),(1.28,.84)]:
            S.tube('Wooden barrel',[(x,y,.33),(x,y,.83)],[.21,.23],'beam',10)
            S.ring('Barrel hoop',(x,y,.46),.22,.015,'wood')
            S.ring('Barrel hoop',(x,y,.72),.23,.015,'wood')

def tree():
    S.tube('Angular tree trunk',[(0,0,0),(-.05,0,1.4),(.14,.05,2.1)],[.13,.10,.035],'beam',7)
    for x,y,z,scale,color in [(-.38,.02,1.85,(.52,.43,1.02),'leafgold'),(.22,.05,2.25,(.59,.48,1.15),'leaflight'),(.56,.10,1.75,(.40,.39,.77),'olive')]:
        rock('Faceted autumn foliage',(x,y,z),scale,color,2)
    grass(-.15,-.05,.02,.8)

def boat():
    outline=[(-.45,-1),(.45,-1),(.57,.55),(0,1.2),(-.57,.55)]
    slab('Small wooden boat',outline,0,.23,'beam')
    for i in range(len(outline)):
        a=outline[i];b=outline[(i+1)%len(outline)]
        S.curve('Boat gunwale',[(a[0],a[1],.28),(b[0],b[1],.28)],.07,'plank')
    for y in (-.6,.1):S.cube('Boat seat',(0,y,.30),(.85,.15,.10),'planklight',.025)
    S.tube('Oar shaft',[(-.65,-.9,.34),(.45,.8,.40)],.025,'beam',8)
    S.ell('Oar blade',(-.72,-1,.34),(.12,.25,.045),'planklight',12,8)

def mountain():
    for x,y,z,scale in [(-.6,0,1,(1,.7,1.5)),(.4,.15,1.7,(1.1,.8,2.1)),(1.1,.05,.8,(.8,.7,1.1))]:
        rock('Pastel mountain facet',(x,y,z),scale,'mountainlight' if x>.1 else 'mountain',1)

def bridge():
    for i in range(20):
        x=(i-9.5)*.34
        y=.12*math.sin(x*.6)
        S.cube('Westward wooden walkway',(x,y,.20),(.32,1.1,.15),'plank' if i%3 else 'planklight',.025)
    for s in (-1,1):
        S.curve('Timber underbeam',[(-3.45,s*.4,.08),(0,s*.4,.08),(3.45,s*.4,.08)],.07,'beam')
        for i in range(6):
            x=(i-2.5)*1.30
            S.tube('Wood piling',[(x,s*.48,-.65),(x,s*.48,.31)],.055,'beam',8)
    for x in (-3.1,3.1):
        S.tube('Waymarker post',[(x,.46,.25),(x,.46,.75)],.035,'beam',8)
        S.cube('Westward waymarker',(x,.46,.67),(.35,.08,.16),'cream',.025)

def soldier(kind):
    color={'staff':'soldiergold','rake':'soldierred','wand':'soldierblue'}[kind]
    for s in (-1,1):
        S.ell('Cloth shoe',(s*.18,-.08,.13),(.16,.21,.13),'wood',16,10)
        S.tube('Leg',[(s*.18,0,.18),(s*.18,0,.48)],.09,'cream',10)
    S.robe('Simple pilgrim tunic',.34,.93,.36,.24,.8,color,8)
    S.ring('Cloth belt',(0,0,.48),.31,.035,'cream',scale=(1,.8,1))
    S.ell('Soldier face',(0,0,1.20),(.36,.29,.38),'skin',20,14)
    S.ell('Soft hair cap',(0,.03,1.43),(.37,.29,.19),'hairbrown',16,10)
    S.ring('Cloth headband',(0,0,1.43),.34,.035,color,scale=(1,.82,1))
    for s in (-1,1):
        S.ell('Ear',(s*.36,-.01,1.22),(.08,.06,.11),'skin',12,8)
        S.ell('Eye',(s*.12,-.278,1.25),(.045,.026,.065),'ink',12,8)
        S.ell('Eye glint',(s*.12-.01,-.302,1.27),(.012,.007,.016),'white',10,6)
        S.tube('Sleeved arm',[(s*.27,0,.85),(s*.39,-.10,.65)],[.12,.09],color,10)
        S.ell('Small mitten',(s*.39,-.11,.64),(.09,.08,.10),'skin',12,8)
    S.ell('Nose',(0,-.31,1.16),(.065,.035,.045),'skin',12,8)
    S.curve('Soldier smile',[(-.08,-.28,1.08),(0,-.30,1.06),(.08,-.28,1.08)],.012,'wood')
    S.tube('Simple weapon shaft',[(.46,-.13,.16),(.46,-.13,1.54)],.029,'beam',10)
    if kind=='staff':
        for z in (.22,1.48):S.tube('Staff cap',[(.46,-.13,z-.04),(.46,-.13,z+.04)],.042,'saffron',10)
    elif kind=='rake':
        S.tube('Rake head',[(.28,-.13,1.46),(.64,-.13,1.46)],.027,'silver',10)
        for i in range(5):S.tube('Rake tooth',[(.30+i*.08,-.13,1.46),(.30+i*.08,-.15,1.60)],.018,'silver',8)
    else:
        S.ring('Monk wand',(.46,-.13,1.5),.105,.023,'silver',(math.pi/2,0,0))
        S.ell('Blue wand stone',(.46,-.13,1.5),(.042,.035,.06),'jade',12,8)

for name,fn in [('village_terrain',terrain),('village_inn',house),('village_cottage',lambda:house(True)),('village_tree',tree),('village_boat',boat),('village_mountain',mountain),('village_bridge',bridge),('soldier_staff',lambda:soldier('staff')),('soldier_rake',lambda:soldier('rake')),('soldier_wand',lambda:soldier('wand'))]:
    col=S.begin(name);fn()
    if name.startswith('village_'):
        for obj in col.objects:
            if any(slot.material.name.startswith(('land__','water__')) for slot in obj.material_slots):
                for polygon in obj.data.polygons:polygon.use_smooth=False
    models.append(col)

for i,col in enumerate(models):
    offset=Vector(((i%3)*16,(i//3)*14,0))
    for obj in col.objects:obj.location+=offset
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active;space.shading.color_type='MATERIAL';space.shading.show_cavity=True
            space.region_3d.view_location=(16,14,1);space.region_3d.view_distance=55
            space.region_3d.view_rotation=Euler((math.radians(60),0,0)).to_quaternion()
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art'/'village.blend'))
for i,col in enumerate(models):
    offset=Vector(((i%3)*16,(i//3)*14,0))
    for obj in col.objects:obj.location-=offset

output=ROOT/'public'/'assets'/'models';output.mkdir(parents=True,exist_ok=True)
materials={}
for _,kind in S.PALETTE.values():
    if kind in materials:continue
    mat=bpy.data.materials.new('fable_'+kind);mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.3 if kind=='water' else .85
    color=mat.node_tree.nodes.new('ShaderNodeVertexColor');color.layer_name='Color'
    mat.node_tree.links.new(color.outputs['Color'],shader.inputs['Base Color'])
    materials[kind]=mat
for col in models:
    bpy.ops.object.select_all(action='DESELECT');copies=[]
    for source in col.objects:
        obj=source.copy();obj.data=source.data.copy();bpy.context.scene.collection.objects.link(obj)
        source_mat=obj.data.materials[0];kind=source_mat.name.split('__')[0]
        color=obj.data.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER')
        for polygon in obj.data.polygons:
            for index in polygon.loop_indices:color.data[index].color=source_mat.diffuse_color
            polygon.material_index=0
        obj.data.materials.clear();obj.data.materials.append(materials[kind])
        obj.select_set(True);copies.append(obj)
    bpy.context.view_layer.objects.active=copies[0];bpy.ops.object.join();obj=bpy.context.object;obj.name=col.name
    bpy.context.scene.cursor.location=(0,0,0);bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.export_scene.gltf(filepath=str(output/f'{col.name}.glb'),export_format='GLB',use_selection=True,
        export_vertex_color='NAME',export_vertex_color_name='Color',export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,export_draco_position_quantization=14,export_draco_normal_quantization=12,
        export_cameras=False,export_lights=False)
    bpy.data.objects.remove(obj,do_unlink=True)
print('Village edition:',len(models),'Blender models exported.')
