"""Blender 4.3: six miniature theatres, in metres. Run from repository root."""
from math import sin, cos, pi, sqrt, atan2, radians
import bpy
from mathutils import Vector
import random
from pathlib import Path

out = Path(".local/museum/salon").resolve()
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 64
scene.cycles.use_denoising = False
scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new("Midnight")
scene.world.color = (.11,.12,.18)
scene.view_settings.view_transform = 'AgX'
scene.render.film_transparent = False
tau = 2*pi
G, B, D, W, P, L, S = "dba459","885634","201932","fff4e1","ff6492","!ffe3a1","cad6f2"
materials = {}

def mat(c):
    if c in materials: return materials[c]
    m = bpy.data.materials.new(c)
    rgb = [((int(c[-6:][i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)]
    m.diffuse_color = (*rgb,1)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF")
    bs.inputs['Base Color'].default_value = (*rgb,1)
    if c in (G,B,S):
        bs.inputs["Metallic"].default_value = .54
        bs.inputs['Roughness'].default_value = .28
    elif c.startswith('!'):
        bs.inputs["Emission Color"].default_value = (*rgb,1)
        bs.inputs["Emission Strength"].default_value = 2.2
    else:
        bs.inputs["Roughness"].default_value = .62
    materials[c] = m
    return m

# Work in a Y-up coordinate system. The conversion is a proper rotation.
def xyz(v): return (v[0],-v[2],v[1])

def node(name, parent=None, pos=(0,0,0), data=None):
    obj=bpy.data.objects.new(name,data)
    col.objects.link(obj)
    obj.parent=parent
    obj.location=xyz(pos)
    return obj

verts,faces,indices,swatches,soft=[],[],[],[],[]

def add(c,v,f,s=True):
    k=len(verts)
    verts.extend(map(xyz,v))
    if c not in swatches: swatches.append(c)
    indices.extend([swatches.index(c)]*len(f))
    soft.extend([s]*len(f))
    faces.extend(tuple(k+j for j in face) for face in f)

def flush(name,parent):
    if not faces:return
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    for c in swatches:mesh.materials.append(mat(c))
    mesh.polygons.foreach_set("material_index",indices)
    mesh.polygons.foreach_set("use_smooth",soft)
    mesh.update()
    node(name,parent,data=mesh)
    for a in (verts,faces,indices,swatches,soft):a.clear()

def grid(c,rows,wrap=True,s=True,caps=False):
    n=len(rows[0])
    f=[]
    for k in range(0,(len(rows)-1)*n,n):
        for j in range(n if wrap else n-1):
            a,b=k+j,k+(j+1)%n
            f.append((a,b,b+n,a+n))
    if caps:
        f.extend([tuple(reversed(range(n))),tuple(range((len(rows)-1)*n,len(rows)*n))])
    add(c,[v for row in rows for v in row],f,s)

def box(c,x,y,z,w,h,d,a=0):
    v=[]
    for j in (-1,1):
        for u,t in ((-1,1),(1,1),(1,-1),(-1,-1)):
            v.append((x+(u*w*cos(a)-j*h*sin(a))/2,y+(u*w*sin(a)+j*h*cos(a))/2,z+t*d/2))
    grid(c,[v[:4],v[4:]],s=False,caps=True)

def lathe(c,x,y,z,profile,n=32,ratio=1,s=True,caps=True):
    grid(c,[[(x+r*sin(t*tau/n),y+h,z+ratio*r*cos(t*tau/n)) for t in range(n)]
            for h,r in profile],s=s,caps=caps)

def disc(c,x,y,z,r,h,n=40):
    lathe(c,x,y,z,[(-h/2,r),(h/2,r)],n)

def gem(c,x,y,z,r,h=None,d=None,n=10,a=0):
    h=h or r
    d=d or r
    rows=[]
    for j in range(7 if n>10 else 5):
        p=-1.54+3.08*j/(6 if n>10 else 4)
        row=[]
        for i in range(n):
            u,t=r*cos(p)*sin(i*tau/n),h*sin(p)
            row.append((x+u*cos(a)-t*sin(a),y+u*sin(a)+t*cos(a),z+d*cos(p)*cos(i*tau/n)))
        rows.append(row)
    grid(c,rows,caps=True)

def line(c,points,r=.01,n=6,closed=False):
    pts=[Vector(v) for v in points]
    rows=[]
    for j,v in enumerate(pts):
        t=(pts[(j+1)%len(pts) if closed else min(j+1,len(pts)-1)]-pts[j-1 if j or closed else 0]).normalized()
        if not j:
            u=t.cross(Vector((0,0,1) if abs(t.z)<.9 else (0,1,0))).normalized()
        b=t.cross(u).normalized()
        u=b.cross(t).normalized()
        rows.append([v+r*(cos(i*tau/n)*u+sin(i*tau/n)*b) for i in range(n)])
    grid(c,rows+[rows[0]] if closed else rows,s=n>5,caps=not closed)

def ring(c,x,y,z,r,w=.01,ratio=1,vertical=False,n=56):
    line(c,[(x+r*sin(t*tau/n),y+(ratio*r*cos(t*tau/n) if vertical else 0),
             z+(0 if vertical else r*ratio*cos(t*tau/n))) for t in range(n)],w,6,True)

def star(c,x,y,z,r,k=4,inner=.32,tilt=0):
    v=[(x,y,z+.32*r)]+[(x+sin(pi*i/k+tilt)*r*(inner if i%2 else 1),y+cos(pi*i/k+tilt)*r*(inner if i%2 else 1),z) for i in range(k*2)]
    add(c,v,[(0,(i+1)%(k*2)+1,i+1) for i in range(2*k)],False)

def flower(x,y,z,r,c,heart=G,k=5):
    for i in range(k):
        t=tau*i/k
        gem(c,x+sin(t)*r*.6,y+cos(t)*r*.6,z,.32*r,.52*r,.23*r,7,-t)
    gem(heart,x,y,z+.19*r,r*.34,n=8)

def bow(x,y,z,r,c,back=1,trim=G):
    # Gathered silk loops, rolled edges and two separate forked tails.
    for sign in (-1,1):
        def knot(u,v):
            return (x+sign*r*(.08+.9*u-.08*v*v*u),
                    y+r*(.13*u+v*(.13+.36*u)),
                    z+back*r*(.16*sin(pi*u)+.08*cos(5*v)*(1-u)+.05*cos(2*v)))
        grid(c,[[knot(i/8,j/6) for i in range(9)] for j in range(-6,7)],False)
        line(trim,[knot(.95,j/6) for j in range(-6,7)],.021*r)
        def tail(u,v):
            return (x+sign*r*(.12+.45*u+.13*sin(5*u)+v*(.09+.13*u)),
                    y-r*(1.24*u-.23*(1-abs(v))*u**5),
                    z+back*r*(-.02+.09*sin(4*u)+u*(1.69 if back<0 else .47)+.035*v*v))
        grid(c,[[tail(i/10,j/2) for j in range(-2,3)] for i in range(11)],False)
        line(trim,[tail(i/10,.85) for i in range(11)],.018*r)
    gem(c,x,y,z+.09*r*back,.22*r,.23*r,.19*r,16)
    gem(trim,x,y,z+.25*r*back,.105*r,.145*r,.07*r,12)

def mannequin(root,j):
    c,accent,trim,upper = [
        ("079ca9","00dbcf",G,W),("fa809a","ffafc8",D,W),
        ("221b34",W,"d41443","211c2b"),("00bbc2","ffcf18","fa4987","fffaca"),
        ("6eb9ed","c3eaff",S,"a1d8ff"),("0c846d","0b3f53",G,"fdf3c9"),
        ("f4a1b2","ffd7de","c6577e","ffe0df"),("21263c",W,"f9b31c",W),
        ("191934","313659",S,"17172b"),("1571ce","7de4ff",W,"b4e4ff"),
        ("b598eb","ffafe0",G,"f9d8fb"),("e96d91","ffccd1","9fe5da",W)][j]
    metal = S if j in (4,8,9) else G
    lathe(B,0,0,0,[(0,.245),(.02,.245),(.05,.19),(.08,.1),(.135,.045),(.19,.023),(1.13,.023)])
    for y,r in [(.03,.236),(.085,.101),(.17,.045),(.62,.044),(.68,.049)]:
        disc(metal,0,y,0,r,.018,20)
    disc(G,0,.42,0,.028,.46,20)
    # Linen forms with turned wood necks and finials.
    lathe("d5a17b",0,0,0,[(1.48,.213),(1.66,.25),(1.704,.167),(1.75,.091),(1.87,.083)],36,.84)
    lathe(B,0,0,0,[(1.867,.096),(1.89,.096),(1.9,.051),(1.933,.036),(1.97,.044),(2,.002)])
    gem(metal,0,1.96,0,.045,n=16)
    for y in [1.868,1.893]:disc(metal,0,y,0,.098,.008)
    if j in (0,1,3,4,9,10):
        ring(metal,0,1.896,0,.158,.009,.65)
        for s in (-1,1):
            for a,colr in [(1,c),(.58,accent if j!=0 else W)]:
                top=(s*(.144+.032*a),1.94+.144*a,.035+(1-a)*.088)
                left=(s*(.131-.09*a),1.94-.043*a,.074+(1-a)*.056)
                right=(s*(.131+.093*a),1.94-.039*a,.06+(1-a)*.08)
                add(colr,[top,left,right,(s*.136,1.95,-.055)],[(0,1,2),(0,3,1),(0,2,3),(3,2,1)],False)
                if a==1:line(metal,[left,top,right],.006)
    if j in (2,6,7,11):
        for i in range(-3,4):flower(i*.043,1.89-.004*i*i,.081,.036 if i else .05,trim if j==7 else (accent if i%2 else c))
    if j==5:
        for i in range(8):
            a=i*pi/4
            gem(G,.084*sin(a),1.93,.084*cos(a),.022,.078,.019)
            gem(accent,.084*sin(a),2,.084*cos(a),.017)
    flush("01 • Dress form",root)
    # Skirt profile: (length, outer radius, base colour, flare exponent)
    layers=[
        [(.58,.567,c,1.04)],[(.49,.54,c,.74)],
        [(.66,.646,c,.55),(.51,.62,c,.55),(.355,.55,c,.59)],
        [(.39,.54,trim,.74),(.324,.527,accent,.74),(.25,.465,c,.8)],
        [(.525,.55,W,.71),(.47,.552,c,.7),(.375,.498,accent,.66)],
        [(.558,.516,accent,1),(.415,.52,c,.84)],
        [(.75,.605,accent,1.15),(.626,.601,c,1.05),(.43,.495,accent,1.08)],
        [(.58,.476,c,.96)],[(.557,.445,c,1),(.345,.46,accent,.81)],
        [(.54,.585,c,1.27),(.37,.47,accent,1.04)],
        [(.65,.65,c,.6),(.548,.637,accent,.6),(.438,.593,c,.6),(.32,.54,accent,.61)],
        [(.43,.545,accent,.58),(.37,.543,c,.54)]][j]
    folds=[24,16,20,14,17,10,13,21,12,16,18,12][j]
    for idx,(length,radius,fabric,exp) in enumerate(layers):
        n=folds*6
        def fabric_pt(a,t,offset=0,drop=0):
            shift=a*folds+.66*t+idx*.73
            fold=(cos(shift)+.18*cos(shift*2))*(.02 if j not in (5,6) else .014)
            rad=.169+idx*.009+(radius-.169-idx*.009)*t**exp+fold*t**.85+offset
            flow={6:-.27*cos(a),8:.198*sin(a+.25),5:-.14*cos(a)+.04*cos(6*a),9:.076*sin(2*a),11:.035*cos(6*a)}.get(j,0)
            return (rad*sin(a),1.218-(length+flow/(idx*.46+1))*t+.009*t*cos(shift)-drop,rad*.91*cos(a))
        def rim(t,off=.002,drop=0):return [fabric_pt(i*tau/n,t,off,drop) for i in range(n)]
        grid(fabric,[rim(t,0) for t in (1,.92,.81,.64,.45,.28,.14,.055,0)])
        line(metal if j in (0,3,5,8,10) else W,rim(.993),.006,5,True)
        if j not in (1,6):line(trim if j in (0,4,5,8,9,10) else W,rim(.924),.0045,5,True)
        if j in (1,2,3,4,6,7,10,11):
            grid(W if j!=6 else "fff1f0",[[fabric_pt(a*tau/(2*n),1,.009+.012*cos(3*pi*a/6)*u,
                -.009+.048*u+.009*u*cos(3*pi*a/6)) for a in range(2*n)] for u in (1,.5,0)])
        if j in (0,3,5,8,9):
            for i in range(folds):
                a=(tau*i-.5)/folds
                if j==8 or i%2==0: line(metal if j!=9 else W,[fabric_pt(a,t,.003) for t in (.1,.25,.4,.58,.77,.93)],.003,5)
                star(metal if j!=9 else W,*fabric_pt(a,.84,.006),.024,4)
        if j==1:
            for k in range(5):line(D,rim(.64+.056*k,.005),.0036,4,True)
            for i in range(16):
                a=i*tau/16
                t=.8-.055*sin(a*5)
                gem(D,*fabric_pt(a,t,.011),.024,.017,.021)
                line(D,[fabric_pt(a+.035,t,.011),fabric_pt(a+.035,t-.2,.011)],.005)
        if j==2 and idx==2:
            def apron(a,t):return fabric_pt(a*(.41+.28*t),t,.029,.011*(1-a*a)*t)
            grid(W,[[apron(i/24,t/10) for i in range(-24,25)] for t in range(11)],False)
            for i in range(-8,9):gem(W,*apron(i/8,1),.026)
        if j in (6,7,10,11) and idx==len(layers)-1:
            for i in range(10 if j!=7 else 7):
                a=(i-3)*.43
                flower(*fabric_pt(a,.68+.1*cos(4*a),.018),.054 if j==7 else .033,trim if j==7 else W,B if j==7 else G,10 if j==7 else 5)
    flush("02 • Skirt and hem",root)
    bod=[(1.182,.19),(1.236,.177),(1.32,.173),(1.42,.212),(1.508,.249),(1.56,.246),(1.646,.221),(1.693,.209),(1.725,.103)]
    shirt=c if j in (0,1,2,4,5,8,10) else upper
    lathe(shirt,0,0,0,bod,40,.798)
    for s in (-1,1):
        for front in (-1,1):
            line(metal if j not in (2,7) else accent,[(s*r*.49,h,r*.713*front) for h,r in bod],.004)
        # Graded puff sleeves cut on an angle; three longer silhouettes.
        sleeve=[(1.399,.071),(1.43,.076),(1.46,.103),(1.53,.123),(1.605,.122),(1.676,.095),(1.706,.026)]
        if j in (5,7,8): sleeve=[(1.478,.108),(1.58,.113),(1.67,.087),(1.698,.018)]
        if j in (6,9,11):
            sleeve=[(.985,.094),(1.016,.068),(1.08,.092),(1.25,.081),(1.435,.072)]+sleeve[1:]
        def arm(t,y,r):
            rr=r*(1+.064*cos(t*10))
            return (s*(.207+.258*(1.65-y))+sin(t)*rr,y+.19*s*sin(t)*rr,cos(t)*rr)
        grid(upper,[[arm(i*tau/40,y,r) for i in range(40)] for y,r in sleeve],caps=True)
        y,r=sleeve[0]
        for k in range(3):
            line((metal,c,metal)[k],[arm(i*tau/40,y+.013*k,r+.005) for i in range(40)],.008,5,True)
        if j in (2,4,6,10):
            for i in range(14):gem(W,*arm(i*tau/14,y-.007,r),.013,n=7)
        if j in (5,8):
            gem(metal,s*.229,1.666,0,.135,.048,.117,16)
            for i in range(9):
                a=i*pi/8
                line(metal,[(s*(.229+.126*sin(a)),1.655,.112*cos(a)),(s*(.26+.132*sin(a)),1.546+.02*cos(a),.122*cos(a))],.006)
        if j in (3,7,9,11):
            line(c,[(s*.117,1.72,0),(s*.14,1.664,.143),(s*.13,1.56,.18),(s*.087,1.23,.133)],.027)
        if j in (0,1,2,3,4,7,9,10,11):
            gem(W if j not in (7,11) else c,s*.075,1.65,.144,.104,.065,.034,16,s*.58)
    lathe(accent,0,0,0,[(1.726,.107),(1.77,.101)],30,.89)
    for h in (1.73,1.766):ring(metal,0,h,0,.105,.005,.89)
    lathe(metal if j in (0,1,8) else c,0,0,0,[(1.185,.205),(1.262,.192)],40,.83)
    for h,r in [(1.185,.204),(1.262,.192)]:ring(metal,0,h,0,r,.006,.83)
    if j in (5,8):
        for h in range(5):
            for s in (-1,1):
                line(metal,[(s*.079,1.28+.044*h,.146+.012*h),(-s*.079,1.324+.044*h,.157+.012*h)],.005)
        for gap in (.115,.185):
            for i in range(22):
                a=.04+i*.064
                gem(metal,.346*sin(a),1.205-gap*sin(a*2.2),.028+.257*cos(a),.009,n=6)
    else:
        for h,r in bod[2:5]:
            gem(metal,0,h,r*.802,.014,n=12)
    bow(0,1.61,.185,.144 if j!=10 else .188,trim if j not in (4,5,8) else accent,1,metal)
    bow(0,1.24,-.182,.319 if j in (2,6,10) else .204,accent if j!=2 else W,-1,metal)
    if j in (6,7,10):
        for i in range(5): flower(-.124+i*.051,1.214+.018*sin(i*2),.169-.011*abs(i-2),.045,trim if j==7 else W,B if j==7 else G,10 if j==7 else 5)
    else:
        gem(metal,0,1.228,.171,.06,.046,.014,16)
        gem(accent,0,1.229,.185,.043,.032,.012,16)
    flush("03 • Bodice, sleeves and ribbons",root)

def dais(parent,x,z,h):
    for y,r,d,m in [(.04,.832,.08,B),(.089,.83,.018,G),(.104,.811,.015,L),
                    (h/2+.048,.799,h-.106,pane),(h-.056,.805,.025,G),
                    (h-.031,.821,.017,L),(h-.014,.833,.025,G),(h,.81,.017,velvet)]:
        disc(m,x,y,z,r,d,64)
    for r in (.71,.747):ring(G,x,h+.01,z,r,.006)
    for i in range(48):
        a=i*tau/48
        gem(G,x+.8*sin(a),h/2+.012,z+.8*cos(a),.011,.036,.011,6)
    flush("Revolving plinth", parent)

def arch(c,x,y,z,r,w,base=0):
    line(c,[(x-r,base,z)]+[(x-r*cos(i*pi/52),y+r*sin(i*pi/52),z) for i in range(53)]+[(x+r,base,z)],w,8)

def drape(x,s,y,z,w,h):
    rows=[]
    for j in range(31):
        u=j/30
        pull=sin(u*2.42)
        row=[]
        for i in range(97):
            v=i/96
            a=v*12*pi
            row.append((s*(x+w*(v+(1-v)*.87*pull)),y-h*u+.046*sin(a)*u,
                        z+.113*cos(a+u*2)*(1-.37*pull)+.22*sin(u*pi*1.55)))
        rows.append(row)
    grid(velvet,rows,False)
    for i in (0,3,5):line(G,[row[i] for row in rows],.014)

def interior(parent,num):
    box(pane,0,-.072,-.5,13,.14,16)
    for y,r in [(4.61,.095),(4.82,.024),(.14,.039),(.27,.018)]:
        box(G,0,y,-3.63,10.5,r,.08)
    for s in (-1,1):
        for i in range(4):
            x=s*(2.36+i*.68)
            box(G,x,2.44,-3.63,.017,4.34,.08)
        for k in range(8):
            box(B,s*4.51,.14,-3.45+k*.65,.07,.28,.29)
    for i in range(-10,10):
        for j in range(-6,10):
            if (i+j)%2==0:
                box(floor,i*.61+.305,0,j*.61+.305,.606,.006,.606)
    for radius,thick,c in [(3.39,.016,G),(3.29,.008,G),(2.95,.02,G),(2.91,.008,L),
                           (2.84,.008,G),(2.49,.01,G),(2.23,.033,B)]:
        ring(c,0,.01,-.34,radius,thick,n=120)
    for i in range(96):
        t=tau*i/96
        box(G,sin(t)*3.125,.004,cos(t)*3.125-.34,.038 if i%4 else .089,.01,.08 if i%4 else .14)
    for i in range(3):
        r=2.37-.133*i
        disc(pane if i<2 else floor,0,.04+.081*i,-.44,r,.081,96)
        ring(G,0,.065+.081*i,-.44,r,.014,n=100)
        ring(L,0,.025+.081*i,-.44,r,.008,n=100)
    ring(G,0,.245,-.44,2.01,.012,n=96)
    box(pane,0,3,-3.85,13,7,.23)
    box(pane,0,6,0,13,.2,12)
    flush("Stage enclosure",parent)
    for s in (-1,1):
        box(pane,5.24*s,3,0,.23,7,12)
        for i in range(4):
            z=-3.19+1.98*i
            x=4.65*s
            for h,r,d,c in [(2.28,.174,4.56,velvet),(.29,.294,.58,pane),(.65,.242,.09,G),
                            (.51,.259,.05,G),(4.02,.217,.1,G),(4.17,.28,.15,B),(4.28,.31,.041,L)]:
                disc(c,x,h,z,r,d,20)
            for j in range(10):
                t=tau*j/10
                disc(G,x+.173*cos(t),2.36,z+.173*sin(t),.012,3.34,6)
            if i<3:
                for k in range(2):
                    line(G,[(x,3.06+(.95-.07*k)*sin(a*pi/28),z+.99-(.95-.07*k)*cos(a*pi/28)) for a in range(29)],.022)
                gem(L,x,2.93,z+.99,.099,.24,.099)
                line(G,[(x,3,z+.99),(x,4,z+.99)],.013)
        for h in (.16,.41,.79,.86,4.43,4.53,5.15):
            box(G if h!=.16 else B,s*5,h,0,.33,.042,12)
        drape(1.58,s,5.18,-1.82,2.32,5.09)
        drape(3.32,s,5.5,.88,1.78,5.41)
        for xx,zz in [(3.71,-1.91),(4.91,.78)]:
            for h in (1.78,1.87):ring(G,s*xx,h,zz,.221,.028,.88)
        for x in (2.47,2.71):
            disc(G,x*s,2.25,-2.22,.042,4.5)
            disc(L,x*s,2.25,-2.16,.013,4.48)
        for k in range(2):
            x=s*(2.84+k*.55)
            z=-.84+k*.42
            h=2.89+.4*k
            line(G,[(x,h,z),(x,6,z)],.009)
            for off,r in [(-.44,.048),(-.28,.097),(.23,.13),(.275,.1)]:disc(G,x,h+off,z,r,.045)
            gem(L,x,h,z,.134,.24,.134,14)
            for a in range(4):
                t=a*pi*.5
                line(G,[(x,h-.44,z),(x+.2*cos(t),h,z+.2*sin(t)),(x,h+.28,z)],.016)
    flush("Balcony, curtains and parquet",parent)

def heart(c,x,y,z,r):
    line(c,[(x+r*sin(a)**3,y+r*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))/16,z) for a in [tau*(i+.5)/96 for i in range(96)]],.024,8,True)

def setpiece(parent,num):
    rnd=random.Random(num)
    if num in (1,2,6):
        for r,w,m in [(2.56,.088,B),(2.5,.032,G),(2.41,.014,L),(2.2,.033,G)]:
            arch(m,0,1.91,-2.59,r,w)
    if num==1:
        # Cat silhouette above the five-line score.
        for i in range(5):
            line(G,[(j/10,2.22+.32*sin(j/6)+.096*i,-2.5) for j in range(-35,36)],.012)
        for j in (-20,-16,-10,-4,4,9,14,18):
            x=j/10
            y=2.22+.32*sin(j/6)+.096*rnd.randint(0,4)
            gem(L,x,y,-2.47,.135,.09,.04,a=.38)
            line(G,[(x+.12,y,-2.48),(x+.12,y+.52,-2.48)],.02)
        line(L,[(x,3.24+y,-2.15) for x,y in [(-.45,-.19),(-.52,.08),(-.47,.54),(-.19,.31),(0,.34),(.19,.31),(.47,.54),(.52,.08),(.45,-.19),(.28,-.31),(0,-.37),(-.28,-.31),(-.45,-.19)]],.028)
        for s in (-1,1):
            star(L,s*.193,3.24,-2.13,.09)
            for k in (-1,1):line(G,[(s*.36,3.15+k*.039,-2.12),(s*.72,3.13+k*.134,-2.12)],.018)
        for i in range(-12,13):
            x=i*.203
            box(W,x,.713,-2.83,.196,1.29,.38)
            if i%7 in (0,1,3,4,5):box(D,x+.102,.998,-2.58,.109,.76,.22)
    elif num==2:
        for r,w,colour in [(1.98,.053,G),(1.91,.014,L),(1.68,.012,G),(1.385,.017,G),(.274,.026,G)]:
            ring(colour,0,2.18,-2.48,r,w,vertical=True,n=96)
        for k in range(60):
            a=tau*k/60
            box(G,1.795*sin(a),2.18+1.795*cos(a),-2.4,.045 if k%5 else .1,.128 if k%5 else .192,.04,-a)
            if k%5==0:star(L,1.512*sin(a),2.18+1.512*cos(a),-2.39,.091)
        for a,r in [(-.86,1.09),(1.06,1.46)]:
            line(G,[(0,2.18,-2.34),(r*sin(a),2.18+r*cos(a),-2.34)],.041)
            star(L,r*sin(a),2.18+r*cos(a),-2.34,.13)
        gem(G,0,2.18,-2.3,.17)
        for s in (-1,1):
            x=2.31*s
            for i in range(3):
                y=.32+i*.44
                disc(G,x,y,-.36,.464,.028)
                lathe(W,x,y,-.36,[(0,.128),(.07,.18),(.19,.314),(.384,.359),(.396,.334),(.184,.265),(.1,.13)])
                ring(G,x,y+.389,-.36,.349,.019)
                ring(G,x+s*(-1)**i*.36,y+.244,-.36,.126,.029,.83,True)
    elif num==3:
        for z in (-2.4,-2.67):
            for r in (1.94,2.28):line(S,[(r*sin(t*pi/3),2.26+r*cos(t*pi/3),z) for t in range(6)],.045,8,True)
        for k in range(6):
            a=k*pi/3
            b=(k+1)*pi/3
            line("!58e6ff",[(1.81*sin(a),2.26+1.81*cos(a),-2.48),(1.81*sin(b),2.26+1.81*cos(b),-2.48)],.028)
            for i in range(7):
                u=i/7
                r=1.94 if i%2 else 2.28
                line(S,[(r*((1-u)*sin(a)+u*sin(b)),2.26+r*((1-u)*cos(a)+u*cos(b)),z) for z in (-2.4,-2.67)],.023)
        for s in (-1,1):
            for i in range(6):
                x=s*(1.7+.25*i)
                h=rnd.uniform(.75,2.4)
                lathe(["3276c1","58bdcc","586bcb"][i%3],x,0,-1.6+rnd.random(),[(0,.189),(.71*h,.19),(h,.001)],6,s=False)
        for i in (-1,1):
            x=.62*i
            line(G,[(1.32*i,3.74,-2.05),(-1.16*i,1.26,-2.05)],.091)
            line(S,[(x,3.04,-2),(-1.22*i,1.2,-2)],.104,4)
            box(G,x,3.04,-1.98,.79,.076,.16,-i*.785)
            gem(L,x,3.04,-1.89,.095)
    elif num==4:
        for r,w in [(1.93,.044),(2.05,.02),(2.11,.012)]:ring(G,0,2.22,-2.7,r,w,vertical=True,n=96)
        gem("!ff9676",0,2.22,-3,1.94,1.94,.18,64)
        for s in (-1,1):
            for i in range(5):
                box(B,s*(2.22+i*.32),2.5,-2.55,.048,5,.07)
                box(B,s*3,i*.76+.76,-2.55,1.65,.044,.07)
            for k in range(5):
                x=s*(2.8-.24*k)
                y=1.23+k*.62
                z=-1.45+rnd.random()*.45
                line("5e293f",[(3.02*s,0,z),(2.75*s,1.12,z),(x,y,z),(x-.65*s,y+.35,z),(x-1.3*s,y+.49,z)],.026)
                for _ in range(8):
                    f=rnd.random()
                    flower(x-1.24*s*f,y+.48*f+rnd.uniform(-.12,.18),z+.08,rnd.uniform(.053,.128),rnd.choice([W,"ff96b0","e9578e"]))
        for i in range(90):
            a=rnd.random()*tau
            r=rnd.uniform(1.77,2.25)
            gem(rnd.choice([W,P]),r*sin(a),.254 if r<2.108 else .178,r*cos(a)-.44,.056,.006,.031,n=6)
    elif num==5:
        for r,colour in [(2.12,G),(1.892,"!fb398f"),(1.73,"!e62258")]:heart(colour,0,2.31,-2.52,r)
        for s in (-1,1):
            for k in range(2):
                x=s*(2.36+.85*k)
                for i in range(3-k):
                    y=.53+i*.94
                    box("151121",x,y,-1.213,.91,.91,.56)
                    for r,clr in [(.38,S),(.314,D),(.257,B),(.134,D)]:
                        ring(clr,x,y,-.913,r,.027,vertical=True,n=32)
                    gem("423356",x,y,-.91,.121,.121,.073,16)
            for i in range(20):
                box("!e83e8e" if i%3 else "!5ac7ff",s*(i+.5)*.14,.32,-1.92,.064,rnd.uniform(.5,2.4),.047)
        star(G,0,2.74,-2.22,.67,5,.5)
        star(L,0,2.74,-1.93,.38,5,.5)
    else:
        for i in range(6):
            r=1.12+.19*i
            ring(G if i%2 else L,0,2.29,-2.55,r,.014,vertical=True,n=96)
        bow(0,3.32,-1.92,1.18,"db74ae")
        for k in range(10):
            a=tau*k/10
            star(L,1.91*sin(a),2.29+1.91*cos(a),-1.76,.176,5,.48)
        for s in (-1,1):
            for k in range(3):
                x=s*(2.2+k*.363)
                z=-1.41+.35*k
                y=1.76+.34*sin(k*4)
                line(G,[(x,4.84,z),(x,y,z)],.01)
                star(G,x,y,z,.37,5,.51)
                star(L,x,y,z+.145,.23,5,.51)
    # Cornice frames the stage in portrait orientation.
    for i in range(11):
        x=(i-5)*.56
        line(G,[(x-.28*cos(a*pi/16),4.96-.28*sin(a*pi/16),-1.91) for a in range(17)],.016)
        gem(L,x,4.69,-1.91,.042,.083,.042)
    for h,d,m in [(5.58,1.33,velvet),(4.93,.038,G),(5.08,.026,G)]:
        box(m,0,h,-1.97,9.6,d,.12)
    for i in range(39):
        x=rnd.uniform(-2.56,2.56)
        y=rnd.uniform(1.3,4.36)
        if abs(x)<.75 and y<3.65:continue
        star(rnd.choice([L,G]),x,y,-2.79,rnd.uniform(.024,.102))
    flush("Scenography",parent)

def rig(root,i):
    def aim(o,at):
        o.rotation_euler=(Vector(xyz(at))-o.location).to_track_quat('-Z','Y').to_euler()
    for name,pos,colour,power,size in [
        ("Softbox",(-2,4.5,3.5),(1,.86,.71),320,3),
        ("Fill",(3,3,2),(.66,.8,1),175,2),
        ("Rim",(0,4,-1.94),(1,.76,.58),410,2)]:
        light=bpy.data.lights.new(name,'AREA')
        light.energy=power
        light.color=colour
        light.shape='DISK'
        light.size=size
        aim(node(name,root,pos,light),(0,1.24,0))
    camera=bpy.data.cameras.new("Room %d"%i)
    camera.lens=34
    cam=node("View %d"%i,root,(0,1.86,5.98),camera)
    aim(cam,(0,1.64,0))
    marker=scene.timeline_markers.new("Room %d"%i,frame=i)
    marker.camera=cam
    if i==1:scene.camera=cam

if __name__ == "__main__":
    for num,(title,pane,floor,velvet) in enumerate([
        ("Prelude","113854","1b5462","07777a"),
        ("Tea Time","3e152b","ead0ad","921337"),
        ("Adventure","112243","233965","35368a"),
        ("Spring","612947","90435a","bb5472"),
        ("Love Rock","170f32","37204d","66134e"),
        ("Encore","382257","684a8d","8751a6")],1):
        print("Building",num,flush=True)
        col=bpy.data.collections.new("%02d  %s"%(num,title))
        scene.collection.children.link(col)
        room=node("Room%d"%num,None,((num-1)*16,0,0))
        interior(room,num)
        setpiece(room,num)
        for k,x in enumerate((-.973,.973)):
            h=.354 if k==0 else .275
            podium=node("Plinth%d_%d"%(num,k),room,(0,.247,0))
            dais(podium,x,0,h)
            model=node("Look%d_%d"%(num,k),room,(x,.247+h,0))
            mannequin(model,(num-1)*2+k)
        bpy.ops.object.select_all(action="DESELECT")
        for ob in col.objects: ob.select_set(True)
        bpy.ops.export_scene.gltf(filepath=str(out / f"room{num}.glb"),export_format='GLB',
            use_selection=True,export_yup=True,export_cameras=False,export_lights=False,
            export_animations=False,export_texcoords=False,export_tangents=False,export_normals=True)
        rig(room,num)
    scene.frame_start=1
    scene.frame_end=6
    scene.frame_set(1)
    bpy.ops.object.select_all(action="DESELECT")
    for area in bpy.context.screen.areas:
        if area.type=="VIEW_3D":
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.shading.color_type='MATERIAL'
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(out/"Wasuta-Salon.blend"),compress=True)
