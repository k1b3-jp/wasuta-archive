"""Create an editable six-room Blender museum and a reusable, text-free WebGL kit.
Run in Blender with --background --python, or using bpy 4.5 LTS.
Units are metres. Helpers take web coordinates with Y up, forward along -Z.
"""
import bpy
import math
from pathlib import Path
from math import sin,cos,pi
from mathutils import Vector
from functools import lru_cache

out = Path(__file__).resolve().parents[3] / ".local/museum"
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.view_settings.view_transform='Standard'
bpy.context.preferences.filepaths.save_version=0
wood="85533d"; oak="b77a4d"; honey="d59a65"; dark="513929"; gold="e9b458"
cream="fff2ce"; pearl="fff9e7"; green="2b6255"; sage="619176"; rust="a74638"
verts=[]; faces=[]; colors=[]; kit={}
mat=bpy.data.materials.new("Painted timber and plaster")
mat.use_nodes=True
nodes=mat.node_tree.nodes
shader=nodes.get("Principled BSDF")
paint=nodes.new('ShaderNodeVertexColor')
paint.layer_name="Tint"
mat.node_tree.links.new(paint.outputs["Color"],shader.inputs["Base Color"])
shader.inputs["Roughness"].default_value=.88

@lru_cache(None)
def color(code):
    return tuple(int(code[i:i+2],16)/255 for i in (0,2,4))+(1,)

def geometry(points,polys,tint):
    n=len(verts)
    verts.extend((x,-z,y) for x,y,z in points)
    faces.extend(tuple(n+i for i in p) for p in polys)
    colors.extend([color(tint)]*len(points))

def finish(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    attr=mesh.color_attributes.new(name="Tint",type="BYTE_COLOR",domain="POINT")
    attr.data.foreach_set("color_srgb",[v for c in colors for v in c])
    mesh.materials.append(mat)
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    kit[name]=obj
    verts.clear();faces.clear();colors.clear()

def box(x,y,z,w,h,d,tint):
    geometry([(x+a*w/2,y+b*h/2,z+c*d/2) for c in (-1,1) for b in (-1,1) for a in (-1,1)],
        [(0,2,3,1),(4,5,7,6),(0,4,6,2),(1,3,7,5),(2,6,7,3),(0,1,5,4)],tint)

def rod(start,end,r,tint,r2=None,n=12):
    a,b=Vector(start),Vector(end)
    axis=(b-a).normalized()
    s=axis.orthogonal().normalized();t=axis.cross(s)
    points=[p+(s*cos(i*2*pi/n)+t*sin(i*2*pi/n))*radius
        for p,radius in [(a,r),(b,r if r2 is None else r2)] for i in range(n)]
    geometry(points,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]+
        [tuple(reversed(range(n))),tuple(range(n,n*2))],tint)

def ball(x,y,z,w,h,d,tint,n=16):
    m=n//2
    points=[(x+w*cos(a)*cos(b),y+h*sin(a),z+d*cos(a)*sin(b))
        for a in [(j/m-.5)*pi for j in range(m+1)] for b in [i*2*pi/n for i in range(n)]]
    geometry(points,[(j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n)
        for j in range(m) for i in range(n)],tint)

def panel(points,tint):
    geometry(points,[tuple(range(len(points)))],tint)

# A 3.8 m bay. Recessed side windows, parquet, gilded wainscoting, coffered ceiling.
def bay():
    box(0,-.115,0,9,.2,3.8,wood)
    for i in range(24):
        x=(i-11.5)*.375
        for j in (-1,1):
            box(x,-.04,j*.95,.371,.08,1.896,["deb183","e6b887","e0ad78","e9bd91","e3b07d"][((i*7)+j)%5])
    for w,h,c in [(2.56,.006,wood),(2.5,.011,rust),(2.30,.015,"edb867"),(2.23,.019,"ae493e"),(2.08,.022,"ce7660"),(2.04,.025,"b85343")]:
        box(0,h,0,w,.004,3.8,c)
    for s in (-1,1):
        for z in (-1.425,-.475,.475,1.425):
            x=s*.95
            panel([(x-.045,.03,z),(x,.03,z-.09),(x+.045,.03,z),(x,.03,z+.09)],"efa770")
        box(s*4.58,2.72,0,.16,5.44,3.8,"f2dbb5")
        box(s*4.46,.54,0,.10,1.08,3.8,green)
        for z in (-1.4,-.47,.47,1.4):
            box(s*4.4,.55,z,.025,.77,.82,sage)
            box(s*4.38,.55,z,.02,.69,.74,"3c7668")
        for y,w,h,c in [(.1,.22,.2,wood),(.21,.24,.04,honey),(1.02,.22,.13,oak),(1.10,.28,.06,gold),(4.83,.17,.18,honey),(5.0,.28,.16,wood),(5.15,.44,.17,oak),(5.28,.57,.1,cream)]:
            box(s*(4.51-w/2),y,0,w,h,3.8,c)
        box(s*4.36,2.46,-1.83,.27,4.92,.17,oak)
        box(s*4.19,2.48,-1.83,.09,4.95,.08,honey)
        for y in (.19,1.04,4.55,4.7):
            box(s*4.31,y,-1.83,.45,.14,.34,wood if y!=4.55 else gold)
    box(0,5.48,0,9,.16,3.8,"f9e8c9")
    box(0,5.23,-1.82,9,.33,.18,wood)
    box(0,5.03,-1.82,9,.09,.25,honey)
    for x in (-2.7,-1.32,1.32,2.7):box(x,5.3,0,.12,.22,3.8,oak)
    box(0,5.37,0,2.56,.09,3.5,"fffcdf")
    for z in (-1.35,-.46,.46,1.35):box(0,5.28,z,2.63,.05,.04,honey)
    # arched glass, fanlight and muntins
    box(4.46,2.48,0,.08,2.64,2.38,"bbdeda")
    for i in range(24):
        a,b=i*pi/24,(i+1)*pi/24
        def point(angle,x=4.415):return (x,3.8+1.19*sin(angle),1.19*cos(angle))
        panel([(4.415,3.8,0),point(a),point(b)],"c4e6df")
        rod(point(a,4.37),point(b,4.37),.079,cream,n=8)
        if i%4==0:rod((4.36,3.8,0),point(a,4.36),.027,pearl,n=6)
    for z in (-1.19,0,1.19):box(4.35,2.48,z,.13,2.69,.09,cream)
    for y in (1.19,2.55,3.8):box(4.35,y,0,.16,.09,2.54,cream)
    box(4.28,1.17,0,.42,.09,2.75,honey)
    # display frame and brass picture light
    for x,w,h,c in [(-4.42,3.10,2.22,wood),(-4.37,3.03,2.15,honey),(-4.33,2.94,2.06,gold),(-4.30,2.86,1.98,dark),(-4.27,2.82,1.94,pearl)]:
        box(x,2.48,0,.08,h,w,c)
    for z in (-.53,.53):rod((-4.48,3.86,z),(-4.03,3.92,z),.033,wood)
    rod((-4.03,3.92,-.85),(-4.03,3.92,.85),.09,gold)
    box(-4.03,3.85,0,.10,.04,1.62,pearl)
    box(-4.28,1.225,0,.13,.20,1.82,wood)
    box(-4.20,1.225,0,.04,.16,1.77,gold)
bay()
# Corner inlays face the aisle, clear of the artwork and its gold inner lip.
for s in (-1,1):
    for end in (-1,1):
        y=2.48+end*1.035
        z=s*1.47
        panel([(-4.234,y,z),(-4.234,y-end*.18,z),(-4.234,y,z-s*.18)],gold)
        ball(-4.205,y-end*.032,z-s*.032,.024,.03,.03,cream,8)
    for i in range(8):
        z=-1.64+i*.47
        box(s*4.38,.55,z,.035,.64,.012,gold)
    for k in range(6):
        x=2.25*s
        z=-1.58+k*.60
        panel([(x-.152,.004,z),(x,.004,z-.21),(x+.152,.004,z),(x,.004,z+.21)],"ce9466")
        panel([(x-.087,.005,z),(x,.005,z-.15),(x+.087,.005,z),(x,.005,z+.15)],"f5d6a6")
finish("Bay")

# One freestanding arch. Solid spandrels fill the opening above its curved moulding.
for s in (-1,1):
    box(s*3.27,2.72,0,2.5,5.44,.42,"e7bf91")
    box(s*3.27,.52,.23,2.5,1.04,.12,green)
    for y,h,w,c in [(.13,.26,.7,wood),(.33,.14,.58,oak),(1.05,.09,.52,gold),(2.66,.16,.60,oak),(2.81,.14,.75,wood)]:
        box(s*2.21,y,0,w,h,.94,c)
    for x,w,d,c in [(2.22,.42,.78,wood),(2.22,.33,.83,honey),(2.22,.21,.86,oak),(2.22,.06,.88,gold)]:
        box(s*x,1.47,0,w,2.64,d,c)
    x=s*3.25
    box(x,2.31,.32,.22,.57,.17,wood)
    rod((x,2.28,.34),(x,2.35,.68),.04,gold)
    rod((x,2.34,.68),(x,2.45,.68),.11,gold,.18)
    ball(x,2.62,.68,.20,.26,.20,pearl)
    rod((x,2.85,.68),(x,2.98,.68),.12,gold,.02)

for i in range(40):
    a,b=i*pi/40,(i+1)*pi/40
    def xy(theta,r,z):return (r*cos(theta),2.8+r*sin(theta),z)
    for z in (-.2,.2):
        u,v=xy(a,2.02,z),xy(b,2.02,z)
        panel([u,v,(v[0],5.46,z),(u[0],5.46,z)],"e7bf91")
    panel([xy(a,2.02,-.2),xy(b,2.02,-.2),xy(b,2.02,.2),xy(a,2.02,.2)],wood)
    for radius,z,r,c in [(2.10,.31,.20,wood),(2.12,.43,.127,honey),(2.29,.36,.048,gold),(1.94,.36,.044,gold),(2.1,-.25,.16,wood)]:
        rod(xy(a,radius,z),xy(b,radius,z),r,c,n=8)
for x in (-1.25,1.25):rod((x,5.35,.82),(x,4.46,.82),.018,gold)
for w,h,z,c in [(3.95,.96,.82,wood),(3.87,.89,.86,gold),(3.80,.81,.91,green)]:
    box(0,4.31,z,w,h,.085,c)
# Fluted liners, diamond inlays and a brass fan around the arch.
for side in (-1,1):
    for i in range(-2,3):
        x=side*(2.22+i*.069)
        rod((x,.44,.46),(x,2.55,.46),.023,honey if i%2 else gold,n=8)
    for x in (2.68,3.25,3.82):
        box(side*x,.58,.315,.51,.75,.045,oak)
        box(side*x,.58,.348,.482,.714,.04,gold)
        box(side*x,.58,.38,.45,.68,.038,green)
        panel([(side*x,.82,.41),(side*x+.136,.58,.41),(side*x,.34,.41),(side*x-.136,.58,.41)],sage)
        ball(side*x,.58,.421,.05,.05,.035,gold,10)
    for x in (2.65,3.85):
        box(side*x,2.64,.24,.038,2.95,.08,honey)
        box(side*x,2.64,.29,.014,2.95,.024,pearl)
    for y in (1.1,4.13,4.2):
        box(side*3.25,y,.25,1.3,.045,.075,gold)
    for j in range(12):
        a=j*pi/6
        rod((side*3.25+.155*cos(a),2.43,.68+.155*sin(a)),
            (side*3.25+.102*cos(a),2.86,.68+.102*sin(a)),.009,oak,n=6)
    for j in range(8):
        a=j*pi/4
        u=side*3.25
        panel([(u+.05*cos(a),3.60+.05*sin(a),.29),
               (u+.18*cos(a+.29),3.60+.18*sin(a+.29),.29),
               (u+.36*cos(a),3.60+.36*sin(a),.29),
               (u+.18*cos(a-.29),3.60+.18*sin(a-.29),.29)],green if j%2 else rust)
    ball(side*3.25,3.6,.31,.09,.09,.035,gold)
for i in range(37):
    x,y,z=xy(pi*i/36,2.12,.556)
    ball(x,y,z,.045,.045,.034,gold,8)
finish("Portal")

# Pendant, upholstered bench, ceramic planters and hand-modelled cat.
rod((0,5.37,0),(0,4.19,0),.023,wood)
rod((0,4.36,0),(0,4.12,0),.075,gold,.24)
rod((0,4.13,0),(0,3.85,0),.24,cream,.40,20)
rod((0,3.88,0),(0,3.83,0),.41,gold,.41,20)
ball(0,3.84,0,.25,.12,.25,pearl)
for i in range(16):
    a=i*pi/8
    rod((.245*sin(a),4.13,.245*cos(a)),(.405*sin(a),3.86,.405*cos(a)),.009,honey,n=6)
    ball(.39*sin(a),3.80,.39*cos(a),.023,.045,.023,gold,8)
finish("Lamp")
for x in (-.34,.34):
    for z in (-.85,.85):box(x,.24,z,.115,.48,.13,wood)
box(0,.46,0,.98,.15,2.24,oak)
box(0,.59,0,.94,.16,2.19,"547e66")
box(0,.52,0,.96,.025,2.21,gold)
for s in (-1,1):
    for z in (-.85,.85):
        ball(.34*s,.18,z,.10,.072,.1,gold,10)
    for z in (-.7,-.23,.23,.7):
        ball(.23*s,.67,z,.033,.012,.033,honey,8)
    for z in (-1.04,1.04):
        rod((s*.39,.52,z),(s*.39,.83,z),.042,wood)
        ball(s*.39,.845,z,.067,.067,.067,gold,12)
for z in (-1.04,1.04):
    rod((-.39,.83,z),(.39,.83,z),.052,oak)
finish("Bench")
rod((0,.04,0),(0,.7,0),.31,"c76d4b",.43,16)
rod((0,.60,0),(0,.73,0),.46,honey,.46,16)
rod((0,.731,0),(0,.74,0),.41,dark)
for i in range(13):
    a=i*2.4
    h=.7+(i%5)*.17
    base=Vector((0,.72,0)); tip=Vector((.68*sin(a),.72+h,.68*cos(a)))
    mid=base.lerp(tip,.52)+Vector((0,.23,0));off=Vector((.18*cos(a),0,-.18*sin(a)))
    rod(base,mid,.016,green,n=5)
    for s in (-1,1):panel([base,mid+off*s,tip,mid+Vector((0,.08,0))],["4f8055","79a462","386953","96b667"][(i+(s==1))%4])
finish("Plant")
fur="eca55d"; milk="fff0d1"; ink="4e352b"
for s in (-1,1):
    ball(.27*s,.14,.07,.23,.14,.31,milk)
ball(0,.58,0,.49,.54,.41,fur,24)
ball(0,.54,.25,.345,.405,.20,milk)
for i in range(12):
    def tail(t):return (.37+.49*sin(t),.34+.46*(1-cos(t)),-.15)
    rod(tail(i*.215),tail((i+1)*.215),.105,fur if i<9 else milk)
ball(*tail(2.58),.109,.11,.11,milk)
ball(0,.93,0,.53,.15,.48,green)
rod((0,.89,.48),(0,.61,.49),.095,green,.13)
ball(0,.83,.54,.09,.09,.04,gold)
ball(0,1.36,0,.68,.55,.51,fur,32)
for s in (-1,1):
    rod((s*.40,1.64,0),(s*.54,2.06,0),.28,fur,.035,12)
    panel([(s*.28,1.72,.21),(s*.558,1.67,.21),(s*.53,1.96,.086)],"e68f81")
    ball(.198*s,1.22,.381,.253,.206,.137,milk)
    ball(.26*s,1.42,.467,.054,.077,.037,ink)
    ball(.26*s-.013,1.452,.50,.013,.018,.009,pearl,8)
    ball(s*.426,1.28,.39,.083,.038,.029,"eb9281")
    for j in (-1,1):rod((s*.41,1.23,.41),(s*.77,1.22+j*.073,.42),.012,ink,n=6)
    rod((0,1.24,.524),(s*.064,1.187,.522),.012,ink)
    rod((s*.064,1.187,.522),(s*.11,1.211,.517),.012,ink)
    ball(s*.397,.65,.31,.147,.21,.15,fur)
ball(0,1.275,.53,.057,.042,.03,ink)
for s in (-1,1):
    for j in (-1,0,1):
        ball(.27*s+.093*j,.112,.338-.025*abs(j),.055,.065,.049,"f5cf9b",10)
    for j in range(2):
        rod((.55*s,1.4+j*.075,.301),(.45*s,1.39+j*.075,.388),.025,"b66b3a",.005,8)
for i in (-1,0,1):
    rod((.13*i,1.806,.274),(.10*i,1.643,.442),.04,"bd6f37",.005,8)
ball(0,.825,.581,.043,.043,.016,"fff0b2",12)
finish("Cat")
box(0,2.7,0,9,5.4,.18,"f0d8b5")
box(0,2.37,.13,4.7,2.78,.22,wood)
box(0,2.37,.26,4.5,2.58,.12,green)
finish("Exit")

# Export only the modular assets. The editable file retains linked instances.
bpy.ops.export_scene.gltf(filepath=str(out/"museum.glb"),export_format="GLB",
    export_vertex_color="ACTIVE",export_all_vertex_colors=True,export_cameras=False,export_lights=False)
for obj in kit.values():scene.collection.objects.unlink(obj)
def place(group,name,x,z,flip=False):
    ob=kit[name].copy();ob.location=(x,-z,0);ob.scale.x=-1 if flip else 1
    group.objects.link(ob)

# The native scene is an architectural model. Text from the private DB is
# composited only in the local viewer, never baked into either Blender export.
sign_material=bpy.data.materials.new("Sign lettering")
sign_material.diffuse_color=(1,.86,.56,1)
def lettering(group,title,z,height,scale):
    data=bpy.data.curves.new(title,"FONT")
    data.body=title
    data.align_x="CENTER"
    data.align_y="CENTER"
    data.size=scale
    data.extrude=.007
    data.materials.append(sign_material)
    obj=bpy.data.objects.new(title,data)
    obj.rotation_euler.x=pi/2
    obj.location=(0,-z,height)
    group.objects.link(obj)

years=["2015","2016 - 2018","2019 - 2020","2021 - 2022","2023 - 2024","2025"]
route=[]
z=0
for i,count in enumerate([14,9,7,7,7,7]):
    group=bpy.data.collections.new(f"Room {i+1:02}")
    scene.collection.children.link(group)
    place(group,"Portal",0,z)
    lettering(group,"WASUTA    /    2015 - 2025" if not i else f"0{i+1}    /    {years[i]}",z+.97,4.31,.235)
    route.append((0,z+6.85,0,years[i]))
    place(group,"Cat",-1.65,z+1.4)
    place(group,"Plant",3.15,z+1.4)
    side=1 if i%2==0 else -1
    for j in range(count+1):
        center=z-(j+.5)*3.8
        place(group,"Bay",0,center,side<0)
        if j<count:
            route.append((-.5*side,center+.35,side*1.475,None))
        if j%2==0:
            lamp=bpy.data.lights.new("Skylight","AREA")
            lamp.energy=235
            lamp.size=4.6
            light=bpy.data.objects.new("Skylight",lamp)
            light.location=(1.35*side,-center,4.84)
            group.objects.link(light)
        if j%2==0 and j<count-1:place(group,"Lamp",0,center)
        if j%3==1:place(group,"Bench",side*2.86,center)
        if j%3==0:place(group,"Plant",side*3.48,center)
    if i==0:
        place(group,"Bay",0,1.9)
        place(group,"Bay",0,5.7)
    z-=(count+1)*3.8
place(group,"Exit",0,z)
lettering(group,"WASUTA   /   10 YEARS",z+.34,2.37,.32)
route.append((0,z+5.25,0,"Exit"))
bpy.ops.object.light_add(type='AREA',location=(0,-2,5))
bpy.context.object.data.energy=380
bpy.context.object.data.size=5
bpy.ops.object.camera_add(location=(0,-7,1.65))
camera=bpy.context.object
camera.data.lens=19
camera.data.clip_end=300
scene.camera=camera
scene.render.fps=24
for i,(x,z,yaw,marker) in enumerate(route):
    frame=i*72+1
    if marker:scene.timeline_markers.new(marker,frame=frame)
    camera.location=(x,-z,1.72 if marker else 2.12)
    camera.rotation_euler=(pi/2+(.083 if marker else .065),0,yaw)
    for f in (frame,frame+25):
        camera.keyframe_insert(data_path="location",frame=f)
        camera.keyframe_insert(data_path="rotation_euler",frame=f)
scene.frame_end=frame+25
scene.frame_set(1)
scene.world=bpy.data.worlds.new("Daylight")
scene.world.color=(.62,.56,.47)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.shading.color_type='VERTEX'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.region_3d.view_perspective='CAMERA'
bpy.ops.wm.save_as_mainfile(filepath=str(out/"wasuta-museum.blend"),compress=True)
