# blender -b Startup.blend --python inspect_collections.py -- out.json
# Dumps every collection: child collections and mesh objects (with vertex counts).
import bpy, json, sys
out = sys.argv[sys.argv.index("--") + 1]
data = {}
for c in [bpy.context.scene.collection, *bpy.data.collections]:
    data[c.name] = {
        "children": [k.name for k in c.children],
        "meshes": [[o.name, len(o.data.vertices)] for o in c.objects if o.type == "MESH"],
    }
json.dump(data, open(out, "w", encoding="utf-8"))
print("WROTE", len(data), "collections")
