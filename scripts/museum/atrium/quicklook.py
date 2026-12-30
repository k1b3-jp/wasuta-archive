"""Open-roof tabletop view of the complete rotunda for iOS, with framed photos.
Only accepts the indexed Blender GLB produced by the adjacent build.py.
"""
import json
import struct
import sys
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED
import numpy as np
from pxr import Usd, UsdGeom, UsdShade, UsdValidation, Sdf, Gf, Vt

chronicle="--chronicle" in sys.argv
base=Path(".local/museum/chronicle" if chronicle else ".local/museum/atrium")
stage_path=base/("Chronicle.usdc" if chronicle else "Rotunda.usdc")
raw=(base/"hall.glb").read_bytes()
size=struct.unpack_from("<I",raw,12)[0]
src=json.loads(raw[20:20+size])
data=memoryview(raw)[28+size:]
stage=Usd.Stage.CreateNew(str(stage_path))
root=UsdGeom.Xform.Define(stage,"/Rotunda")
stage.SetDefaultPrim(root.GetPrim())
UsdGeom.SetStageUpAxis(stage,UsdGeom.Tokens.y)
UsdGeom.SetStageMetersPerUnit(stage,1)
# Pitch the roofless model towards the default object viewer.
root.AddRotateXOp().Set(54)
root.AddScaleOp().Set(Gf.Vec3f(.031))
def block(i):
    b=src["bufferViews"][i]
    assert "byteStride" not in b
    pos=b.get("byteOffset",0)
    return data[pos:pos+b["byteLength"]]

def array(index):
    a=src["accessors"][index]
    kind={5123:"<u2",5125:"<u4",5126:"<f4"}[a["componentType"]]
    length={"SCALAR":1,"VEC3":3,"VEC2":2}[a["type"]]
    return np.frombuffer(block(a["bufferView"]),kind,a["count"]*length,a.get("byteOffset",0)).reshape((-1,length))

textures={}
materials=[]
for i,m in enumerate(src["materials"]):
    path="/Rotunda/Materials/Surface%d"%i
    mat=UsdShade.Material.Define(stage,path)
    s=UsdShade.Shader.Define(stage,path+"/Shader")
    s.CreateIdAttr("UsdPreviewSurface")
    p=m["pbrMetallicRoughness"]
    diffuse=s.CreateInput("diffuseColor",Sdf.ValueTypeNames.Color3f)
    if "baseColorTexture" in p:
        image=src["images"][src["textures"][p["baseColorTexture"]["index"]]["source"]]
        file="art%d."%image["bufferView"]+{"image/jpeg":"jpg","image/png":"png"}[image["mimeType"]]
        textures[file]=bytes(block(image["bufferView"]))
        st=UsdShade.Shader.Define(stage,path+"/Coordinate")
        st.CreateIdAttr("UsdPrimvarReader_float2")
        st.CreateInput("varname",Sdf.ValueTypeNames.String).Set("st")
        uv=st.CreateOutput("result",Sdf.ValueTypeNames.Float2)
        tex=UsdShade.Shader.Define(stage,path+"/Image")
        tex.CreateIdAttr("UsdUVTexture")
        tex.CreateInput("file",Sdf.ValueTypeNames.Asset).Set(Sdf.AssetPath(file))
        tex.CreateInput("st",Sdf.ValueTypeNames.Float2).ConnectToSource(uv)
        tex.CreateInput("sourceColorSpace",Sdf.ValueTypeNames.Token).Set("sRGB")
        diffuse.ConnectToSource(tex.CreateOutput("rgb",Sdf.ValueTypeNames.Float3))
    else:
        rgb=Gf.Vec3f(*p.get("baseColorFactor",[1]*4)[:3])
        diffuse.Set(rgb)
        if m["name"].startswith("!"):
            s.CreateInput("emissiveColor",Sdf.ValueTypeNames.Color3f).Set(rgb*.66)
    s.CreateInput("roughness",Sdf.ValueTypeNames.Float).Set(p.get("roughnessFactor",1))
    s.CreateInput("metallic",Sdf.ValueTypeNames.Float).Set(p.get("metallicFactor",0)*.58)
    mat.CreateSurfaceOutput().ConnectToSource(s.CreateOutput("surface",Sdf.ValueTypeNames.Token))
    materials.append(mat)

def walk(n,offset,rot):
    node=src["nodes"][n]
    if node["name"]=="Canopy":return
    # Quick Look has no wardrobe switch. Present the photo and history installation.
    if chronicle and node["name"].startswith(("Dress","Plinth")):return
    assert "matrix" not in node and "scale" not in node
    offset=offset+rot@np.array(node.get("translation",[0,0,0]),dtype="f")
    if "rotation" in node:
        x,y,z,w=node["rotation"]
        assert x==z==0
        c=1-2*y*y
        s=2*y*w
        rot=rot@np.array([[c,0,s],[0,1,0],[-s,0,c]],dtype="f")
    for child in node.get("children",[]):walk(child,offset,rot)
    if "mesh" not in node:return
    for j,prim in enumerate(src["meshes"][node["mesh"]]["primitives"]):
        attr=prim["attributes"]
        pts=array(attr["POSITION"])@rot.T+offset
        normals=array(attr["NORMAL"])@rot.T
        indices=array(prim["indices"]).astype("i").ravel()
        m=UsdGeom.Mesh.Define(stage,"/Rotunda/Object%d_%d"%(n,j))
        m.CreatePointsAttr(Vt.Vec3fArray.FromNumpy(pts))
        m.CreateNormalsAttr(Vt.Vec3fArray.FromNumpy(normals))
        m.SetNormalsInterpolation(UsdGeom.Tokens.vertex)
        m.CreateFaceVertexCountsAttr(Vt.IntArray.FromNumpy(np.full(len(indices)//3,3,dtype="i")))
        m.CreateFaceVertexIndicesAttr(Vt.IntArray.FromNumpy(indices))
        m.CreateSubdivisionSchemeAttr("none")
        m.CreateDoubleSidedAttr(True)
        m.CreateExtentAttr([Gf.Vec3f(*map(float,a)) for a in [pts.min(axis=0),pts.max(axis=0)]])
        if "TEXCOORD_0" in attr:
            uv=array(attr["TEXCOORD_0"]).copy()
            uv[:,1]=1-uv[:,1]
            UsdGeom.PrimvarsAPI(m).CreatePrimvar("st",Sdf.ValueTypeNames.TexCoord2fArray,UsdGeom.Tokens.vertex).Set(Vt.Vec2fArray.FromNumpy(uv))
        UsdShade.MaterialBindingAPI.Apply(m.GetPrim()).Bind(materials[prim["material"]])

for n in src["scenes"][0]["nodes"]:walk(n,np.zeros(3,dtype="f"),np.eye(3,dtype="f"))
stage.GetRootLayer().Save()
# USDZ requires stored entries aligned to 64-byte boundaries.
from zipfile import ZipInfo
target=base/("Wasuta-Chronicle.usdz" if chronicle else "Wasuta-Rotunda.usdz")
assert len(textures)==(50 if chronicle else 42), len(textures)
with ZipFile(target,"w",ZIP_STORED) as archive:
    for file,content in [(stage_path.name,stage_path.read_bytes()),*textures.items()]:
        info=ZipInfo(file)
        pad=(-(archive.fp.tell()+30+len(file)+4))%64
        info.extra=struct.pack("<HH",0x1986,pad)+bytes(pad)
        archive.writestr(info,content)
test=Usd.Stage.Open(str(target))
ctx=UsdValidation.ValidationContext(UsdValidation.ValidationRegistry().GetOrLoadAllValidators())
issues=ctx.Validate(test)
print(len(textures),"prints,",len(issues),"issues")
for issue in issues[:3]:print(issue.GetMessage())
assert not issues
