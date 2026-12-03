"""Motion capture for the football set: CMU takes retargeted onto the player rig, cleaned up and staged for the bake.

  python3 tools/football/players.py fetch-motions   # the CMU takes CLIPS names, into $FOOTBALL_WORK/cmu
  python3 tools/football/players.py motions [clip..] # retarget them -> tools/football/capture/clips.json + clips.bin
                                                    # (or: python3 tools/football/capture.py <dir of NNN/NN_NN.bvh> [clip..])
  node tools/football/motions.mjs                   # bake the whole set (captured + authored) -> motions.gltf/.bin/.json

Source: the CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu; "The motion capture data may be copied,
modified, or redistributed without permission"), as BVH from github.com/una-dinosauria/cmu-mocap (commit 09a07f5).
The player rig is MakeHuman's `cmu_mb` skeleton, which names its bones as CMU's BVH does, so the retarget maps bone for
bone: each rig bone takes its source bone's world rotation (relative to the T-pose), turned so the bone's rest direction
follows the source bone's (frames built the same way for both, so twist carries over). The rig is read from the shipped
kits/football/assets/players/body.gltf, so the clips always match it; this needs numpy and scipy, not Blender.

Then, per clip (the CLIPS table): a time range, mirrored or not (a right cut from a left one), facing turned so the body
faces +z (plus `turn`: a backpedal travels backward), and:
  - loops ('loop'): one or more whole gait cycles, left foot strike to left foot strike (so every locomotion clip is in
    phase for blending), the end cross-faded into the start, the travel taken out (the game moves the body) and measured
    as the clip's ground speed, planted feet locked to move back at exactly that speed (two-bone IK), feet on the turf;
  - one-shots ('once'): travel and turning taken out smoothly (the game moves and turns the root; `keep_yaw` keeps a
    spin's own turn), planted feet held where they were planted, and grounded: by the feet, or by the lowest body part
    (lying down) with the same body radii as src/motion_author.js.
Output: rotations as int16 quaternions per rig bone and the Hips position (m) per frame, at about 30 fps.
"""
import json, math, os, sys
import numpy as np
from scipy.spatial.transform import Rotation as Rot, Slerp
from scipy.ndimage import gaussian_filter1d

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
from bvh import BVH, _rot  # noqa: E402

BODY = os.path.join(REPO, 'kits', 'football', 'assets', 'players', 'body.gltf')
STAGE = os.path.join(HERE, 'capture')
CMU_REV = '09a07f54f3bbb58797325f009282d0b2048a2871'    # github.com/una-dinosauria/cmu-mocap (CMU mocap as BVH)
FPS = 30.0
# Takes captured at 60 fps whose BVH says 120 (their walks would step at twice a walking cadence): real frame time.
TAKE_FPS = {'141': 60.0, '143': 60.0}

# Body radius at each joint (m), as src/motion_author.js AUTHOR.radius: grounding a lying body rests its surface on the turf.
RADIUS = {'Hips': 0.13, 'LowerBack': 0.13, 'Spine': 0.13, 'Spine1': 0.12, 'Neck': 0.07, 'Neck1': 0.07, 'Head': 0.13, 'LeftShoulder': 0.08, 'RightShoulder': 0.08,
          'LeftArm': 0.07, 'RightArm': 0.07, 'LeftForeArm': 0.05, 'RightForeArm': 0.05, 'LeftHand': 0.035, 'RightHand': 0.035, 'LeftUpLeg': 0.1, 'RightUpLeg': 0.1,
          'LeftLeg': 0.07, 'RightLeg': 0.07, 'LeftFoot': 0.06, 'RightFoot': 0.06, 'LeftToeBase': 0.03, 'RightToeBase': 0.03}

# CMU takes, by clip name. file: subject/trial; t: [start, end] seconds into the take (frame 0, the T-pose, excluded);
# kind: 'loop' | 'once'; mirror: left and right swapped; turn: degrees the body faces away from its travel (a loop) or
# from its first frame's facing (a one-shot); cycles: whole gait cycles in a loop; ground: 'feet' (the lowest foot point
# on the turf each frame) | 'body' (the lowest body surface, for lying and diving) | 'start' (one offset, by the first
# frame's feet); keep_yaw: keep the clip's own turning; smooth: travel smoothing (s) for one-shots; rate: playback speed;
# root_travel: a one-shot's travel (taken out) recorded per frame as info.travel, for the game to move the root by.
# Picked by measuring the takes (hip speed and heading, foot contacts, head height), not by their names alone.
CLIPS = {
    # locomotion: one gait cycle each, phase 0 at the left foot strike, speeds measured on the take (player scale)
    'walk': {'file': '35_01', 't': [0.4, 2.9], 'kind': 'loop'},
    'jog': {'file': '35_18', 't': [0.0, 1.4], 'kind': 'loop'},
    'run': {'file': '127_07', 't': [0.3, 1.25], 'kind': 'loop'},
    # a basketball defender's slide: low, quick, the feet never cross (78_30 slides both ways; the right is the left mirrored)
    # (the take's trail foot drags in as it lands: vmax lets the lock hold it from the touch, so it doesn't skate in the game)
    'shuffle_left': {'file': '78_30', 't': [1.45, 2.25], 'kind': 'loop', 'vmax': 2.5},
    'shuffle_right': {'file': '78_30', 't': [1.45, 2.25], 'kind': 'loop', 'mirror': True, 'vmax': 2.5},
    # the carrier's moves at a run (the game moves and turns the body; the clip keeps the plant, lean and push)
    'cut': {'file': '127_11', 't': [0.45, 1.3], 'kind': 'once'},              # run, plant the right foot, cut ~50 degrees left
    'juke': {'file': '127_13', 't': [0.2, 1.25], 'kind': 'once'},             # run, jump-step left, run on
    # to the ground and up again
    'fall': {'file': '90_18', 't': [0.6, 1.75], 'kind': 'once', 'face': 'start', 'ground': 'body', 'lock': False},   # legs taken out, down on the back
    'getup': {'file': '140_01', 't': [1.0, 4.4], 'kind': 'once', 'face': 'lying', 'ground': 'body'},                    # from face down
    # contact: a broken tackle's stumble (its travel kept as root motion: the game moves the root along `travel`, so the
    # feet plant instead of skating)
    'stumble': {'file': '104_13', 't': [0.9, 2.3], 'kind': 'once', 'root_travel': True, 'face': 'start', 'mirror': True, 'vmax': 1.3},
    'getup_back': {'file': '140_08', 't': [1.2, 5.6], 'kind': 'once', 'face': 'lying', 'back': True, 'ground': 'body'},               # from the back
}


# ---------------------------------------------------------------- rig (from the shipped body.gltf)

def q2m(q): return Rot.from_quat(q).as_matrix()


def load_rig(path=BODY):
    g = json.load(open(path))
    joints = g['skins'][0]['joints']; nodes = g['nodes']
    names = [nodes[j]['name'] for j in joints]; idx = {n: k for k, n in enumerate(names)}
    parent = [-1] * len(names)
    for k, j in enumerate(joints):
        for c in nodes[j].get('children', []):
            if c in joints: parent[idx[nodes[c]['name']]] = k
    t = np.array([nodes[j].get('translation', [0, 0, 0]) for j in joints], float)
    q = np.array([nodes[j].get('rotation', [0, 0, 0, 1]) for j in joints], float)
    order = []
    def visit(k):
        order.append(k)
        for c in [c for c in range(len(names)) if parent[c] == k]: visit(c)
    for r in [k for k in range(len(names)) if parent[k] < 0]: visit(r)
    R = np.zeros((len(names), 3, 3)); P = np.zeros((len(names), 3))
    for k in order:
        L = q2m(q[k])
        if parent[k] < 0: R[k] = L; P[k] = t[k]
        else: R[k] = R[parent[k]] @ L; P[k] = P[parent[k]] + R[parent[k]] @ t[k]
    return {'names': names, 'idx': idx, 'parent': parent, 't': t, 'q': q, 'order': order, 'R': R, 'P': P}


def fk_rig(rig, W, hips):
    """World positions (F, J, 3) of every rig joint from world rotations W (F, J, 3, 3) and the Hips position (F, 3)."""
    F = len(W); P = np.zeros((F, len(rig['names']), 3))
    for k in rig['order']:
        p = rig['parent'][k]
        P[:, k] = hips if p < 0 else P[:, p] + np.einsum('fij,j->fi', W[:, p], rig['t'][k])
    return P


def local_quats(rig, W):
    """Local rotations (F, J, 4: x, y, z, w) from world rotations."""
    F, J = W.shape[:2]; Q = np.zeros((F, J, 4))
    for k in range(J):
        p = rig['parent'][k]
        L = W[:, k] if p < 0 else np.einsum('fji,fjk->fik', W[:, p], W[:, k])
        Q[:, k] = Rot.from_matrix(L).as_quat()
    # one hemisphere per track, continuous in time
    for k in range(J):
        for f in range(1, F):
            if Q[f, k] @ Q[f - 1, k] < 0: Q[f, k] = -Q[f, k]
    return Q


# ---------------------------------------------------------------- source (BVH)

SWAP = lambda n: n.replace('Left', '#').replace('Right', 'Left').replace('#', 'Right') if ('Left' in n or 'Right' in n) else \
    ({'LHipJoint': 'RHipJoint', 'RHipJoint': 'LHipJoint', 'LThumb': 'RThumb', 'RThumb': 'LThumb'}.get(n, n))
MIR = np.diag([-1.0, 1.0, 1.0])


def source(path, t0, t1, mirror=False, fps=FPS, n=None):
    """The take's local rotations and root at `fps` over [t0, t1] (s after the T-pose frame): (bv, L (F, J, 3, 3), root (F, 3), times)."""
    bv = BVH(path)
    D = bv.data[1:]; F0 = len(D); J = len(bv.names)
    L = np.zeros((F0, J, 3, 3)); root = np.zeros((F0, 3)); c = 0
    for j in range(J):
        R = np.broadcast_to(np.eye(3), (F0, 3, 3)).copy()
        for ch in bv.channels[j]:
            v = D[:, c]; c += 1
            if ch.endswith('position'): root[:, 'XYZ'.index(ch[0])] = v
            else: R = R @ _rot(ch[0], v)
        L[:, j] = R
    if mirror:  # reflect x: every rotation conjugated by the mirror, left and right swapped
        L = MIR @ L @ MIR; root = root @ MIR
        perm = [bv.idx[SWAP(n)] for n in bv.names]; L = L[:, perm]
    src_dt = 1.0 / TAKE_FPS.get(os.path.basename(path).split('_')[0], 1.0 / bv.dt)
    n = n or max(2, int(round((t1 - t0) * fps)) + 1)
    times = np.linspace(t0, t1, n)
    fi = np.clip(times / src_dt, 0, F0 - 1)
    out = np.zeros((n, J, 3, 3))
    for j in range(J):
        s = Slerp(np.arange(F0), Rot.from_matrix(L[:, j])); out[:, j] = s(fi).as_matrix()
    rt = np.stack([np.interp(fi, np.arange(F0), root[:, k]) for k in range(3)], 1)
    return bv, out, rt, times


def fk_src(bv, L, root):
    F, J = L.shape[:2]; G = np.zeros_like(L); P = np.zeros((F, J, 3))
    for j in range(J):
        p = bv.parent[j]
        if p < 0: G[:, j] = L[:, j]; P[:, j] = root
        else: G[:, j] = G[:, p] @ L[:, j]; P[:, j] = P[:, p] + np.einsum('fij,j->fi', G[:, p], bv.offset[j])
    return G, P


# ---------------------------------------------------------------- retarget

# rig bone -> the source bone whose rotation it takes; bones not listed follow their parent (keep their rest shape)
SOURCE = {n: n for n in ['Hips', 'LowerBack', 'Spine', 'Spine1', 'Neck', 'Neck1', 'Head'] + [s + b for s in ('Left', 'Right') for b in
          ('UpLeg', 'Leg', 'Foot', 'ToeBase', 'Shoulder', 'Arm', 'ForeArm')]}
# the source child that sets each source bone's direction
SRC_CHILD = {'Hips': 'LowerBack', 'LowerBack': 'Spine', 'Spine': 'Spine1', 'Spine1': 'Neck', 'Neck': 'Neck1', 'Neck1': 'Head'}
for _s in ('Left', 'Right'):
    SRC_CHILD.update({f'{_s}UpLeg': f'{_s}Leg', f'{_s}Leg': f'{_s}Foot', f'{_s}Foot': f'{_s}ToeBase', f'{_s}Shoulder': f'{_s}Arm',
                      f'{_s}Arm': f'{_s}ForeArm', f'{_s}ForeArm': f'{_s}Hand'})
# how much of its own rotation a bone keeps over its parent's (0: rides the parent in its rest shape)
DAMP = {'LeftShoulder': 0.5, 'RightShoulder': 0.5}


def basis(d, ref):
    x = d / np.linalg.norm(d); y = ref - (ref @ x) * x; y /= np.linalg.norm(y); return np.stack([x, y, np.cross(x, y)], 1)


def src_dir(bv, n):
    """The source bone's rest direction: toward its chain child (past zero-length joints: Hips, Neck), else its end site."""
    c = SRC_CHILD.get(n)
    while c and np.linalg.norm(bv.offset[bv.idx[c]]) < 1e-6: c = SRC_CHILD.get(c)
    o = bv.offset[bv.idx[c]] if c else bv.end.get(bv.idx[n], np.array([0, 1.0, 0]))
    return o / np.linalg.norm(o)


def retarget(rig, bv, L, root):
    """Rig world rotations (F, J, 3, 3) and Hips positions (F, 3) for a source clip (BVH space = rig space: y up, +z forward, +x left)."""
    G, P = fk_src(bv, L, root)
    F = len(L); J = len(rig['names']); W = np.zeros((F, J, 3, 3))
    for k in rig['order']:
        n = rig['names'][k]; p = rig['parent'][k]
        if n in SOURCE:
            dt = rig['R'][k] @ np.array([0, 1.0, 0])   # a rig bone points along its local +y
            ds = src_dir(bv, SOURCE[n])
            ref = np.array([0, 0, 1.0]) if abs(dt[2]) < 0.75 else np.array([0, 1.0, 0])
            A = basis(ds, ref) @ basis(dt, ref).T
            D = G[:, bv.idx[SOURCE[n]]] @ A
            if n in DAMP and p >= 0:
                Dp = np.einsum('fij,jk->fik', W[:, p], rig['R'][p].T)
                rel = Rot.from_matrix(np.einsum('fji,fjk->fik', Dp, D)).as_rotvec() * DAMP[n]
                D = Dp @ Rot.from_rotvec(rel).as_matrix()
            W[:, k] = D @ rig['R'][k]
        else:
            W[:, k] = np.einsum('fij,jk->fik', W[:, p], rig['R'][p].T @ rig['R'][k])
    hipsrc = abs((bv.offset[bv.idx['LeftUpLeg']] + bv.offset[bv.idx['LeftLeg']] + bv.offset[bv.idx['LeftFoot']])[1])
    hiptgt = rig['P'][rig['idx']['Hips']][1] - rig['P'][rig['idx']['LeftFoot']][1]
    scale = hiptgt / hipsrc
    return W, P[:, bv.idx['Hips']] * scale, scale


# ---------------------------------------------------------------- clean-up

def yaw_mat(deg):
    a = math.radians(deg); c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1.0, 0], [-s, 0, c]])


def facing_of(W, rig):
    f = W[:, rig['idx']['Hips']] @ (rig['R'][rig['idx']['Hips']].T @ np.array([0, 0, 1.0]))
    return np.degrees(np.unwrap(np.arctan2(f[:, 0], f[:, 2])))


def minarc(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = float(a @ b)
    if c < -0.9999: return Rot.from_rotvec(np.array([0, 1.0, 0]) * math.pi).as_matrix()
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)


def leg_ik(rig, W, hips, f, side, target, weight=1.0):
    """Two-bone IK on frame f: the ankle to target (the knee stays in its plane), the foot keeps its world attitude."""
    ix = rig['idx']; U, K, Fo = ix[side + 'UpLeg'], ix[side + 'Leg'], ix[side + 'Foot']
    P = fk_rig(rig, W[f:f + 1], hips[f:f + 1])[0]
    A, B, C = P[U], P[K], P[Fo]; T = C + (np.asarray(target) - C) * weight
    l1 = np.linalg.norm(B - A); l2 = np.linalg.norm(C - B)
    d = min(np.linalg.norm(T - A), l1 + l2 - 1e-4); d = max(d, abs(l1 - l2) + 1e-4)
    ax = (T - A) / max(1e-9, np.linalg.norm(T - A))
    pole = (B - A) - ((B - A) @ ax) * ax
    if np.linalg.norm(pole) < 1e-6: pole = W[f, U] @ np.array([0, 0, 1.0])
    pole /= np.linalg.norm(pole)
    x = (l1 * l1 - l2 * l2 + d * d) / (2 * d); y = math.sqrt(max(0.0, l1 * l1 - x * x))
    Bn = A + ax * x + pole * y; Tn = A + ax * d
    r1 = minarc(B - A, Bn - A); r2 = minarc(r1 @ (C - B), Tn - Bn)
    keepF = W[f, Fo].copy(); keepT = W[f, ix[side + 'ToeBase']].copy()
    W[f, U] = r1 @ W[f, U]; W[f, K] = r2 @ r1 @ W[f, K]; W[f, Fo] = keepF; W[f, ix[side + 'ToeBase']] = keepT


def foot_points(rig, P):
    """(F, 2 sides, 2 points) heights over each point's rest height: ankle and toe (0 when standing flat)."""
    ix = rig['idx']; out = []
    for s in ('Left', 'Right'):
        out.append([P[:, ix[s + 'Foot'], 1] - rig['P'][ix[s + 'Foot']][1], P[:, ix[s + 'ToeBase'], 1] - rig['P'][ix[s + 'ToeBase']][1]])
    return np.array(out).transpose(2, 0, 1)


def body_low(rig, P):
    """Lowest body surface per frame (joints and bone midpoints, minus the body radius there)."""
    ix = rig['idx']; low = np.full(len(P), np.inf)
    for n, r in RADIUS.items():
        k = ix[n]; low = np.minimum(low, P[:, k, 1] - r)
        for c in [c for c in range(len(rig['names'])) if rig['parent'][c] == k and rig['names'][c] in RADIUS]:
            low = np.minimum(low, (P[:, k, 1] + P[:, c, 1]) / 2 - (r + RADIUS[rig['names'][c]]) / 2)
    return low


def contacts(h, v, hmax=0.05, vmax=0.6):
    """Frames a foot is planted: low (h: m over standing flat) and slow (v: m/s, horizontal, in the take's world)."""
    return (h < hmax) & (v < vmax)


def runs(mask, cyclic=False):
    n = len(mask); out = []
    if cyclic and mask.all(): return [(0, n)]
    start = 0
    if cyclic and mask[0] and mask[-1]:
        start = int(np.argmin(mask))  # begin at a gap so a run across the seam stays whole
    k = 0
    while k < n:
        i = (start + k) % n
        if mask[i]:
            j = k
            while j < n and mask[(start + j) % n]: j += 1
            out.append(((start + k), (start + j))); k = j
        else: k += 1
    return out


def lock_feet(rig, W, hips, back, cyclic, ramp=2, hmax=0.05, vmax=None, wrap=None):
    """Planted feet hold still on the ground of the take: back (F, 3) is where the ground has moved to (relative to the
    clip) at each frame, so a planted foot sits at anchor + back[f] - back[anchor frame]; a loop's ground moves on by
    `wrap` each period (a contact across the seam stays one contact). Two-bone IK, eased in and out."""
    F = len(W); ix = rig['idx']; P = fk_rig(rig, W, hips); wrap = np.zeros(3) if wrap is None else wrap
    bk = lambda k: back[k % F] + (k // F) * wrap
    for s in ('Left', 'Right'):
        # the ball of the foot (the toe joint) is what holds still: the heel may peel up about it
        A = P[:, ix[s + 'ToeBase']]; off = P[:, ix[s + 'Foot']] - A; world = A - back
        vel = np.linalg.norm(np.gradient(world[:, [0, 2]], axis=0) * FPS, axis=1)
        if cyclic: vel[[0, -1]] = vel[[1, -2]]   # the seam (the ground jumps back a period there)
        h = np.minimum(P[:, ix[s + 'Foot'], 1] - rig['P'][ix[s + 'Foot']][1], A[:, 1] - rig['P'][ix[s + 'ToeBase']][1])
        h = h - np.percentile(h, 5)
        vm = vmax if vmax is not None else max(0.5, 0.3 * np.median(np.linalg.norm(np.gradient(back[:, [0, 2]], axis=0) * FPS, axis=1)) + 0.5)
        mask = contacts(h, vel, hmax, vm)
        if os.environ.get('CAPTURE_DEBUG'): print(s, 'h', np.round(h, 2).tolist(), 'v', np.round(vel, 1).tolist(), 'vm', round(vm, 2), 'contact', mask.astype(int).tolist())
        tgt = A.copy(); wgt = np.zeros(F)
        for a, b in runs(mask, cyclic):
            if b - a < 2: continue
            anchor = np.mean([A[k % F] - bk(k) for k in range(a, b)], axis=0)
            for m, k in enumerate(range(a, b)):
                f = k % F; w = min(1.0, (m + 1) / ramp, (b - k) / ramp)
                tgt[f, [0, 2]] = (anchor + bk(k))[[0, 2]]; wgt[f] = max(wgt[f], w)
        for f in range(F):
            if wgt[f] > 0: leg_ik(rig, W, hips, f, s, tgt[f] + off[f], wgt[f])


def ground(rig, W, hips, mode, cyclic=False):
    P = fk_rig(rig, W, hips); F = len(P)
    if True:
        fp = foot_points(rig, P).reshape(F, 4); low = fp.min(1)
        if mode == 'body': low = np.minimum(low, body_low(rig, P))   # whatever touches: feet, knees, hands, chest, back
        if mode == 'start': lift = np.full(F, -low[:2].mean())
        elif mode == 'body':
            # whatever touches (feet, knees, chest, back) rests on the turf at the first and last frames, eased between
            # (a take's landing mat sits higher than its floor), and nothing goes under it in between
            u = np.linspace(0, 1, F); u = u * u * (3 - 2 * u)
            lift = -low[0] + (low[0] - low[-1]) * u
            under = np.maximum(0, -(low + lift)); lift = lift + gaussian_filter1d(under, 2.0, mode='nearest')
        else:
            # on the ground: the lowest foot point; in the air (both feet off), carried between the landings
            ground_ = low < np.percentile(low, 40) + 0.03
            ii = np.flatnonzero(ground_)
            if cyclic: xs = np.concatenate([ii - F, ii, ii + F]); ys = np.tile(-low[ii], 3)
            else: xs = ii; ys = -low[ii]
            lift = np.interp(np.arange(F), xs, ys)
            lift = gaussian_filter1d(lift, 1.0, mode='wrap' if cyclic else 'nearest')
    hips[:, 1] += lift


# ---------------------------------------------------------------- clips

def strikes(rig, W, hips, side, fps=FPS):
    """Frames where a foot comes down (its ankle's height reaches a local low as it slows)."""
    P = fk_rig(rig, W, hips); h = P[:, rig['idx'][side + 'Foot'], 1]
    lo = np.percentile(h, 10); hi = np.percentile(h, 90); th = lo + 0.25 * (hi - lo)
    out = [f for f in range(1, len(h)) if h[f] <= th < h[f - 1]]
    return out


def make_loop(rig, path, c):
    t0, t1 = c['t']; mir = c.get('mirror', False)
    bv, L, root, _ = source(path, t0, t1, mir, fps=120.0)
    W, hips, scale = retarget(rig, bv, L, root)
    lead = c.get('lead', 'Left')
    if mir: lead = 'Right' if lead == 'Left' else 'Left'
    sk = strikes(rig, W, hips, lead, 120.0); cyc = c.get('cycles', 1)
    if os.environ.get('CAPTURE_DEBUG'): print(c['file'], lead, 'strikes', [round(t0 + k / 120, 3) for k in sk])
    if len(sk) < cyc + 1: raise SystemExit(f'{c["file"]}: {len(sk)} {lead} strikes in {c["t"]}')
    # the cycle (strike to strike) whose end pose best matches its start
    best = None
    for i in range(len(sk) - cyc):
        a, b = sk[i], sk[i + cyc]
        d = sum(np.linalg.norm(L[a, j] - L[b, j]) for j in range(1, L.shape[1]))
        if best is None or d < best[0]: best = (d, a, b)
    _, a, b = best
    ta, tb = t0 + a / 120.0, t0 + b / 120.0; dur = tb - ta
    n = max(4, int(round(dur * FPS))); step = dur / n
    K = max(2, int(round(c.get('blend', 0.1) * FPS)))
    # that cycle at n frames (and its closing frame n), after K frames that lead into its start (for the cross-fade)
    bv, L, root, _ = source(path, ta - K * step, tb, mir, n=n + K + 1)
    W, hips, scale = retarget(rig, bv, L, root)
    trav = hips[K + n] - hips[K]; trav[1] = 0; dist = float(np.linalg.norm(trav)); speed = dist / dur
    travel = math.degrees(math.atan2(trav[0], trav[2]))
    face = float(np.mean(facing_of(W[K:K + n], rig)))
    turn = c.get('turn', round(((face - travel + 180) % 360 - 180) / 90) * 90)   # backward 180, sideways +-90
    Ry = yaw_mat(-(travel + turn))
    W = np.einsum('ij,fkjl->fkil', Ry, W); hips = hips @ Ry.T
    # in place: the travel taken out at a constant speed (the frames before the start continue the line back)
    v = (hips[K + n] - hips[K]) / n; v[1] = 0
    hips = hips - hips[K] - (np.arange(len(hips)) - K)[:, None] * v
    Wp, hp = W[:K], hips[:K]; W, hips = W[K:K + n].copy(), hips[K:K + n].copy()
    for i in range(K):  # the last K frames ease into the frames just before the start: the end flows into the start
        w = (i + 1) / K; t = n - K + i
        for k in range(W.shape[1]):
            W[t, k] = Slerp([0, 1], Rot.from_matrix(np.stack([W[t, k], Wp[i, k]])))([w]).as_matrix()[0]
        hips[t] = hips[t] * (1 - w) + hp[i] * w
    back = -np.arange(n)[:, None] * v   # where the turf under the feet has gone (the clip stays put, the ground runs back)
    lock_feet(rig, W, hips, back, cyclic=True, ramp=c.get('ramp', 2), hmax=c.get('contact', 0.05), wrap=-n * v, vmax=c.get('vmax'))
    ground(rig, W, hips, 'feet', cyclic=True)
    info = {'speed': round(speed, 3), 'loop': True, 'duration': dur, 'src': c['file'], 't': [round(ta, 3), round(tb, 3)], 'turn': turn}
    return W, hips, info


def make_once(rig, path, c):
    t0, t1 = c['t']
    bv, L, root, times = source(path, t0, t1, c.get('mirror', False))
    W, hips, scale = retarget(rig, bv, L, root)
    F = len(W)
    face = facing_of(W, rig)
    if c.get('face') == 'lying':  # getting up: lying head first along +z (on the back: feet first) at the start, standing facing +z at the end
        P0 = fk_rig(rig, W[:1], hips[:1])[0]; ax = P0[rig['idx']['Head']] - P0[rig['idx']['Hips']]
        a0 = math.degrees(math.atan2(ax[0], ax[2])) + (180 if c.get('back') else 0); a1 = face[-1]; d = (a1 - a0 + 180) % 360 - 180
        if os.environ.get('CAPTURE_DEBUG'): print(c['file'], 'lying axis', round(a0), 'end facing', round(a1), 'turn', round(d))
        u = np.linspace(0, 1, F); u = u * u * (3 - 2 * u)
        yaw = a0 + d * u + c.get('turn', 0)
    elif c.get('face') in ('start', 'end'):   # one facing throughout: the standing frame's (lying, the hips' front is no guide)
        yaw = np.full(F, (face[0] if c['face'] == 'start' else face[-1]) + c.get('turn', 0))
    else:  # the clip's turning taken out (smoothly): the game turns the root
        yaw = gaussian_filter1d(face, c.get('smooth', 0.25) * FPS, mode='nearest') + c.get('turn', 0)
    if c.get('yaw_to'):  # a spin: its own turn, scaled to come round exactly this far (degrees)
        net = face[-1] - face[0]; k = c['yaw_to'] / net if abs(net) > 1 else 1
        yaw = face[0] + c.get('turn', 0) + (face - face[0]) * (1 - k)
    for f in range(F):
        Ry = yaw_mat(-yaw[f]); W[f] = np.einsum('ij,kjl->kil', Ry, W[f]); hips[f] = Ry @ hips[f]
    # travel: the game moves the body; what stays is the sway about the smoothed path (ends at the start's spot)
    origin = hips[0].copy(); hips = hips - origin
    keep = c.get('keep_travel', 0.0)
    trend = gaussian_filter1d(hips, c.get('smooth', 0.25) * FPS, axis=0, mode='nearest'); trend[:, 1] = 0
    back = -(trend * (1 - keep))
    hips = hips - trend * (1 - keep)
    hips[:, 1] += origin[1]
    if c.get('lock', True): lock_feet(rig, W, hips, back, cyclic=False, ramp=c.get('ramp', 2), hmax=c.get('contact', 0.05))
    ground(rig, W, hips, c.get('ground', 'feet'))
    info = {'speed': 0.0, 'loop': False, 'duration': (F - 1) / FPS, 'src': c['file'], 't': [t0, t1]}
    if c.get('root_travel'):  # where the clip's own travel takes the root, frame by frame (body space x, z; m)
        info['travel'] = [[round(float((trend[f, 0] - trend[0, 0]) * (1 - keep)), 3), round(float((trend[f, 2] - trend[0, 2]) * (1 - keep)), 3)] for f in range(F)]
    return W, hips, info


def build(names=None, cmu=None):
    rig = load_rig(); out = {}
    for name, c in CLIPS.items():
        if names and name not in names: continue
        s = c['file'].split('_')[0]; path = os.path.join(cmu, f'{int(s):03d}', f'{c["file"]}.bvh')
        W, hips, info = (make_loop if c['kind'] == 'loop' else make_once)(rig, path, c)
        if c.get('mirror'): info['mirror'] = True
        out[name] = (local_quats(rig, W), hips, info)
        print('clip', name, len(W), 'frames', info.get('speed'), 'm/s', info['src'], info['t'])
    return rig, out


def write(rig, clips, path=STAGE):
    os.makedirs(path, exist_ok=True); buf = bytearray(); meta = {'version': 1, 'fps': FPS, 'bones': rig['names'], 'source': 'CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu)', 'clips': {}}
    for name, (Q, hips, info) in clips.items():
        while len(buf) % 4: buf.append(0)
        o = len(buf); buf.extend(np.asarray(hips, '<f4').tobytes())
        q = np.clip(np.round(Q * 32767), -32767, 32767).astype('<i2'); o2 = len(buf); buf.extend(q.tobytes())
        meta['clips'][name] = {**info, 'frames': len(Q), 'hips': o, 'rot': o2}
    open(os.path.join(path, 'clips.bin'), 'wb').write(bytes(buf))
    json.dump(meta, open(os.path.join(path, 'clips.json'), 'w'), indent=1)
    print('capture', len(clips), 'clips', len(buf) // 1024, 'KB')


if __name__ == '__main__':
    cmu = os.environ.get('CMU_BVH') or sys.argv[1]
    only = sys.argv[2:] or None
    rig, clips = build(only, cmu)
    if only:  # keep the clips not rebuilt
        old = json.load(open(os.path.join(STAGE, 'clips.json'))) if os.path.exists(os.path.join(STAGE, 'clips.json')) else {'clips': {}}
        raw = open(os.path.join(STAGE, 'clips.bin'), 'rb').read() if old['clips'] else b''
        for n, m in old['clips'].items():
            if n in clips or n not in CLIPS: continue
            J = len(old['bones']); F = m['frames']
            hips = np.frombuffer(raw, '<f4', F * 3, m['hips']).reshape(F, 3)
            Q = np.frombuffer(raw, '<i2', F * J * 4, m['rot']).reshape(F, J, 4) / 32767
            info = {k: v for k, v in m.items() if k not in ('frames', 'hips', 'rot')}
            clips[n] = (Q, hips, info)
        clips = {n: clips[n] for n in CLIPS if n in clips}
    write(rig, clips)
