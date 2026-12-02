"""Build the football player body (and, with `clips`, its motion set) as .glb in headless Blender (bpy).

Run: <venv>/bin/python -I tools/football/build_player.py -- <spec.json>     (players.py writes the specs and runs this)

Adapted from world_builder tools/street/build_human.py (same author, same inputs): a MakeHuman base mesh (CC0, read as
data by mhlib.py) shaped by MakeHuman targets, on MakeHuman's cmu_mb rig with its weights, hands relaxed, arms reposed
down from the A-pose, and CMU motion capture (bvh.py) retargeted with bone-frame alignment. What differs here:
  - no garments: the whole body ships and the game's gear (src/gear.js, kits/football/gear.js) is built over it;
  - eyes come from the base mesh's own eye helpers, with a front-facing UV so a shader can paint the iris;
  - LODs: `lods` adds decimated copies of the body skinned to the same rig (body_lod1, ...);
  - a morph set: `morphs` lists targets (MakeHuman's, or composites) written as dense deltas in the final rest space,
    with each target's joint moves, to <out>.morphs.npz; players.py packs them sparse against the shipped vertices;
  - clips: kind 'loop' (a loop found automatically, as world_builder), or 'once' (a fixed frame range, played once;
    feet grounded each frame unless `ground` is 'lowest' or 'first', no knee relaxing),
    with `root`: 'strip' (in place: the game moves the body) or 'keep' (the clip's own travel, for a dive or a fall).
Inputs: MPFB2 data (github makehumancommunity/mpfb2, assets CC0), CMU mocap BVH (github una-dinosauria/cmu-mocap).
"""
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from mathutils import Matrix, Vector, Quaternion
from mhlib import Human, load_target
from bvh import BVH, _rot
from scipy.spatial import cKDTree

spec = json.load(open(sys.argv[sys.argv.index('--') + 1]))
OUT = spec['out']; os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
C = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # Y-up -> Blender Z-up
def tb(v): return v @ C.T

H = Human(spec['mpfb_data'], spec['targets'])

# ---------------- relaxed hands (world_builder): MakeHuman's rest hand is flat and spread; curl the fingers softly with
# the full-hand game_engine rig and bake it into the base mesh before the cmu_mb rig (one finger bone) is fitted.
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
bones, weights = H.rig('cmu_mb')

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
if spec.get('eyes', True) and not spec.get('skeleton_only'):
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
        for ext in ('.target.gz', '.target'):
            f = os.path.join(spec['mpfb_data'], 'targets', name + ext)
            if os.path.exists(f): return f
        raise FileNotFoundError(name)
    def dense(name):
        if name in MS.get('composite', {}): return sum(w * dense(t) for w, t in MS['composite'][name])
        i, d = load_target(tfile(name)); out = np.zeros((N, 3))
        if len(i): out[i] = d
        return out
    rigj = json.load(open(os.path.join(spec['mpfb_data'], 'rigs', 'standard', 'rig.cmu_mb.json')))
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

# ---------------- retarget mocap (world_builder, plus one-shot clips)
CURL = {k: tuple(v) for k, v in spec.get('curl', {}).items()}
FOLLOW = spec.get('follow', {})
KNEE = spec.get('knee_relax', 0.0)
_sp = spec.get('splay', 0.0)
def _ry_b(deg):
    a = math.radians(deg); c, s_ = math.cos(a), math.sin(a); return np.array([[c, 0, s_], [0, 1., 0], [-s_, 0, c]])
SPLAY = {}
for side, sg in (('Left', 1), ('Right', -1)):
    for b in ('UpLeg', 'Leg', 'Foot', 'ToeBase'): SPLAY[side + b] = _ry_b(-sg * _sp)
BMAP = {'LeftHandFinger1': 'LeftHandIndex1', 'RightHandFinger1': 'RightHandIndex1'}
def minarc(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = float(a @ b)
    if c < -0.9999: return -np.eye(3)
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)
def frame(d):
    x = d / np.linalg.norm(d); r = np.array([0, 0, 1.]) if abs(x[2]) < 0.8 else np.array([0, 1., 0])
    y = r - (r @ x) * x; y /= np.linalg.norm(y); return np.stack([x, y, np.cross(x, y)], 1)
DAMP = spec.get('damp', {})
def slerp3(A, B, k):
    from scipy.spatial.transform import Rotation as Rr, Slerp
    return Slerp([0, 1], Rr.from_matrix(np.stack([A, B])))([k]).as_matrix()[0]
def child_of(n):
    for c, b in bones.items():
        if b['parent'] == n and b['head_key'] == bones[n]['tail_key']: return c
    return None
def local_rots(bv):
    D = bv.data; F = len(D); J = len(bv.names); L = np.zeros((F, J, 3, 3)); root = np.zeros((F, 3)); c = 0
    for j in range(J):
        R = np.broadcast_to(np.eye(3), (F, 3, 3)).copy()
        for ch in bv.channels[j]:
            v = D[:, c]; c += 1
            if ch.endswith('position'): root[:, 'XYZ'.index(ch[0])] = v
            else: R = R @ _rot(ch[0], v)
        L[:, j] = R
    return L, root
def fk(bv, L, root):
    F, J = L.shape[:2]; G = np.zeros_like(L); P = np.zeros((F, J, 3))
    for j in range(J):
        p = bv.parent[j]
        if p < 0: G[:, j] = L[:, j]; P[:, j] = root
        else: G[:, j] = G[:, p] @ L[:, j]; P[:, j] = P[:, p] + np.einsum('fij,j->fi', G[:, p], bv.offset[j])
    return G, P
def slerp_mats(A, B, w):
    from scipy.spatial.transform import Rotation as Rr, Slerp
    out = np.zeros_like(A)
    for k in range(len(A)):
        r = Rr.from_matrix(np.stack([A[k], B[k]])); out[k] = Slerp([0, 1], r)([w]).as_matrix()[0]
    return out
def yaw_of(R):
    f = R @ np.array([0, 0, 1.]); return math.atan2(f[0], f[2])
MOVING = ('walk', 'run')

def _ss(a, b, x):
    if b <= a: return 1.0 if x >= b else 0.0
    t = min(1.0, max(0.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def _env(at, t):
    """0..1: in over at[0]..at[1], held, out over at[2]..at[3] (two numbers: in and hold to the end)."""
    if len(at) == 2: return _ss(at[0], at[1], t)
    return _ss(at[0], at[1], t) * (1 - _ss(at[2], at[3], t))
def _leg_ik(fr, side, target):
    """Two-bone IK on a posed frame (dict bone -> (head, world rotation)): the foot joint to target, the knee in its plane."""
    U, K, Fo, T = side + 'UpLeg', side + 'Leg', side + 'Foot', side + 'ToeBase'
    restR = {k: np.array(REST[k].translation) for k in (U, K, Fo)}
    l1 = np.linalg.norm(restR[K] - restR[U]); l2 = np.linalg.norm(restR[Fo] - restR[K])
    Hh = fr[U][0]; Kp = fr[K][0]; Tg = np.array(target, float)
    d = min(np.linalg.norm(Tg - Hh), l1 + l2 - 1e-4); axis = (Tg - Hh) / max(1e-6, np.linalg.norm(Tg - Hh))
    pole = Kp - Hh; pole = pole - (pole @ axis) * axis
    if np.linalg.norm(pole) < 1e-6: pole = np.array([0, -1.0, 0]) - axis * axis[1] * -1
    pole /= max(1e-6, np.linalg.norm(pole))
    x = (l1 * l1 - l2 * l2 + d * d) / (2 * d); y = math.sqrt(max(0.0, l1 * l1 - x * x))
    Kn = Hh + axis * x + pole * y; Tn = Hh + axis * d
    r1 = minarc(Kp - Hh, Kn - Hh); r2 = minarc(r1 @ (fr[Fo][0] - Kp), Tn - Kn)
    keepF = fr[Fo][1]; toe_off = fr[T][0] - fr[Fo][0]
    fr[U] = (Hh, r1 @ fr[U][1]); fr[K] = (Kn, r2 @ r1 @ fr[K][1]); fr[Fo] = (Tn, keepF); fr[T] = (Tn + toe_off, fr[T][1])
def _subtree(n):
    """n and every bone under it, parents first (`order` lists parents first)."""
    kids = {n}
    for c in order:
        if bones[c]['parent'] in kids: kids.add(c)
    return [c for c in order if c in kids]
def _rotate_subtree(fr, bone, R):
    piv = fr[bone][0]
    for c in _subtree(bone):
        h, D = fr[c]; fr[c] = (piv + R @ (h - piv), R @ D)
def _axis_rot(axis, deg):
    a = np.array(axis, float); a /= np.linalg.norm(a); th = math.radians(deg)
    K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + math.sin(th) * K + (1 - math.cos(th)) * K @ K
FWD, UP, LEFT = np.array([0, -1.0, 0]), np.array([0, 0, 1.0]), np.array([1.0, 0, 0])
def _apply_layer(frames, L, fps):
    kind = L['kind']
    for f, fr in enumerate(frames):
        t = f / fps
        feet = {s: fr[s + 'Foot'][0].copy() for s in ('Left', 'Right')}
        if kind == 'step':
            s = L['foot']; t0, t1 = L['at']; k = _ss(t0, t1, t)
            h0, h1, hf, hd = L.get('hips', [t0, t1, 0.0, 0.0]); kh = _ss(h0, h1, t)
            shift = FWD * hf * kh - UP * hd * kh
            for n in fr: fr[n] = (fr[n][0] + shift, fr[n][1])
            lift = L.get('lift', 0.06) * math.sin(math.pi * k) if 0 < k < 1 else 0.0
            tgt = {x: feet[x] for x in feet}
            tgt[s] = feet[s] + FWD * L.get('forward', 0.3) * k + LEFT * (1 if s == 'Left' else -1) * L.get('out', 0.0) * k + UP * lift
            for x in ('Left', 'Right'): _leg_ik(fr, x, tgt[x])
        elif kind == 'lower':
            k = _env(L['at'], t)
            shift = -UP * L.get('down', 0.0) * k + FWD * L.get('forward', 0.0) * k
            for n in fr: fr[n] = (fr[n][0] + shift, fr[n][1])
            sp = L.get('spread', 0.0) * k
            for x in ('Left', 'Right'): _leg_ik(fr, x, feet[x] + LEFT * (1 if x == 'Left' else -1) * sp)
        elif kind in ('lean', 'twist', 'bend'):
            k = _env(L['at'], t)
            if k <= 0: continue
            axis = {'lean': LEFT, 'twist': UP}.get(kind, L.get('axis'))  # lean: +deg pitches the trunk forward; twist: +deg turns it to the left
            _rotate_subtree(fr, L.get('bone', 'LowerBack'), _axis_rot(axis, L['deg'] * k))
            if L.get('plant', kind == 'lean') and L.get('bone', 'LowerBack') == 'Hips':
                for x in ('Left', 'Right'): _leg_ik(fr, x, feet[x])

def prepare(clip):
    """-> bv, local rotations, root (in place or kept), fps, ground speed (m/s in BVH units/s), (a, b) source frames."""
    bv = BVH(os.path.join(spec['mocap'], clip['file']))
    L, root = local_rots(bv)
    fps_in = 1 / bv.dt; step = max(1, round(fps_in / 30)); fps = fps_in / step
    s0, s1 = clip.get('range', [0, len(L)])
    if clip.get('kind') == 'once':
        Ls = L[s0:s1:step].copy(); rs = root[s0:s1:step].copy(); n = len(Ls)
        fwd = clip.get('facing')  # the direction the clip should face: 'start' (the hips' yaw on frame 0) or 'travel'
        trend = rs[-1] - rs[0]; trend[1] = 0
        yaw = math.atan2(trend[0], trend[2]) if fwd == 'travel' and np.linalg.norm(trend) > 1 else yaw_of(Ls[0, 0])
        yaw += math.radians(clip.get('turn', 0.0))
        Ry = _rot('Y', np.array([-math.degrees(yaw)]))[0]
        Ls[:, 0] = Ry @ Ls[:, 0]; rs = rs @ Ry.T
        out = rs - rs[0]; out[:, 1] = rs[:, 1]
        if clip.get('root', 'strip') == 'strip': out[:, [0, 2]] = 0
        return bv, Ls, out, fps, 0.0, (s0, s1)
    L = L[s0:s1:step]; root = root[s0:s1:step]; F = len(L)
    feat = np.concatenate([L[:, 1:].reshape(F, -1), np.gradient(L[:, 1:].reshape(F, -1), axis=0) * 0.5], 1)
    lo, hi = [int(x * fps) for x in clip.get('period', [0.9, 1.4])]
    K = int(clip.get('blend', 0.25) * fps)
    best = None
    legL = abs((bv.offset[bv.idx['LeftUpLeg']] + bv.offset[bv.idx['LeftLeg']] + bv.offset[bv.idx['LeftFoot']])[1])
    walking = clip.get('kind') in MOVING
    for a in range(K, F - lo):
        for b in range(a + lo, min(F, a + hi + 1)):
            if walking:
                dv = root[b, [0, 2]] - root[a, [0, 2]]; dist = np.linalg.norm(dv)
                if dist < clip.get('min_pace', 0.45) * legL * (b - a) / fps: continue
                mid = root[(a + b) // 2, [0, 2]] - root[a, [0, 2]]
                if abs((dv[0] * mid[1] - dv[1] * mid[0]) / dist) > clip.get('straight', 0.06) * legL: continue
            d = np.linalg.norm(feat[a] - feat[b]) + 0.02 * abs(root[a, 1] - root[b, 1])
            if best is None or d < best[0]: best = (d, a, b)
    _, a, b = best
    seg = slice(a, b + 1); Ls = L[seg].copy(); rs = root[seg].copy(); n = len(Ls)
    for i in range(K):
        w = (i + 1) / K; t = n - K + i; src = a - K + i + 1
        Ls[t] = slerp_mats(Ls[t], L[src], w)
        rs[t, 1] = rs[t, 1] * (1 - w) + root[src, 1] * w
    trend = rs[-1] - rs[0]; trend[1] = 0
    dist = np.linalg.norm(trend)
    moving = clip.get('kind') in MOVING
    yaw = math.atan2(trend[0], trend[2]) if moving and dist > 1 else yaw_of(Ls[0, 0])
    yaw += math.radians(clip.get('turn', 0.0))  # a backpedal travels backward, a shuffle sideways: face the body, not the path
    Ry = _rot('Y', np.array([-math.degrees(yaw)]))[0]
    Ls[:, 0] = Ry @ Ls[:, 0]
    rs = rs @ Ry.T
    lin = np.linspace(0, 1, n)[:, None] * (rs[-1] - rs[0]) if moving else (rs[-1] - rs[0]) * 0
    rs_in = rs - rs[0] - lin; rs_in[:, 1] = rs[:, 1]
    if not moving: rs_in[:, [0, 2]] -= rs_in[:, [0, 2]].mean(0)
    return bv, Ls[:-1], rs_in[:-1], fps, (dist if moving else 0.0) / ((n - 1) / fps), (a, b)

def apply_action(name, bv, Ls, rs, lock_speed=0.0, clip=None, lock_dir=None):
    clip = clip or {}
    run = clip.get('kind') == 'run'
    G, P = fk(bv, Ls, rs)
    hip_bvh = bv.offset[bv.idx['LeftUpLeg']] + bv.offset[bv.idx['LeftLeg']] + bv.offset[bv.idx['LeftFoot']]
    hip_tgt = bones['LeftUpLeg']['head'][1] - bones['LeftFoot']['head'][1]
    scale = hip_tgt / abs(hip_bvh[1])
    A = {}
    for n in order:
        src = FOLLOW.get(n, n)
        j = bv.idx.get(BMAP.get(src, src))
        if j is None: continue
        c = child_of(src); dt = bones[n]['tail'] - bones[n]['head']
        ds = bv.rest_dir(j, BMAP.get(c, c) if c else None)
        A[n] = frame(ds) @ frame(dt).T if ds is not None and np.linalg.norm(dt) > 1e-6 else np.eye(3)
    rig.animation_data_create()
    act = bpy.data.actions.new(name); rig.animation_data.action = act
    pbs = rig.pose.bones
    for pb in pbs: pb.rotation_mode = 'QUATERNION'
    F = len(Ls); frames = []
    for f in range(F):
        pose = {}
        for n in order:
            src = FOLLOW.get(n, n); j = bv.idx.get(BMAP.get(src, src)); par = bones[n]['parent']
            Dl = (G[f, j] @ A[n]) if j is not None else None
            if Dl is None: Db = pose[par][1] if par else np.eye(3)
            else: Db = C @ Dl @ C.T
            if n in DAMP and par: Db = slerp3(pose[par][1], Db, DAMP[n])
            if n in SPLAY: Db = SPLAY[n] @ Db
            if n in ('LeftLeg', 'RightLeg') and clip.get('knee_relax', KNEE if clip.get('kind') != 'once' else 0.0):
                Pd = pose[par][1]; Rrel = Pd.T @ Db
                th = math.degrees(math.acos(max(-1, min(1, (np.trace(Rrel) - 1) / 2))))
                if th > 1e-3:
                    kr = clip.get('knee_relax', KNEE if clip.get('kind') != 'once' else 0.0)
                    new = max(0.0, th - kr * min(1.0, th / 20.0)); Db = slerp3(Pd, Db, new / th)
            if not par: head = tb(P[f, bv.idx['Hips']] * scale)
            else:
                ph, pD = pose[par]
                head = ph + pD @ (np.array(REST[n].translation) - np.array(REST[par].translation))
            pose[n] = (head, Db)
        frames.append(pose)
    toe = lambda n: np.array(REST[n].translation)[2]
    rest = {k: toe(k) for k in ('LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot')}
    if clip.get('kind') == 'once':
        # one-shots: ground once, by the clip's first frame (a dive leaves the ground, a fall lies on it: no per-frame lift)
        g = clip.get('ground', 'each')
        if g == 'each':  # every frame the lowest foot point stands on the ground (a crouch, a cut), smoothed
            ls = np.array([max(rest[k] - fr[k][0][2] for k in rest) for fr in frames])
            ls = np.convolve(np.concatenate([ls[:2][::-1], ls, ls[-2:][::-1]]), np.ones(5) / 5, 'valid')
        elif g == 'first':
            ls = np.full(len(frames), max(rest[k] - frames[0][k][0][2] for k in rest))
        else:  # 'lowest' ('any': per frame): the lowest point over the whole clip touches the ground (a jump leaves it, a fall lies on it);
            # lying down, the trunk, head or hands touch first (a joint sits about `flesh` inside the skin), not the feet
            flesh = clip.get('flesh', 0.09)
            low = lambda fr: max(max(rest[k] - fr[k][0][2] for k in rest), max(flesh - fr[n][0][2] for n in fr if n not in rest))
            ls = np.full(len(frames), max(low(fr) for fr in frames))
            if g == 'any':  # every frame on the ground by its lowest point (a capture whose floor drops, as a fall onto a mat)
                ls = np.array([low(fr) for fr in frames]); ls = np.convolve(np.concatenate([ls[:3][::-1], ls, ls[-3:][::-1]]), np.ones(7) / 7, 'valid')
        for fr, l in zip(frames, ls):
            for n in fr: fr[n] = (fr[n][0] + np.array([0, 0, l]), fr[n][1])
    else:
        lifts = np.array([max(rest[k] - fr[k][0][2] for k in rest) for fr in frames])
        if run:
            down = lifts > lifts.max() - clip.get('flight', 0.04)
            n_ = len(lifts); ii = np.flatnonzero(down)
            xs = np.concatenate([ii - n_, ii, ii + n_]); ys = np.tile(lifts[ii], 3)
            lifts = np.interp(np.arange(n_), xs, ys)
        lifts = np.convolve(np.concatenate([lifts[-2:], lifts, lifts[:2]]), np.ones(5) / 5, 'valid')
        for fr, l in zip(frames, lifts):
            for n in fr: fr[n] = (fr[n][0] + np.array([0, 0, l]), fr[n][1])
    # pose layers on a one-shot (`layers`, applied in order): what a stand-in clip lacks, keyed in seconds of the clip.
    #   step:  { foot, at: [t0, t1], forward, out, lift, hips: [t0, t1, forward, down] } a stride (the QB's step into a
    #          throw): the foot travels forward and lands, the hips follow, the other foot stays planted (leg IK)
    #   lower: { at: [t0, t1, t2, t3], down, forward, spread } sink the hips (a stance's or a block's base): legs bend
    #          by IK, feet stay put; ramps in over t0..t1, holds, out over t2..t3
    #   lean:  { at: [t0, t1, t2, t3], deg, bone } pitch the trunk forward about the hips (head over the knees)
    #   twist: { at: [...], deg, bone } yaw a bone (shoulders closed to the target before a throw)
    #   bend:  { at: [...], bone, axis: [x, y, z] (Blender space), deg } any extra rotation of one bone and its children
    for L_ in clip.get('layers', []):
        _apply_layer(frames, L_, 30.0)
    # foot locking (world_builder): a planted foot moves at exactly the clip's ground speed, along its travel direction
    if lock_speed and lock_speed > 0:
        back = lock_dir if lock_dir is not None else np.array([0, 1.0, 0])
        restR = {k: np.array(REST[k].translation) for k in REST}
        for side in ('Left', 'Right'):
            U, K, Fo, T = side + 'UpLeg', side + 'Leg', side + 'Foot', side + 'ToeBase'
            l1 = np.linalg.norm(restR[K] - restR[U]); l2 = np.linalg.norm(restR[Fo] - restR[K])
            Ap = np.array([fr[Fo][0] for fr in frames]); h = Ap[:, 2]
            floor = h.min(); contact = h < floor + min(clip.get('contact', 0.06), max(0.025, 0.25 * (h.max() - floor)))
            ramp_n = clip.get('lock_ramp', 3.0)
            n = len(frames); target = Ap.copy()
            idx = list(range(n)) * 2; runs = []; i = 0
            while i < 2 * n:
                if contact[idx[i]]:
                    j = i
                    while j < 2 * n and contact[idx[j]]: j += 1
                    runs.append((i, j)); i = j
                else: i += 1
            done = set()
            for a, b in runs:
                if (b - a) >= 2 * n - 1: continue
                anchor = Ap[idx[a]].copy(); mid = (a + b) / 2
                for t in range(a, b):
                    f = idx[t]
                    if f in done: continue
                    tgt = anchor + back * (t - a) / 30.0 * lock_speed
                    tgt = tgt + back * ((Ap[idx[int(mid)]] - anchor) @ back - (int(mid) - a) / 30.0 * lock_speed)
                    tgt[2] = Ap[f][2]
                    ramp = min(1.0, (t - a + 1) / ramp_n, (b - t) / ramp_n)
                    target[f] = Ap[f] + (tgt - Ap[f]) * ramp; done.add(f)
            for f, fr in enumerate(frames):
                if np.allclose(target[f], Ap[f]): continue
                Hh = fr[U][0]; Kp = fr[K][0]; Tg = target[f]
                d = np.linalg.norm(Tg - Hh); d = min(d, l1 + l2 - 1e-4)
                axis = (Tg - Hh) / max(1e-6, np.linalg.norm(Tg - Hh))
                pole = Kp - Hh; pole = pole - (pole @ axis) * axis; pole /= max(1e-6, np.linalg.norm(pole))
                x = (l1 * l1 - l2 * l2 + d * d) / (2 * d); y = math.sqrt(max(0.0, l1 * l1 - x * x))
                Kn = Hh + axis * x + pole * y; Tn = Hh + axis * d
                r1 = minarc(Kp - Hh, Kn - Hh); r2 = minarc(fr[Fo][0] - Kp, Tn - Kn)
                fr[U] = (Hh, r1 @ fr[U][1]); fr[K] = (Kn, r2 @ fr[K][1])
                toe_off = fr[T][0] - fr[Fo][0]
                fr[Fo] = (Tn, fr[Fo][1]); fr[T] = (Tn + toe_off, fr[T][1])
    KP = clip.get('knee_plane', spec.get('knee_plane', 0.0)) if clip.get('kind') in MOVING and not clip.get('turn') else 0.0
    if KP:
        fdir = np.array([0, -1.0, 0]); lim = math.radians(clip.get('knee_plane_max', spec.get('knee_plane_max', 30.0)))
        for side in ('Left', 'Right'):
            U, K, Fo = side + 'UpLeg', side + 'Leg', side + 'Foot'
            for fr in frames:
                Hh = fr[U][0]; Kp = fr[K][0]; Ap_ = fr[Fo][0]
                ax = Ap_ - Hh; L_ = np.linalg.norm(ax)
                if L_ < 1e-6: continue
                ax = ax / L_
                fp = fdir - (fdir @ ax) * ax; kp = (Kp - Hh) - ((Kp - Hh) @ ax) * ax
                if np.linalg.norm(fp) < 1e-6 or np.linalg.norm(kp) < 0.005: continue
                fp /= np.linalg.norm(fp); kpn = kp / np.linalg.norm(kp)
                th = max(-lim, min(lim, math.atan2(np.cross(kpn, fp) @ ax, kpn @ fp))) * KP
                c_, s_ = math.cos(th), math.sin(th); Kx = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]])
                Rk = np.eye(3) + s_ * Kx + (1 - c_) * Kx @ Kx
                fr[U] = (Hh, Rk @ fr[U][1]); fr[K] = (Hh + Rk @ (Kp - Hh), Rk @ fr[K][1])
    meas = float(lock_speed) if lock_speed else 0.0
    def mat4(R, t): return Matrix(np.block([[R, t[:, None]], [np.zeros((1, 3)), np.ones((1, 1))]]).tolist())
    for f, pose in enumerate(frames):
        for n in order:
            head, Db = pose[n]
            M = mat4(Db @ np.array(REST[n].to_3x3()), head)
            par = bones[n]['parent']
            if par:
                ph, pD = pose[par]
                basis = (mat4(pD @ np.array(REST[par].to_3x3()), ph) @ REST[par].inverted() @ REST[n]).inverted() @ M
            else:
                basis = REST[n].inverted() @ M
            pb = pbs[n]
            loc, rot, _ = basis.decompose()
            if n in CURL: rot = rot @ Quaternion(Vector(CURL[n][0]), math.radians(CURL[n][1]))
            pb.rotation_quaternion = rot
            pb.keyframe_insert('rotation_quaternion', frame=f)
            if not par:
                pb.location = loc; pb.keyframe_insert('location', frame=f)
    # root travel over the clip (glTF space, metres): what a 'keep' clip moves the body by
    h0, h1 = frames[0]['Hips'][0], frames[-1]['Hips'][0]
    travel = [float(h1[0] - h0[0]), float(h1[2] - h0[2]), float(-(h1[1] - h0[1]))]
    return act, scale, meas, travel

meta = {'clips': {}, 'bones': order}
for cname, clip in spec.get('clips', {}).items():
    bv, Ls, rs, fps, speed, ab = prepare(clip)
    hip_bvh = bv.offset[bv.idx['LeftUpLeg']] + bv.offset[bv.idx['LeftLeg']] + bv.offset[bv.idx['LeftFoot']]
    sc0 = (bones['LeftUpLeg']['head'][1] - bones['LeftFoot']['head'][1]) / abs(hip_bvh[1])
    moving = clip.get('kind') in MOVING
    t = math.radians(clip.get('turn', 0.0))
    lock_dir = np.array([math.sin(t), math.cos(t), 0.0])  # planted feet travel opposite the path (Blender space)
    act, scale, meas, travel = apply_action(cname, bv, Ls, rs, speed * sc0 if moving else 0.0, clip, lock_dir)
    act.use_fake_user = True
    tr = rig.animation_data.nla_tracks.new(); tr.name = cname; tr.strips.new(cname, 0, act)
    rig.animation_data.action = None
    meta['clips'][cname] = dict(frames=len(Ls), fps=fps, speed=meas if moving else 0.0, loop=clip.get('kind') != 'once', src=clip['file'],
                                range=list(map(int, ab)), travel=travel if clip.get('root') == 'keep' else [0, 0, 0], turn=clip.get('turn', 0.0))
    print('clip', cname, len(Ls), 'frames', round(meas, 3), 'm/s', 'travel', [round(x, 2) for x in travel])

bpy.context.scene.render.fps = 30
if spec.get('skeleton_only'):  # a motion set: the rig and its clips, one tiny mesh so the exporter keeps a skin
    for ob in objs[1:]: bpy.data.objects.remove(ob, do_unlink=True)
    me = objs[0].data; keep = {0}
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces][1:], context='FACES'); bm.to_mesh(me); bm.free()
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animation_mode='NLA_TRACKS' if spec.get('clips') else 'ACTIONS',
                          export_animations=bool(spec.get('clips')), export_force_sampling=True, export_skins=True, export_yup=True,
                          export_apply=False, export_morph=False, export_extras=True, export_materials='PLACEHOLDER')
meta['joints'] = {n: [round(float(x), 5) for x in (np.array(REST[n].translation) @ C)] for n in order}
json.dump(meta, open(OUT.replace('.glb', '.json'), 'w'), indent=1)
print('wrote', OUT, os.path.getsize(OUT) // 1024, 'KB')
