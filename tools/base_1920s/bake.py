"""One way from a detailed shape to a small game set with baked maps and one shared sheet. Author-time only (Blender's
bpy module, not a repo dependency): run it in a scratch folder, commit what it writes to kits/base_1920s/assets.

  PH_TEX=phtex PH_MODELS=ph python3 bake.py <set> --out <kit assets dir> --work <scratch> [--size 2048] [--only a,b]

items/<set>.py lists ITEMS = { name: { build() -> object, tris, density } }. For each item:
  1. build() returns the detailed shape: made from parts.py, or a CC0 Poly Haven model (ph_model).
  2. a low copy at `tris` (collapse; unchanged when already under), then lod1 and lod2 from it on the same UVs;
  3. all the set's low copies share one UV sheet, each island at its item's density;
  4. colour, roughness, metal, normal and ambient occlusion are baked from the detailed shape onto the low one.
Writes <set>.glb (every item_lodN, one material) and <set>_{color,normal,orm}.png to --work, for pack.mjs to compress."""
import bpy, sys, os, math, json, argparse, importlib.util, time
from mathutils import Vector, Matrix
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import parts as P

LODS = {'lod1': dict(share=.3, min=120, max=900), 'lod2': dict(share=.07, min=40, max=220)}  # of lod0's triangles
CFG = dict(crease=48, margin=6, samples=dict(color=4, rm=3, normal=8, ao=32), ray=.012, island=.0035, density_power=.45)  # density_power: a 5 cm cup gets more texels a metre than a 2 m bed


def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)


def only(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o


def ph_model(name, pick=None, glass=False, **move):
    """A Poly Haven glTF as one object, front -y, its base on the floor and centred. pick: keep objects whose name matches.
    Panes (materials named glass) are left out so what is behind them bakes; glass=True keeps only them."""
    before = set(bpy.data.objects); d = os.environ.get('PH_MODELS', 'ph')
    bpy.ops.import_scene.gltf(filepath=os.path.join(d, name, name + '.gltf'))
    new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == 'MESH' and (not pick or pick(o.name))]
    for o in ms:
        M = o.matrix_world.copy(); o.data = o.data.copy(); o.parent = None; o.matrix_world = Matrix.Identity(4); o.data.transform(M)
        if M.determinant() < 0: o.data.flip_normals()
        only(o)
        for l in o.data.uv_layers: l.name = 'src' if l == o.data.uv_layers[0] else l.name
    for o in new:
        if o not in ms: bpy.data.objects.remove(o)
    for m in {s.material for o in ms for s in o.material_slots if s.material}:  # follow the renamed UV map
        for n in list(m.node_tree.nodes):
            if n.type == 'TEX_IMAGE' and not n.inputs[0].links:
                u = m.node_tree.nodes.new('ShaderNodeUVMap'); u.uv_map = 'src'; m.node_tree.links.new(u.outputs[0], n.inputs[0])
            if n.type == 'NORMAL_MAP': n.uv_map = 'src'
            if n.type == 'UVMAP': n.uv_map = 'src'
    o = P.join(ms, name) if len(ms) > 1 else ms[0]
    by_material(o, lambda m: ('glass' in m.lower()) == glass)
    if move: P.move(o, **move)
    return ground(o)


def by_material(o, keep):
    import bmesh
    bad = [i for i, s in enumerate(o.material_slots) if s.material and not keep(s.material.name)]
    if not bad: return
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in bad], context='FACES'); bm.to_mesh(o.data); bm.free()


def ground(o, centre=True):
    v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); lo, hi = v.min(0), v.max(0)
    o.data.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2 if centre else 0, -(lo[1] + hi[1]) / 2 if centre else 0, -lo[2]))); return o


def weld(o, dist=1e-5):
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist); bm.to_mesh(o.data); bm.free()


def shed(o, want):
    """Drop the smallest loose pieces (knobs, hinges, studs) until `want` triangles are left: what a far level never shows."""
    import bmesh
    bm = bmesh.new(); bm.from_mesh(o.data); seen, parts = set(), []
    for f in bm.faces:
        if f in seen: continue
        seen.add(f); stack, part = [f], []
        while stack:
            q = stack.pop(); part.append(q)
            for v in q.verts:
                for g in v.link_faces:
                    if g not in seen: seen.add(g); stack.append(g)
        parts.append((sum(q.calc_area() for q in part), part))
    n = sum(len(f.verts) - 2 for f in bm.faces); parts.sort(key=lambda t: t[0]); gone = []
    for _, part in parts[:-1]:
        if n <= want: break
        n -= sum(len(f.verts) - 2 for f in part); gone += part
    bmesh.ops.delete(bm, geom=gone, context='FACES'); bm.to_mesh(o.data); bm.free()


def low_copy(o, want, name, uv=False):
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); c.name = name; c.data.name = name
    n = tris(c)
    if n > want:
        if not uv: weld(c, 2e-4)
        only(c); md = c.modifiers.new('d', 'DECIMATE'); md.ratio = want / tris(c); md.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier='d')
        if uv and tris(c) > want * 1.15: shed(c, want)  # many small boxes cannot be collapsed any further
        if not uv: only(c); bpy.ops.mesh.customdata_custom_splitnormals_clear(); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(CFG['crease']), keep_sharp_edges=True)  # a corner stays a corner after collapsing
    return c


def nodes_for(mats, img):
    """Aim every material's bake at img; returns the image nodes made."""
    out = []
    for m in mats:
        n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; n.name = '_bake'; m.node_tree.nodes.active = n; n.select = True; out.append((m, n))
    return out


def as_emission(mats, sockets, keep_normal=False):
    """Rewire each material to emit its Principled inputs (one colour, or two values as red and green), and return an undo."""
    undo = []
    for m in mats:
        N, L = m.node_tree.nodes, m.node_tree.links; out = next(n for n in N if n.type == 'OUTPUT_MATERIAL'); b = next((n for n in N if n.type == 'BSDF_PRINCIPLED'), None)
        was = out.inputs[0].links[0].from_socket if out.inputs[0].links else None; e = N.new('ShaderNodeEmission' if sockets else 'ShaderNodeBsdfDiffuse'); made = [e]
        def feed(sock, to):
            if sock.links: L.new(sock.links[0].from_socket, to)
            else: v = sock.default_value; to.default_value = (v if hasattr(v, '__len__') else (v, v, v, 1)) if hasattr(to.default_value, '__len__') else v
        if not sockets: # the shape alone (normal, ambient occlusion): nothing else in the graph gets evaluated
            if keep_normal and b.inputs['Normal'].links: L.new(b.inputs['Normal'].links[0].from_socket, e.inputs['Normal'])
        elif len(sockets) == 1: feed(b.inputs[sockets[0]], e.inputs[0])
        else:
            c = N.new('ShaderNodeCombineColor'); made.append(c); L.new(c.outputs[0], e.inputs[0])
            for i, k in enumerate(sockets): feed(b.inputs[k], c.inputs[i])
        L.new(e.outputs[0], out.inputs[0]); undo.append((m, made, was, out))
    def back():
        for m, made, was, out in undo:
            if was: m.node_tree.links.new(was, out.inputs[0])
            for e in made: m.node_tree.nodes.remove(e)
    return back


def bake(items, size, work, name):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = False; s.render.bake.margin = CFG['margin']; s.render.bake.margin_type = 'EXTEND'
    imgs = {}
    for k in ('color', 'rm', 'normal', 'ao'):
        im = bpy.data.images.new(f'{name}_{k}', size, size, alpha=False, float_buffer=k != 'color'); im.colorspace_settings.name = 'sRGB' if k == 'color' else 'Non-Color'
        im.generated_color = {'color': (.2, .17, .14, 1), 'normal': (.5, .5, 1, 1), 'ao': (1, 1, 1, 1), 'rm': (.7, 0, 0, 1)}[k]; imgs[k] = im
    blank = bpy.data.materials.new('_low'); blank.use_nodes = True
    allo = [o for it in items for o in (it['high'], it['low'])]
    for it in items:
        t = time.time(); hi, lo = it['high'], it['low']; rays = it['rays']
        for o in allo: o.hide_render = o not in (hi, lo)
        s.view_layers[0].update()
        if rays:
            lo.data.materials.clear(); lo.data.materials.append(blank); mats = [m for m in {x.material for x in hi.material_slots} if m]; tgt = [blank]
        else:
            hi.hide_render = True; mats = [m for m in {x.material for x in lo.material_slots} if m]; tgt = mats
        lo.data.uv_layers.active = lo.data.uv_layers['sheet']; lo.data.uv_layers['sheet'].active_render = True
        dim = max(lo.dimensions); kw = dict(use_clear=False, use_selected_to_active=rays, margin=CFG['margin'])
        if rays: kw.update(cage_extrusion=dim * CFG['ray'], max_ray_distance=dim * CFG['ray'] * 2.5)
        only(lo)
        if rays: hi.select_set(True)
        tm, t1 = {}, time.time()
        for k, sock in (('color', ['Base Color']), ('rm', ['Roughness', 'Metallic']), ('normal', None), ('ao', None)):
            aim = nodes_for(tgt, imgs[k]); undo = as_emission(mats, sock or (), k == 'normal')
            s.cycles.samples = CFG['samples'][k]
            if k == 'ao': s.world = s.world or bpy.data.worlds.new('w'); s.world.light_settings.distance = max(.08, dim * .25); lo.hide_render = rays; lo.hide_render = False
            bpy.ops.object.bake(type='EMIT' if sock else 'NORMAL' if k == 'normal' else 'AO', **kw)
            undo()
            tm[k] = round(time.time() - t1); t1 = time.time()
            for m, n in aim: m.node_tree.nodes.remove(n)
        print(f'  baked {it["name"]} {time.time() - t:.0f}s rays={rays} {tm}', flush=True)
    px = {}
    for k, im in imgs.items():
        a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); px[k] = a.reshape(size, size, 4)[::-1, :, :3]
    from PIL import Image
    enc = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    Image.fromarray(enc(px['color'])).save(f'{work}/{name}_color.png', compress_level=1)
    Image.fromarray(enc(px['normal'])).save(f'{work}/{name}_normal.png', compress_level=1)
    Image.fromarray(np.dstack([enc(px['ao'][..., 0]), enc(px['rm'][..., 0]), enc(px['rm'][..., 1])])).save(f'{work}/{name}_orm.png', compress_level=1)


def sheet_uvs(items):
    """One UV sheet for the set: PH models keep their islands, made parts are unwrapped; then all are scaled and packed together."""
    for it in items:
        o = it['low']; only(o); me = o.data; u = me.uv_layers.get('sheet') or me.uv_layers.new(name='sheet'); me.uv_layers.active = u
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        if not it.get('keep_uv'): bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=0, area_weight=.3, correct_aspect=False, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        if it.get('keep_uv'):
            s = me.uv_layers['src']; a = np.empty(len(me.loops) * 2, np.float32); s.data.foreach_get('uv', a); me.uv_layers['sheet'].data.foreach_set('uv', a)
    los = [it['low'] for it in items]
    bpy.ops.object.select_all(action='DESELECT')
    for o in los: o.select_set(True); o.data.uv_layers.active = o.data.uv_layers['sheet']
    bpy.context.view_layer.objects.active = los[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    for it in items:
        o = it['low']; dim = max(o.dimensions); k = it['density'] * dim ** -CFG['density_power']; L = o.data.uv_layers['sheet']
        a = np.empty(len(o.data.loops) * 2, np.float32); L.data.foreach_get('uv', a); L.data.foreach_set('uv', a * k)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=CFG['island'], shape_method='CONVEX')
    bpy.ops.object.mode_set(mode='OBJECT')


def tidy(o, m):
    """Ready to export: only the sheet UVs and the set's material."""
    for l in [l.name for l in o.data.uv_layers if l.name != 'sheet']: o.data.uv_layers.remove(o.data.uv_layers[l])
    for a in [a.name for a in o.data.attributes if a.name in ('grain',) or a.domain == 'POINT' and a.data_type in ('FLOAT_COLOR', 'BYTE_COLOR')]: o.data.attributes.remove(o.data.attributes[a])
    o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.material_index = 0


def run(setname, out, work, size, only_items=None):
    P.reset(); spec = importlib.util.spec_from_file_location(setname, f'{HERE}/items/{setname}.py'); mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    items = []
    for name, d in mod.ITEMS.items():
        if only_items and name not in only_items: continue
        hi = d['build'](); hi = P.join(hi, name + '_high') if isinstance(hi, (list, tuple)) else hi; hi.name = name + '_high'
        if d.get('ground', True): ground(hi, d.get('centre', True))
        lo = low_copy(hi, d.get('tris', 3000), name + '_lod0'); rays = d.get('rays', tris(hi) > 2.2 * tris(lo))
        items.append(dict(name=name, high=hi, low=lo, rays=rays, density=d.get('density', 1), keep_uv=d.get('keep_uv', False), meta=d)); print(f'{name}: high {tris(hi)}, lod0 {tris(lo)}', flush=True)
    sheet_uvs(items); bake(items, size, work, setname)
    m = bpy.data.materials.new('set'); exp, stats = [], {}
    for it in items:
        lo = it['low']; bpy.data.objects.remove(it['high']); tidy(lo, m); lo.hide_render = False; n0 = tris(lo); chain = [lo]
        for k, L in LODS.items():
            want = it['meta'].get(k) or max(L['min'], min(L['max'], int(n0 * L['share']))); chain.append(low_copy(lo, want, f'{it["name"]}_{k}', uv=True))
        exp += chain; x, y, z = lo.dimensions; stats[it['name']] = dict(label=it['meta'].get('label', it['name'].replace('_', ' ').capitalize()), size=[round(x, 3), round(z, 3), round(y, 3)], tris=[tris(c) for c in chain], **{k: it['meta'][k] for k in ('solid', 'spots', 'parts', 'partOf', 'hero', 'variants') if k in it['meta']})
    bpy.ops.object.select_all(action='DESELECT')
    for o in exp: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{work}/{setname}.glb', use_selection=True, export_format='GLB', export_yup=True, export_apply=True, export_tangents=False, export_materials='EXPORT', export_image_format='NONE', export_attributes=False)
    json.dump(stats, open(f'{work}/{setname}.json', 'w'), indent=1); print(json.dumps(stats))


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('set'); a.add_argument('--out', default=''); a.add_argument('--work', default='.'); a.add_argument('--size', type=int, default=2048); a.add_argument('--only')
    o = a.parse_args(); os.makedirs(o.work, exist_ok=True); run(o.set, o.out, o.work, o.size, o.only.split(',') if o.only else None)
