"""Build the football player body as .glb in headless Blender (bpy).

Run: <venv>/bin/python -I tools/football/build_player.py -- <spec.json>     (players.py writes the spec and runs this)

Adapted from world_builder tools/street/build_human.py (same author, same inputs): a MakeHuman base mesh (CC0, read as
data by mhlib.py) shaped by MakeHuman targets, on MakeHuman's standard rig (an MPFB rig file: the bone layout,
not motion data) with its weights, hands relaxed, arms reposed down from the A-pose. What differs here:
  - no garments: the whole body ships and the game's gear (src/gear.js, kits/gear/football/) is built over it;
  - eyes come from the base mesh's own eye helpers, with a front-facing UV so a shader can paint the iris;
  - LODs: `lods` adds decimated copies of the body skinned to the same rig (body_lod1, ...);
  - a morph set: `morphs` lists targets (MakeHuman's, or composites, optionally masked to some bones' skin) written as dense deltas in the final rest space,
    with each target's joint moves, to <out>.morphs.npz; players.py packs them sparse against the shipped vertices.
Motion is not built here: the clips are authored in kits/motions/football/motion/ and baked by tools/football/motions.mjs.
Inputs: MPFB2 data (github makehumancommunity/mpfb2, assets CC0) and a few CC0 community targets (players.py COMMUNITY).
"""
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from mathutils import Matrix, Vector, Quaternion
from mhlib import Human, load_target
from scipy.spatial import cKDTree

spec = json.load(open(sys.argv[sys.argv.index('--') + 1]))
OUT = spec['out']; os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
C = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # Y-up -> Blender Z-up
def tb(v): return v @ C.T

H = Human(spec['mpfb_data'], spec['targets'])

# ---------------- relaxed hands (world_builder): MakeHuman's rest hand is flat and spread; curl the fingers softly with
# the full-hand game_engine rig and bake it into the base mesh before the standard rig (one finger bone) is fitted.
HR = spec.get('relax_hands')
JH = np.broadcast_to(np.eye(3), (len(H.v), 3, 3))
if HR:
    from scipy.spatial.transform import Rotation as Rr
    gb, gw = H.rig('game_engine')
    V0 = H.v.copy(); acc = np.zeros_like(V0); wsum = np.zeros(len(V0)); accR = np.zeros((len(V0), 3, 3))
    for sd, sg in (('l', 1), ('r', -1)):
        idx_h, pin_h = gb[f'index_01_{sd}']['head'], gb[f'pinky_01_{sd}']['head']
        along = gb[f'middle_01_{sd}']['tail'] - gb[f'middle_01_{sd}']['head']; along /= np.linalg.norm(along)
        across = idx_h - pin_h; across -= (across @ along) * along; across /= np.linalg.norm(across)
        for fing, angs in HR.items():
            T = (np.eye(3), np.zeros(3))
            ad = spec.get('relax_spread', {}).get(fing, 0.0)
            if ad:
                pn = np.cross(along, across); pn /= np.linalg.norm(pn)
                h0 = gb[f'{fing}_01_{sd}']['head']; tip = gb[f'{fing}_03_{sd}']['tail']; mt = gb[f'middle_03_{sd}']['tail']
                if fing == 'thumb': mt = gb[f'index_02_{sd}']['head']
                best = min((1, -1), key=lambda z: np.linalg.norm(Rr.from_rotvec(np.radians(ad) * z * pn).as_matrix() @ (tip - h0) + h0 - mt))
                R0 = Rr.from_rotvec(np.radians(ad) * best * pn).as_matrix(); T = (R0, h0 - R0 @ h0)
            for k, a in enumerate(angs):
                b = gb[f'{fing}_0{k + 1}_{sd}']; h = T[0] @ b['head'] + T[1]
                axis = across if fing != 'thumb' else along
                R = Rr.from_rotvec(np.radians(a) * sg * spec.get('relax_sign', 1) * axis).as_matrix()
                T = (R @ T[0], R @ (T[1] - h) + h)
                vw = gw.get(f'{fing}_0{k + 1}_{sd}')
                if vw is None: continue
                w = np.zeros(len(V0)); w[vw[:, 0].astype(int)] = vw[:, 1]
                acc += w[:, None] * (V0 @ T[0].T + T[1]); wsum += w; accR += w[:, None, None] * T[0]
    H.v = acc + (1 - wsum)[:, None] * V0
    JH = accR + (1 - wsum)[:, None, None] * np.eye(3)
# MPFB's file name for MakeHuman's standard skeleton (CC0): a bone layout and skin weights, no motion data
RIG = 'cmu_mb'
bones, weights = H.rig(RIG)

def make_mesh(name, V, faces, fuv, uvs, vgroups, color=(0.8, 0.6, 0.5)):
    used = sorted({i for f in faces for i in f}); remap = {o: n for n, o in enumerate(used)}
    me = bpy.data.meshes.new(name)
    me.from_pydata(tb(V[used]).tolist(), [], [[remap[i] for i in f] for f in faces])
    uvl = me.uv_layers.new(name='UVMap'); li = 0
    for f, ft in zip(faces, fuv):
        for t in ft: uvl.data[li].uv = uvs[t] if t >= 0 else (0, 0); li += 1
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    m = bpy.data.materials.new(name + '_mat'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*color, 1)
    me.materials.append(m)
    for b, w in vgroups.items():
        vg = ob.vertex_groups.new(name=b)
        for o, n in remap.items():
            if w[o] > 1e-4: vg.add([n], float(w[o]), 'REPLACE')
    return ob

bw = {}
for b, vw in weights.items():
    a = np.zeros(len(H.v)); a[vw[:, 0].astype(int)] = vw[:, 1]; bw[b] = a
BODY_F = [k for k, g in enumerate(H.base.g) if g == 'body']
faces = [H.base.f[k] for k in BODY_F]; fuv = [H.base.ft[k] for k in BODY_F]
objs = [make_mesh('body', H.v, faces, fuv, H.base.vt, bw)]
# eyes: the base mesh's eye helpers, weighted like the skin nearest each eye's centre (the head), with a UV that looks
# straight ahead: (0.5, 0.5) is the pupil and 0.5 is the eye's radius, so a radial shader paints iris and pupil
if spec.get('eyes', True):
    EF = [k for k, g in enumerate(H.base.g) if g in ('helper-l-eye', 'helper-r-eye')]
    ev = sorted({i for k in EF for i in H.base.f[k]})
    uv = np.zeros((len(H.v), 2))
    for g in ('helper-l-eye', 'helper-r-eye'):
        ids = sorted({i for k, gg in enumerate(H.base.g) if gg == g for i in H.base.f[k]})
        P = H.v[ids]; c = P.mean(0); r = np.abs(P[:, :2] - c[:2]).max()
        uv[ids] = 0.5 + (P[:, :2] - c[:2]) / (2 * r)
    body_ids = np.array(sorted({i for f in faces for i in f}))
    _, near = cKDTree(H.v[body_ids]).query(H.v[ev], k=6)
    ew = {b: np.zeros(len(H.v)) for b in bw}
    for k, i in enumerate(ev):
        for b in bw: ew[b][i] = bw[b][body_ids[near[k]]].mean()
    vt = [tuple(uv[i]) for i in range(len(H.v))]
    eyes = make_mesh('eyes', H.v, [H.base.f[k] for k in EF], [list(H.base.f[k]) for k in EF], vt, ew, (0.9, 0.9, 0.9))
    objs.append(eyes)

# ---------------- armature
arm = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('rig', arm)
bpy.context.scene.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
order = []
def visit(n):
    order.append(n)
    for c, b in bones.items():
        if b['parent'] == n: visit(c)
visit('Hips')
for n in order:
    b = bones[n]; eb = arm.edit_bones.new(n)
    eb.head = Vector(tb(b['head'])); eb.tail = Vector(tb(b['tail']))
    if (eb.tail - eb.head).length < 1e-4: eb.tail = eb.head + Vector((0, 0, 0.02))
    eb.roll = b['roll']
    if b['parent']: eb.parent = arm.edit_bones[b['parent']]
bpy.ops.object.mode_set(mode='OBJECT')
for ob in objs:
    ob.parent = rig; md = ob.modifiers.new('arm', 'ARMATURE'); md.object = rig

# ghosts: every base vertex posed with the body, plus copies moved eps along each axis, to carry morph deltas through
# the rest-arm repose (JR) into the final rest space
GH_EPS = 0.01; ghosts = []
for k in range(4):
    V = H.v.copy()
    if k: V[:, k - 1] += GH_EPS
    me = bpy.data.meshes.new(f'_ghost{k}'); me.from_pydata(tb(V).tolist(), [], []); g = bpy.data.objects.new(f'_ghost{k}', me)
    bpy.context.scene.collection.objects.link(g)
    for b, vw in weights.items():
        vg = g.vertex_groups.new(name=b)
        for i, w in zip(vw[:, 0].astype(int), vw[:, 1]):
            if w > 1e-4: vg.add([int(i)], float(w), 'REPLACE')
    g.parent = rig; md = g.modifiers.new('arm', 'ARMATURE'); md.object = rig; ghosts.append(g); objs.append(g)

# relaxed rest pose (world_builder): arms down from MakeHuman's A-pose with volume-preserving skinning, baked as rest
RA = spec.get('rest_arms')
if RA is not None:
    bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE')
    def turn(pb, deg, sg):
        h = pb.head.copy()
        R = Matrix.Translation(h) @ Matrix.Rotation(math.radians(sg * deg), 4, 'Y') @ Matrix.Translation(-h)
        pb.matrix = R @ pb.matrix; bpy.context.view_layer.update()
    for side, sg in (('Left', 1), ('Right', -1)):
        turn(rig.pose.bones[side + 'Shoulder'], spec.get('rest_clav', 0.0), sg)
        ua = rig.pose.bones[side + 'Arm']; d = ua.tail - ua.head
        turn(ua, RA - math.degrees(math.atan2(-d.z, abs(d.x))), sg)
    bpy.ops.object.mode_set(mode='OBJECT')
    for ob in objs:
        ob.modifiers['arm'].use_deform_preserve_volume = True
        bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier='arm')
    bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.armature_apply(selected=False); bpy.ops.object.mode_set(mode='EDIT')
    for n in order:
        eb = arm.edit_bones[n]; bones[n]['head'] = np.array(eb.head) @ C; bones[n]['tail'] = np.array(eb.tail) @ C
    bpy.ops.object.mode_set(mode='OBJECT')
    for ob in objs:
        md = ob.modifiers.new('arm', 'ARMATURE'); md.object = rig
for g in ghosts: objs.remove(g)
GH = [np.array([v.co[:] for v in g.data.vertices]) for g in ghosts]
for g in ghosts: bpy.data.objects.remove(g, do_unlink=True)
GL = lambda B: np.c_[B[..., 0], B[..., 2], -B[..., 1]]  # Blender Z-up -> glTF Y-up
BASE_GL = GL(GH[0])
JR = np.stack([GL(GH[k + 1]) - BASE_GL for k in range(3)], axis=2) / GH_EPS
REST = {n: Matrix(arm.bones[n].matrix_local) for n in order}

# ---------------- morph set: dense deltas (metres, glTF space, final rest) per target, and each target's joint moves
MS = spec.get('morphs')
if MS:
    N = len(H.v); BODY_IDS = np.array(sorted({i for f in faces for i in f}))
    def tfile(name):
        for base in [os.path.join(spec['mpfb_data'], 'targets'), *MS.get('dirs', [])]:  # MPFB2's, then community targets
            for ext in ('.target.gz', '.target'):
                f = os.path.join(base, name + ext)
                if os.path.exists(f): return f
        raise FileNotFoundError(name)
    def synth(name, sy):
        # elf tips (world_builder build_human.py): each ear's upper rim drawn up and back by `move` (MakeHuman units),
        # more toward the top, over the vertices the `from` target moves
        out = np.zeros((N, 3))
        for sd in 'lr':
            ids = load_target(tfile(sy['from'].replace('{s}', sd)))[0]; P = H.v_mh[ids]; c = P.mean(0)
            h = np.clip((P[:, 1] - c[1]) / max(1e-6, P[:, 1].max() - c[1]), 0, 1) ** 2
            out[ids] += h[:, None] * np.array(sy['move'])
        return out
    def dense(name):
        if name in MS.get('synth', {}): return synth(name, MS['synth'][name])
        if name in MS.get('composite', {}):
            out = sum(w * dense(t) for w, t in MS['composite'][name])
            mask = MS.get('masks', {}).get(name)  # {bone: weight}: keep the delta only where those bones move the skin (a face-only blend)
            if mask: out = out * np.clip(sum(k * bw[b] for b, k in mask.items()), 0, 1)[:, None]
            return out
        i, d = load_target(tfile(name)); out = np.zeros((N, 3))
        if len(i): out[i] = d
        return out
    rigj = json.load(open(os.path.join(spec['mpfb_data'], 'rigs', 'standard', f'rig.{RIG}.json')))
    jtree = cKDTree(H.v[BODY_IDS]); jsets = {}
    for n, b in rigj.items():
        hs = b['head']; ids = sorted(H.groups[hs['cube_name']]) if hs['strategy'] == 'CUBE' else hs['vertex_indices']
        jsets[n] = (np.array(ids), BODY_IDS[jtree.query(H.v[ids].mean(0))[1]])
    out = {'names': [], 'deltas': [], 'joints': {}}
    for name in MS['targets']:
        Dm = dense(name) * 0.1
        D = np.einsum('nij,nj->ni', JR, np.einsum('nij,nj->ni', JH, Dm))
        out['names'].append(name); out['deltas'].append(D.astype(np.float32))
        jd = {}
        for n, (ids, near) in jsets.items():
            v = JR[near] @ (JH[near] @ Dm[ids].mean(0))
            if np.linalg.norm(v) > 5e-4: jd[n] = [round(float(x), 4) for x in v]
        out['joints'][name] = jd
    np.savez_compressed(OUT.replace('.glb', '.morphs.npz'), names=np.array(out['names']), deltas=np.stack(out['deltas']), base=BASE_GL.astype(np.float32), body=BODY_IDS)
    json.dump(out['joints'], open(OUT.replace('.glb', '.joints.json'), 'w'))
    print('morphs', len(out['names']))

# ---------------- LODs: decimated copies of the body on the same rig (collapse; the face keeps more of its faces)
for k, (ratio, face) in enumerate(spec.get('lods', []), 1):
    src = objs[0]; ob = src.copy(); ob.data = src.data.copy(); ob.name = f'body_lod{k}'; bpy.context.scene.collection.objects.link(ob)
    for md in list(ob.modifiers): ob.modifiers.remove(md)
    md = ob.modifiers.new('dec', 'DECIMATE'); md.ratio = ratio; md.use_collapse_triangulate = True
    head = ob.vertex_groups.get('Head')
    if head and face:
        md.vertex_group = 'Head'; md.vertex_group_factor = face; md.invert_vertex_group = True
    bpy.context.view_layer.objects.active = ob; bpy.ops.object.modifier_apply(modifier='dec')
    # renormalize weights after the collapse
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT'); bpy.ops.object.vertex_group_normalize_all(lock_active=False); bpy.ops.object.mode_set(mode='OBJECT')
    md = ob.modifiers.new('arm', 'ARMATURE'); md.object = rig
    print('lod', k, len(ob.data.polygons), 'faces')

meta = {'clips': {}, 'bones': order}

bpy.context.scene.render.fps = 30
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=False, export_skins=True, export_yup=True,
                          export_apply=False, export_morph=False, export_extras=True, export_materials='PLACEHOLDER')
meta['joints'] = {n: [round(float(x), 5) for x in (np.array(REST[n].translation) @ C)] for n in order}
json.dump(meta, open(OUT.replace('.glb', '.json'), 'w'), indent=1)
print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')
