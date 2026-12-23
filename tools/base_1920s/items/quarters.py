"""The officer's quarters: a four-poster, a pedestal desk and its swivel chair, a mirrored wardrobe, an iron strongbox
with a swinging door, and Poly Haven's commode, nightstand, sofa and armchair."""
import math, random
from parts import *
from bake import ph_model


def mahog(**o): return wood('mahogany', **{'color': '#4c2819', 'wear': .25, 'wear_color': '#86502e', 'rough': .3, 'grime': .4, **o})
def brass(): return metal('brass')


def stud(m, x, y, z, r=.008, face='y'):
    """A domed brass nail head standing proud of a face: 'y' the front, '-x'/'x' the sides, 'z' the top."""
    o = lathe(m, [(r, 0), (r * .7, r * .55), (0, r * .72)], 6)
    rot = {'y': dict(rx=math.pi / 2), 'x': dict(ry=math.pi / 2), '-x': dict(ry=-math.pi / 2), 'z': {}, '-y': dict(rx=-math.pi / 2)}[face]
    return move(o, x, y, z, **rot)


def rosette(m, x, y, z, r=.016):
    return lathe(m, [(0, 0), (r, 0), (r * .95, .004), (r * .6, .005), (r * .45, .009), (0, .011)], 14) if x is None else move(lathe(m, [(r, 0), (r * .95, .004), (r * .6, .005), (r * .45, .009), (0, .011)], 14), x, y, z, rx=math.pi / 2)


def pull(o, x, y, z, w=.085):
    """A brass drop handle on a front face at y (front is -y)."""
    br = brass()
    for s in (-1, 1): o.append(rosette(br, x + s * w / 2, y, z, .015))
    o.append(tube(br, [(x - w / 2, y - .01, z), (x - w * .42, y - .022, z - .022), (x, y - .024, z - .032), (x + w * .42, y - .022, z - .022), (x + w / 2, y - .01, z)], .0048, 7, smooth_path=3))


def keyhole(o, x, y, z):
    o.append(extrude(brass(), [(-.009, -.016), (.009, -.016), (.012, .004), (.007, .016), (-.007, .016), (-.012, .004)], .004, 'y', x, y - .002, z))
    o.append(box(mat('hole', '#0d0a08', rough=.9), .0045, .003, .012, x, y - .0045, z - .008))


def drawer(o, m, x, y, z, w, h, pulls=1, lock=True):
    """A drawer front proud of the carcass with its shadow gap, a cock bead and brass."""
    o.append(box(mat('gap', '#120b07', rough=.9), w + .008, .004, h + .008, x, y - .001, z - .004))
    o.append(box(m, w, .018, h, x, y - .009, z, bevel=.004, grain='x'))
    b = .012
    ring_strip(o, m, x, y - .02, z + b, w - 2 * b, h - 2 * b, .006, .006)
    for k in range(pulls): pull(o, x + (0 if pulls == 1 else (k * 2 - 1) * w * .27), y - .018, z + h * .55)
    if lock and h > .09: keyhole(o, x, y - .018, z + h - .032)


def ring_strip(o, m, x, y, z, w, h, b, t, grain='x'):
    """One mitred moulding round a rectangle (its foot at z), b wide and t deep: a single mesh (the material rounds its
    edges), so the far copies can reduce it."""
    out = [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]; inn = [(-w / 2 + b, b), (-w / 2 + b, h - b), (w / 2 - b, h - b), (w / 2 - b, b)]
    o.append(extrude(m, out, t, 'y', x, y, z, grain=grain, holes=[inn]))


def framed_panel(o, m, x, y, z, w, h, fw=.06, face=-1, t=.022, field=True, bead=True):
    """Frame and raised panel in an xz face whose outer side looks along face*y."""
    s = face
    for dx in (-w / 2 + fw / 2, w / 2 - fw / 2): o.append(box(m, fw, t, h, x + dx, y, z, bevel=.003, grain='z'))
    for dz in (0, h - fw): o.append(box(m, w - 2 * fw, t, fw, x, y, z + dz, bevel=.003, grain='x'))
    if field:
        o.append(box(m, w - 2 * fw + .004, t * .4, h - 2 * fw + .004, x, y - s * t * .2, z + fw - .002, grain='z'))
        o.append(box(m, w - 2 * fw - .05, t * .6, h - 2 * fw - .05, x, y + s * t * .1, z + fw + .025, bevel=.012, grain='z'))
    if bead: ring_strip(o, m, x, y + s * t * .38, z + fw, w - 2 * fw, h - 2 * fw, .012, .014)


def moulding(o, m, w, d, z, prof, y=0):
    """A mitred moulding round a w x d carcass: prof [(out, height), ...] bottom to top."""
    n = len(prof); pts = []
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        pts.append([(sx * (w / 2 + p), y + sy * (d / 2 + p), z + h) for p, h in prof])
    import bmesh
    from parts import _obj
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in c] for c in pts]
    for k in range(4):
        A, B = V[k], V[(k + 1) % 4]
        for i in range(n - 1): bm.faces.new((A[i], B[i], B[i + 1], A[i + 1]))
    bm.faces.new([V[k][-1] for k in range(4)]); bm.faces.new([V[k][0] for k in (3, 2, 1, 0)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o.append(_obj(bm, m, smooth=35, grain='x'))


def buttoned(o, m, f, w, h, nx, nz, rows, cols, depth=.045, br=.011, button=None):
    """A deep-buttoned upholstered face. f(u, v) -> (point, outward normal) on the backing; the leather puffs out along the
    normal between buttons set on a diamond lattice, with creases running between them."""
    du, dv = 1 / (cols + 1), 1 / (rows + 1); B = []
    for j in range(rows):
        odd = j % 2
        for i in range(cols - odd): B.append(((i + 1 + odd * .5) * du, (j + 1) * dv))

    def surf(u, v):
        p, n = f(u, v)
        a, b = (u / du) * 1.0, (v / dv) * .5
        crease = min(abs(math.sin(math.pi * (a + b))), abs(math.sin(math.pi * (a - b))))
        d = min(math.hypot((u - x) * w, (v - z) * h) for x, z in B)
        edge = min(1, min(u, 1 - u) * w / .05, min(v, 1 - v) * h / .05) ** .5
        k = depth * edge * (.3 + .7 * min(1, d / (w * du * .75)) ** .6) * (.82 + .18 * crease ** .4)
        return (p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k)
    o.append(grid(m, 1, 1, nx, nz, surf))
    for x, z in B:
        p = surf(x, z); n = f(x, z)[1]; d = Vector(n).normalized()
        b = lathe(button or m, [(br, 0), (br * .9, br * .45), (br * .5, br * .75), (0, br * .85)], 10)
        b.data.transform(Matrix.Translation(Vector(p) - d * .002) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()); o.append(b)


def canopy_bed():
    """A mahogany four-poster: turned posts, panelled head, a tester with a fringed valance, curtains tied back."""
    m = mahog(); br = brass(); W, L_ = 1.55, 2.08; o = []; TOP = 2.22
    vel = cloth('velvet', '#5c1c1f', wear=0, grime=.5); gold = cloth('cotton', '#b08a3c', rough=.7)
    px, py = W / 2, L_ / 2
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * px, sy * py
            o.append(lathe(m, [(0, 0), (.04, 0), (.055, .03), (.058, .07), (.04, .11), (.032, .14)], 16, x, y, 0))
            o.append(box(m, .11, .11, .46, x, y, .14, bevel=.01, seg=2))
            for dz in (.2, .5): o.append(box(m, .122, .122, .022, x, y, dz, bevel=.008))
            prof = [(.03, .6), (.062, .62), (.066, .65), (.045, .68), (.038, .71), (.058, .78), (.066, .86), (.052, .96), (.036, 1.04), (.05, 1.07), (.05, 1.09), (.036, 1.12), (.043, 1.2), (.04, 1.6), (.03, 2.04), (.045, 2.06), (.046, 2.09), (.03, 2.12), (.03, TOP)]
            o.append(lathe(m, prof, 12, x, y, 0))
            o.append(box(m, .12, .12, .13, x, y, TOP - .01, bevel=.01))
            o.append(lathe(m, [(.04, 0), (.022, .025), (.018, .045), (.042, .075), (.046, .105), (.028, .14), (.01, .155), (.014, .17), (0, .19)], 16, x, y, TOP + .12))
    # rails
    for sx in (-1, 1):
        o.append(box(m, .05, L_ - .1, .2, sx * px, 0, .3, bevel=.008, grain='y'))
        for dz in (.3, .48): o.append(box(m, .066, L_ - .12, .022, sx * px, 0, dz, bevel=.009, grain='y'))
    o.append(box(m, W - .1, .05, .2, 0, -py, .3, bevel=.008)); [o.append(box(m, W - .12, .066, .022, 0, -py, dz, bevel=.009)) for dz in (.3, .48)]
    # footboard and headboard: one board each, with fields and mouldings standing proud of it (nothing stacked inside
    # anything, so the low copy stays clean)
    pm = mahog(key='bed_panel', grime=0, contrast=1.2)

    def panels(yf, z, w, h, n):
        for i in range(n):
            x = (i - (n - 1) / 2) * w / n; pw, ph = w / n - .09, h - .09
            o.append(box(pm, pw - .09, .012, ph - .09, x, yf - .006, z + .09, grain='z'))
            for dz in (.03, h - .058): o.append(box(m, pw + .034, .018, .028, x, yf - .008, z + dz, grain='x'))
            for dx in (-pw / 2 - .003, pw / 2 + .003): o.append(box(m, .028, .018, h - .116, x + dx, yf - .008, z + .058, grain='z'))
    o.append(box(pm, W - .09, .04, .31, 0, -py, .49, grain='x')); panels(-py - .02, .5, W - .12, .29, 1)
    o.append(box(m, W - .06, .06, .035, 0, -py, .8, bevel=.012, seg=2))
    o.append(box(pm, W - .09, .036, .9, 0, py, .32, grain='z')); panels(py - .018, .58, W - .12, .6, 3)
    crest = [(-W / 2 + .05, 0)] + [(x, .06 + .16 * math.cos(x / (W / 2 - .05) * math.pi / 2) ** 1.5 + .025 * math.cos(x * 14)) for x in [(-W / 2 + .05) + (W - .1) * i / 28 for i in range(29)]] + [(W / 2 - .05, 0)]
    o.append(extrude(m, crest, .04, 'y', 0, py - .012, 1.18, bevel=.008))
    o.append(tube(m, [(x, py - .034, 1.18 + h - .008) for x, h in crest[1:-1]], .014, 8))
    for dx, r in ((0, .055), (-.2, .032), (.2, .032)): o.append(move(lathe(m, [(r, 0), (r * .9, .012), (r * .55, .016), (r * .4, .026), (0, .03)], 18), dx, py - .032, 1.27, rx=math.pi / 2))
    # mattress, bedding
    linen = cloth('linen', '#ded6c2'); o.append(cushion(cloth('cotton', '#cfc6ae'), W - .13, L_ - .13, .24, 0, 0, .42, puff=.18, n=3))
    quilt = cloth('cotton', '#8f6a3c', rough=.75, bump=.35, grime=.8, grime_dist=.04); hw = W / 2 - .068; top = .668

    def cover(u, v):
        x = (u - .5) * 2; a = abs(x) * (hw + .24); y = -py + .085 + v * 1.5
        q = abs(math.sin(math.pi * (a * math.copysign(1, x) + y) / .22)) ** .35 * abs(math.sin(math.pi * (a * math.copysign(1, x) - y) / .22)) ** .35
        puff = .017 * q
        if a <= hw - .03: return (math.copysign(a, x), y, top + puff + .004 * math.sin(7 * y + 4 * x))
        d = a - (hw - .03); t = min(d / .06, math.pi / 2)
        z = top - .05 * (1 - math.cos(t)) - max(0, d - .06 * math.pi / 2) * .97
        X = hw - .03 + .055 * math.sin(t) + .016 * math.sin(13 * y) * max(0, d - .09) * 5
        return (math.copysign(X + puff * math.sin(t), x), y, z + puff * math.cos(t))
    o.append(grid(quilt, 1, 1, 24, 22, cover, thick=.006))
    for u in (0, 1): o.append(tube(vel, [cover(u, v / 14) for v in range(15)], .013, 6))
    o.append(grid(linen, 1, 1, 18, 3, lambda u, v: (lambda p: (p[0] * 1.012, -py + 1.42 + .24 * v, p[2] + .016 + .016 * math.sin(math.pi * v) - (0 if abs(u - .5) * 2 * (hw + .24) < hw else .006)))(cover(u, .9)), thick=.012))
    for sx in (-1, 1):
        o.append(cushion(linen, .62, .4, .17, sx * .345, py - .34, .665, puff=.78, n=5, square=4, sag=.025))
    o.append(move(lathe(vel, [(0, 0), (.06, .005), (.085, .03), (.088, .6), (.085, 1.19), (.06, 1.215), (0, 1.22)], 20, axis='x'), -.61, py - .66, .76))
    for x in (-.54, .54): o.append(move(lathe(gold, [(.093, 0), (.096, .012), (.093, .024)], 20, axis='x'), x - .012, py - .66, .76))
    # tester: rails, cornice, a gathered canopy and a scalloped valance with fringe
    moulding(o, m, W + .02, L_ + .02, TOP - .02, [(.045, 0), (.06, .02), (.06, .06), (.085, .085), (.09, .11), (.055, .125)])
    o.append(grid(cloth('linen', '#cbbd97'), 1, 1, 14, 14, lambda u, v: ((u - .5) * (W + .08), (v - .5) * (L_ + .08), TOP + .128 + .035 * math.sin(math.pi * u) * math.sin(math.pi * v) + .006 * math.sin(40 * math.atan2(v - .5, u - .5)))))

    def valance(a, b, out, n=42):
        a, b = Vector(a), Vector(b); d = b - a; N = Vector(out)

        def drop(u): return .17 + .045 * abs(math.sin(math.pi * u * 6))
        def f(u, v): return tuple(a + d * u + N * (.012 * math.sin(u * d.length * 55) * v + .004) - Vector((0, 0, drop(u) * v)))
        o.append(grid(vel, 1, 1, n, 3, f, thick=.008))
        o.append(tube(gold, [Vector(f(i / n, .97)) + N * .006 for i in range(n + 1)], .008, 4))
        for i in range(1, 6): p = Vector(f(i / 6, 1)); o.append(lathe(gold, [(0, -.075), (.022, -.07), (.012, -.035), (.006, -.028), (.014, -.014), (0, 0)], 8, p.x + N.x * .01, p.y + N.y * .01, p.z))
    ex, ey = W / 2 + .055, L_ / 2 + .055
    valance((-ex, -ey, TOP), (ex, -ey, TOP), (0, -1, 0)); valance((ex, -ey, TOP), (ex, ey, TOP), (1, 0, 0)); valance((-ex, ey, TOP), (-ex, -ey, TOP), (-1, 0, 0))

    def curtain(x, y, dx, dy, width, bottom):
        """Hung along (dx, dy) from the post at (x, y): wide at the tester, drawn in at the tie, spilling below."""
        TIE = 1.12; H = TOP - bottom; nx_, ny_ = -dy, dx

        def f(u, v):
            z = TOP - .02 - v * H
            if z > TIE: k = ((z - TIE) / (TOP - TIE)) ** 1.6; w = .1 + (width - .1) * k
            else: k = (TIE - z) / (TIE - bottom); w = .1 + (width * .6 - .1) * min(1, k * 1.8) ** .7
            amp = .012 + .028 * min(1, w / width)
            off = amp * math.sin(u * 2 * math.pi * 4 + .6 * math.sin(3 * v)) + .006 * math.sin(u * 31 + v * 9)
            s = .045 + u * w
            return (x + dx * s + nx_ * off, y + dy * s + ny_ * off, z + (0 if v < 1 else .012 * math.sin(u * 2 * math.pi * 5)))
        o.append(grid(vel, 1, 1, 22, 10, f, thick=.008))
        c = (x + dx * .09, y + dy * .09, TIE)
        o.append(tube(gold, [(c[0] + .085 * math.cos(a) * (1 if dx else .75), c[1] + .085 * math.sin(a) * (1 if dy else .75), TIE + .02 * math.cos(a)) for a in (i * math.pi / 8 for i in range(16))], .011, 6, closed=True))
        tx, ty = c[0] + dx * .085 + nx_ * .02, c[1] + dy * .085
        o.append(tube(gold, [(tx, ty, TIE), (tx, ty, TIE - .11)], .005, 5))
        o.append(lathe(gold, [(0, -.1), (.03, -.095), (.018, -.04), (.008, -.03), (.02, -.012), (0, 0)], 10, tx, ty, TIE - .11))
    for sx in (-1, 1):
        curtain(sx * px, py, -sx, 0, .42, .32)
        curtain(sx * (px + .02), py, 0, -1, .55, .12)
        curtain(sx * (px + .02), -py, 0, 1, .42, .12)
    return o


def writing_desk():
    """A pedestal desk: nine drawers, a tooled green leather top, blotter, inkstand, pen and papers."""
    m = mahog(); br = brass(); o = []; W, D, H = 1.44, .74, .775; pw = .43
    for sx in (-1, 1):
        x = sx * (W / 2 - .03 - pw / 2)
        o.append(box(m, pw, D - .09, H - .045 - .09, x, 0, .09, bevel=.004, grain='z'))
        moulding(o, m, pw, D - .09, 0, [(.012, 0), (.022, .012), (.022, .06), (.012, .072), (.008, .09), (-.004, .1)]) if False else None
        o.append(box(m, pw + .045, D - .045, .065, x, 0, .012, bevel=.012, seg=2)); o.append(box(m, pw + .022, D - .068, .022, x, 0, .077, bevel=.009, seg=2))
        for fx in (-1, 1):
            for fy in (-1, 1): o.append(box(m, .075, .075, .016, x + fx * (pw / 2 - .02), fy * (D / 2 - .06), 0, bevel=.004))
        f = -(D - .09) / 2
        for z, h in ((.112, .2), (.325, .15), (.488, .115)): drawer(o, m, x, f, z, pw - .06, h, lock=z > .4)
        for px in (-pw / 2 + .013, pw / 2 - .013): o.append(box(m, .026, .012, .51, x + px, f - .006, .1, bevel=.005, grain='z'))
        framed_panel(o, m, x, (D - .09) / 2 + .006, .105, pw, .5, fw=.055, face=1, t=.014, bead=False)
        for s in (-1, 1):  # side panels
            h_ = []; framed_panel(h_, m, 0, 0, .105, D - .09, .5, fw=.065, face=-1, t=.014, bead=False)
            move(h_, x + s * (pw / 2 + .004), 0, 0, rz=s * math.pi / 2); o += h_
    # frieze with its three drawers
    f = -(D - .06) / 2
    for sx in (-1, 1): o.append(box(m, pw + .01, D - .06, .125, sx * (W / 2 - .03 - pw / 2), 0, H - .17, bevel=.004, grain='x'))
    o.append(box(m, W - .06 - 2 * pw, D - .1, .125, 0, .02, H - .17, bevel=.004))
    for sx in (-1, 1): drawer(o, m, sx * (W / 2 - .03 - pw / 2), f, H - .158, pw - .06, .1)
    drawer(o, m, 0, f + .001, H - .158, W - .1 - 2 * pw, .1)
    o.append(box(m, W - .06 - 2 * pw, .018, .3, 0, D / 2 - .1, .34, bevel=.004))  # modesty board
    for x in (-(W / 2 - .03 - pw), W / 2 - .03 - pw):
        o.append(extrude(m, [(0, 0), (.09 * (1 if x < 0 else -1), 0), (.075 * (1 if x < 0 else -1), -.015), (.03 * (1 if x < 0 else -1), -.035), (.012 * (1 if x < 0 else -1), -.085), (0, -.095)], .02, 'y', x, f + .012, H - .17, bevel=.004))
    moulding(o, m, W - .06, D - .06, H - .05, [(0, 0), (.012, .006), (.028, .016), (.03, .038), (.022, .045), (.012, .05)])
    top = H
    lea = leather('#2f4a32', key='desk_leather', rough=.42, wear=.3, wear_color='#6a7a50', bevel=.001)
    o.append(box(lea, W - .17, D - .17, .003, 0, 0, top, grain='x'))
    gilt = metal('gold')
    for ins, b_ in ((0, .006), (.017, .0035)):
        w_, d_ = (W - .208 - 2 * ins) / 2, (D - .208 - 2 * ins) / 2
        o.append(extrude(gilt, [(-w_, -d_), (w_, -d_), (w_, d_), (-w_, d_)], .0012, 'z', 0, 0, top + .0026, holes=[[(-w_ + b_, -d_ + b_), (-w_ + b_, d_ - b_), (w_ - b_, d_ - b_), (w_ - b_, -d_ + b_)]]))
    top += .003
    # blotter
    o.append(box(leather('#4a1f18', key='blot_lea'), .56, .38, .008, -.02, -.07, top, bevel=.003))
    o.append(box(mat('blot_paper', '#6f8a78', rough=.95, spots=.25, spot_color='#3c4a5a', spot_scale=25, grime=.2), .5, .36, .003, -.02, -.07, top + .008))
    for sx in (-1, 1): o.append(extrude(leather('#4a1f18', key='blot_lea'), [(0, 0), (sx * -.07, 0), (0, .36)][::(1 if sx > 0 else -1)] if False else [(-.035, -.19), (.035, -.19), (.035, .19), (-.035, .19)], .006, 'z', -.02 + sx * .255, -.07, top + .013, bevel=.002))
    ink = mat('ink_line', '#2b2a33', rough=.7, grime=0)
    paper = mat('paper', '#e3dac0', rough=.9, spots=.12, spot_color='#b59d6e', spot_scale=14, grime=.25)

    def sheet(x, y, z, rz, lines=9, w=.21, h=.29):
        s = [box(paper, w, h, .0016)]
        r = random.Random(int(x * 1000) + 5)
        for i in range(lines): k = r.uniform(.55, .82); s.append(box(ink, w * k, .0032, .0005, -(w * (.82 - k)) / 2, h * .32 - i * h * .072, .0016))
        move(s, x, y, z, rz=rz); o.extend(s)
    sheet(-.07, -.09, top + .011, .09, lines=6)
    for k, rz in enumerate((-.05, .11, -.12)): sheet(-.45 + k * .008, -.02 - k * .004, top + k * .0018, rz, lines=5 if k == 2 else 0)
    o.append(lathe(mat('wax', '#7a1712', rough=.3), [(.017, 0), (.019, .004), (.012, .007), (0, .006)], 14, -.42, -.12, top + .0054))
    # inkstand: a tray on bun feet, two glass wells with brass caps, a pen in the groove
    iy = .2
    o.append(box(mahog(key='ebony_tray', color='#2a140e'), .34, .15, .022, .02, iy, top + .012, bevel=.007, seg=2))
    for sx in (-1, 1):
        for sy in (-1, 1): o.append(lathe(br, [(0, 0), (.012, .002), (.015, .008), (.01, .012)], 10, .02 + sx * .15, iy + sy * .056, top))
    for sx in (-1, 1):
        x = .02 + sx * .095
        o.append(lathe(mat('well', '#0b1220', rough=.05, grime=.2), [(.032, 0), (.036, .006), (.036, .046), (.028, .056), (.016, .058)], 8, x, iy + .02, top + .034, smooth=25))
        o.append(lathe(br, [(.02, 0), (.022, .004), (.022, .012), (.012, .018), (.006, .02), (.008, .028), (0, .031)], 14, x, iy + .02, top + .09))
    o.append(tube(mat('pen', '#151110', rough=.2), [(-.09, iy - .045, top + .04), (.09, iy - .045, top + .04)], .0055, 8))
    o.append(tube(br, [(.09, iy - .045, top + .04), (.115, iy - .045, top + .04), (.135, iy - .045, top + .037)], .004, 6, radii=[.0056, .0045, .0006]))
    # a stack of files and a paper knife
    for k, col in enumerate(('#7c6640', '#59432c', '#8a7750')):
        o.append(box(mat('folder%d' % k, col, rough=.85, grime=.4), .25, .32, .022, .48 + .006 * k, .06 - .004 * k, top + k * .024, bevel=.003, rot=Matrix.Rotation(.06 - .07 * k, 3, 'Z')))
        o.append(box(paper, .236, .006, .016, .48 + .006 * k, -.1 - .004 * k, top + k * .024 + .003, rot=Matrix.Rotation(.06 - .07 * k, 3, 'Z')))
    o.append(tube(br, [(.3, -.24, top + .005), (.36, -.22, top + .005), (.5, -.17, top + .004)], .006, 6, radii=[.008, .006, .001], flat=.45))
    return o


def leather_chair():
    """An oxblood swivel wing chair: deep-buttoned back, scrolled arms, brass nails, a four-footed iron-screw base."""
    lea = leather('#4c1612', key='oxblood', rough=.4, wear=.28, wear_color='#80432a'); m = mahog(); br = brass(); o = []
    # base
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2; c, s = math.cos(a), math.sin(a)
        o.append(tube(m, [(c * .045, s * .045, .19), (c * .14, s * .14, .165), (c * .25, s * .25, .085), (c * .33, s * .33, .062)], .03, 10, smooth_path=4, radii=[.036, .03, .023, .022]))
        o.append(lathe(br, [(.026, 0), (.028, .02), (.02, .032), (0, .034)], 12, c * .33, s * .33, .046))
        o.append(move(lathe(br, [(0, 0), (.022, 0), (.028, .006), (.028, .018), (.022, .024), (0, .024)], 14, axis='x'), c * .33 - .012, s * .33, .028))
        o.append(box(metal('iron'), .03, .008, .03, c * .33, s * .33, .03, bevel=.002))
    o.append(lathe(m, [(0, .13), (.07, .13), (.085, .15), (.06, .18), (.045, .2), (.055, .23), (.042, .25), (0, .25)], 24))
    o.append(lathe(metal('iron'), [(.028, .25), (.028, .33)] + [(.028 + (.006 if i % 2 else 0), .33 + i * .006) for i in range(9)] + [(.028, .39)], 16))
    o.append(box(metal('cast'), .3, .3, .02, 0, 0, .375, bevel=.006))
    # seat
    o.append(box(m, .66, .62, .05, 0, -.01, .39, bevel=.012, seg=2))
    o.append(box(lea, .64, .6, .065, 0, -.01, .44, bevel=.02, seg=3))
    o.append(cushion(lea, .46, .52, .11, 0, -.05, .485, puff=.45, n=12, square=8))
    o.append(tube(lea, [(sx * .222, sy * .252 - .05, .54) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .007, 6, closed=True))
    for i in range(17): x = -.3 + i * .6 / 16; o.append(stud(br, x, -.31, .462, .009))
    for sx, face in ((-1, '-x'), (1, 'x')):
        for i in range(14): o.append(stud(br, sx * .32, -.29 + i * .56 / 13, .462, .009, face))
    # arms: a slab with a scrolled roll on top, nailed round the front
    for sx in (-1, 1):
        x = sx * .285
        o.append(box(lea, .085, .5, .19, x, -.02, .49, bevel=.025, seg=3))
        o.append(tube(lea, [(x + sx * .018, -.285, .7), (x + sx * .018, -.1, .695), (x + sx * .012, .1, .705), (x, .24, .74)], .062, 18, smooth_path=4))
        o.append(move(lathe(lea, [(.065, 0), (.068, .012), (.05, .03), (.022, .036), (0, .037)], 20), x + sx * .018, -.28, .7, rx=math.pi / 2))
        o.append(box(lea, .085, .04, .2, x, -.27, .49, bevel=.018, seg=3))
        for k in range(14): a = k * 2 * math.pi / 14; o.append(stud(br, x + sx * .018 + .052 * math.cos(a), -.309, .7 + .052 * math.sin(a), .0085))
        for k in range(6): o.append(stud(br, x, -.291, .51 + k * .027, .0085))
        o.append(tube(m, [(x, -.28, .39), (x, -.3, .44), (x, -.29, .49)], .022, 8))
    # back: raked, curved, buttoned

    def back(u, v):
        x = (u - .5) * .56; top = 1.2 + .07 * math.cos(x / .28 * math.pi / 2)
        z = .53 + v * (top - .53); y = .2 + (z - .53) * .17 - .06 * (abs(x) / .28) ** 2.5
        return (x, y, z), (0, -.98, .17)
    buttoned(o, lea, back, .56, .7, 34, 40, 5, 4, depth=.045, br=.014, button=leather('#38100c', key='oxblood_button', rough=.3))

    def rear(u, v):
        p, _ = back(1 - u, v); return (p[0] * 1.02, p[1] + .085, p[2])
    o.append(grid(lea, 1, 1, 12, 14, rear))
    rim = [back(0, i / 12)[0] for i in range(13)] + [back(i / 14, 1)[0] for i in range(1, 15)] + [back(1, 1 - i / 12)[0] for i in range(1, 13)]
    o.append(tube(lea, [(p[0], p[1] + .042, p[2]) for p in rim], .048, 14, smooth_path=2))
    for i in range(0, len(rim)): p = rim[i]; o.append(stud(br, p[0] * 1.08, p[1] - .003, p[2] + (.022 if 12 <= i <= 26 else 0), .0085))
    # wings
    for sx in (-1, 1):
        wing = [(.24, .72), (.09, .76), (.055, .84), (.045, .93), (.08, 1.02), (.12, 1.12), (.2, 1.19), (.33, 1.2), (.29, .72)]
        o.append(extrude(lea, wing, .058, 'x', sx * .292, 0, 0, bevel=.022, seg=3, smooth=60))
        o.append(tube(lea, [(sx * .318, y, z) for y, z in wing[:8]], .009, 6, smooth_path=3))
        for k, (y, z) in enumerate(wing[1:7]):
            a, b = wing[k], wing[k + 1]
            for t in (0, .5): o.append(stud(br, sx * .321, a[0] + (b[0] - a[0]) * t + .022, a[1] + (b[1] - a[1]) * t, .0085, 'x' if sx > 0 else '-x'))
    return o


def wardrobe():
    """A mahogany wardrobe: moulded cornice, a mirrored door and a panelled one, a deep drawer, bracket feet."""
    m = mahog(); br = brass(); o = []; W, D, H = 1.3, .6, 2.18; f = -D / 2
    o.append(box(m, W, D, H - .24, 0, 0, .1, bevel=.005, grain='z'))
    moulding(o, m, W, D, H - .16, [(0, 0), (.012, .012), (.012, .03), (.025, .04), (.035, .07), (.062, .1), (.07, .105), (.07, .13), (.055, .14)])
    ped = [(-.52, 0), (.52, 0), (.52, .02), (.4, .035), (.28, .075), (.14, .11), (0, .12), (-.14, .11), (-.28, .075), (-.4, .035), (-.52, .02)]
    o.append(extrude(m, ped, .035, 'y', 0, f - .02, H - .02, bevel=.008))
    o.append(tube(m, [(x, f - .04, H - .02 + z - .004) for x, z in ped[2:]], .012, 8, smooth_path=3))
    o.append(move(lathe(m, [(.05, 0), (.045, .012), (.028, .016), (.02, .028), (0, .032)], 20), 0, f - .034, H + .037, rx=math.pi / 2))
    moulding(o, m, W, D, .085, [(.028, 0), (.03, .025), (.018, .04), (.012, .055), (0, .065)])
    for sx in (-1, 1):
        for sy in (-1, 1):
            foot = [(0, 0), (.075, 0), (.08, .02), (.1, .045), (.15, .062), (.17, .09), (0, .09)]
            o.append(extrude(m, [(-sx * u, v) for u, v in foot], .05, 'y', sx * (W / 2 + .02), sy * (D / 2), 0, bevel=.006))
            o.append(extrude(m, [(-sy * u, v) for u, v in foot], .05, 'x', sx * (W / 2), sy * (D / 2 + .02), 0, bevel=.006))
    drawer(o, m, 0, f, .17, W - .14, .24, pulls=2)
    o.append(box(m, W, .03, .028, 0, f - .006, .43, bevel=.01, seg=2))
    z0, dh = .47, 1.5; dw = (W - .12) / 2
    for sx in (-1, 1):
        x = sx * (dw / 2 + .003)
        o.append(box(mat('gap', '#120b07', rough=.9), dw + .007, .004, dh + .007, x, f - .001, z0 - .0035))
        if sx < 0:
            framed_panel(o, m, x, f - .014, z0, dw, dh * .4, fw=.085, t=.026); framed_panel(o, m, x, f - .014, z0 + dh * .4, dw, dh * .6, fw=.085, t=.026)
        else:
            framed_panel(o, m, x, f - .014, z0, dw, dh, fw=.085, t=.026, field=False)
            mw, mh = dw - .17, dh - .17
            arch = [(-mw / 2, 0), (mw / 2, 0), (mw / 2, mh - .12)] + [(mw / 2 * math.cos(a), mh - .12 + .12 * math.sin(a)) for a in (i * math.pi / 14 for i in range(1, 14))] + [(-mw / 2, mh - .12)]
            o.append(extrude(mat('mirror', '#cdd6d8', rough=.04, metal=1, grime=0, rough_var=0, blotch=0), arch, .006, 'y', x, f - .013, z0 + .085))
            o.append(tube(m, [(x + u, f - .022, z0 + .085 + v) for u, v in arch], .013, 8, closed=True))
            for s in (-1, 1): o.append(extrude(m, [(0, 0), (-s * (mw / 2 - .005), 0), (-s * (mw / 2 - .05), -.03), (-s * .06, -.06), (-s * .02, -.11), (0, -.14)], .012, 'y', x + s * mw / 2, f - .022, z0 + .085 + mh, bevel=.003))
        hx = sx * (dw + .003 - .012)
        for z in (z0 + .14, z0 + dh - .2): o.append(rod(br, .007, .075, sx * (dw + .01), f - .024, z)); [o.append(lathe(br, [(.0085, 0), (.006, .006), (0, .012)], 8, sx * (dw + .01), f - .024, z + .075))]
        kx = sx * .045
        keyhole(o, kx, f - .028, z0 + .7)
        o.append(rosette(br, kx, f - .027, z0 + .78, .022))
        o.append(lathe(br, [(.006, 0), (.006, .018), (.017, .026), (.02, .036), (.014, .046), (0, .049)], 14, kx, f - .027, z0 + .78, axis='z') if False else move(lathe(br, [(.006, 0), (.006, .018), (.017, .026), (.02, .036), (.014, .046), (0, .049)], 14), kx, f - .03, z0 + .78, rx=math.pi / 2))
    for x in (-W / 2 + .025, W / 2 - .025):
        o.append(box(m, .05, .022, 1.5, x, f - .008, z0, bevel=.006, grain='z'))
        for k in (-.012, 0, .012): o.append(tube(m, [(x + k, f - .02, z0 + .12), (x + k, f - .02, z0 + 1.38)], .0045, 6))
        for z in (z0 + .03, z0 + 1.4): o.append(box(m, .062, .034, .07, x, f - .012, z, bevel=.008)); o.append(rosette(m, x, f - .029, z + .035, .02))
    for s in (-1, 1):
        for z, h in ((.2, .75), (1.0, .95)):
            h_ = []; framed_panel(h_, m, 0, 0, z, D - .06, h, fw=.075, face=-1, t=.014)
            move(h_, s * (W / 2 + .004), 0, 0, rz=s * math.pi / 2); o += h_
    return o


SW, SD, SH, SZ = .66, .56, .84, .16   # the strongbox: width, depth, height, and the plinth it stands on


def safe():
    """An iron strongbox on a panelled plinth, open-fronted inside (its door is a part), with shelves, a ledger, coin bags."""
    ci = paint('#1f2624', over='#4a3a2c', chips=.35, rough=.34, key='safe_paint'); ir = metal('cast'); br = brass(); gilt = metal('gold'); o = []
    z0 = SZ; t = .07
    moulding(o, ir, SW + .02, SD + .02, 0, [(.035, 0), (.04, .03), (.012, .045), (.008, .11), (.028, .125), (.03, .145), (.005, .16)])
    for s in (-1, 1): o.append(box(ci, t, SD, SH, s * (SW - t) / 2, 0, z0, bevel=.014, seg=2))
    for z in (z0, z0 + SH - t): o.append(box(ci, SW - 2 * t + .02, SD - .004, t, 0, 0, z, bevel=.006))
    o.append(box(ci, SW - .02, .05, SH - .02, 0, SD / 2 - .03, z0 + .01, bevel=.006))
    moulding(o, ci, SW, SD, z0 + SH - .004, [(.004, 0), (.022, .012), (.022, .03), (.004, .045), (-.04, .05)])
    lining = wood('pine', key='safe_lining', color='#6a4a2c')
    o.append(box(lining, SW - 2 * t, .008, SH - 2 * t, 0, SD / 2 - .058, z0 + t))
    for s in (-1, 1): o.append(box(lining, .006, SD - .12, SH - 2 * t, s * (SW / 2 - t - .003), .01, z0 + t))
    for z in (z0 + .3, z0 + .53): o.append(box(lining, SW - 2 * t - .01, SD - .13, .02, 0, .02, z, bevel=.003))
    for k in range(3): o.append(box(leather(('#3b1a14', '#20301f', '#3c2a18')[k], key='ledger%d' % k), .045, .26, .17 - .012 * k, -.19 + .05 * k, .03, z0 + .55, bevel=.005)); o.append(box(mat('paper', '#d9cfb2', rough=.9), .035, .004, .15 - .012 * k, -.19 + .05 * k, -.1, z0 + .56))
    canvas = cloth('canvas', '#8d7a55')
    for x, y in ((-.14, -.02), (.02, .05), (.15, -.06)):
        o.append(lathe(canvas, [(0, 0), (.055, .006), (.068, .04), (.055, .09), (.022, .12), (.018, .132), (.032, .155), (0, .15)], 16, x, y, z0 + .32))
        o.append(tube(mat('twine', '#3a2a18'), [(x + .021 * math.cos(a), y + .021 * math.sin(a), z0 + .446) for a in (i * math.pi / 6 for i in range(12))], .004, 5, closed=True))
    for i in range(9):
        r = random.Random(i); o.append(lathe(metal('gold', key='coin', rough=.3), [(.016, 0), (.016, .004), (0, .004)], 10, .1 + r.uniform(-.06, .08), -.12 + r.uniform(-.02, .03), z0 + t + i % 3 * .0042))
    for k in range(4): o.append(box(mat('bundle', '#b7ac84', rough=.85, spots=.2, spot_color='#6d6a48'), .15, .075, .025, -.12, -.06, z0 + t + k * .027, bevel=.003, rot=Matrix.Rotation(.1 * (k - 1.5), 3, 'Z')))
    # front frame: hinge knuckles, rivets, gilt line on the sides and top
    for z in (z0 + .14, z0 + SH - .24):
        o.append(rod(ir, .022, .1, -SW / 2 + .012, -SD / 2 - .022, z))
        o.append(box(ir, .06, .012, .07, -SW / 2 + .03, -SD / 2 - .004, z + .015, bevel=.003))
    for s in (-1, 1):
        x = s * (SW / 2 + .001)
        for y in (-SD / 2 + .045, SD / 2 - .045): o.append(box(gilt, .0015, .006, SH - .09, x, y, z0 + .045))
        for z in (z0 + .045, z0 + SH - .051): o.append(box(gilt, .0015, SD - .09, .006, x, 0, z))
        o.append(tube(br, [(x, -.09, z0 + .56), (x + s * .045, -.07, z0 + .56), (x + s * .045, .07, z0 + .56), (x, .09, z0 + .56)], .012, 8, smooth_path=3))
        for y in (-.09, .09): o.append(move(rosette(br, 0, 0, 0, .024), x, y, z0 + .56, rz=s * math.pi / 2))
        for k in range(6):
            for y in (-SD / 2 + .022, SD / 2 - .022): o.append(stud(ir, x, y, z0 + .07 + k * (SH - .14) / 5, .011, 'x' if s > 0 else '-x'))
    for i in range(7):
        for z in (z0 + .032, z0 + SH - .032): o.append(stud(ir, -SW / 2 + .06 + i * (SW - .12) / 6, -SD / 2, z, .012))
    return o


def safe_door():
    """The strongbox door, about its hinge (the origin, at the door's foot): gilt pinstripe, dial, wheel, maker's plate."""
    ci = paint('#1f2624', over='#4a3a2c', chips=.35, rough=.34, key='safe_paint'); ir = metal('cast'); br = brass(); gilt = metal('gold'); ni = metal('nickel'); o = []
    w, h = SW - .1, SH - .1; cx = w / 2 + .012
    o.append(box(ci, w, .05, h, cx, -.0, 0, bevel=.01, seg=2))
    o.append(box(ci, w - .05, .02, h - .05, cx, -.03, .025, bevel=.008, seg=2))
    f = -.04
    for ins, th in ((.055, .007), (.075, .003)):
        for z in (ins, h - ins - th): o.append(box(gilt, w - 2 * ins, .0015, th, cx, f - .0008, z))
        for s in (-1, 1): o.append(box(gilt, th, .0015, h - 2 * ins, cx + s * (w / 2 - ins), f - .0008, ins))
        for sx in (-1, 1):
            for z in (ins, h - ins): o.append(tube(gilt, [(cx + sx * (w / 2 - ins) - sx * .035 * math.sin(a), f - .0015, z + (1 if z < h / 2 else -1) * .035 * math.cos(a)) for a in (i * math.pi / 10 for i in range(6))], .0022, 5))
    # dial
    dx, dz = cx - .07, h * .57
    o.append(move(lathe(br, [(.082, 0), (.082, .01), (.07, .016), (.062, .012), (0, .012)], 32), dx, f, dz, rx=math.pi / 2))
    o.append(move(lathe(ni, [(.056, 0), (.056, .026), (.05, .032), (.026, .034), (.022, .05), (.018, .056), (0, .058)], 32), dx, f - .012, dz, rx=math.pi / 2))
    for k in range(40):
        a = k * math.pi / 20; L_ = .014 if k % 5 == 0 else .008
        o.append(move(box(mat('tick', '#15120f', rough=.5, grime=0), .0022, .0012, L_, 0, 0, .048 - L_), dx, f - .0462, dz, ry=a))
    o.append(box(br, .008, .006, .016, dx, f - .016, dz + .064, bevel=.002))
    # wheel
    wx, wz = cx - .01, h * .3
    o.append(move(lathe(br, [(.035, 0), (.035, .008), (.018, .014), (.016, .06), (.03, .066), (.028, .082), (.012, .092), (0, .094)], 24), wx, f, wz, rx=math.pi / 2))
    o.append(tube(br, [(wx + .095 * math.cos(a), f - .074, wz + .095 * math.sin(a)) for a in (i * math.pi / 14 for i in range(28))], .0105, 10, closed=True))
    for k in range(5):
        a = math.pi / 2 + k * 2 * math.pi / 5
        o.append(tube(br, [(wx, f - .074, wz), (wx + .095 * math.cos(a), f - .074, wz + .095 * math.sin(a))], .0075, 8))
        o.append(move(lathe(br, [(.008, 0), (.014, .016), (.012, .026), (0, .03)], 10), wx + .1 * math.cos(a), f - .074, wz + .1 * math.sin(a), ry=math.pi / 2 - a))
    # plate and key escutcheon
    plate = [(-.11, -.028), (.11, -.028), (.125, 0), (.11, .028), (-.11, .028), (-.125, 0)]
    o.append(extrude(br, plate, .006, 'y', cx, f - .003, h - .14, bevel=.002))
    for i, (ww, z) in enumerate(((.16, h - .128), (.1, h - .146), (.13, h - .158))): o.append(box(mat('tick', '#15120f'), ww, .001, .0055, cx, f - .0065, z))
    for s in (-1, 1): o.append(stud(ni, cx + s * .105, f - .006, h - .14, .006))
    keyhole(o, cx + .11, f, h * .55)
    for z in (.14 - .06, h - .2): o.append(box(ir, .11, .008, .05, .068, f - .004, z, bevel=.003)); [o.append(stud(ir, x, f - .008, z + .025, .008)) for x in (.035, .1)]
    # the bolts in the free edge
    for z in (h * .25, h * .5, h * .75): o.append(rod(ni, .014, .02, w + .012, -.004, z, axis='x'))
    return o


def commode(): return ph_model('GothicCommode_01')
def sofa(): return ph_model('sofa_02')
def quarters_armchair(): return ph_model('ArmChair_01')


def nightstand():
    """A bedside cabinet: a drawer over a panelled door, a galleried top, turned feet, a candlestick and two books."""
    m = mahog(); br = brass(); W, D = .5, .4; o = []; f = -D / 2
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (W / 2 - .035), sy * (D / 2 - .035)
            o.append(lathe(m, [(0, 0), (.018, 0), (.027, .02), (.018, .04), (.024, .055), (.016, .075), (.032, .13), (.026, .15), (.03, .16)], 14, x, y, 0))
    o.append(box(m, W, D, .52, 0, 0, .165, bevel=.005, grain='z'))
    moulding(o, m, W, D, .155, [(.004, 0), (.022, .008), (.022, .024), (.006, .034), (0, .036)])
    moulding(o, m, W, D, .675, [(0, 0), (.012, .006), (.03, .018), (.032, .038), (.02, .042), (.01, .046)])
    top = .721
    drawer(o, m, 0, f, .54, W - .08, .105)
    o.append(box(mat('gap', '#120b07', rough=.9), W - .072, .004, .308, 0, f - .001, .206))
    framed_panel(o, m, 0, f - .012, .21, W - .08, .3, fw=.055, t=.022)
    o.append(rosette(br, W / 2 - .07, f - .024, .37, .018))
    o.append(move(lathe(br, [(.005, 0), (.005, .012), (.014, .018), (.016, .027), (.01, .034), (0, .036)], 14), W / 2 - .07, f - .026, .37, rx=math.pi / 2))
    keyhole(o, W / 2 - .07, f - .024, .31)
    for z in (.25, .45): o.append(rod(br, .0055, .05, -W / 2 + .035, f - .022, z))
    for s in (-1, 1):
        h_ = []; framed_panel(h_, m, 0, 0, .21, D - .07, .44, fw=.045, face=-1, t=.012)
        move(h_, s * (W / 2 + .003), 0, 0, rz=s * math.pi / 2); o += h_
    gallery = [(-W / 2, 0), (W / 2, 0), (W / 2, .045), (W / 2 - .05, .055), (.12, .062), (.05, .095), (0, .105), (-.05, .095), (-.12, .062), (-W / 2 + .05, .055), (-W / 2, .045)]
    o.append(extrude(m, gallery, .018, 'y', 0, D / 2 - .008, top - .002, bevel=.004))
    for k, (col, w, d) in enumerate((('#4a1c18', .17, .12), ('#22362a', .15, .11))):
        z = top + k * .032
        cover_ = leather(col, key='book%d' % k)
        bk = [box(cover_, w, d, .006, 0, 0, 0, bevel=.0015), box(mat('paper', '#d9cfb2', rough=.9), w - .012, d - .008, .02, .006, 0, .006), box(cover_, w, d, .006, 0, 0, .026, bevel=.0015), box(cover_, .01, d, .032, -w / 2 + .004, 0, 0, bevel=.004)]
        move(bk, .09, -.03, z, rz=.2 - .35 * k); o += bk
    x = -.12
    o.append(lathe(br, [(.062, 0), (.066, .006), (.06, .012), (.05, .008), (.018, .01), (.012, .025), (.02, .034), (.01, .046), (.011, .09), (.022, .1), (.016, .11), (.014, .118)], 20, x, -.02, top))
    o.append(tube(br, [(x - .065, -.02, top + .008), (x - .1, -.02, top + .03), (x - .085, -.02, top + .052), (x - .05, -.02, top + .03)], .006, 7, smooth_path=4))
    o.append(lathe(mat('wax_c', '#e0d5b4', rough=.5, grime=.4), [(.012, 0), (.012, .11), (.009, .113), (0, .108)], 14, x, -.02, top + .115))
    o.append(tube(mat('wick', '#1a1410'), [(x, -.02, top + .22), (x + .002, -.02, top + .238)], .0016, 5))
    return o


ITEMS = {
    'canopy_bed': dict(build=canopy_bed, label='Four-poster bed', hero=True, tris=8800, rays=False, density=1.0,
                       spots=[dict(verb='lie', at=[0, .7, .1], face=0), dict(verb='hide', at=[1.15, 0, -.2], face=270)]),
    'wardrobe': dict(build=wardrobe, label='Mirrored wardrobe', tris=4900, density=.9, spots=[dict(verb='hide', at=[0, 0, 0], face=0)]),
    'safe': dict(build=safe, label='Iron strongbox', tris=4600, density=1.1, centre=False, spots=[dict(verb='open', at=[0, 0, .85], face=180)],
                 parts={'door': dict(item='safe_door', at=[-(SW / 2 - .038), SZ + .05, SD / 2 + .004], turn=dict(axis='y', deg=-105))}),
    'safe_door': dict(build=safe_door, label='Strongbox door', tris=3000, density=1.3, partOf='safe', ground=False, centre=False, solid=False),
    'nightstand': dict(build=nightstand, label='Nightstand', tris=3400, density=1.3, spots=[dict(verb='open', at=[0, 0, .55], face=180)]),
}
