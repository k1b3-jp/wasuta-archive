"""Three independently selectable installations in every bay."""
from math import pi,sin,cos
def install(b,print_plane,parent,i,c):
    box,line,disc,ring,gem=b.box,b.line,b.disc,b.ring,b.gem
    G=b.G
    bone="fff1d4"
    navy="112f32"
    walnut="7e4735"
    for j,x in enumerate([-2.21,0,2.21]):
        station=b.node(["Listening","Chronology","Cinema"][j]+str(i),parent,(x,0,1.58))
        w=2.36 if j==1 else 1.32
        for h,t,d,pad,color in [(.055,.11,.84,.04,navy),(.121,.024,.86,.05,G),(.402,.54,.708,-.035,walnut),(.427,.47,.74,0,navy),(.716,.142,.87,.05,walnut),(.764,.034,.886,.07,G),(.802,.05,.85,.045,bone)]:
            box(color,0,h,0,w+pad,t,d)
        for s in [-1,1]:
            box(G,s*(w*.5-.055),.425,.377,.023,.53,.028)
        for y in [.187,.659]:
            box(G,0,y,.38,w-.13,.016,.024)
        plaque="desk"+str(i) if j==1 else ["listen","","cinema"][j]
        label=["SongSign","EventSign","FilmSign"][j]+str(i)
        print_plane(station,label,plaque+".png",0,.424,.39,w-.174,.428)
        if j==1:
            # Open album and a pair of brass corner protectors.
            for side in [-1,1]:
                box("642f32",side*.439,.86,0,.892,.074,.709,-side*.079)
                box(bone,side*.43,.911,0,.839,.048,.663,-side*.079)
                for k in range(7):
                    box("bf9768",side*.43,.947,.235-k*.073,.646 if k else .457,.005,.012,-side*.079)
                for z in [-.352,.352]:
                    box(G,side*.883,.839,z,.091,.076,.049)
            line(G,[(0,.978,-.33),(0,.978,.35),(0,.906,.404)],.011)
        if j==0:
            # Platter, tonearm, two drivers and a curved headphone stand.
            box("301f28",-.135,.882,0,.916,.108,.686)
            for r,y,m in [(.315,.958,G),(.298,.974,"0d1219"),(.092,.988,c),(.014,1.008,G)]:
                disc(m,-.201,y,0,r,.019,36)
            for r in [.135,.19,.237,.271]:ring("434252",-.201,.985,0,r,.003)
            line(G,[(.241,.978,-.253),(.241,1.057,-.253),(.178,1.062,.112),(.052,1.038,.16)],.019)
            line(G,[(.452,.88,-.097),(.452,1.431,-.097),(.452,1.431,.07)],.016)
            line(navy,[(.427+.209*cos(k*pi/24),1.209+.252*sin(k*pi/24),.046) for k in range(25)],.036,9)
            for s in [-1,1]:
                gem(navy,.423+.19*s,1.19,.046,.082,.13,.094,12)
                gem(G,.423+.24*s,1.19,.069,.046,.084,.064)
        if j==2:
            # 16 mm projector, spoked reels and lens barrel.
            box(walnut,0,.888,0,1.06,.084,.571)
            box(navy,.042,1.109,0,.742,.412,.387)
            for k in range(6):box(G,.213+.025*k,1.123,.2,.01,.136,.01)
            for x0 in [-.167,.265]:
                ring(G,x0,1.466,.103,.194,.022,vertical=True,n=32)
                ring(navy,x0,1.466,.062,.181,.024,vertical=True,n=32)
                for a in range(6):
                    line(G,[(x0,1.466,.103),(x0+.189*sin(a*pi/3),1.466+.189*cos(a*pi/3),.103)],.013)
                gem(walnut,x0,1.466,.107,.052)
            line("14232a",[(-.26,1.132,0),(-.55,1.132,0)],.116,20)
            line(G,[(-.507,1.132,0),(-.586,1.132,0)],.137,20)
            gem("!c8efff",-.588,1.132,0,.036,.107,.107)
        b.flush("Desk%d_%d"%(i,j),station)
