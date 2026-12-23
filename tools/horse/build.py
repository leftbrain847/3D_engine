"""From the sculpt to the game's horse: a low mesh at three detail levels on one sheet, baked maps, a skeleton, skin
weights, hair cards, tack and clips. Author-time only (Blender's bpy).
  python3 build.py <body.npz> <work dir>     -> <work>/horse.glb, horse_{color,normal,mask}.png, horse_hair.png
Frame while modelling: x his right, y forward, z up (the sculpt's); turned to Blender's front (-y) on the way out."""
import bpy, bmesh, sys, os, math, json, time
import numpy as np
from mathutils import Vector, Matrix, Quaternion
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../base_1920s'))
from sculpt import J

CFG = dict(tris=(9000, 2600, 700), size=2048, margin=6, ao=40)
SIDES = (('L', -1), ('R', 1))  # y forward and z up, so +x is his right


def skeleton():
    """name: (head, tail, parent). Left and right by suffix; x mirrored."""
    j = {k: Vector(v) for k, v in J.items()}; B = {}
    def b(n, h, t, p): B[n] = (Vector(h), Vector(t), p)
    b('root', (0, 0, 0), (0, .2, 0), None); b('pelvis', j['pelvis'], j['pelvis'] + Vector((0, -.2, 0)), 'root'); b('loin', j['pelvis'], j['back'], 'root'); b('back', j['back'], j['chest'] + Vector((0, 0, .14)), 'loin'); b('chest', j['chest'] + Vector((0, 0, .14)), j['neck0'], 'back')
    b('neck1', j['neck0'], j['neck1'], 'chest'); b('neck2', j['neck1'], j['neck2'], 'neck1'); b('neck3', j['neck2'], j['neck3'], 'neck2'); b('neck4', j['neck3'], j['poll'], 'neck3'); b('head', j['poll'], (0, 1.37, 1.42), 'neck4'); b('jaw', (0, 1.0, 1.60), (0, 1.32, 1.32), 'head')
    T = [(0, -.79, 1.385), (0, -.87, 1.33), (0, -.915, 1.20), (0, -.925, 1.02), (0, -.925, .84), (0, -.925, .66)]
    for i in range(5): b(f'tail{i + 1}', T[i], T[i + 1], 'pelvis' if i == 0 else f'tail{i}')
    for s, k in SIDES:
        m = lambda n: Vector((j[n].x * k, j[n].y, j[n].z))
        b(f'ear_{s}', (k * .055, 1.0, 1.80), (k * .07, 1.0, 1.93), 'head')
        b(f'scapula_{s}', m('scapula'), m('shoulder'), 'chest'); b(f'humerus_{s}', m('shoulder'), m('elbow'), f'scapula_{s}'); b(f'radius_{s}', m('elbow'), m('knee'), f'humerus_{s}'); b(f'fcannon_{s}', m('knee'), m('f_fetlock'), f'radius_{s}'); b(f'fpastern_{s}', m('f_fetlock'), m('f_coronet'), f'fcannon_{s}'); b(f'fhoof_{s}', m('f_coronet'), m('f_toe'), f'fpastern_{s}')
        b(f'femur_{s}', m('hip'), m('stifle'), 'pelvis'); b(f'tibia_{s}', m('stifle'), m('hock'), f'femur_{s}'); b(f'hcannon_{s}', m('hock'), m('h_fetlock'), f'tibia_{s}'); b(f'hpastern_{s}', m('h_fetlock'), m('h_coronet'), f'hcannon_{s}'); b(f'hhoof_{s}', m('h_coronet'), m('h_toe'), f'hpastern_{s}')
    return B


def mesh_of(v, f, name):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', np.asarray(v, np.float32).ravel()); me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', np.asarray(f, np.int32).ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, len(f) * 3, 3)); me.update(calc_edges=True); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); smooth(o); return o


def smooth(o): o.data.polygons.foreach_set('use_smooth', np.ones(len(o.data.polygons), bool)); o.data.update()
def co(o): v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', v); return v.reshape(-1, 3)
def only(*os_):
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)


def clean(v, f):
    """Drop stray specks, keep the one body."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = len(v); e = np.concatenate([f[:, :2], f[:, 1:]]); _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False); big = np.bincount(l).argmax(); keep = l == big; m = np.cumsum(keep) - 1; v, f = v[keep], m[f[keep[f].all(1)]]; a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    return v, (f if np.einsum('ij,ij->i', a, np.cross(b, c)).sum() > 0 else f[:, ::-1])  # facing out


def swell(p, back=False):
    """The face is looked at most: blown up before reducing, and shrunk back after, it keeps three times the triangles."""
    c = np.array([0, 1.02, 1.68]); f = lambda q: 1 + .75 * ramp(q[:, 1:2], .96, 1.12)
    if not back: return c + (p - c) * f(p)
    q = p.copy()
    for _ in range(40): q = c + (p - c) / f(q)
    return q


def reduce(o, want, name):
    c = o.copy(); c.data = o.data.copy(); c.name = c.data.name = name; bpy.context.collection.objects.link(c); only(c); c.data.vertices.foreach_set('co', swell(co(c)).astype(np.float32).ravel()); c.data.update()
    md = c.modifiers.new('d', 'DECIMATE'); md.ratio = want / tris(c); md.use_collapse_triangulate = True; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
    c.data.vertices.foreach_set('co', swell(co(c), True).astype(np.float32).ravel()); c.data.update(); smooth(c); return c


def ramp(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def masks(v, marks):
    """Per point: points (the black of a bay), own (hoof, eye, nostril: not coat), pale (soft skin), dust, eye, hoof."""
    x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; rng = np.sin(v[:, 0] * 41 + y * 23) * .02 + np.sin(z * 57 + y * 31) * .015
    front = y > 0; leg = np.where(front, ramp(-(z + rng), -.62, -.44), ramp(-(z + rng), -.70, -.50)) * (z < .75); hoof = (z < .098) * 1.0
    nose = marks['nose']; muzzle = ramp(-(np.sqrt((y - nose[1] + .02) ** 2 + (z - nose[2] + .03) ** 2) + rng * .5), -.20, -.09) * (y > 1.1); ears = ramp(z + rng, 1.86, 1.95) * (y > .9)
    e = marks['eye']; de = np.sqrt((x - e[0]) ** 2 + (y - e[1]) ** 2 + (z - e[2]) ** 2); eye = 1 - ramp(de, .0190, .0215); lids = 1 - ramp(de, .024, .050); lock = (1 - ramp(x, .045, .065)) * ramp(z + .40 * (y - .95), 1.795, 1.812) * ramp(y, .93, .96) * (1 - ramp(y, 1.108, 1.122))  # the sculpted lock on the brow
    pale = np.maximum(ramp(-z, -.92, -.80) * (y > -.45) * (y < .45), ramp(-np.sqrt((y + .33) ** 2 + (z - 1.02) ** 2), -.22, -.05) * .7) * ramp(z, .74, .84) * (1 - (1 - ramp(np.abs(y - .42), .08, .20)) * (z < .95))
    return dict(points=np.clip(np.maximum.reduce([leg, muzzle, ears * .9, lids * .9, lock]), 0, 1), own=np.maximum(hoof, eye), pale=pale, eye=eye, hoof=hoof)


def attr(o, name, w): a = o.data.attributes.new(name, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(w, np.float32))


def graph(name, make):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear(); out = N.new('ShaderNodeOutputMaterial')
    class G:
        def at(s, n): q = N.new('ShaderNodeAttribute'); q.attribute_name = n; return q.outputs['Fac']
        def pos(s): return N.new('ShaderNodeTexCoord').outputs['Object']
        def noise(s, scale, detail=5, stretch=None, rough=.55):
            q = N.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = scale; q.inputs['Detail'].default_value = detail; q.inputs['Roughness'].default_value = rough; p = s.pos()
            if stretch: mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch[:3]; mp.inputs['Rotation'].default_value = (stretch[3] if len(stretch) > 3 else 0, 0, 0); L.new(p, mp.inputs[0]); p = mp.outputs[0]
            L.new(p, q.inputs['Vector']); return q.outputs[0]
        def op(s, k, a, b, c=False):
            q = N.new('ShaderNodeMath'); q.operation = k; q.use_clamp = c
            for i, v in enumerate((a, b)):
                if hasattr(v, 'links'): L.new(v, q.inputs[i])
                else: q.inputs[i].default_value = v
            return q.outputs[0]
        def mix(s, f, a, b):
            q = N.new('ShaderNodeMix'); q.data_type = 'RGBA'
            for i, v in ((0, f), (6, a), (7, b)):
                if hasattr(v, 'links'): L.new(v, q.inputs[i])
                else: q.inputs[i].default_value = v if not isinstance(v, tuple) else (*v, 1)
            return q.outputs[2]
        def grey(s, v): q = N.new('ShaderNodeCombineColor'); [L.new(v, q.inputs[i]) for i in range(3)]; return q.outputs[0]
        def rgb(s, r, g, b):
            q = N.new('ShaderNodeCombineColor')
            for i, v in enumerate((r, g, b)):
                if hasattr(v, 'links'): L.new(v, q.inputs[i])
                else: q.inputs[i].default_value = v
            return q.outputs[0]
        def ao(s, d): q = N.new('ShaderNodeAmbientOcclusion'); q.samples = 8; q.inputs['Distance'].default_value = d; return q.outputs['AO']
        def emit(s, c): q = N.new('ShaderNodeEmission'); L.new(c, q.inputs[0]); L.new(q.outputs[0], out.inputs[0])
        def bump(s, pairs):
            n = None
            for h, st, d in pairs:
                q = N.new('ShaderNodeBump'); q.inputs['Distance'].default_value = d
                if hasattr(st, 'links'): L.new(st, q.inputs['Strength'])
                else: q.inputs['Strength'].default_value = st
                L.new(h, q.inputs['Height']); n is not None and L.new(n, q.inputs['Normal']); n = q.outputs[0]
            q = N.new('ShaderNodeBsdfDiffuse'); L.new(n, q.inputs['Normal']); L.new(q.outputs[0], out.inputs[0])
    make(G()); return m


def coat_materials():
    """Colour: over the coat a grey multiplier (0.5 = the coat's own colour), over hoof and eye the real colour. Mask: own, rough, points."""
    def color(g):
        hair = g.noise(260, 3, (1, .12, .5)); big = g.noise(3.2, 4); mid = g.noise(16, 5); sh = g.op('ADD', g.op('MULTIPLY', g.op('SUBTRACT', hair, .5), .24), g.op('ADD', g.op('MULTIPLY', g.op('SUBTRACT', big, .5), .22), g.op('MULTIPLY', g.op('SUBTRACT', mid, .5), .10)))
        ao = g.op('ADD', g.op('MULTIPLY', g.op('SUBTRACT', g.ao(.12), 1), .55), .5); sh = g.op('ADD', g.op('ADD', sh, ao), g.op('MULTIPLY', g.at('pale'), .16), True)
        horn = g.mix(g.noise(9, 6, (6, 6, .7)), (.028, .022, .018), (.105, .082, .062)); own = g.mix(g.at('eye'), horn, (.012, .007, .004)); g.emit(g.mix(g.at('own'), g.grey(sh), own))
    def mask(g):
        r = g.op('ADD', g.op('MULTIPLY', g.noise(30, 5), .16), .64); r = g.op('ADD', r, g.op('MULTIPLY', g.at('hoof'), .12)); r = g.op('MULTIPLY', r, g.op('SUBTRACT', 1, g.op('MULTIPLY', g.at('eye'), .90))); g.emit(g.rgb(g.at('own'), r, g.at('points')))
    def normal(g):
        k = g.op('SUBTRACT', 1, g.at('own'), True); g.bump([(g.noise(230, 3, (1, .10, .45)), g.op('MULTIPLY', k, .34), .002), (g.noise(70, 4, (1, .3, .6)), g.op('MULTIPLY', k, .10), .004), (g.noise(26, 3, (1, 1, .12)), g.op('MULTIPLY', g.at('hoof'), .35), .003)])
    return graph('c', color), graph('m', mask), graph('n', normal)


def bake_maps(high, low, work, size):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; mats = coat_materials(); blank = bpy.data.materials.new('low'); blank.use_nodes = True; low.data.materials.clear(); low.data.materials.append(blank); node = blank.node_tree.nodes.new('ShaderNodeTexImage'); blank.node_tree.nodes.active = node; from PIL import Image
    for k, m, smp in (('color', mats[0], 6), ('mask', mats[1], 3), ('normal', mats[2], 6)):
        t = time.time(); high.data.materials.clear(); high.data.materials.append(m); im = bpy.data.images.new(k, size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.generated_color = {'color': (.5, .5, .5, 1), 'mask': (0, .5, 0, 1), 'normal': (.5, .5, 1, 1)}[k]; node.image = im; s.cycles.samples = smp; only(low); high.select_set(True)
        bpy.ops.object.bake(type='NORMAL' if k == 'normal' else 'EMIT', use_selected_to_active=True, cage_extrusion=.02, max_ray_distance=.05, margin=CFG['margin'], use_clear=False)
        a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); a = np.clip(a.reshape(size, size, 4)[::-1, :, :3], 0, 1)
        Image.fromarray((a * 255 + .5).astype(np.uint8)).save(f'{work}/horse_{k}.png', compress_level=1); print(f'baked {k} {time.time() - t:.0f}s', flush=True)


def unwrap(o):
    only(o); u = o.data.uv_layers.new(name='sheet'); o.data.uv_layers.active = u; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0, area_weight=.5); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    # the face is looked at most: twice the texels
    v = co(o); L = u.data; f = [(p.loop_indices, v[list(p.vertices)].mean(0)) for p in o.data.polygons]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', margin_method='FRACTION', margin=.003, shape_method='CONVEX'); bpy.ops.object.mode_set(mode='OBJECT')


def armature(B):
    a = bpy.data.armatures.new('horse_rig'); o = bpy.data.objects.new('horse_rig', a); bpy.context.collection.objects.link(o); only(o); bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, p) in B.items():
        e = a.edit_bones.new(n); e.head, e.tail = h, t; e.roll = 0
        if p: e.parent = a.edit_bones[p]
        e.align_roll(Vector((1, 0, 0)))
    bpy.ops.object.mode_set(mode='OBJECT'); return o


def skin(low, rig):
    """Bone heat, then a little smoothing; the root carries nothing."""
    for n in ('root',): rig.data.bones[n].use_deform = False
    only(low, rig); bpy.context.view_layer.objects.active = rig; bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    miss = sum(1 for v in low.data.vertices if not v.groups); print('unweighted', miss, flush=True); only(low); bpy.ops.object.mode_set(mode='WEIGHT_PAINT'); bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=.5, repeat=2, expand=0); bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False); bpy.ops.object.mode_set(mode='OBJECT')


def tame(o, B):
    """Bone heat lets a leg pull the belly and the chest: fade each leg bone out away from its own bone."""
    reach = dict(humerus=(.13, .22), radius=(.085, .15), fcannon=(.06, .12), femur=(.20, .32), tibia=(.12, .20), hcannon=(.07, .13), scapula=(.20, .32)); G = {g.index: g.name for g in o.vertex_groups}; only(o)
    for v in o.data.vertices:
        w = {}
        for g in v.groups:
            n = G[g.group]; k = n.split('_')[0]; q = g.weight
            if k in reach: h, t, _ = B[n]; e = t - h; u = max(0, min(1, (v.co - h).dot(e) / e.length_squared)); d = (v.co - h - e * u).length; q *= 1 - float(ramp(np.array(d), *reach[k])); 
            w[g.group] = q
        lost = 1 - sum(w.values())
        if lost > .001:  # what the leg gives up goes to the trunk bones over that point
            t = np.clip(np.interp(v.co.y, [-.46, -.20, .10, .34, .52], [0, 1, 2, 3, 4]), 0, 3.999); i = int(t); T = ('pelvis', 'loin', 'back', 'chest', 'neck1')
            for n, q in ((T[i], (1 - t + i) * lost), (T[i + 1], (t - i) * lost)): j = o.vertex_groups[n].index; w[j] = w.get(j, 0) + q
        side = 'L' if v.co.x < 0 else 'R'; p = float((1 - ramp(np.array(v.co.y), -.83, -.785)) * ramp(np.array(v.co.z), .53, .59) * (1 - ramp(np.array(v.co.z), .72, .80)))
        if p > .01:  # the point of the hock is shared, or it stabs backward when the leg folds
            a, b = o.vertex_groups[f'tibia_{side}'].index, o.vertex_groups[f'hcannon_{side}'].index; t = w.get(a, 0) + w.get(b, 0); m = w.get(b, 0) * (1 - p) + t * .42 * p; w[b] = m; w[a] = t - m
        top = sorted(w.items(), key=lambda q: -q[1])[:4]; s = sum(q for _, q in top)
        for g in list(v.groups): o.vertex_groups[g.group].remove([v.index])
        for i, q in top: o.vertex_groups[i].add([v.index], q / s, 'REPLACE')


def weights_from(o, low):
    """Skin weights for something worn: the body's, at the nearest point."""
    from mathutils.kdtree import KDTree
    me = low.data; T = KDTree(len(me.vertices)); [T.insert(v.co, v.index) for v in me.vertices]; T.balance(); names = [g.name for g in low.vertex_groups]; G = {n: o.vertex_groups.new(name=n) for n in names}
    for v in o.data.vertices:
        w = {}
        for _, i, d in T.find_n(v.co, 4):
            for g in me.vertices[i].groups: w[g.group] = w.get(g.group, 0) + g.weight / (d + .004)
        top = sorted(w.items(), key=lambda q: -q[1])[:4]; s = sum(q for _, q in top)
        for g, q in top: G[names[g]].add([v.index], q / s, 'REPLACE')


def hair_weights(o, B):
    """Mane by the neck bone at its height along the crest, tail by the tail bone at its height."""
    G = {n: o.vertex_groups.new(name=n) for n in B}; tail = [f'tail{i}' for i in range(1, 6)]; neck = ['chest', 'neck1', 'neck2', 'neck3', 'neck4', 'head']
    def spread(v, names, x, stops):
        k = np.clip(np.interp(x, stops, range(len(stops))), 0, len(names) - 1.001); i = int(k); G[names[i]].add([v.index], 1 - (k - i), 'REPLACE'); G[names[i + 1]].add([v.index], k - i, 'REPLACE')
    for v in o.data.vertices:
        if v.co.y < -.7: spread(v, tail, -v.co.z, [-1.36, -1.26, -1.10, -.92, -.74])
        else: spread(v, neck, v.co.y + .35 * max(0, v.co.z - 1.55) - .12 * max(0, 1.5 - v.co.z), [.42, .58, .74, .87, .96, 1.03])


def rigged(o, rig): o.parent = rig; m = o.modifiers.new('rig', 'ARMATURE'); m.object = rig


def animate(rig, B):
    """Every clip as an NLA track. The solver gives each bone's turn from standing in body axes; joints follow their parents,
    the shoulder blade and the thigh hang from the bobbing trunk."""
    import gaits; rest = {n: rig.data.bones[n].matrix_local.copy() for n in B}; rig.animation_data_create(); stats = {}
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'
    for name, C in gaits.clips().items():
        fps = gaits.RATE[name]; n = int(round(C['T'] * fps)); act = bpy.data.actions.new(name); rig.animation_data.action = act; last = {}
        for i in range(n + 1):
            out, off, _, (zc, zp) = C['f']((i % n) / n if i < n else 0.); M = {}
            for b, (h, t, p) in B.items():
                R = Matrix(out.get(b, np.eye(3)).tolist()); H = Vector(h)
                if p is None: pos = H
                elif b == 'pelvis': pos = H + Vector((off[0], 0, zp))
                elif b.startswith('scapula'): pos = H + Vector((off[0], 0, zc))
                elif b.startswith('femur'): Rp = Matrix(out['pelvis'].tolist()); q = Vector(B['pelvis'][0]) + Vector((off[0], 0, zp)) + Rp @ (H - Vector(B['pelvis'][0])); pitch = math.atan2(zc - zp, J['chest'][1] - J['pelvis'][1]); pos = Vector((q.x, H.y, H.z + zp + .10 * math.sin(-pitch)))
                else: Rp = Matrix(out.get(p, np.eye(3)).tolist()); pos = M[p].translation + Rp @ (H - Vector(B[p][0]))
                m = (R @ rest[b].to_3x3()).to_4x4(); m.translation = pos; M[b] = m
                parent = M[p].inverted() @ m if p else m; r = rest[p].inverted() @ rest[b] if p else rest[b]; basis = r.inverted() @ parent; pb = rig.pose.bones[b]; q = basis.to_quaternion()
                if b in last and q.dot(last[b]) < 0: q.negate()
                last[b] = q; pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=i * gaits.FPS / fps)
                if basis.translation.length > 1e-5 or b in ('pelvis',) or b.startswith(('scapula', 'femur', 'loin')): pb.location = basis.translation; pb.keyframe_insert('location', frame=i * gaits.FPS / fps)
        tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 0, act); tr.mute = True; stats[name] = dict(seconds=round(C['T'], 3), speed=round(C['speed'], 3), stride=C['stride']); rig.animation_data.action = None
        for pb in rig.pose.bones: pb.matrix_basis = Matrix.Identity(4)
    return stats


def gaits_fps():
    import gaits; return gaits.FPS


def main(npz, work):
    t0 = time.time(); say = lambda *a: print(f'[{time.time() - t0:.0f}s]', *a, flush=True);
    if os.environ.get('REUSE'):  # the baked low mesh from last time: only what comes after it changed
        bpy.ops.wm.open_mainfile(filepath=f'{work}/low.blend'); low = bpy.data.objects['horse_lod0']; [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o is not low]
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True); D = np.load(npz); v, f = clean(D['v'], D['f']); marks = dict(eye=D['eye'], nose=D['nose']); high = mesh_of(v, f, 'high'); W = masks(v, marks)
        crest = np.array([(0, .95, 1.84), (0, .80, 1.79), (0, .60, 1.63), (0, .43, 1.54)]); cz = np.interp(v[:, 1], crest[::-1, 1], crest[::-1, 2]); W['points'] = np.maximum(W['points'], (1 - ramp(np.abs(v[:, 0]) + np.maximum(0, cz - .02 - v[:, 2]), .012, .035)) * (v[:, 1] > .42) * (v[:, 1] < 1.0) * (v[:, 2] > cz - .05)); W['points'] = np.maximum(W['points'], (v[:, 1] < -.80) * (np.abs(v[:, 0]) < .05) * ramp(v[:, 2], 1.0, 1.36))
        for k, w in W.items(): attr(high, k, w)
        say('high', len(f)); mid = reduce(high, 120000, 'mid'); only(mid); m = mid.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = 2; bpy.ops.object.modifier_apply(modifier='s'); low = reduce(mid, CFG['tris'][0], 'horse_lod0'); bpy.data.objects.remove(mid); say('low', tris(low)); unwrap(low); say('unwrapped'); bake_maps(high, low, work, CFG['size']); say('baked'); bpy.data.objects.remove(high)
        bpy.data.meshes['horse_lod0'].use_fake_user = True; bpy.ops.wm.save_as_mainfile(filepath=f'{work}/low.blend')
    B = skeleton(); rig = armature(B); skin(low, rig); tame(low, B); say('skinned')
    import parts as P, dress, bake as kitbake
    S = dress.Skin(low); lods = [low] + [reduce(low, CFG['tris'][i], f'horse_lod{i}') for i in (1, 2)]; worn = {}; info = {}
    P._mats.clear()
    for name, make in (('harness', dress.harness), ('saddle', dress.saddle)): o, info[name] = make(S); worn[name] = P.join(o, name); say(name, tris(worn[name]))
    items = [dict(name=n, high=o, low=kitbake.low_copy(o, 7000, n + '_lod0'), rays=False, density=1, meta={}) for n, o in worn.items()]
    for it in items: it['rays'] = tris(it['high']) > 2.2 * tris(it['low'])
    for o in lods: o.hide_render = True
    kitbake.sheet_uvs(items); kitbake.bake(items, 1024, work, 'horse_tack'); say('tack baked'); mt = bpy.data.materials.new('tack'); tack = []
    for it in items: bpy.data.objects.remove(it['high']); kitbake.tidy(it['low'], mt); L1 = kitbake.low_copy(it['low'], 1600, it['name'] + '_lod1', uv=True); tack += [it['low'], L1]
    hairs = []
    for i, share in enumerate((1., .42, .16)): h = dress.hair(S, share); h.name = h.data.name = f'hair_lod{i}'; h.data.materials.append(bpy.data.materials.get('hair') or bpy.data.materials.new('hair')); hair_weights(h, B); hairs.append(h); say(h.name, tris(h))
    dress.hair_picture(f'{work}/horse_hair.png')
    for o in tack:
        weights_from(o, low)
        if o.name.startswith('harness'):  # the traces run straight from the hames to the carriage: the trunk carries them, not the skin under them
            idx = {n: o.vertex_groups[n].index for n in ('chest', 'back', 'loin')}; me = o.data
            for v in me.vertices:
                x, y, z = abs(v.co.x), v.co.y, v.co.z
                if x > .245 and -1.0 < y < .56 and abs(z - np.interp(y, [-.95, -.6, -.3, 0, .25, .52], [.965, 1.0, 1.03, 1.055, 1.075, 1.10])) < .028 and x > np.interp(y, [-.95, -.6, -.3, 0, .25, .52], [.34, .325, .318, .316, .30, .25]):
                    for g in list(v.groups): o.vertex_groups[g.group].remove([v.index])
                    k = float(np.interp(y, [-.4, .3], [0, 1])); o.vertex_groups['chest'].add([v.index], k, 'REPLACE'); o.vertex_groups['loin'].add([v.index], 1 - k, 'REPLACE')
    for o in tack + hairs: rigged(o, rig)
    mc = bpy.data.materials.new('coat')
    for o in lods:
        o.data.materials.clear(); o.data.materials.append(mc); o.hide_render = False
        for a in [a.name for a in o.data.attributes if a.name in ('points', 'own', 'pale', 'eye', 'hoof')]: o.data.attributes.remove(o.data.attributes[a])
    stats = animate(rig, B); say('animated', stats); rig.rotation_euler = (0, 0, math.pi)
    j = lambda p: [round(-p[0], 4), round(p[2], 4), round(p[1], 4)]  # body frame -> the game's (x his left, y up, z forward)
    pin = {}  # points the game hangs things on: bone and offset from the bone's rest head, in the game's axes
    for kit_, d in info.items():
        for k, q in d.items():
            for side, p in (q.items() if isinstance(q, dict) else [('', q)]): b = 'head' if k == 'bit' else 'back'; pin[f'{kit_}_{k}{"_" + side if side else ""}'] = dict(bone=b, at=j(Vector(p) - Vector(B[b][0])))
    json.dump(dict(clips=stats, tris={o.name: tris(o) for o in lods + tack + hairs}, pins=pin, bones={n: j(h) for n, (h, t, p) in B.items()}), open(f'{work}/horse.json', 'w'), indent=1)
    bpy.context.scene.render.fps = gaits_fps(); only(*(lods + tack + hairs + [rig])); bpy.ops.export_scene.gltf(filepath=f'{work}/horse.glb', use_selection=True, export_format='GLB', export_yup=True, export_image_format='NONE', export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=False, export_optimize_animation_size=False, export_attributes=False, export_tangents=False, export_skins=True, export_def_bones=False)
    bpy.ops.wm.save_as_mainfile(filepath=f'{work}/horse.blend'); say('done')


if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
