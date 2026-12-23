"""Helpers shared by this lane's recipes: skinned lofts, a straw material and loose straws."""
import math, random
import bpy, bmesh, numpy as np
from mathutils import Vector
import parts as P
from items.barracks import picture, hexrgb


def loft(m, rings, caps=(True, True), smooth=55):
    """A skin over closed rings of equal length, with the src UVs in metres."""
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in rings]; n = len(rings[0])
    for A, B in zip(V, V[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    if caps[0]: bm.faces.new(V[0][::-1])
    if caps[1]: bm.faces.new(V[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.verts.index_update()
    girth = sum((Vector(rings[0][(k + 1) % n]) - Vector(rings[0][k])).length for k in range(n)) or .5; uv = {'wrap': girth}; d = 0
    for i, r in enumerate(V):
        if i: d += (Vector(rings[i][0]) - Vector(rings[i - 1][0])).length
        for k, v in enumerate(r): uv[v.index] = (girth * k / n, d)
    return P._obj(bm, m, smooth=smooth, uv=uv)


def straw_mat(name='straw', base='#a98a48', per_metre=1.4):
    """Pressed straw painted as thousands of short stalks, tiled by the part's UVs in metres."""
    if name in bpy.data.materials: return bpy.data.materials[name]
    n = 768; rs = np.random.default_rng(3); c = np.ones((n, n, 3)) * hexrgb(base) * .62
    cols = [hexrgb(base) * k for k in (.75, 1.0, 1.18, 1.35, .55)]
    for i in range(5200):
        x, y = rs.integers(0, n, 2); a = rs.normal(0, .35); L = rs.integers(25, 90); w = rs.integers(2, 4)
        t = np.arange(L); xs = (x + t * math.cos(a)).astype(int); ys = (y + t * math.sin(a)).astype(int); col = cols[rs.integers(0, 5)]
        for k in range(w): c[(ys + k) % n, xs % n] = col
        c[(ys + w) % n, xs % n] *= .7
    m = picture(name, c, .85)
    N, L = m.node_tree.nodes, m.node_tree.links; t = next(q for q in N if q.type == 'TEX_IMAGE'); b = next(q for q in N if q.type == 'BSDF_PRINCIPLED')
    t.extension = 'REPEAT'; mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (per_metre,) * 3
    uv = t.inputs[0].links[0].from_socket; L.new(uv, mp.inputs[0]); L.new(mp.outputs[0], t.inputs[0])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .9; bp.inputs['Distance'].default_value = .006
    L.new(t.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m


def strands(rnd, count, where, lo, hi, r=.0026, cols=('#c7a65a', '#a98844', '#d9bd74')):
    """Loose straws: thin three-sided spikes. where() -> (root, direction)."""
    ms = [P.mat('strand' + c, c, rough=.7, grime=.2) for c in cols]; o = []
    for i in range(count):
        p, d = where(); d = Vector(d).normalized(); L = rnd.uniform(lo, hi)
        tip = p + d * L + Vector((0, 0, -L * L * rnd.uniform(0, 1.2)))
        tip.z = max(tip.z, .002)
        s = d.orthogonal().normalized(); u = d.cross(s)
        bm = bmesh.new(); base = [bm.verts.new(p + (s * math.cos(a) + u * math.sin(a)) * r) for a in (0, 2.09, 4.19)]; t = bm.verts.new(tip)
        for k in range(3): bm.faces.new((base[k], base[(k + 1) % 3], t))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        o.append(P._obj(bm, ms[i % len(ms)]))
    return o
