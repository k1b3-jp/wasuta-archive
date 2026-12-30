"""Blender 4.3 | The exhibition rotunda. All dimensions in metres."""
import bpy
import json
from pathlib import Path
import sys
from math import pi, cos, sin, sqrt
from mathutils import Vector
import importlib.util

here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("wardrobe", here.parent/"salon"/"build.py")
b=importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)
scene=b.scene
box,disc,line,gem,ring,star=b.box,b.disc,b.line,b.gem,b.ring,b.star
flush,node,lathe,arch=b.flush,b.node,b.lathe,b.arch
chronicle="--chronicle" in sys.argv
if chronicle:
    sys.path.insert(0,str(here.parent/"chronicle"))
    from furniture import install
out=Path(".local/museum/chronicle" if chronicle else ".local/museum/atrium").resolve()
rows=json.loads((out/"catalog.json").read_text())
R=9.7
H=R/sqrt(3)
T=2*pi
ivory="ffedcb"
stone="dccaaa"
sea="16464b"
ocean="0c2e39"
brass=b.G
lamp="!ffdb98"
jade="216259"
walnut="824834"
palettes=[
 ("086669","73bba2"),("80243e","de8e7a"),("294d7b","79b3d1"),
 ("a84d63","e8a8a3"),("483562","ab84ba"),("65447d","da9cc7")]
def collection(name):
    b.col=bpy.data.collections.new(name)
    scene.collection.children.link(b.col)

def print_plane(parent,name,file,x,y,z,width,height):
    media=out.parent/"atrium" if chronicle and file.endswith(".jpg") else out
    image=bpy.data.images.load(str(media/"proofs"/file),check_existing=True)
    ratio=min(width/image.size[0],height/image.size[1])
    w,h=image.size[0]*ratio*.5,image.size[1]*ratio*.5
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(-w,0,-h),(w,0,-h),(w,0,h),(-w,0,h)],[],[(0,1,2,3)])
    uv=mesh.uv_layers.new(name="UVMap")
    for loop,coord in zip(uv.data,[(0,0),(1,0),(1,1),(0,1)]):
        loop.uv=coord
    m=bpy.data.materials.new("Print_"+name)
    m.use_nodes=True
    tree=m.node_tree
    tex=tree.nodes.new("ShaderNodeTexImage")
    tex.image=image
    tree.nodes.active=tex
    bs=tree.nodes.get("Principled BSDF")
    tree.links.new(tex.outputs["Color"],bs.inputs["Base Color"])
    tree.links.new(tex.outputs["Color"],bs.inputs["Emission Color"])
    bs.inputs["Emission Strength"].default_value=.54
    bs.inputs["Roughness"].default_value=.9
    mesh.materials.append(m)
    obj=node(name,parent,(x,y,z),mesh)
    obj["asset"]=file
    return obj

def wall_art(bay,i,k,x,y,w,h):
    item=rows[i]["art"][k]
    for c,delta,depth in [(walnut,.24,.23),(brass,.19,.265),(ocean,.14,.29),(brass,.076,.31),(ivory,0,.33)]:
        box(c,x,y,depth,w+delta,h+delta,.039)
    face=print_plane(bay,f"Archive_{i}_{k}",item["key"]+".jpg",x,y,.357,w-.10,h-.10)
    face["reference"]=item["source"]
    face["publication"]=item["date"]
    face["credit"]=item["name"]
    cy=y-h*.5-.36
    box(brass,x,cy,.262,w+.05,.419,.085)
    box(sea,x,cy,.315,w,.379,.038)
    print_plane(bay,f"Caption_{i}_{k}",f"card{i}{k}.png",x,cy,.34,w-.03,.355)
    # Picture rail, brass light and gallery bulb
    cy=y+h*.5+.254
    for s in (-1,1):
        line(brass,[(x+s*.4,cy,.14),(x+s*.4,cy+.12,.43),(x+s*.4,cy,.62)],.025)
    line(brass,[(x-.65,cy,.62),(x+.65,cy,.62)],.067,12)
    line(lamp,[(x-.58,cy-.05,.643),(x+.58,cy-.05,.643)],.031,10)
    for s in (-1,1):gem(brass,x+.65*s,cy,.62,.075,n=12)

def planter(x,z):
    lathe(ocean,x,.01,z,[(0,.245),(.042,.257),(.1,.206),(.39,.256),(.5,.29),(.55,.29)],16)
    for h,r in [(.064,.237),(.447,.278),(.534,.295)]:ring(brass,x,h,z,r,.015,n=24)
    for i in range(21):
        t=i*2.4
        size=.64+.145*(i%6)
        spread=.13+.083*(i%5)
        def pt(u,v):
            p=spread*u**1.42
            w=.114*sin(pi*u)**.65*v
            y=.52+size*u*(1.2-spread*u)+.035*(1-abs(v))
            return (x+p*sin(t)+w*cos(t),y,z+p*cos(t)-w*sin(t))
        b.grid(["34735a","5c9566","1b594a","90af6b"][i%4],
               [[pt(j/7,v) for v in (-1,0,1)] for j in range(8)],False)

def column(x,z,c):
    lathe(ivory,x,0,z,[(0,.39),(.125,.39),(.15,.345),(.256,.31),(.3,.263),(.96,.246),(1.095,.227),
          (4.8,.215),(5.1,.26),(5.24,.364),(5.31,.385),(5.51,.385)],24)
    for y,r,h in [(.1,.4,.04),(.274,.32,.05),(.998,.255,.09),(1.124,.248,.043),(4.82,.256,.042),(4.96,.27,.13),(5.19,.361,.06),(5.38,.401,.05)]:
        disc(brass,x,y,z,r,h,24)
    for k in range(12):
        a=k*T/12
        disc(stone,x+.221*sin(a),2.96,z+.221*cos(a),.022,3.64,6)
    disc(c,x,.628,z,.254,.603,24)
    for y in (.41,.83):ring(brass,x,y,z,.255,.014,n=24)

def relief(i,x,y,z):
    if i==0:
        for k in range(5):
            line(brass,[(x+j*.08,y+.035*k+.055*sin(j*.29),z) for j in range(-10,11)],.008)
        for j in (-5,0,5):
            px=x+j*.103
            gem(lamp,px,y+.065+.01*j,z+.03,.076,.054,.023,a=.4)
            line(brass,[(px+.066,y+.075+.01*j,z),(px+.066,y+.33+.01*j,z)],.012)
    if i==1:
        ring(brass,x,y,z,.319,.028,vertical=True,n=32)
        for k in range(12):
            t=k*pi/6
            gem(lamp,x+.26*sin(t),y+.26*cos(t),z,.023,n=6)
        line(brass,[(x-.154,y+.124,z),(x,y,z),(x+.11,y+.198,z)],.023)
    if i==2:
        for s in (-1,1):
            line(brass,[(x-.34*s,y+.281,z),(x+.34*s,y-.281,z)],.048,5)
            box(brass,x-.197*s,y+.164,z+.014,.366,.045,.043,s*.86)
    if i==3:
        for j in range(-2,3):b.flower(x+j*.31,y+.091*cos(j*2),z,.16 if j else .239,ivory)
    if i==4:b.heart(lamp,x,y,z,.39)
    if i==5:b.bow(x,y+.1,z,.455,"e594b6")

def wing(i):
    collection(f"{i+1:02}   {rows[i]['title']}")
    c,soft=palettes[i]
    a=i*T/6
    root=node("Wing"+str(i),None,(-R*sin(a),0,-R*cos(a)))
    root.rotation_euler.z=a
    # Each entire bay is a radial sector of one hexagonal building.
    box(c,0,2.83,-.17,H*2+.17,5.66,.4)
    for y,h,z,d,col in [(0.12,.24,.109,.16,ocean),(.29,.06,.12,.09,brass),(.62,.56,.08,.072,sea),
                         (.962,.072,.131,.14,ivory),(1.02,.023,.16,.16,brass),(4.97,.078,.154,.18,brass),
                         (5.15,.26,.091,.17,sea),(5.28,.061,.172,.212,brass),(5.46,.266,.124,.36,ivory)]:
        box(col,0,y,z,H*2,h,d)
    for j in range(-9,10):
        x=j*.596
        box(brass,x,.626,.131,.017,.524,.016)
        star(brass,x,5.142,.194,.097)
    for s in (-1,1):
        x=s*3.584
        for j in range(11):
            box(soft,s*(4.894+j*.047),2.97,.07,.028,3.83,.042)
        arch(brass,x,2.907,.124,1.243,.034,1.01)
        arch(soft,x,2.907,.096,1.304,.032,1.01)
        xx=s*1.56
        box(ocean,xx,2.11,.069,.8,3.22,.053)
        for j in range(7):box(c,xx+.107*(j-3),2.128,.116,.047,3.164,.055)
        for k in (-1,1):box(brass,xx+.385*k,2.19,.148,.028,3.12,.073)
        for h in (3.76,3.86):box(brass,xx,h,.148,.793,.034,.050)
        disc(brass,xx,4.42,.36,.011,1.08,8)
        gem(lamp,xx,3.89,.36,.121,.221,.121,16)
        for dy,r in ((.22,.082),(-.202,.079),(-.256,.049)):disc(brass,xx,3.89+dy,.36,r,.041,12)
        planter(4.83*s,.833)
    column(-H+.49,.826,c)
    flush("Millwork"+str(i),root)
    # The dated journal is deliberately separate from each record sleeve.
    wall_art(root,i,0,-3.584,2.275,2.048,2.048)
    wall_art(root,i,1,3.584,2.275,2.048,2.048)
    wall_art(root,i,2,0,2.1,2.021,1.54)
    for k in range(2):
        x=(-3.584,3.584)[k]
        relief(i,x,4.403,.27)
    box(brass,0,3.974,.135,2.746,.821,.18)
    box(sea,0,3.974,.232,2.665,.756,.038)
    print_plane(root,"Title_"+str(i),f"banner{i}.png",0,3.974,.259,2.65,.743)
    for s in (-1,1):
        for k in range(3):
            star(lamp,s*(.19+k*.217),4.63+.043*cos(k*2),.197,.095-.012*k)
    flush("Display"+str(i),root)
    if chronicle:
        install(b,print_plane,root,i,c)
    for k,x in enumerate((-1.57,1.57)):
        z=1.46
        lathe(ivory,x,.01,z,[(0,.789),(.05,.789),(.067,.75),(.1,.73),(.345,.73),(.371,.77),(.41,.77)],56)
        disc(ocean,x,.231,z,.736,.217,56)
        for h,r,d,m in [(.024,.8,.027,brass),(.105,.747,.037,brass),(.328,.75,.027,brass),(.379,.774,.017,lamp),(.421,.765,.034,brass),(.44,.725,.014,c)]:
            disc(m,x,h,z,r,d,56)
        for j in range(30):
            a=j*T/30
            disc(brass,x+.736*sin(a),.219,z+.736*cos(a),.012,.182,6)
        ring(brass,x,.455,z,.638,.009)
        ring(lamp,x,4.676,z,.625,.023)
        ring(brass,x,4.722,z,.638,.052)
        for j in range(3):
            a=j*T/3
            disc(brass,x+.605*sin(a),5.186,z+.605*cos(a),.009,.936,6)
        flush("Plinth"+str(i)+str(k),root)
        model=node(f"Dress{i}{k}",root,(x,.454,z))
        b.mannequin(model,2*i+k)
    return root

def floor():
    collection("00   Piazza")
    root=node("Piazza")
    def hexagon(c,r,h,y):
        b.grid(c,[[(r*sin((j+.5)*pi/3),v,r*cos((j+.5)*pi/3)) for j in range(6)] for v in (y-h,y)],s=False,caps=True)
    hexagon(ocean,11.63,.281,-.104)
    hexagon(brass,11.57,.044,-.06)
    hexagon(stone,11.48,.06,0)
    for i in range(6):
        a=pi*i/3
        x=11.17*sin(a+pi/6)
        z=11.17*cos(a+pi/6)
        lathe(sea,x,.01,z,[(0,.341),(.18,.341),(.25,.243),(5.3,.243),(5.34,.304),(5.58,.304)],16)
        for y in (.12,.227,5.26,5.48):disc(brass,x,y,z,.323,.05,20)
    for i in range(6):
        a=i*pi/3
        def p(x,y,z):return (x*cos(a)+sin(a)*z,y,z*cos(a)-sin(a)*x)
        for k in range(10):
            for j in range(9):
                def pt(r,l):return p(r*(l/5-1)/sqrt(3),.006,-r)
                r=.7+j
                b.add([ivory,"edd7b8"][(k+j+i)%2],[pt(r,k),pt(r,k+1),pt(r+1,k+1),pt(r+1,k)],[(0,1,2,3)],False)
        for x in (-4.37,-4.283,4.283,4.37):
            line(brass,[p(0,.013,0),p(x,.013,-7.615)],.016,5)
        # Inlaid enamel fans mark the six paths in the stone floor.
        for k in range(7):
            t=(k-3)*.44
            c=palettes[i][k%2]
            pts=[p(0,.024,-4.32),p(.62*sin(t+.201),.024,-4.32-.62*cos(t+.201)),p(1.18*sin(t),.024,-4.32-1.18*cos(t)),p(.62*sin(t-.201),.024,-4.32-.62*cos(t-.201))]
            b.add(c,pts,[(0,1,2,3)])
            line(brass,pts,.012,6,True)
    for r,d,m in [(7.46,.018,brass),(7.33,.029,ocean),(6.28,.017,brass),(5.96,.02,brass),(5.88,.016,sea),(4.04,.088,sea),(4.146,.018,brass),(3.921,.016,brass),(2.68,.016,brass)]:
        ring(m,0,.01,0,r,d,n=144)
    for i in range(144):
        a=i*T/144
        p=[(r*sin(t),.02,r*cos(t)) for r,t in [(6.01,a),(6.115,a+.016),(6.24,a),(6.115,a-.016)]]
        b.add(sea if i%2 else brass,p,[(0,1,2,3)])
    flush("Terrazzo",root)
    # Annular seating with six breaks. Solid brass anniversary sculpture.
    for k in range(6):
        a=k*pi/3+pi/6
        for radius,y,r,m in [(2.293,.256,.16,walnut),(2.254,.427,.189,sea),(2.226,.497,.144,jade),(2.278,.306,.027,brass)]:
            line(m,[(radius*sin(a+.024*j),y,radius*cos(a+.024*j)) for j in range(-15,16)],r,10)
        for s in (-1,1):
            disc(ocean,2.3*sin(a+.292*s),.18,2.3*cos(a+.292*s),.09,.35,12)
        for i in range(7):
            t=a+i*T/42
            r=1.21+.36*sin(i*3)
            line(jade,[(.77*sin(t),.42,.77*cos(t)),(r*sin(t),.84,r*cos(t)),(r*sin(t),1+.23*cos(t*5),r*cos(t))],.036)
            b.flower(r*sin(t),1+.23*cos(t*5),r*cos(t),.155,ivory if i%2 else "ee906f")
    for h,r,d,c in [(.067,1.99,.124,ocean),(.146,1.863,.05,brass),(.29,1.78,.244,sea),(.428,1.821,.049,brass),(.474,1.76,.04,jade),(.848,.782,.864,ivory),(1.285,.819,.091,brass)]:
        disc(c,0,h,0,r,d,72)
    line(brass,[(-.872,2.292,0),(-.587,2.589,0),(-.587,1.389,0)],.103,12)
    line(brass,[(-.872,1.399,0),(-.328,1.399,0)],.081,12)
    ring(brass,.336,1.99,0,.483,.102,1.31,True,68)
    ring(lamp,.336,1.99,.102,.483,.012,1.31,True,68)
    for s in [-1,1]:
        line(brass,[(.336+s*.103,2.574,0),(.336+s*.477,2.952,0),(.336+s*.467,2.193,0)],.046)
    star(lamp,.336,1.989,.019,.242)
    flush("Anniversary",root)
    return root

def roof():
    collection("07   Winter garden")
    root=node("Canopy")
    # A glazed half dome springs from a clerestory of 36 arched lights.
    for y,r,w,c in [(5.32,8.49,.139,brass),(5.54,8.5,.182,sea),(5.77,8.41,.052,brass),
                    (7.05,8.446,.131,sea),(7.186,8.4,.042,brass),(7.54,7.87,.052,brass),
                    (8.51,6.04,.072,sea),(9.15,3.63,.07,brass),(9.426,1.17,.12,brass)]:
        ring(c,0,y,0,r,w,n=144)
    for k in range(36):
        a=k*T/36
        def pos(t,y,r):return (r*sin(t),y,r*cos(t))
        def vault(t,u):
            r=8.46*(1-u)
            return pos(t,7.022+2.46*(1-(r/8.46)**2),r)
        b.grid(["!d9eae8","!cee0ee","!fff5d7"][k%3],[[vault(a+j*T/108,u/12) for j in range(4)] for u in range(13)],False)
        line(brass if k%3 else sea,[vault(a,u/16) for u in range(17)],.042 if k%3 else .094)
        b.grid("!d7f5fa",[[pos(a+j*T/108,h,8.525) for j in range(4)] for h in (5.36,7.13)],False)
        line(sea,[pos(a,5.38,8.46),pos(a,7.05,8.46)],.073,8)
        for scale in [1,.87]:
            line(brass,[pos(a+T/72*(1+scale*cos(j*pi/15)),6.29+.69*scale*sin(j*pi/15),8.37) for j in range(16)],.023)
        # Eaves connect the glass drum to each exhibit wall.
        b.add(ivory,[pos(a,5.47,8.5),pos(a+T/36,5.47,8.5),pos(a+T/36,5.47,11.21),pos(a,5.47,11.21)],[(0,1,2,3)])
    disc(brass,0,7.177,0,.045,4.55)
    for y,r in [(5.16,2.179),(4.702,1.592),(4.263,.98)]:
        ring(brass,0,y,0,r,.068,n=84)
        ring(lamp,0,y-.084,0,r,.033,n=84)
        for k in range(24):
            a=k*T/24
            p=pos(a,y,r)
            line(brass,[(0,y+.871,0),p],.021) if k%4==0 else None
            h=.26+.18*(k%2)
            line(brass,[p,pos(a,y-h,r)],.008)
            gem(lamp,*pos(a,y-h,r),.059,.153,.059,7)
    gem(lamp,0,4.273,0,.305,.444,.305,20)
    flush("Glasshouse",root)
    return root

piazza=floor()
wings=[wing(i) for i in range(6)]
canopy=roof()
collection("08   Views")
def aim(obj,target):
    obj.rotation_euler=(Vector(b.xyz(target))-obj.location).to_track_quat('-Z','Y').to_euler()

def camera(no,name,position,target,lens):
    data=bpy.data.cameras.new(name)
    data.lens=lens
    ob=node(name,None,position,data)
    aim(ob,target)
    scene.timeline_markers.new(name,frame=no).camera=ob
    return ob

scene.camera=camera(1,"Rotunda",(2.74,3.68,6.64),(0,2.243,-2.873),21)
for i in range(6):
    a=pi*i/3
    def point(r,y):return (-r*sin(a),y,-r*cos(a))
    camera(i+2,"Gallery %02d"%(i+1),point(2.913,2.09),point(9.6,2.19),22)
    light=bpy.data.lights.new("Wall wash","AREA")
    light.energy=585
    light.shape='DISK'
    light.size=5.14
    aim(node("Gallery light",None,point(5.33,4.93),light),point(8.61,1.473))
sky=bpy.data.lights.new("Atrium","AREA")
sky.energy=1470
sky.size=8
node("Sunlight",None,(0,7.41,0),sky)
scene.frame_start=1
scene.frame_end=7
scene.frame_set(1)
bpy.ops.object.select_all(action="DESELECT")
for area in bpy.context.screen.areas:
    if area.type=="VIEW_3D":
        area.spaces.active.region_3d.view_perspective="CAMERA"
        area.spaces.active.overlay.show_overlays=False
        area.spaces.active.shading.type='SOLID'
        area.spaces.active.shading.color_type='TEXTURE'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()

bpy.ops.export_scene.gltf(filepath=str(out/"hall.glb"),export_format="GLB",export_texcoords=True,
    export_cameras=False,export_lights=False,export_animations=False,export_yup=True,export_materials='EXPORT')


if chronicle:
    # The web client can reveal each dress independently. Blender opens with the history installation visible.
    for ob in scene.objects:
        if ob.name.startswith(("Dress","Plinth")):
            for part in [ob,*ob.children_recursive]:
                part.hide_set(True)
                part.hide_render=True
bpy.ops.wm.save_as_mainfile(filepath=str(out/("Wasuta-Chronicle.blend" if chronicle else "Wasuta-Rotunda.blend")),compress=True)
