"""The body a garment is cut and draped on: rest mesh, joints, skin weights (from body.json, dump_body.mjs), posed by
turning bones about their rest joints in rest world axes. A pose is { bone: 3x3 rotation }, applied down the hierarchy."""
import json, numpy as np

def rot(axis, deg):
    a = np.asarray(axis, float); a = a / np.linalg.norm(a); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K

class Rig:
    def __init__(self, path, name='base'):
        d = json.load(open(path)); self.d = d; self.bones = d['bones']; self.index = {b: i for i, b in enumerate(self.bones)}; self.parent = d['parent']
        b = d['bodies'][name]; self.J = {k: np.array(v) for k, v in b['joints'].items()}
        self.meshes = {}
        for m, g in b['meshes'].items():
            r = d['bodies']['base']['meshes'][m]; n = len(g['pos']) // 3
            W = np.zeros((n, len(self.bones)), np.float32); si = np.array(r['si']).reshape(-1, 4); sw = np.array(r['sw'], np.float32).reshape(-1, 4)
            for k in range(4): np.add.at(W, (np.arange(n), si[:, k]), sw[:, k])
            self.meshes[m] = dict(P=np.array(g['pos'], np.float32).reshape(-1, 3), T=np.array(g['idx'], np.int32).reshape(-1, 3), W=W / W.sum(1, keepdims=True))
    def mats(self, pose):
        G = {}
        for b in self.bones:
            p = self.parent[b if False else self.index[b]]; M = G[p] if p else np.eye(4); L = np.eye(4)
            if b in pose:
                R = pose[b]; j = self.J[b]; t = None
                if isinstance(R, tuple): R, t = R
                L[:3, :3] = R; L[:3, 3] = j - R @ j + (0 if t is None else np.asarray(t))
            G[b] = M @ L
        return np.stack([G[b] for b in self.bones])
    # skinning as the engine does it (src/joint_skin.js): a point shared between bones turns about the joint between them. If that
    # file changes, change this with it and bake again (build.py; the drapes themselves stay cached)
    def between(self, a, b):
        key = (min(a, b), max(a, b)); self._j = getattr(self, '_j', {})
        if key not in self._j:
            def line(i):
                o = []
                while i is not None: o.append(i); p = self.parent[i]; i = self.index[p] if p else None
                return o
            A, B = line(key[0]), line(key[1]); top = next(i for i in A if i in B); on = [self.bones[i] for i in A[:A.index(top)] + B[:B.index(top)]]
            self._j[key] = np.mean([[*self.J[n], .14 if n.endswith(('Arm', 'Shoulder')) and n not in ('LeftForeArm', 'RightForeArm') else .19] for n in on], 0) if on else np.zeros(4)
        return self._j[key]
    def centres(self, W):
        I = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, I, 1); out = np.zeros((len(W), 4)); s = np.zeros(len(W))
        for a in range(3):
            for b in range(a + 1, 4):
                k = w[:, a] * w[:, b]; q = np.where(k > 0)[0]
                if not len(q): continue
                pr = I[q][:, [a, b]]; u, inv = np.unique(pr, axis=0, return_inverse=True); J = np.array([self.between(*p) for p in u])[inv.ravel()]; out[q] += J * k[q][:, None]; s[q] += k[q]
        ok = s > 1e-6; out[ok] /= s[ok][:, None]; out[~ok] = 0; ok &= w[:, 0] < .999; return out, ok
    def frames(self, W, M):
        """Per point: the averaged matrix, and where it turns about its joint: the joint's rest and posed place and the rotation."""
        W = np.asarray(W, float); B = np.einsum('nb,bij->nij', W, M); C, on = self.centres(W); R = B[:, :3, :3].copy(); q = np.where(on)[0]; A = R[q]
        for _ in range(4): c = np.stack([np.cross(A[:, :, 1], A[:, :, 2]), np.cross(A[:, :, 2], A[:, :, 0]), np.cross(A[:, :, 0], A[:, :, 1])], 2); d = (A[:, :, 0] * c[:, :, 0]).sum(1); A = .5 * (A + c / d[:, None, None])
        R[q] = A; at = np.einsum('nij,nj->ni', B[:, :3, :3], C[:, :3]) + B[:, :3, 3]; return B, C, on, R, at
    def _put(self, P, F):
        B, C, on, R, at = F; L = np.einsum('nij,nj->ni', B[:, :3, :3], P) + B[:, :3, 3]; o = P - C[:, :3]; J = at + np.einsum('nij,nj->ni', R, o); f = np.clip((np.linalg.norm(o, axis=1) - C[:, 3] * .6) / np.maximum(C[:, 3] * .4, 1e-9), 0, 1); f = f * f * (3 - 2 * f); f = np.where(on, f, 1.)[:, None]; return J + (L - J) * f
    def skin(self, P, W, M): return self._put(np.asarray(P, float), self.frames(W, M))
    def unskin(self, Q, W, M):
        Q = np.asarray(Q, float); F = self.frames(W, M); B = F[0]; P = np.linalg.solve(B[:, :3, :3] + np.eye(3) * 1e-3, (Q - B[:, :3, 3])[..., None])[..., 0]
        for _ in range(12): P = P + np.einsum('nji,nj->ni', F[3], Q - self._put(P, F))
        return P
    def turn_back(self, N, W, M):
        """World normals back to the rest pose."""
        F = self.frames(W, M); R = np.where(F[2][:, None, None], F[3], F[0][:, :3, :3]); return np.einsum('nji,nj->ni', R, N)

BONES_OUT = [('Hips', 'Neck'), ('Neck', 'Head')] + [(s + a, s + b) for s in ('Left', 'Right') for a, b in (('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('UpLeg', 'Leg'), ('Leg', 'Foot'))]
def outward(J):
    """-> f(points): the way out from the nearest bone (which side of a piece of cloth is its outside)"""
    A = np.array([J[a] for a, _ in BONES_OUT]); B = np.array([J[b] for _, b in BONES_OUT]); d = B - A; L = (d * d).sum(1)
    def f(P):
        t = np.clip(((P[:, None] - A) * d).sum(-1) / L, 0, 1); v = P[:, None] - A - d * t[..., None]; k = np.linalg.norm(v, axis=-1).argmin(1); return v[np.arange(len(P)), k]
    return f

def pose(elbow=22, fwd=0, out=8, knee=8, hip=2, spread=5, side=None):
    """Joint angles (degrees) -> a pose: elbow bend, upper arm forward and out from hanging, knee bend, thigh forward and out."""
    return dict(elbow=elbow, fwd=fwd, out=out, knee=knee, hip=hip, spread=spread)
POSES = {
    'sew': pose(elbow=20, out=48, spread=16, hip=3, knee=6), 'stand': pose(),
    'elbow': pose(elbow=105), 'arm_fwd': pose(fwd=70, out=5), 'arm_back': pose(fwd=-50, out=8), 'arm_out': pose(out=80),
    'knee': pose(knee=95), 'hip': pose(hip=80, knee=90),
}
def to_dir(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def rotations(J, p):
    """The bone rotations (rest world axes) for a pose of joint angles."""
    R = {}; r = np.radians
    for s, sg in (('Left', 1), ('Right', -1)):
        S, E, H = J[s + 'Arm'], J[s + 'ForeArm'], J[s + 'Hand']; o = r(p['out']); f = r(p['fwd'])
        want = np.array([sg * np.sin(o), -np.cos(o) * np.cos(f), np.cos(o) * np.sin(f)]); A = to_dir(E - S, want); d0 = A @ (H - E); d0 /= np.linalg.norm(d0)
        ax = np.cross(want, d0); ax /= np.linalg.norm(ax); now = np.degrees(np.arccos(np.clip(want @ d0, -1, 1))); B = rot(ax, p['elbow'] - now)
        # the shoulder takes a third of a raised arm (the clavicle)
        up = max(0, p['out'] - 30) * .3; C = rot([0, 0, 1], sg * up); R[s + 'Shoulder'] = C; R[s + 'Arm'] = C.T @ A; R[s + 'ForeArm'] = A.T @ B @ A
        U, K, F = J[s + 'UpLeg'], J[s + 'Leg'], J[s + 'Foot']; o = r(p['spread']); f = r(p['hip']); want = np.array([sg * np.sin(o), -np.cos(o) * np.cos(f), np.cos(o) * np.sin(f)]); A = to_dir(K - U, want)
        side = np.cross(want, [0, 0, 1.] if abs(want[2]) < .8 else [0, 1., 0]); d0 = A @ (F - K); d0 /= np.linalg.norm(d0)
        x = A @ np.array([1., 0, 0]); x -= want * (x @ want); x /= np.linalg.norm(x); a0 = np.degrees(np.arctan2(np.cross(want, d0) @ x, want @ d0)); B = rot(x, p['knee'] - a0)
        R[s + 'UpLeg'] = A; R[s + 'Leg'] = A.T @ B @ A; R[s + 'Foot'] = A.T @ B.T @ (np.eye(3) if p['knee'] < 60 else B @ A)
    return R
def blend(a, b, t): return {k: a[k] + (b[k] - a[k]) * t for k in a}
