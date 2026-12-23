# Exports selected Z-Anatomy structures as one named mesh per HUMANX organ id.
#
#   blender -b Startup.blend --python export_organs.py -- organ_map.json out_raw.glb report.json
#
# - Each organ = merge of the evaluated (modifiers/curve bevels applied) source objects.
# - Node name = organ id; glTF extras keep the system and the exact Z-Anatomy source names.
# - Anything not listed in organ_map.json is NOT exported (no guessed labels).
import bpy, bmesh, json, re, sys

argv = sys.argv[sys.argv.index("--") + 1:]
map_path, out_glb, report_path = argv

spec = {k: v for k, v in json.load(open(map_path, encoding="utf-8")).items() if not k.startswith("_")}

COLORS = {  # linear-ish base colours per system
    "skeletal": (0.80, 0.75, 0.64), "muscular": (0.55, 0.12, 0.10), "nervous": (0.85, 0.66, 0.62),
    "cardiovascular": (0.55, 0.05, 0.07), "respiratory": (0.80, 0.45, 0.48), "digestive": (0.75, 0.42, 0.36),
    "endocrine": (0.60, 0.22, 0.35), "lymphatic": (0.40, 0.12, 0.20), "urinary": (0.50, 0.16, 0.14),
    "integumentary": (0.72, 0.52, 0.42), "reproductive": (0.70, 0.45, 0.50),
}
ORGAN_COLORS = {"liver": (0.36, 0.10, 0.07), "aorta": (0.70, 0.08, 0.10), "spleen": (0.35, 0.08, 0.14),
                "pancreas": (0.85, 0.65, 0.42), "brain": (0.86, 0.68, 0.64), "esophagus": (0.72, 0.42, 0.36)}

SKIP_SUFFIX = re.compile(r"\.(j|i|el|er|ol|or|t)$")


def is_real(o):
    if SKIP_SUFFIX.search(o.name):
        return False
    if o.type == "MESH":
        return len(o.data.vertices) > 2
    if o.type == "CURVE":
        return o.data.bevel_depth > 0 or o.data.bevel_object is not None
    return False


def collection_objects(name, seen=None):
    seen = seen if seen is not None else set()
    col = bpy.data.collections.get(name)
    if not col or name in seen:
        return []
    seen.add(name)
    objs = list(col.objects)
    for child in col.children:
        objs += collection_objects(child.name, seen)
    return objs


all_objs = list(bpy.data.objects)
depsgraph = bpy.context.evaluated_depsgraph_get()

export_scene = bpy.data.scenes.new("HUMANX_Export")
report = {}

for organ_id, rule in spec.items():
    sources = {}
    for n in rule.get("names", []):
        o = bpy.data.objects.get(n)
        if o and is_real(o):
            sources[o.name] = o
    for pat in rule.get("regex", []):
        rx = re.compile(pat)
        for o in all_objs:
            if rx.fullmatch(o.name) and is_real(o):
                sources[o.name] = o
    for cname in rule.get("collections", []):
        for o in collection_objects(cname):
            if is_real(o):
                sources[o.name] = o

    for pat in rule.get("exclude", []):
        rx = re.compile(pat)
        sources = {k: v for k, v in sources.items() if not rx.fullmatch(k)}

    if not sources:
        report[organ_id] = {"sources": [], "verts": 0, "missing": True}
        print("MISSING", organ_id)
        continue

    bm = bmesh.new()
    for o in sources.values():
        ev = o.evaluated_get(depsgraph)
        me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=False, depsgraph=depsgraph)
        me.transform(o.matrix_world)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)

    if rule.get("weld"):  # stitch separate surface patches into one continuous shell
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0025)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    for f in bm.faces:  # one material per organ -> one glTF primitive -> one selectable mesh
        f.material_index = 0
    mesh = bpy.data.meshes.new(organ_id)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = True

    mat = bpy.data.materials.new(organ_id)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    col = tuple(rule["color"]) if "color" in rule else ORGAN_COLORS.get(organ_id, COLORS[rule["system"]])
    bsdf.inputs["Base Color"].default_value = (*col, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.55
    mesh.materials.append(mat)

    obj = bpy.data.objects.new(organ_id, mesh)
    obj["system"] = rule["system"]
    obj["source"] = "Z-Anatomy"
    obj["source_names"] = sorted(sources)
    export_scene.collection.objects.link(obj)
    report[organ_id] = {"sources": sorted(sources), "verts": len(mesh.vertices)}
    print(f"OK {organ_id}: {len(sources)} sources, {len(mesh.vertices)} verts")

bpy.context.window.scene = export_scene
bpy.ops.export_scene.gltf(
    filepath=out_glb,
    export_format="GLB",
    use_active_scene=True,
    export_yup=True,
    export_apply=False,
    export_extras=True,
    export_normals=True,
    export_texcoords=False,
    export_materials="EXPORT",
    export_animations=False,
    export_skins=False,
    export_morph=False,
)
json.dump(report, open(report_path, "w", encoding="utf-8"), indent=1)
print("EXPORTED", out_glb)
