# Run inside Blender:  blender -b <Startup.blend> --python inspect_blend.py -- <out.json>
# Dumps the collection tree and every mesh object (name, collections, vertex count).
import bpy, json, sys

out = sys.argv[sys.argv.index("--") + 1]

def walk(col, depth=0):
    return {
        "name": col.name,
        "objects": len(col.objects),
        "children": [walk(c, depth + 1) for c in col.children],
    }

meshes = []
for o in bpy.data.objects:
    if o.type != "MESH":
        continue
    meshes.append({
        "name": o.name,
        "collections": [c.name for c in o.users_collection],
        "verts": len(o.data.vertices),
        "modifiers": [m.type for m in o.modifiers],
        "parent": o.parent.name if o.parent else None,
    })

types = {}
for o in bpy.data.objects:
    types[o.type] = types.get(o.type, 0) + 1

json.dump({
    "blender": bpy.app.version_string,
    "types": types,
    "tree": walk(bpy.context.scene.collection),
    "meshes": meshes,
}, open(out, "w", encoding="utf-8"), indent=1)
print("WROTE", out, len(meshes), "meshes")
