"""Organic Blender modeling helpers for the Fable art direction (Z up, front -Y)."""
import bpy
import math
import random
from mathutils import Vector

PALETTE = {
    'ink': ('#272039','eye'), 'white': ('#fff6e6','eye'),
    'iris': ('#754322','eye'), 'tealeye': ('#237b80','eye'),
    'gold': ('#eebd55','gold'), 'ivory': ('#eaddbd','skin'),
    'skin': ('#e9aa7b','skin'), 'peach': ('#f3bc95','skin'),
    'blush': ('#ec877e','skin'), 'pink': ('#e992b0','skin'),
    'pig': ('#f2b7bf','skin'), 'muzzle': ('#ffced0','skin'),
    'mouth': ('#582b3e','skin'), 'tongue': ('#ef7794','skin'),
    'fur': ('#bd602c','fur'), 'honey': ('#e99740','fur'),
    'sun': ('#f2b44d','fur'), 'furshade': ('#a5482e','fur'),
    'furshine': ('#ffcd71','fur'), 'plum': ('#493047','fur'),
    'plumlight': ('#79526c','fur'), 'hair': ('#30334e','fur'),
    'hairlight': ('#555b85','fur'), 'sea': ('#438a91','skin'),
    'seapale': ('#83c5c5','skin'), 'ocean': ('#235a6d','fur'),
    'foam': ('#c6f6df','fur'), 'teal': ('#47a6ac','fur'),
    'red': ('#d94b65','cloth'), 'coral': ('#f7778a','cloth'),
    'cream': ('#f1d9ae','cloth'), 'blue': ('#3b849d','cloth'),
    'navy': ('#354960','cloth'), 'purple': ('#855895','cloth'),
    'mint': ('#9ee0cb','cloth'), 'saffron': ('#ecb05b','cloth'),
    'wood': ('#643f3a','wood'), 'jade': ('#75c6b8','stone'),
    'rock': ('#5c7187','stone'), 'rocklight': ('#9ba6ac','stone'),
    'silver': ('#c6d3c7','gold'), 'leaf': ('#417e77','cloth'),
    'glow': ('#cfffe7','glow'), 'lavender': ('#b5a3dc','cloth'),
}
MATERIALS = {}
collection = None
rng = random.Random(2817)

def srgb(v):
    return v/12.92 if v < .04045 else ((v+.055)/1.055)**2.4

def init():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for key,(hexcode,kind) in PALETTE.items():
        rgba=tuple(srgb(int(hexcode[i:i+2],16)/255) for i in (1,3,5))+(1,)
        mat=bpy.data.materials.new(f'{kind}__{key}')
        mat.diffuse_color=rgba
        mat.use_nodes=True
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value=rgba
        bsdf.inputs['Roughness'].default_value={'eye':.2,'gold':.3,'skin':.52,'fur':.82,'cloth':.88}.get(kind,.68)
        bsdf.inputs['Metallic'].default_value=.65 if kind=='gold' else 0
        if kind=='skin':
            bsdf.inputs['Subsurface Weight'].default_value=.08
        if kind in ('fur','cloth'):
            bsdf.inputs['Sheen Weight'].default_value=.35
            noise=mat.node_tree.nodes.new('ShaderNodeTexNoise')
            noise.inputs['Scale'].default_value=160 if kind=='cloth' else 95
            bump=mat.node_tree.nodes.new('ShaderNodeBump')
            bump.inputs['Strength'].default_value=.17
            bump.inputs['Distance'].default_value=.015
            mat.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height'])
            mat.node_tree.links.new(bump.outputs['Normal'],bsdf.inputs['Normal'])
        MATERIALS[key]=mat

def begin(name):
    global collection
    collection=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    return collection

def finish(obj,name,color):
    obj.name=name
    for c in list(obj.users_collection): c.objects.unlink(obj)
    collection.objects.link(obj)
    obj.data.materials.clear()
    obj.data.materials.append(MATERIALS[color])
    for poly in obj.data.polygons: poly.use_smooth=True
    return obj

def ell(name,loc,scale,color,segments=24,rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=loc)
    obj=bpy.context.object
    obj.scale=scale
    return finish(obj,name,color)

def cube(name,loc,scale,color,bevel=.08):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    obj=bpy.context.object
    obj.scale=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    mod=obj.modifiers.new('Hand rounded edges','BEVEL')
    mod.width=bevel
    mod.segments=3
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return finish(obj,name,color)

def tube(name,points,radii,color,sides=10):
    """A tapered, continuously curved sculpted lock / limb / cloth piping."""
    verts=[]
    faces=[]
    pts=[Vector(p) for p in points]
    for i,p in enumerate(pts):
        tangent=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        normal=tangent.cross(Vector((0,1,0)))
        if normal.length<.01: normal=tangent.cross(Vector((1,0,0)))
        normal.normalize()
        binormal=tangent.cross(normal).normalized()
        radius=radii[i] if isinstance(radii,(list,tuple)) else radii
        for j in range(sides):
            a=j*math.tau/sides
            verts.append(tuple(p+radius*(math.cos(a)*normal+math.sin(a)*binormal)))
    for i in range(len(pts)-1):
        for j in range(sides):
            a=i*sides+j;b=i*sides+(j+1)%sides
            faces.append((a,b,b+sides,a+sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple((len(pts)-1)*sides+j for j in range(sides)))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    collection.objects.link(obj)
    return finish(obj,name,color)

def bezier(name,controls,radius,color,steps=14,sides=10,taper=True):
    a,b,c,d=[Vector(p) for p in controls]
    points=[];radii=[]
    for i in range(steps+1):
        t=i/steps
        points.append((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d)
        radii.append(max(.0015,radius*(math.sin(math.pi*(.1+.9*t))**.7 if taper else 1)))
    return tube(name,points,radii,color,sides)

def strand_fan(name,root,tip,width,color,highlight,count=12,depth=.2,detail=True):
    """Sculpted overlapping hair locks with individually tapered fiber grooves."""
    start=Vector(root);end=Vector(tip)
    for i in range(count):
        f=(i-(count-1)/2)/max(1,count-1)
        p0=start+Vector((f*width,rng.uniform(-depth,depth),rng.uniform(-.08,.08)))
        p3=end+Vector((f*width*.4,rng.uniform(-depth*.5,depth*.5),rng.uniform(-.1,.1)))
        delta=p3-p0
        controls=[p0,p0+delta*.38+Vector((-f*.12,-.03,.12)),p0+delta*.8+Vector((f*.12,.02,.10)),p3]
        bezier(name,controls,width/(count*.62),color,12,8)
        if detail:
            for k in (-1,1):
                offset=Vector((k*width/count*.19,-width/count*.76,0))
                bezier(name+' fiber',[p+offset for p in controls],.0035,highlight,12,4)
    if detail:
        for j in range(count*4):
            f=rng.uniform(-.60,.60)
            p0=start+Vector((f*width,rng.uniform(-depth*.95,-depth*.25),rng.uniform(-.07,.08)))
            p3=end+Vector((f*width*.5,rng.uniform(-depth*.8,depth*.25),rng.uniform(-.07,.14)))
            delta=p3-p0
            bezier(name+' fine flyaway',[p0,p0+delta*.33+Vector((f*.08,-.04,.10)),p0+delta*.73+Vector((-f*.08,-.02,.11)),p3],.0018,highlight,12,3)

def curve(name,points,radius,color):
    data=bpy.data.curves.new(name,'CURVE');data.dimensions='3D'
    data.resolution_u=10;data.bevel_depth=radius;data.bevel_resolution=3
    spline=data.splines.new('BEZIER');spline.bezier_points.add(len(points)-1)
    for p,co in zip(spline.bezier_points,points):
        p.co=co;p.handle_left_type=p.handle_right_type='AUTO'
    obj=bpy.data.objects.new(name,data);collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True);bpy.context.view_layer.objects.active=obj
    bpy.ops.object.convert(target='MESH')
    return finish(obj,name,color)

def ring(name,loc,radius,tube_radius,color,rot=(0,0,0),scale=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(major_segments=40,minor_segments=10,
        major_radius=radius,minor_radius=tube_radius,location=loc,rotation=rot)
    obj=bpy.context.object;obj.scale=scale
    return finish(obj,name,color)

def organic(name,parts,color,voxel=.035):
    """Voxel fuse overlapping volumes into one sculptable, smooth skin surface."""
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts: obj.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    obj=bpy.context.object
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    mod=obj.modifiers.new('Organic sculpt union','REMESH')
    mod.mode='VOXEL';mod.voxel_size=voxel;mod.use_smooth_shade=True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod=obj.modifiers.new('Polished sculpt','SMOOTH');mod.factor=1.25;mod.iterations=5
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod=obj.modifiers.new('Mobile topology','DECIMATE');mod.ratio=.55
    bpy.ops.object.modifier_apply(modifier=mod.name)
    finish(obj,name,color)
    return obj

def ear(name,x,y,z,size,color,inner):
    s=1 if x>0 else -1
    # Leaf silhouette, full cartilage ridge, a recessed inner concha.
    outer=ell(name,(x,y,z),(size*.75,size*.24,size*.48),color)
    outer.rotation_euler.y=s*-.30
    tip=ell(name+' tip',(x+s*size*.46,y+.015,z+size*.2),(size*.43,size*.16,size*.22),color)
    tip.rotation_euler.y=s*-.5
    organic(name,[outer,tip],color,.025)
    patch=ell(name+' inner',(x+s*.015,y-size*.21,z+.02),(size*.52,.025,size*.29),inner)
    patch.rotation_euler.y=s*-.28

def eyes(z,y,distance=.22,size=1,iris='iris',expression='happy'):
    for s in (-1,1):
        x=s*distance
        ell('Warm ivory sclera',(x,y,z),(.14*size,.078*size,.145*size),'white')
        ell('Colored iris',(x+s*.006,y-.068*size,z-.005),(.102*size,.033*size,.123*size),iris)
        ell('Deep pupil',(x+s*.006,y-.095*size,z-.005),(.062*size,.019*size,.085*size),'ink')
        ell('Eye key catchlight',(x-.025*size,y-.115*size,z+.034*size),(.028*size,.012,.031*size),'white',16,10)
        ell('Eye soft catchlight',(x+.026*size,y-.112*size,z-.042*size),(.012*size,.008,.014*size),'white',12,8)
        curve('Upper eyelid',[(x-.135*size,y-.015,z+.035*size),(x-.08*size,y-.055,z+.135*size),(x+.05*size,y-.06,z+.151*size),(x+.135*size,y-.015,z+.055*size)],.014*size,'mouth')
        dz=.025 if s==1 and expression=='cheeky' else 0
        curve('Soft expressive eyebrow',[(x-.135*size,y+.02,z+.18*size),(x,y-.015,z+.205*size+dz),(x+.13*size,y+.02,z+.175*size)],.023*size,'plum')

def smile(z,y,width=.28,open_mouth=True):
    if open_mouth:
        ell('Smiling mouth cavity',(0,y,z),(width,.065,width*.30),'mouth')
        for i in range(4):
            x=(i-1.5)*width*.36
            ell('Small rounded tooth',(x,y-.053,z+width*.12),(.052,.025,.031),'white',16,10)
        ell('Tongue',(0,y-.049,z-width*.16),(width*.38,.022,width*.07),'tongue',16,10)
    else:
        curve('Knowing smile',[(-width,y,z+.035),(0,y-.025,z-.035),(width,y,z+.04)],.018,'mouth')

def robe(name,z0,z1,r0,r1,depth,color,pleats=12):
    verts=[];faces=[];segments=48;rows=12
    for j in range(rows+1):
        t=j/rows
        for i in range(segments):
            a=math.tau*i/segments
            r=r0*(1-t)+r1*t+.02*math.sin(a*pleats)*(1-t*.65)
            z=z0+(z1-z0)*t+.025*math.cos(a*pleats)*(1-t)**3
            verts.append((r*math.cos(a),depth*r*math.sin(a),z))
    for j in range(rows):
        for i in range(segments):
            a=j*segments+i;b=j*segments+(i+1)%segments
            faces.append((a,b,b+segments,a+segments))
    faces.extend([tuple(reversed(range(segments))),tuple(rows*segments+i for i in range(segments))])
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
    obj=bpy.data.objects.new(name,data);collection.objects.link(obj)
    return finish(obj,name,color)

def ribbon(name,controls,width,color):
    a,b,c,d=[Vector(p) for p in controls];verts=[];faces=[]
    for i in range(25):
        t=i/24
        p=(1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d
        w=width*(1-.65*t)
        verts.extend([tuple(p+Vector((0,.025,w))),tuple(p-Vector((0,.025,w)))])
        if i: faces.append((2*i-2,2*i-1,2*i+1,2*i))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new(name,mesh);collection.objects.link(obj)
    mod=obj.modifiers.new('Silk thickness','SOLIDIFY');mod.thickness=.018
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return finish(obj,name,color)

def hand(x,y,z,color,scale=1):
    parts=[ell('Palm',(x,y,z),(.12*scale,.10*scale,.14*scale),color)]
    for i in range(3):
        parts.append(ell('Finger',(x+(i-1)*.065*scale,y-.025,z-.08*scale),(.047*scale,.075*scale,.10*scale),color,16,10))
    parts.append(ell('Thumb',(x-.12*scale,y-.025,z+.01),(.065*scale,.08*scale,.07*scale),color,16,10))
    organic('Sculpted hand',parts,color,.025)

def feet(color='skin',spread=.25,size=1,bare=False):
    for s in (-1,1):
        ell('Soft foot',(s*spread,-.13,.15),(.19*size,.29*size,.15),color)
        if bare:
            for i in range(3):
                ell('Toe',(s*spread+(i-1)*.085,-.35,.12),(.065,.095,.07),color,16,10)
        else:
            curve('Cloth shoe seam',[(s*spread-.14,-.25,.15),(s*spread,-.40,.18),(s*spread+.14,-.25,.15)],.013,'cream')
