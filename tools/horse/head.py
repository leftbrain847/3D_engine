"""The head: Poly Haven's CC0 horse_head sculpture as a distance field. Its clean left half (ear, eye, jowl; the mane falls on
the other side) is mirrored, scaled to a 0.58 m head and hung on the poll; behind the ears and jowls it is trimmed to our neck."""
import numpy as np
# (y, z) in the sculpture's own metres, front -y. back: the line behind the ear and the jowl; past it the sculpture's own thick neck fades out
SRC = dict(poll=(-.090, .385), back=((-.074, .415), (-.066, .275)), throat=.262, eye=(-.138, .3475), nose=(-.223, .287))
SCALE, NOD, POLL = 3.6, np.radians(13), (.965, 1.838)  # NOD: nose further down; POLL: where it goes on the body (y forward, z)
KEEP = (.05, .13)  # behind that line the sculpture may stand this far outside our neck, fading to nothing over this distance


def load(path):
    """-> points and triangles of the sculpture. In a process of its own: bpy and open3d cannot share one."""
    import subprocess, sys, tempfile, os
    out = tempfile.mktemp(suffix='.npz'); subprocess.run([sys.executable, __file__, path, out], check=True, stdout=subprocess.DEVNULL); D = np.load(out); os.remove(out); return D['v'], D['f']


def smoothed(path):
    """The sculpture's mesh, smoothed twice."""
    import bpy, bmesh
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=path); o = next(o for o in bpy.data.objects if o.type == 'MESH')
    o.data.transform(o.matrix_world.copy()); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(o.data); bm.free(); md = o.modifiers.new('s', 'SUBSURF'); md.levels = 2; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s')
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); me = o.data
    v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); f = np.empty(len(me.polygons) * 3, np.int32); me.polygons.foreach_get('vertices', f); return v.reshape(-1, 3), f.reshape(-1, 3)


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


def field(F, path, smin, k=.035):
    import open3d as o3d  # author-time only: a true signed distance to the sculpture
    from scipy.ndimage import gaussian_filter
    v, f = load(path); a, b = plane(v); w = to_body(v, a, b).astype(np.float32); H = F.ax[0][1] - F.ax[0][0]
    S = o3d.t.geometry.RaycastingScene(); S.add_triangles(o3d.core.Tensor(w), o3d.core.Tensor(f[:, ::-1].astype(np.uint32).copy()))
    face = w[(v[:, 1] < -.03) & (v[:, 2] > .25)]; lo, hi = face.min(0), face.max(0); hi[0], lo[0] = .2, -.2; ix, g = F.sub(lo, hi, .06)
    G = np.stack(np.broadcast_arrays(*g), -1).astype(np.float32); shape = G.shape[:3]; q = G.reshape(-1, 3).copy(); q[:, 0] = np.maximum(np.abs(q[:, 0]), 1e-4)  # both halves are his clean left one
    d = S.compute_signed_distance(o3d.core.Tensor(q), nsamples=7).numpy().reshape(shape)
    A, B = (to_body(np.array([a, *p]), a, b) for p in SRC['back']); t = (B - A) / np.linalg.norm(B - A); nrm = np.array([0, -t[2], t[1]]); nrm *= -np.sign(nrm[1]); past = (g[1] - A[1]) * nrm[1] + (g[2] - A[2]) * nrm[2]  # metres behind the ear and jowl line
    low = to_body(np.array([a, SRC['back'][1][0], SRC['throat']]), a, b); under = -((g[1] - low[1]) * np.sin(NOD) + (g[2] - low[2]) * np.cos(NOD)); past = np.maximum(past, under)
    own = F.d[ix]; room = KEEP[0] * np.clip(1 - past / KEEP[1], 0, 1) - np.maximum(0, past - KEEP[1]); d = np.where(past > 0, np.maximum(d, own - room), d); j = smin(own, d, k).astype(np.float32)
    soft = gaussian_filter(j, .016 / H); near = np.clip(past / .02, 0, 1) * np.exp(-(np.maximum(0, past - .05) / .08) ** 2); F.d[ix] = (j + (soft - j) * near).astype(np.float32)  # one skin across the join
    e = to_body(np.array([a + b * SRC['eye'][0], *SRC['eye']]), a, b); hit = S.cast_rays(o3d.core.Tensor(np.array([[.5, e[1], e[2], -1, 0, 0]], np.float32)))['t_hit'].numpy()[0]
    return dict(eye=np.array([.5 - hit, e[1], e[2]]), nose=to_body(np.array([a + b * SRC['nose'][0], *SRC['nose']]), a, b))


if __name__ == '__main__':
    import sys
    v, f = smoothed(sys.argv[1]); np.savez(sys.argv[2], v=v, f=f)
