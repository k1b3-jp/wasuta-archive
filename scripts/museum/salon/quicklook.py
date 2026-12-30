"""Pack each Blender room as a portable open-front miniature for iOS Quick Look.
This reads the tightly packed, indexed GLBs emitted by build.py (not arbitrary glTF).
"""
from pathlib import Path
import json
from zipfile import ZipFile
import struct

import numpy as np
from pxr import Usd, UsdGeom, UsdShade, UsdUtils, Sdf, Vt, Gf

BASE = Path(".local/museum/salon").resolve()


def model(number):
    path = BASE / f"Salon-{number:02d}"
    raw = (BASE / f"room{number}.glb").read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    src = json.loads(raw[20:20 + size])
    data = memoryview(raw)[28 + size:]

    def array(index):
        acc = src["accessors"][index]
        block = src["bufferViews"][acc["bufferView"]]
        assert "byteStride" not in block
        dtype = {5126: "<f4", 5123: "<u2", 5125: "<u4"}[acc["componentType"]]
        offset = block.get("byteOffset", 0) + acc.get("byteOffset", 0)
        n = acc["count"] * (3 if acc["type"] == "VEC3" else 1)
        return np.frombuffer(data, dtype, n, offset).reshape((-1, 3))

    usd = str(path.with_suffix(".usdc"))
    stage = Usd.Stage.CreateNew(usd)
    UsdGeom.SetStageUpAxis(stage, UsdGeom.Tokens.y)
    UsdGeom.SetStageMetersPerUnit(stage, 1)
    root = UsdGeom.Xform.Define(stage, "/Salon")
    stage.SetDefaultPrim(root.GetPrim())
    root.AddScaleOp().Set(Gf.Vec3f(.095))
    mats = {}
    for m in src["materials"]:
        key = m["name"]
        pbr = m["pbrMetallicRoughness"]
        p = "/Salon/Materials/M" + key.replace("!", "Light")
        mat = UsdShade.Material.Define(stage, p)
        shader = UsdShade.Shader.Define(stage, p + "/Surface")
        shader.CreateIdAttr("UsdPreviewSurface")
        rgb = Gf.Vec3f(*pbr["baseColorFactor"][:3])
        shader.CreateInput("diffuseColor", Sdf.ValueTypeNames.Color3f).Set(rgb)
        if key.startswith("!"):
            shader.CreateInput("emissiveColor", Sdf.ValueTypeNames.Color3f).Set(rgb * .58)
        shader.CreateInput("roughness", Sdf.ValueTypeNames.Float).Set(pbr["roughnessFactor"])
        shader.CreateInput("metallic", Sdf.ValueTypeNames.Float).Set(pbr["metallicFactor"] * .62)
        shader.CreateOutput("surface", Sdf.ValueTypeNames.Token)
        mat.CreateSurfaceOutput().ConnectToSource(shader.ConnectableAPI(), "surface")
        mats[key] = mat

    # Keep the scenery and both complete costumes. Replace the enclosing
    # side walls and ceiling with a shallow proscenium for object viewing.
    def mesh(name, key, pts, tris, normals=None):
        geo = UsdGeom.Mesh.Define(stage, "/Salon/" + name)
        pts = np.asarray(pts, dtype="f")
        pts[:, 2] += .54
        tris = np.asarray(tris, dtype="i")
        geo.CreatePointsAttr(Vt.Vec3fArray.FromNumpy(pts))
        geo.CreateFaceVertexIndicesAttr(Vt.IntArray.FromNumpy(tris.ravel()))
        geo.CreateFaceVertexCountsAttr(Vt.IntArray.FromNumpy(np.full(len(tris), 3, dtype="i")))
        geo.CreateDoubleSidedAttr(True)
        geo.CreateSubdivisionSchemeAttr("none")
        if normals is not None:
            geo.CreateNormalsAttr(Vt.Vec3fArray.FromNumpy(normals))
            geo.SetNormalsInterpolation(UsdGeom.Tokens.vertex)
        geo.CreateExtentAttr([Gf.Vec3f(*map(float, p)) for p in (pts.min(axis=0), pts.max(axis=0))])
        UsdShade.MaterialBindingAPI.Apply(geo.GetPrim()).Bind(mats[key])

    def walk(i, offset):
        node = src["nodes"][i]
        assert not any(k in node for k in ("matrix", "scale", "rotation"))
        if not node["name"].startswith("Room"):
            offset = offset + np.array(node.get("translation", [0,0,0]), dtype="f")
        for child in node.get("children", []):
            walk(child, offset)
        if "mesh" not in node or node["name"].startswith(("Balcony", "Stage enclosure")):
            return
        for j, obj in enumerate(src["meshes"][node["mesh"]]["primitives"]):
            attrib = obj["attributes"]
            mesh(f"Part{i}_{j}", src["materials"][obj["material"]]["name"],
                 array(attrib["POSITION"]) + offset, array(obj["indices"]), array(attrib["NORMAL"]))

    walk(src["scenes"][0]["nodes"][0], np.zeros(3, dtype="f"))
    base = src["materials"][0]["name"]
    gold = "dba459"

    def block(name, key, center, dims):
        v = np.array([[x, y, z] for y in (-1,1) for x,z in ((-1,1),(1,1),(1,-1),(-1,-1))])
        t = [[0,2,1],[2,0,3],[4,5,6],[4,6,7]]
        for i in range(4):
            j = (i + 1) % 4
            t.extend([[i,j,j+4],[i,j+4,i+4]])
        mesh(name,key,v*np.array(dims)*.5+np.array(center),t)

    block("Wall",base,(0,2.225,-3.32),(7.38,4.62,.14))
    block("Base",base,(0,-.097,-.7),(7.44,.24,5.58))
    block("Rail",gold,(0,-.062,-.7),(7.46,.033,5.6))
    for i,x in enumerate((-3.63,3.63)):
        block("Edge"+str(i),gold,(x,2.24,-3.24),(.035,4.54,.038))
    block("Cornice",gold,(0,4.50,-3.23),(7.31,.044,.05))
    for k,(y,r,color) in enumerate([(.022,2.37,base),(.102,2.36,gold),(.126,2.26,base),(.215,2.26,gold),(.231,2.2,base)]):
        top = [.102,.126,.215,.231,.247][k]
        a=np.arange(96)*np.pi/48
        v=[[r*np.sin(t),h,r*np.cos(t)-.44] for h in (y,top) for t in a]
        t=[]
        for i in range(96):
            j=(i+1)%96
            t.extend([[i,j,j+96],[i,j+96,i+96]])
            if 0<i<95:
                t.extend([[0,j,i],[96,i+96,j+96]])
        mesh("Step"+str(k),color,v,t)
    stage.GetRootLayer().Save()
    target = path.with_suffix(".usdz")
    assert UsdUtils.CreateNewUsdzPackage(Sdf.AssetPath(usd), str(target))
    reopened = Usd.Stage.Open(str(target))
    assert reopened.GetDefaultPrim()
    pieces = [UsdGeom.Mesh(p) for p in reopened.Traverse() if p.IsA(UsdGeom.Mesh)]
    assert len(pieces) > 30
    assert all(UsdShade.MaterialBindingAPI(p.GetPrim()).ComputeBoundMaterial()[0] for p in pieces)
    print(target.name, len(pieces), sum(len(p.GetFaceVertexCountsAttr().Get()) for p in pieces),flush=True)
    return target


if __name__ == "__main__":
    with ZipFile(BASE / "Wasuta-iPhone.zip","w") as archive:
        for i in range(1,7):
            file = model(i)
            archive.write(file, file.name)
