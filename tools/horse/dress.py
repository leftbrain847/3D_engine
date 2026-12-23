"""What the horse wears and grows, laid on the low body in the body frame (x his right, y forward, z up): mane, forelock and
tail as hair cards, a carriage harness, a cavalry saddle, both with a bridle. Everything follows the skin: a strap is a path
dropped onto the surface, a loop is where a plane cuts it."""
import bpy, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import parts as P


class Skin:
    def __init__(s, o): me = o.data; me.update(); s.t = BVHTree.FromPolygons([v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    def near(s, p, off=0.):
        c, n, _, _ = s.t.find_nearest(Vector(p)); return c + n * off, n
    def ray(s, a, d): return s.t.ray_cast(Vector(a), Vector(d).normalized())
    def loop(s, centre, u, v, n=40, off=.006, far=1.):
        """Points round the body where the plane (centre; u, v) cuts it, from outside in. A ray that misses reuses its neighbour's depth."""
        c, u, v = Vector(centre), Vector(u).normalized(), Vector(v).normalized(); r = []
        for i in range(n):
            a = 2 * math.pi * i / n; d = u * math.cos(a) + v * math.sin(a); h = s.t.ray_cast(c, d, far); r.append((c + d * (h[3] + off), h[1] if h[1].dot(d) > 0 else -h[1]) if h[0] is not None else None)
        k = next(i for i, q in enumerate(r) if q); 
        for i in range(n):
            j = (k + i) % n
            if r[j] is None: r[j] = r[j - 1]
        return r


def ribbon(m, pts, nor, w, t, closed=False, name='strap'):
    """A flat strap: width w across, thickness t, lying on normals nor."""
    import bmesh
    bm = bmesh.new(); n = len(pts); R = []; uv = {'wrap': 0}; d = 0; ww = w if hasattr(w, '__len__') else [w] * n
    for i in range(n):
        p = Vector(pts[i]); T = (Vector(pts[(i + 1) % n]) - Vector(pts[i - 1])) if closed or 0 < i < n - 1 else (Vector(pts[1]) - p if i == 0 else p - Vector(pts[-2])); T.normalize(); N = Vector(nor[i]); N = (N - T * N.dot(T)).normalized(); S = T.cross(N); d += (p - Vector(pts[i - 1])).length if i else 0
        q = [p - S * ww[i] / 2, p - S * ww[i] * .42 + N * t, p + S * ww[i] * .42 + N * t, p + S * ww[i] / 2]; R.append([bm.verts.new(x) for x in q]); bm.verts.index_update()
        for j, x in enumerate(R[-1]): uv[x.index] = ((j / 3 - .5) * ww[i], d)
    for i in range(n if closed else n - 1):
        A, B = R[i], R[(i + 1) % n]
        for j in range(3): bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
    if not closed: bm.faces.new(R[0]); bm.faces.new(R[-1][::-1])
    o = P._obj(bm, m, name=name, smooth=50, uv=uv); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); c = sum((Vector(q) for q in pts), Vector()) / n
    f = max(bm.faces, key=lambda f: f.calc_area()); i = min(range(n), key=lambda i: (Vector(pts[i]) - f.calc_center_median()).length)
    if sum(1 if (f.normal.dot(Vector(nor[min(range(n), key=lambda i: (Vector(pts[i]) - f.calc_center_median()).length)])) >= 0) else -1 for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free(); return o


def catm(pts, n=5):
    from sculpt import catmull; return [Vector(p) for p in catmull(np.array([tuple(p) for p in pts], float), n)]


def strap(S, m, pts, w=.024, t=.004, off=.004, n=5, stick=True, closed=False):
    Q = catm(pts, n)
    if stick: q = [S.near(p, off) for p in Q]; return ribbon(m, [a for a, _ in q], [b for _, b in q], w, t)
    q = [S.near(p)[1] for p in Q]; return ribbon(m, Q, q, w, t)


def belt(S, m, centre, u, v, w=.05, t=.006, off=.005, n=40):
    q = S.loop(centre, u, v, n, off); return ribbon(m, [a for a, _ in q], [b for _, b in q], w, t, closed=True)


def ring(m, r, t, at, axis='x', seg=14):
    pts = [(0, r * math.cos(a), r * math.sin(a)) if axis == 'x' else (r * math.cos(a), 0, r * math.sin(a)) if axis == 'y' else (r * math.cos(a), r * math.sin(a), 0) for a in (2 * math.pi * i / seg for i in range(seg))]
    o = P.tube(m, pts, t, 6, closed=True); return P.move(o, *at)


def buckle(S, m, at, along, s=.018):
    p, n = S.near(at, .010); T = Vector(along).normalized(); T = (T - n * T.dot(n)).normalized(); B = T.cross(n); q = [p + T * a * s + B * b * s * 1.1 for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))]; return P.tube(m, [tuple(x) for x in q], .0028, 5, closed=True)


def mats(): return dict(le=P.leather('#2a1a11', key='tack_dark', rough=.42, wear=.35), lb=P.leather('#6a3d20', key='tack_tan', rough=.42, wear=.45), br=P.metal('brass', key='tack_brass'), st=P.metal('nickel', key='tack_steel'), wo=P.cloth('wool', '#3a4436', key='tack_blanket'), pad=P.cloth('canvas', '#8f7d5c', key='tack_pad'), wd=P.wood('dark', key='wood_hame'))


def bridle(S, M, blinkers=True, leather='le'):
    le, br, st = M[leather], M['br'], M['st']; o = []; bit = {}
    # the mouth's corner, cheek, brow and poll, found on the skin from beside the head
    def side(k, y, z): h = S.ray((k * .5, y, z), (-k, 0, 0)); return h[0] if h[0] is not None and h[0].x * k > 0 else S.near((k * .06, y, z))[0]
    for k in (1, -1):
        corner = side(k, 1.285, 1.415); cheek = side(k, 1.13, 1.55); temple = side(k, 1.035, 1.70); bit['R' if k > 0 else 'L'] = corner + Vector((k * .016, 0, 0))
        o.append(strap(S, le, [corner + Vector((0, -.01, .015)), side(k, 1.215, 1.475), cheek, temple, side(k, .985, 1.80), (k * .02, .965, 1.86)], .021)); o.append(ring(st, .036, .0042, corner + Vector((k * .014, -.004, -.004)))); o.append(buckle(S, br, side(k, 1.17, 1.515), (0, .7, -.7)))
        o.append(strap(S, le, [(k * .03, .962, 1.855), side(k, .955, 1.74), side(k, .95, 1.62), (k * .04, .975, 1.50), (0, .985, 1.475)], .016))  # throat lash
        rosette = side(k, 1.03, 1.735); q, n = S.near(rosette, .008); d = P.lathe(br, [(0, 0), (.019, 0), (.02, .003), (.012, .008), (0, .009)], 14); d.data.transform(n.to_track_quat('Z', 'Y').to_matrix().to_4x4()); o.append(P.move(d, *q))
        if blinkers:  # a stiff leather cup standing off beside the eye
            def cup(u, v, k=k):  # u back to front, v down to up; hinged on the cheekpiece, standing off more toward the front
                y, z = 1.035 + .135 * u + .035 * (v - .5), 1.655 - .10 * (1 - v) - .062 * u + .035 * (v - .5); q = side(k, 1.05, 1.62); return (k * (abs(q.x) + .010 + .034 * u ** 1.6 + .010 * math.sin(math.pi * v)), y, z)
            o.append(P.grid(le, 1, 1, 6, 6, cup, thick=.005)); o.append(strap(S, le, [side(k, 1.035, 1.69), side(k, 1.045, 1.62), side(k, 1.075, 1.555)], .03))
    o.append(strap(S, le, [side(-1, 1.03, 1.735), (-.05, 1.085, 1.78), (0, 1.10, 1.79), (.05, 1.085, 1.78), side(1, 1.03, 1.735)], .021)); nose = Vector((0, 1.17, 1.495))
    ax = Vector((0, 1.375 - .965, 1.40 - 1.80)).normalized(); o.append(belt(S, le, nose, (1, 0, 0), Vector((1, 0, 0)).cross(ax), .024, .004, .004, 26))
    return o, bit


def harness(S):
    M = mats(); le, br, st = M['le'], M['br'], M['st']; o, bit = bridle(S, M)
    # the collar: a stuffed ring where neck meets shoulder, its plane leaning back
    up = Vector((0, -.42, 1)).normalized(); L = S.loop((0, .62, 1.22), (1, 0, 0), up, 36, .034); pts = [p for p, _ in L]; pts = [(pts[i - 1] + pts[i] * 2 + pts[(i + 1) % 36]) / 4 for i in range(36)]
    o.append(P.tube(le, [tuple(p) for p in pts], .047, 10, closed=True, radii=[.040 + .018 * max(0, -math.sin(2 * math.pi * i / 36)) for i in range(36)])); fwd = Vector((0, .92, .39)).normalized()
    for k in (1, -1):  # hames: curved bars in the collar's groove, brass balls on top, a trace ring at the draught
        arc = [pts[i] for i in (range(-8, 9) if k > 0 else range(26, 9, -1))]; arc = [p + (p - Vector((0, .62, 1.22))).normalized() * .030 + fwd * .034 for p in arc]; arc.append(arc[-1] + Vector((k * .02, -.02, .07))) if arc[-1].z > arc[0].z else arc.insert(0, arc[0] + Vector((k * .02, -.02, .07)))
        o.append(P.tube(st, [tuple(p) for p in arc], .011, 8)); top = max(arc, key=lambda p: p.z); o.append(P.lathe(br, [(0, -.018), (.013, -.013), (.018, 0), (.013, .013), (0, .018)], 12, *top)); o.append(ring(br, .020, .0035, tuple(max(arc[2:-2], key=lambda p: p.z) + fwd * .012 + Vector((k * .012, 0, .012))), 'y'))
    # pad and girth
    pad = S.loop((0, .20, 1.16), (1, 0, 0), (0, -.06, 1), 44, .006); o.append(ribbon(le, [p for p, _ in pad], [n for _, n in pad], .062, .006, closed=True)); top = [(p, n) for p, n in pad if p.z > 1.28]; top.sort(key=lambda q: q[0].x); o.append(ribbon(le, [p + n * .008 for p, n in top], [n for _, n in top], .105, .022))
    for k in (1, -1):
        t = min(top, key=lambda q: abs(q[0].x - k * .10)); o.append(ring(br, .020, .0038, tuple(t[0] + t[1] * .05), 'y')); tug = min(pad, key=lambda q: abs(q[0].z - 1.12) + (0 if q[0].x * k > 0 else 9)); o.append(ring(le, .046, .012, tuple(tug[0] + Vector((k * .035, 0, -.02))), 'y')); o.append(buckle(S, br, tug[0] + Vector((0, 0, .09)), (0, 0, 1), .024))
        # trace: from the hames along the flank, clear of the skin behind the stifle
        a = Vector((k * .265, .52, 1.10)); tr = [a, (k * .315, .25, 1.075), (k * .332, 0, 1.055), (k * .335, -.3, 1.03), (k * .345, -.6, 1.0), (k * .37, -.95, .965)]; q = catm(tr, 4); o.append(ribbon(le, q, [Vector((k, 0, 0))] * len(q), .034, .007)); o.append(ring(st, .022, .004, tuple(a + Vector((k * .012, .02, 0)))))
        # breeching: round the quarters, hung from the back strap
        br_ = [(k * .335, -.30, 1.03), (k * .32, -.50, 1.05), (k * .27, -.72, 1.07), (k * .16, -.86, 1.09), (0, -.90, 1.10)]; o.append(strap(S, le, br_, .046, .006, .008)); o.append(strap(S, le, [(0, -.42, 1.56), (k * .13, -.45, 1.53), (k * .25, -.50, 1.36), (k * .275, -.55, 1.2), (k * .26, -.60, 1.06)], .022)); o.append(buckle(S, br, (k * .26, -.49, 1.34), (0, 0, 1)))
    o.append(strap(S, le, [(0, .20, 1.52), (0, 0, 1.47), (0, -.2, 1.48), (0, -.42, 1.545), (0, -.62, 1.51), (0, -.745, 1.43)], .026)); o.append(strap(S, le, [(0, .60, .93), (0, .45, .81), (0, .30, .78), (0, .21, .77)], .03)); return o, dict(bit=bit, terret={('R' if k > 0 else 'L'): tuple(min(top, key=lambda q: abs(q[0].x - k * .10))[0] + Vector((0, 0, .055))) for k in (1, -1)})


def saddle(S):
    """An officer's saddle on a folded blanket: seat, flaps, girth, stirrups, a rolled cloak behind, a breast strap and bridle."""
    M = mats(); le, br, st = M['lb'], M['br'], M['st']; o, bit = bridle(S, M, blinkers=False, leather='lb')
    def back(x, y): h = S.ray((x, y, 2), (0, 0, -1)); return h[0], h[1]
    def drape(y0, y1, drop, off, n=22, m=12, m_=None, thick=.006, wav=0.):
        def f(u, v):
            y = y0 + (y1 - y0) * v; a = (u - .5) * 2; s = abs(a) * drop; p, nn = back(0, y); k = 1 if a >= 0 else -1; z, x, q = p.z, 0., p.copy(); step = .02; d = 0  # walk down over the skin
            while d < s - 1e-6: st_ = min(step, s - d); t = Vector((k, 0, 0)) if d == 0 else (Vector((k * abs(nn.z), 0, -abs(nn.x)))).normalized(); q, nn = S.near(q + t * st_); q.y = y; d += st_
            return tuple(q + nn * (off + wav * math.sin(a * 9 + v * 5)))
        return P.grid(m_, 1, 1, n, m, f, thick=thick)
    o.append(drape(-.30, .36, .47, .012, m_=M['wo'], thick=.010, wav=.002)); o.append(drape(-.285, .345, .455, .020, n=18, m=8, m_=M['wo'], thick=.006))
    # flaps, rounded, and panels
    for k in (1, -1):
        def flap(u, v, k=k): y = .02 + (u - .5) * (.33 + .05 * v) + .05 * v; s = .10 + .40 * v * (1 - .10 * abs(2 * u - 1) ** 3); p = S.near((k * (.10 + .27 * min(1, s / .3)), y, 1.50 - max(0, s - .06) * .95))[0]; n = S.near(p)[1]; return tuple(p + n * .040)
        o.append(P.grid(le, 1, 1, 10, 12, flap, thick=.007)); c, n = S.near((k * .32, .06, 1.24)); o.append(ribbon(le, catm([(k * .20, .06, 1.50), (k * .325, .06, 1.33), (k * .365, .065, 1.10), (k * .365, .07, .90)], 5), [Vector((k, 0, .1))] * 16, .028, .004)); o.append(buckle(S, br, (k * .33, .06, 1.27), (0, 0, 1), .02))
        iron = [(k * .365 + a * .058, .07, .90 - .02 + z) for a, z in ((0, .02), (-.55, -.01), (-.95, -.07), (-1, -.115), (1, -.115), (.95, -.07), (.55, -.01))]; o.append(P.tube(st, iron, .0055, 7, closed=True)); o.append(P.box(st, .112, .046, .008, k * .365, .07, .762, bevel=.003))
    def seat(u, v): a = (u - .5) * 2; y = -.215 + .40 * v; h = 1.492 + .115 * (2 * v - .95) ** 2 * (1 if v < .5 else .72) + .012; w = .155 * (1 - .52 * v ** 1.6) * (1 - .25 * (1 - v) ** 6) + .012; return (a * w, y, h - .055 * abs(a) ** 2.6)
    o.append(P.grid(le, 1, 1, 14, 16, seat, thick=.030)); o.append(P.tube(le, [seat(u / 12, 0) for u in range(13)], .014, 8)); o.append(P.tube(le, [seat(u / 8, 1) for u in range(9)], .015, 8)); o.append(belt(S, M['pad'], (0, .16, 1.14), (1, 0, 0), (0, -.02, 1), .085, .006, .006))
    for k in (1, -1): o.append(P.move(P.cushion(M['pad'], .13, .44, .10, 0, 0, 0, puff=.6, n=8), k * .115, -.03, 1.435, ry=k * .42))  # the panels it rests on
    roll = P.lathe(M['wo'], [(0, -.29), (.052, -.285), (.062, -.26), (.062, .26), (.052, .285), (0, .29)], 14, axis='x'); o.append(P.move(roll, 0, -.29, 1.555)); [o.append(P.move(ring(le, .066, .006, (0, 0, 0)), k * .17, -.29, 1.555)) for k in (1, 0, -1)]
    o.append(strap(S, le, [(-.25, .20, 1.20), (-.245, .45, 1.17), (-.20, .62, 1.14), (0, .72, 1.13), (.20, .62, 1.14), (.245, .45, 1.17), (.25, .20, 1.20)], .032, .005, .007)); d = P.lathe(br, [(0, 0), (.03, 0), (.032, .004), (.014, .010), (0, .012)], 16, axis='y'); o.append(P.move(d, 0, .745, 1.13)); return o, dict(bit=bit, seat=(0, -.02, 1.545), stirrup={'R': (.365, .07, .775), 'L': (-.365, .07, .775)})


# --- hair ----------------------------------------------------------------------------------------------------------
def hair_picture(path, w=512, h=512, cols=4):
    """Four locks side by side: strands with soft tips, brightness and alpha. Root at the top."""
    import cairocffi as cairo
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h); c = cairo.Context(s); r = np.random.default_rng(4); cw = w / cols
    for k in range(cols):
        x0 = k * cw; n = 190
        for i in range(n):
            u = r.uniform(.12, .88); a = x0 + u * cw; ln = h * (1 - .50 * abs(u - .5) * 2 * r.uniform(.4, 1) - r.uniform(0, .30)); g = r.uniform(.16, 1.) ** 1.3 * (.40 + .60 * i / n); pull = (x0 + cw * (.5 + (u - .5) * r.uniform(.15, .8)) - a); b = r.normal(0, cw * .05)
            for seg in range(12):
                t0, t1 = seg / 12, (seg + 1.25) / 12; f = lambda t: (a + pull * t ** 1.6 + b * math.sin(t * math.pi * 1.3), ln * t); c.move_to(*f(t0)); c.line_to(*f(t1)); c.set_line_width(max(.5, 3.4 * (1 - t0) ** .7)); q = g * (1 - .15 * t0); c.set_source_rgba(q, q, q, 1); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
    a = np.frombuffer(s.get_data(), np.uint8).reshape(h, w, 4).astype(np.float32) / 255; al = a[..., 3]; col = np.where(al > .02, a[..., 0] / np.maximum(al, .02), 0)
    # colour runs out past the strands so their edges never go dark
    import cv2
    m = (al > .3).astype(np.uint8); f = (col * 255).astype(np.uint8); f = cv2.inpaint(f, 1 - m, 5, cv2.INPAINT_TELEA) if (1 - m).any() else f; out = np.dstack([f, f, f, (al * 255).astype(np.uint8)]); from PIL import Image; Image.fromarray(out, 'RGBA').save(path)


def card(bm, uvl, path, nor, w, col, taper=.55, root=1.):
    n = len(path); R = []
    for i, p in enumerate(path):
        T = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized(); S = T.cross(nor[i]).normalized(); k = i / (n - 1); ww = w * (1 - (1 - taper) * k) * (root + (1 - root) * min(1, k * 3)); R.append((bm.verts.new(p - S * ww / 2), bm.verts.new(p + S * ww / 2), k))
    for a, b in zip(R, R[1:]):
        f = bm.faces.new((a[0], a[1], b[1], b[0]))
        for l, (u, v) in zip(f.loops, ((0, a[2]), (1, a[2]), (1, b[2]), (0, b[2]))): l[uvl].uv = ((col + .04 + u * .92) / 4, 1 - v * .985 - .005)


def hair(S, share=1., seed=2):
    """Mane over his right side, forelock, tail. share: how many of the cards (a far level keeps fewer, wider ones)."""
    import bmesh
    r = np.random.default_rng(seed); bm = bmesh.new(); uvl = bm.loops.layers.uv.new('sheet'); wide = share ** -.7
    crest = catm([(0, .955, 1.875), (0, .90, 1.86), (0, .80, 1.80), (0, .70, 1.72), (0, .60, 1.64), (0, .50, 1.575), (0, .43, 1.545)], 10); crest = [S.ray((0, p.y, 2.2), (0, 0, -1))[0] for p in crest]
    for layer, (cnt, ln, lift) in enumerate(((52, .40, .008), (52, .46, .018), (34, .36, .028))):
        for i in range(int(cnt * share)):
            # each lock is rooted under the skin past the crest, and short beside the ears
            t = (i + r.uniform(.1, .9)) / int(cnt * share) * (len(crest) - 1); j = int(t); p = crest[j].lerp(crest[min(j + 1, len(crest) - 1)], t - j); L = ln * (.8 + .4 * r.random()) * (.72 + .5 * math.sin(math.pi * min(1, t / (len(crest) - 1) + .12))); side = 1; tan = (crest[min(j + 2, len(crest) - 1)] - crest[max(0, j - 2)]).normalized(); tan = tan if tan.y > 0 else -tan; L *= .30 + .70 * min(1, t / (len(crest) - 1) / .22); path, nor = [p + Vector((-side * .020, 0, -.016)), p + Vector((side * .004, 0, .003 + lift * .45))], [Vector((side * .15, -tan.z, tan.y)).normalized()] * 2; q = p.copy(); lean = r.normal(-.12, .10)
            for s in range(1, 6):
                q = q + (Vector((side * .55, lean, -.35)) if s == 1 else Vector((side * .05, lean, -1))).normalized() * L / 5; c, n = S.near(q); q = c + n * (lift + .004 * s) if (q - c).length < .07 or (q - c).dot(n) < 0 else q; path.append(q.copy()); nor.append(n)
            card(bm, uvl, path, nor, .058 * wide * r.uniform(.8, 1.2), r.integers(4), .7)
    for i in range(max(4, int(24 * share))):  # forelock, between the ears and down the forehead
        x = r.uniform(-.042, .042); q, n = S.near((x * .6, .975, 1.90), .006); path, nor = [q - n * .018 - Vector((0, .012, 0)), q.copy()], [n, n]; L = r.uniform(.15, .24)
        for s in range(1, 6): T = Vector((x * .8, .75, -.66)); T = (T - n * T.dot(n)).normalized(); c, n = S.near(q + T * L / 5); q = c + n * (.007 + .003 * s); path.append(q.copy()); nor.append(n)
        card(bm, uvl, path, nor, .046 * wide, r.integers(4), .6)
    dock = catm([(0, -.775, 1.408), (0, -.87, 1.345), (0, -.915, 1.24), (0, -.93, 1.10)], 8)
    for layer, (cnt, ln, rad) in enumerate(((22, .62, .016), (30, .74, .034), (30, .84, .050))):
        for i in range(int(cnt * share)):
            t = (r.uniform(0, .92) if layer < 2 else r.uniform(0, .5)) if i % 4 else r.uniform(0, .08); p = dock[int(t * (len(dock) - 1))]; a = 2 * math.pi * (i + r.random()) / max(1, int(cnt * share)); d = Vector((math.sin(a), -math.cos(a) * .8, 0)); path, nor = [p - Vector((0, 0, -.012)) - d * .004], [(d + Vector((0, 0, .1))).normalized()]; q = path[0].copy(); L = ln * r.uniform(.85, 1.1)
            for s in range(1, 8): k = s / 7; q = p + d * (rad * math.sin(math.pi * min(1, .25 + k * .75)) * 1.35 + .010) + Vector((0, -.045 * math.sin(k * 1.8), -L * k)); path.append(q.copy()); nor.append((d + Vector((0, 0, .15))).normalized())
            card(bm, uvl, path, nor, .075 * wide, r.integers(4), .75, .35)
    me = bpy.data.meshes.new('hair'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('hair', me); bpy.context.collection.objects.link(o)
    # light it as one soft body: normals lean out from the neck and the tail, not from each card
    N = []
    for v in me.vertices:
        if v.co.y < -.7: c = Vector((0, -.90, v.co.z)); n = (v.co - c); n.z = .12; N.append(n.normalized())
        else: _, n = S.t.find_nearest(v.co)[:2]; N.append((n + Vector((0, 0, .25))).normalized())
    for p in me.polygons: p.use_smooth = True
    me.normals_split_custom_set_from_vertices(N); return o
