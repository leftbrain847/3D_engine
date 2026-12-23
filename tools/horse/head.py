"""The head: Poly Haven's CC0 horse_head sculpture as a distance field, its clean left half mirrored (the sculpture's mane
falls on the right), cut off behind the ears and jowls, scaled to a 0.6 m head and hung on the poll."""
import numpy as np
SRC = dict(poll=(-.090, .385), cut=((-.090, .392), (-.062, .262)), floor=.258, eye=(-.141, .332), nose=(-.223, .287))  # (y, z) in the model's own metres, front -y
SCALE, NOD, POLL = 3.6, np.radians(9), (.965, 1.815)  # NOD: nose further down; POLL: where it goes on the body (y forward, z)


def load(path):
    import bpy, bmesh
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=path); o = next(o for o in bpy.data.objects if o.type == 'MESH')
    o.data.transform(o.matrix_world.copy()); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free(); md = o.modifiers.new('s', 'SUBSURF'); md.levels = 3; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s'); me = o.data
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); n = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('normal', n); return v.reshape(-1, 3), n.reshape(-1, 3)


def plane(v):
    """The sculpture looks a little to one side: x = a + b y through the middle of the face."""
    ys, xs = [], []
    for y in np.linspace(-.205, -.125, 12):
        s = v[(abs(v[:, 1] - y) < .004) & (v[:, 2] < .36)]; ys.append(y); xs.append((s[:, 0].min() + s[:, 0].max()) / 2)
    b, a = np.polyfit(ys, xs, 1); return a, b


def to_body(p, a, b):
    """Model points -> body frame (x his right, y forward, z up)."""
    x, y, z = p[..., 0] - a - b * p[..., 1], -(p[..., 1] - SRC['poll'][0]), p[..., 2] - SRC['poll'][1]; c, s = np.cos(NOD), np.sin(NOD)
    return np.stack([x * SCALE, (y * c + z * s) * SCALE + POLL[0], (-y * s + z * c) * SCALE + POLL[1]], -1)


def field(F, path, smin, k=.06):
    from scipy.spatial import cKDTree
    from scipy.ndimage import label
    v, n = load(path); a, b = plane(v); w = to_body(v, a, b); c, si = np.cos(NOD), np.sin(NOD); m = np.stack([n[:, 0], -n[:, 1] * c + n[:, 2] * si, n[:, 1] * si + n[:, 2] * c], -1); H = F.ax[0][1] - F.ax[0][0]
    face = w[(v[:, 1] < -.03) & (v[:, 2] > .25)]; lo, hi = face.min(0), face.max(0); hi[0] = .2; lo[0] = -.2; ix, g = F.sub(lo, hi, .05)
    G = np.stack(np.broadcast_arrays(*g), -1); shape = G.shape[:3]; q = G.reshape(-1, 3); far, i = cKDTree(w).query(q, workers=2); near = np.einsum('ij,ij->i', q - w[i], m[i])
    sh = max(1.1 * H, .0068)  # thicker than the gaps between the sculpture's points
    # which side: flood in from the corner through everything a voxel or more off the surface; on the surface itself the normal says
    lab, _ = label((far > sh).reshape(shape)); out = (lab == lab[0, 0, -1]).ravel(); d = np.where(far > sh, np.where(out, far, -far), np.clip(near, -far, far)).reshape(shape).astype(np.float32)
    n = d.shape[0]; mid = int(round(-F.ax[0][0] / H)) - ix[0].start  # x = 0
    for i in range(mid): d[i] = d[min(n - 1, 2 * mid - i)]  # his right half is his left half mirrored
    # cut behind the ears and jowls: keep the front side of the line
    A, B = (to_body(np.array([a + b * p[0], p[0], p[1]]), a, b) for p in SRC['cut']); t = B - A; t /= np.linalg.norm(t); nrm = np.array([0, t[2], -t[1]]); nrm *= -np.sign(nrm[1]) ; cut = (g[1] - A[1]) * nrm[1] + (g[2] - A[2]) * nrm[2]
    low = to_body(np.array([a, SRC['cut'][1][0], SRC['floor']]), a, b); under = -((g[1] - low[1]) * np.sin(NOD) + (g[2] - low[2]) * np.cos(NOD)); d = np.maximum(np.maximum(d, cut), under); j = smin(F.d[ix], d, k).astype(np.float32); from scipy.ndimage import gaussian_filter
    soft = gaussian_filter(j, .022 / H); near = np.exp(-(cut / .06) ** 2) * np.clip((POLL[1] + .02 - g[2]) / .05, 0, 1); F.d[ix] = (j + (soft - j) * near).astype(np.float32)  # one skin across the join
    def at(y, z): s = v[(abs(v[:, 1] - y) < .004) & (abs(v[:, 2] - z) < .004) & (v[:, 0] > a)]; return to_body(s[s[:, 0].argmax()], a, b)
    return dict(eye=at(*SRC['eye']), nose=to_body(np.array([a + b * SRC['nose'][0], *SRC['nose']]), a, b))
