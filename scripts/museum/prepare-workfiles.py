"""Make editable, photo-free Blender copies in the ignored work area for review."""
from pathlib import Path
import re

import bpy

base = Path(".local/museum").resolve()
out = base / "workfiles"
out.mkdir(exist_ok=True)
inputs = {
    "chronicle/Wasuta-Chronicle.blend": 32,
    "atrium/Wasuta-Rotunda.blend": 24,
    "salon/Wasuta-Salon.blend": 0,
    "wasuta-museum.blend": 0,
}
plaque = re.compile(r"(?:card[0-5][0-2]|banner[0-5]|desk[0-5]|listen|cinema)\.png")
prefs = bpy.context.preferences.filepaths
prefs.file_preview_type = 'NONE'
prefs.save_version = 0


def load(file):
    bpy.ops.wm.open_mainfile(filepath=str(file), load_ui=False, use_scripts=False)
    d = bpy.data
    assert not (d.libraries or d.sounds or d.movieclips or d.texts)
    return len(d.objects), len(d.meshes), len(d.cameras)


for file, count in inputs.items():
    source = base / file
    target = out / source.name
    sizes = load(source)
    images = bpy.data.images
    for old in list(images):
        if plaque.fullmatch(old.name):
            assert old.packed_file
            old.filepath_raw = "//labels/" + old.name
            for pack in old.packed_files:
                pack.filepath = old.filepath
        else:
            assert re.fullmatch(r"[0-9a-f]{14}\.jpg", old.name)
            # Preserve the UVs and image node of each frame for later replacement.
            tile = images.new("Frame_" + old.name[:-4], width=32, height=32)
            tile.generated_color = (0.028, 0.143, 0.148, 1.0)
            old.user_remap(tile)
            images.remove(old)
    bpy.ops.wm.save_as_mainfile(filepath=str(target), compress=True, relative_remap=False)
    assert load(target) == sizes
    images = bpy.data.images
    assert len(images) == count + (18 if count else 0)
    assert sum(bool(img.packed_file) for img in images) == count
    for img in images:
        if img.packed_file:
            assert plaque.fullmatch(img.name) and img.filepath.startswith("//labels/")
            assert img.packed_file.data.startswith(b"\x89PNG")
        else:
            assert img.source == "GENERATED" and img.name.startswith("Frame_")
    print("Verified", target.name, sizes, count, "labels")
