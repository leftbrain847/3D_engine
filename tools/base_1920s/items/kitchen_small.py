"""What sits on the kitchen's tables and walls: pans, a tureen, a produce basket, spice jars, the knife board, the
servants' bell board, a water jug, a mixing bowl and an oil lamp."""
import math, random
import bmesh
import numpy as np
from mathutils import Vector, Matrix, noise
from parts import *
from bake import ph_model

PI = math.pi


def picture(name, rgba):
    """A painted RGBA array (row 0 at the bottom) as a packed image."""
    h, w = rgba.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=True); img.pixels.foreach_set(np.ascontiguousarray(rgba, np.float32).ravel()); img.pack(); return img


def overlay(m, name, rgba, axes=(0, 2), box_=None, depth=None, uv=None, bump=0.0, repeat=False, facing=None):
    """Lay a painted picture over a material: by world position (box_ = u0, v0, width, height on `axes`,
    depth = axis, low, high) or by a UV layer. Alpha says how much; bump cuts the painted marks in."""
    N, L = m.node_tree.nodes, m.node_tree.links
    if name in N: return
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    def math_(op, a, c):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, c)):
            if hasattr(v, 'links'): L.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]
    t = N.new('ShaderNodeTexImage'); t.name = name; t.image = picture(name, rgba); t.extension = 'REPEAT' if repeat else 'CLIP'
    mask = 1.0
    if uv:
        u = N.new('ShaderNodeUVMap'); u.uv_map = uv; L.new(u.outputs[0], t.inputs[0])
    else:
        geo = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sp.inputs[0]); cv = N.new('ShaderNodeCombineXYZ')
        for i in range(2): L.new(math_('DIVIDE', math_('SUBTRACT', sp.outputs[axes[i]], box_[i]), box_[i + 2]), cv.inputs[i])
        L.new(cv.outputs[0], t.inputs[0])
        if depth: mask = math_('MULTIPLY', math_('GREATER_THAN', sp.outputs[depth[0]], depth[1]), math_('LESS_THAN', sp.outputs[depth[0]], depth[2]))
        if facing is not None:  # only faces turned along this axis, so the picture does not smear across the others
            nr = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['True Normal'], nr.inputs[0]); mask = math_('MULTIPLY', mask, math_('GREATER_THAN', math_('MULTIPLY', nr.outputs[facing], nr.outputs[facing]), .5))
    f = math_('MULTIPLY', t.outputs['Alpha'], mask)
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; was = b.inputs['Base Color'].links[0].from_socket
    L.new(f, mx.inputs[0]); L.new(was, mx.inputs[6]); L.new(t.outputs['Color'], mx.inputs[7]); L.new(mx.outputs[2], b.inputs['Base Color'])
    if bump:
        bp = N.new('ShaderNodeBump'); bp.invert = True; bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .004
        L.new(f, bp.inputs['Height'])
        if b.inputs['Normal'].links: L.new(b.inputs['Normal'].links[0].from_socket, bp.inputs['Normal'])
        L.new(bp.outputs[0], b.inputs['Normal'])


def pixels(w, h):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); return (x + .5) / w, (y + .5) / h


def paint_on(rgba, f, color):
    """Alpha-composite `color` with coverage f onto a painted array."""
    f = np.clip(f, 0, 1)[..., None]; a0 = rgba[..., 3:4]; a = f + a0 * (1 - f)
    rgba[..., :3] = (np.asarray(color, np.float32) * f + rgba[..., :3] * a0 * (1 - f)) / np.maximum(a, 1e-5); rgba[..., 3:4] = a


# a plain capital letter set as strokes (x 0..1, y 0..1), so the words do not depend on any font file
def _oval(a0, a1, n=10): return [(.5 + .5 * math.cos(math.radians(a0 + (a1 - a0) * i / n)), .5 + .5 * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


_S = [(1, .86), (.75, 1), (.25, 1), (0, .8), (.2, .56), (.8, .44), (1, .2), (.75, 0), (.25, 0), (0, .14)]
FONT = {'A': [[(0, 0), (.5, 1), (1, 0)], [(.2, .36), (.8, .36)]], 'B': [[(0, 0), (0, 1), (.7, 1), (.95, .78), (.7, .53), (0, .53)], [(.7, .53), (1, .27), (.72, 0), (0, 0)]],
        'C': [_oval(42, 318)], 'D': [[(0, 0), (0, 1), (.5, 1), (.9, .8), (1, .5), (.9, .2), (.5, 0), (0, 0)]], 'E': [[(1, 1), (0, 1), (0, 0), (1, 0)], [(0, .52), (.75, .52)]],
        'G': [_oval(42, 330) + [(1, .46), (.55, .46)]], 'H': [[(0, 0), (0, 1)], [(1, 0), (1, 1)], [(0, .5), (1, .5)]], 'I': [[(.5, 0), (.5, 1)]], 'J': [[(.9, 1), (.9, .22), (.65, 0), (.3, 0), (.05, .22)]],
        'L': [[(0, 1), (0, 0), (1, 0)]], 'M': [[(0, 0), (0, 1), (.5, .4), (1, 1), (1, 0)]], 'N': [[(0, 0), (0, 1), (1, 0), (1, 1)]], 'O': [_oval(0, 360, 16)],
        'P': [[(0, 0), (0, 1), (.75, 1), (1, .76), (.75, .5), (0, .5)]], 'R': [[(0, 0), (0, 1), (.75, 1), (1, .76), (.75, .5), (0, .5)], [(.5, .5), (1, 0)]],
        'S': [_S], 'T': [[(0, 1), (1, 1)], [(.5, 1), (.5, 0)]], 'U': [[(0, 1), (0, .24), (.25, 0), (.75, 0), (1, .24), (1, 1)]]}
ACCENT = {'Í': 'I', 'É': 'E', 'Ó': 'O'}


def lettering(word, aspect, color=(.09, .06, .07), h=128):
    """`word` as painted capitals on a clear ground, `aspect` wide to 1 high."""
    w = int(h * aspect); y, x = np.mgrid[0:h, 0:w].astype(np.float32); x += .5; y += .5
    adv = min(w * .94 / len(word), h * .46); gw, gh = adv * .68, min(h * .6, adv * 1.55); x0 = (w - adv * len(word) + (adv - gw)) / 2; y0 = (h - gh) / 2 - h * .05
    pen = max(2.2, adv * .085); d = np.full((h, w), 1e9, np.float32)
    def seg(a, b):
        ax, ay = a; vx, vy = b[0] - ax, b[1] - ay; t = np.clip(((x - ax) * vx + (y - ay) * vy) / max(vx * vx + vy * vy, 1e-6), 0, 1)
        np.minimum(d, np.hypot(x - ax - vx * t, y - ay - vy * t), out=d)
    for i, ch in enumerate(word):
        base = ACCENT.get(ch, ch); left = x0 + i * adv
        for line in FONT[base]:
            pts = [(left + u * gw, y0 + v * gh) for u, v in line]
            for a, b in zip(pts, pts[1:]): seg(a, b)
        if ch in ACCENT: seg((left + .42 * gw, y0 + gh + pen * 1.6), (left + .8 * gw, y0 + gh + pen * 3.4))
    rgba = np.zeros((h, w, 4), np.float32); rgba[..., :3] = color; rgba[..., 3] = np.clip(pen - d + .5, 0, 1)
    return rgba


def tureen_flowers():
    """A painted blue sprig, 0.2 by 0.08 m: a curling stem, leaves and three blooms."""
    w, h = 640, 256; u, v = pixels(w, h); x, z = (u - .5) * .2, v * .08
    rgba = np.zeros((h, w, 4), np.float32); deep, mid, pale = (.09, .16, .40), (.17, .29, .56), (.40, .52, .74)
    def dot(cx, cz, rx, rz, a, col):
        c, sn = math.cos(a), math.sin(a); p, q = (x - cx) * c + (z - cz) * sn, -(x - cx) * sn + (z - cz) * c
        paint_on(rgba, np.clip((1 - np.hypot(p / rx, q / rz)) * 7, 0, 1), col)
    for t in np.linspace(-1, 1, 90): dot(t * .082, .034 + .009 * math.sin(t * 3.4), .0016, .0016, 0, deep)
    for cx, cz, a in ((-.062, .045, 2.3), (-.045, .016, -2.2), (-.022, .056, 1.9), (.024, .018, -1.1), (.046, .057, .9), (.064, .022, -.6), (.08, .046, .5), (-.082, .028, 3.0)):
        dot(cx, cz, .012, .0048, a, mid); dot(cx, cz, .009, .0009, a, deep)
    for cx, cz, r in ((0, .04, .02), (-.05, .033, .012), (.052, .037, .012)):
        for k in range(6): a = k * PI / 3 + .3; dot(cx + r * .62 * math.cos(a), cz + r * .62 * math.sin(a), r * .52, r * .33, a, deep if k % 2 else mid); dot(cx + r * .62 * math.cos(a), cz + r * .62 * math.sin(a), r * .24, r * .12, a, pale)
        dot(cx, cz, r * .3, r * .3, 0, deep); dot(cx, cz, r * .13, r * .13, 0, pale)
    return rgba


def ironstone(): return mat('ironstone', '#e3ddcc', rough=.17, grime=.55, grime_color='#5a4a30', wear=.25, wear_color='#b3a487', rough_var=.04, spots=.04, spot_color='#7a6440', bevel=.001)


def front(m, prof, x, y, z, seg=16):
    o = lathe(m, prof, seg); move(o, rx=PI / 2); return move(o, x, y, z)


def lump(m, rx, ry, rz, x, y, z, seed=1, rough=.08, freq=18, seg=20, rings=10, flat=True):
    """A rounded lumpy body (dough, bread): an ellipsoid pushed about by noise, flat underneath."""
    o = lathe(m, [(math.sin(PI * i / rings), -math.cos(PI * i / rings)) for i in range(rings + 1)], seg, smooth=180)
    for v in o.data.vertices:
        p = Vector((v.co.x * rx, v.co.y * ry, v.co.z * rz)); k = 1 + rough * noise.noise(p * freq + Vector((seed, seed * 2, 0)))
        p *= k
        if flat and p.z < -rz * .45: p.z = -rz * .45
        v.co = p + Vector((0, 0, rz * .45 if flat else rz))
    return move(o, x, y, z)


def copper_pan():
    return ph_model('brass_pan_01', rz=PI - .45)


def stockpot():
    cu = metal('copper', key='stockpot', color='#bf6a40', rough=.24, spots=0, noise_bump=.02, blotch=.12, wear=.45, grime=.5)
    tin = metal('tin', key='pot_tin', color='#b4b1a8', rough=.3, spots=.1); br = metal('brass'); o = []
    R, H = .165, .235
    o.append(lathe(cu, [(0, 0), (R - .012, 0), (R - .003, .006), (R, .02), (R, H - .006), (R + .007, H), (R + .007, H + .007), (R - .004, H + .009), (0, H + .009)], 40))
    o.append(tube(tin, [((R + .006) * math.cos(a), (R + .006) * math.sin(a), H + .004) for a in (2 * PI * i / 40 for i in range(40))], .0035, 6, closed=True))
    o.append(lathe(cu, [(R + .002, H + .009), (R + .003, H + .019), (R - .012, H + .024), (.12, H + .037), (.075, H + .048), (.03, H + .054), (0, H + .055)], 40))
    o.append(lathe(br, [(.026, H + .052), (.015, H + .06), (.012, H + .072), (.027, H + .082), (.029, H + .09), (.018, H + .098), (0, H + .1)], 20))
    for sx in (-1, 1):  # a brass loop on each side, its plates riveted to the body
        z = H - .045
        o.append(tube(br, [(sx * (R + .002), -.062, z), (sx * (R + .038), -.056, z + .008), (sx * (R + .05), 0, z + .012), (sx * (R + .038), .056, z + .008), (sx * (R + .002), .062, z)], .0095, 10, smooth_path=5))
        for sy in (-1, 1):
            a = math.atan2(sy * .062, sx * R); c, sn = math.cos(a), math.sin(a)
            plate = box(br, .006, .036, .05, 0, 0, z - .025, bevel=.002); move(plate, R + .001, 0, 0); move(plate, rz=a); o.append(plate)
            for dz in (-.015, .015):
                r_ = lathe(cu, [(.0058, 0), (.0045, .0035), (0, .005)], 10, axis='x'); move(r_, R + .004, 0, z + dz); move(r_, rz=a); o.append(r_)
    return o


def soup_tureen():
    w = mat('tureen_glaze', '#e3ddcc', rough=.17, grime=.5, grime_color='#5a4a30', wear=.22, wear_color='#b3a487', rough_var=.04, spots=.04, spot_color='#7a6440', bevel=.001); o = []
    art = tureen_flowers()
    for i, d in enumerate(((1, -1, -.06), (1, .06, 1))): overlay(w, f'sprig{i}', art, box_=(-.1, .055, .2, .08), depth=d)
    def oval(parts, sx=1.22): [q.data.transform(Matrix.Scale(sx, 4, (1, 0, 0))) for q in parts]; return parts
    body = [lathe(w, [(0, .008), (.07, .006), (.078, 0), (.086, .006), (.074, .024), (.078, .036), (.12, .058), (.138, .1), (.134, .128), (.144, .136), (.15, .146), (.14, .15), (.13, .142), (0, .14)], 36),
            lathe(w, [(.137, .147), (.139, .156), (.12, .168), (.096, .19), (.056, .206), (.026, .212), (.016, .222), (.03, .236), (.028, .25), (.012, .258), (0, .26)], 36),
            lathe(w, [(.1385, .093), (.1425, .1), (.139, .107)], 36), lathe(w, [(.108, .184), (.104, .19), (.096, .19)], 36)]
    o += oval(body)
    for sx in (-1, 1):
        o.append(tube(w, [(sx * .16, 0, .126), (sx * .2, 0, .136), (sx * .212, 0, .11), (sx * .19, 0, .092), (sx * .165, 0, .094)], .012, 8, smooth_path=4, radii=[.017, .012, .011, .011, .016]))
        o.append(lathe(w, [(0, 0), (.014, .002), (.012, .012), (0, .016)], 10, sx * .15, 0, .12))
    blue = mat('tureen_blue', '#31487a', rough=.18, grime=.3)
    o += oval([lathe(blue, [(.1405, .127), (.146, .1345), (.1415, .137)], 36), lathe(blue, [(.121, .1678), (.1125, .1745), (.108, .1745)], 36)])
    sil = metal('nickel', key='ladle_silver', color='#cfcabd', rough=.24)
    o.append(tube(sil, [(.1, -.02, .15), (.16, -.03, .2), (.2, -.038, .252), (.225, -.042, .262), (.238, -.045, .242)], .0065, 8, smooth_path=5, radii=[.006, .0055, .0075, .0065, .004], flat=.6))
    return o


def fruit_skin(key, color, blush, amount, scale, rough=.34):
    """A smooth skin with soft patches of a second colour and faint mottling."""
    return mat(key, color, rough=rough, spots=amount, spot_color=blush, spot_scale=scale, noise_bump=.12, noise_scale=220, grime=.25, grime_color='#3a200c', grime_dist=.02, rough_var=.05, blotch=.25, bevel=0)


def fruit(o, prof, m, r, x, y, z, rz=0.0, rx=0.0, sq=(1, 1, 1), lobes=0, seg=12):
    """One lathed fruit or vegetable: prof is [(radius, height)] as shares of r, centred on its middle."""
    q = lathe(m, [(a * r, b * r) for a, b in prof], seg, smooth=180)
    for v in q.data.vertices:
        k = 1 + (.09 * math.cos(math.atan2(v.co.y, v.co.x) * lobes) if lobes else 0)
        v.co = Vector((v.co.x * sq[0] * k, v.co.y * sq[1] * k, v.co.z * sq[2]))
    move(q, rx=rx); move(q, rz=rz); o.append(move(q, x, y, z))
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(rx, 4, 'X')


def stalk(o, m, M, pts, radii):
    o.append(tube(m, [M @ Vector(p) for p in pts], radii[0], 4, radii=radii))


def produce_basket():
    basket = ph_model('wicker_basket_01')
    # the weave alone is thinned here, so that the bake collapses nothing of the produce
    mod = basket.modifiers.new('d', 'DECIMATE'); mod.ratio = 4800 / sum(len(p.vertices) - 2 for p in basket.data.polygons); mod.use_collapse_triangulate = True; apply(basket)
    o = [basket]; rnd = random.Random(4)
    back = mat('weave_back', '#3f2e1d', rough=.8, tex='hessian_230', scale=9, gray_tex=True, contrast=1.4, bump=.9, grime=.5, bevel=0)
    def ring(a, b, z, n=24): return [(a * math.copysign(abs(math.cos(t)) ** .35, math.cos(t)), b * math.copysign(abs(math.sin(t)) ** .35, math.sin(t)), z) for t in (2 * PI * i / n for i in range(n))]
    rings = [ring(.156, .113, .012), ring(.176, .133, .082)]
    for flip in (False, True):  # a dark second weave inside, so no gap shows through the wicker
        for i in range(24):
            q = grid(back, 1, 1, 1, 1, lambda u, v: tuple(a + (b - a) * u for a, b in zip(rings[round(v)][i], rings[round(v)][(i + 1) % 24])), smooth=False)
            if flip: q.data.flip_normals()
            o.append(q)
    o.append(extrude(back, [(x, y) for x, y, _ in rings[0]], .004, 'z', 0, 0, .012))
    tomato = fruit_skin('tomato', '#b4261a', '#d8661f', .45, 14, .22); lemon = fruit_skin('lemon_skin', '#e0b51c', '#a9a630', .35, 16, .4)
    onion = fruit_skin('onion_skin', '#b06a2a', '#d9a45a', .55, 22, .38); pepper = fruit_skin('pepper_skin', '#3f6a1c', '#7a8a22', .4, 12, .22)
    green = mat('calyx', '#3d5a22', rough=.7, grime=.2, bevel=0); dry = mat('onion_neck', '#c79a5c', rough=.85, noise_bump=.6, noise_scale=120, bevel=0)
    ball = [(0, -.82), (.55, -.76), (.9, -.45), (1, 0), (.9, .46), (.6, .72), (.2, .78), (0, .7)]
    lem = [(0, -1.34), (.16, -1.22), (.52, -.98), (.83, -.5), (.88, 0), (.82, .5), (.5, .98), (.14, 1.2), (0, 1.32)]
    oni = [(0, -.8), (.5, -.76), (.9, -.42), (1, 0), (.86, .46), (.5, .74), (.18, .98), (0, 1.12)]
    pep = [(0, -.9), (.45, -1.02), (.78, -.7), (.88, -.1), (.96, .45), (.78, .8), (.3, .74), (0, .66)]
    star = [((.62 if i % 2 == 0 else .16) * math.cos(PI * i / 5), (.62 if i % 2 == 0 else .16) * math.sin(PI * i / 5)) for i in range(10)]

    def a_tomato(x, y, z, r):
        rx, rz = rnd.uniform(-.3, .3), rnd.uniform(0, 6.28); M = fruit(o, ball, tomato, r, x, y, z, rz, rx, (1, 1, .9))
        q = extrude(green, [(u * r, v * r) for u, v in star], .0022, 'z', 0, 0, r * .72); q.data.transform(M); o.append(q)
        stalk(o, green, M, [(0, 0, r * .7), (0, 0, r * .92), (r * .14, 0, r * 1.02)], [.0036, .0026, .0022])

    def an_onion(x, y, z, r):
        M = fruit(o, oni, onion, r, x, y, z, rnd.uniform(0, 6.28), rnd.uniform(-.6, .6))
        stalk(o, dry, M, [(0, 0, r * 1.02), (r * .08, 0, r * 1.3), (r * .28, .004, r * 1.45)], [.0065, .0038, .001])

    def a_lemon(x, y, z, r, rz):
        fruit(o, lem, lemon, r, x, y, z, rz, PI / 2 + rnd.uniform(-.2, .2))

    def a_pepper(x, y, z, r):
        M = fruit(o, pep, pepper, r, x, y, z, rnd.uniform(0, 6.28), rnd.uniform(-.7, .7), lobes=4, seg=16)
        stalk(o, green, M, [(0, 0, r * .66), (0, 0, r * 1.02), (r * .2, 0, r * 1.2)], [.008, .0048, .0042])

    for x, y, z, r in ((-.12, .058, .048, .036), (-.122, -.02, .05, .039), (-.112, -.088, .045, .033), (-.078, .022, .098, .034)): an_onion(x, y, z, r)
    for x, y, z, r in ((.112, .066, .048, .037), (.115, -.008, .047, .036), (.11, -.082, .046, .035), (.047, .03, .046, .035), (.084, .034, .099, .034), (.082, -.045, .096, .033)): a_tomato(x, y, z, r)
    for x, y, z, r in ((-.042, -.072, .047, .036), (.026, -.066, .052, .04), (-.03, -.02, .085, .037)): a_pepper(x, y, z, r)
    for x, y, z, r, rz in ((-.046, .068, .045, .03, .3), (.026, .083, .045, .029, -.5), (-.01, .046, .082, .029, 1.2), (.03, -.004, .086, .028, -1.1)): a_lemon(x, y, z, r, rz)
    return o


def spice_jars():
    sh = wood('pine', key='spice_shelf', color='#a97b48', rough=.55); br = metal('brass'); o = []; W = .66
    o.append(box(sh, W, .13, .018, 0, 0, .03, bevel=.004, grain='x'))
    o.append(box(sh, W, .016, .2, 0, .072, .02, bevel=.004, grain='x'))
    o.append(extrude(sh, [(-W / 2, .22), (W / 2, .22)] + [(W / 2 - W * i / 30, .236 + .02 * math.sin(PI * i / 30) + .006 * abs(math.sin(PI * i / 5))) for i in range(31)], .016, 'y', 0, .072, 0, bevel=.003, grain='x'))
    for sx in (-1, 1):
        o.append(extrude(sh, [(.064, 0), (.064, .2), (.03, .2), (-.01, .12), (-.064, .08), (-.064, .048), (-.02, .04), (.02, .03)], .016, 'x', sx * (W / 2 + .008), 0, 0, bevel=.003, grain='z'))
        o.append(front(br, [(.008, 0), (.007, .004), (0, .005)], sx * .25, .064, .19, 8))
    for x in [-W / 2 + .03 + i * (W - .06) / 8 for i in range(9)]: o.append(rod(sh, .004, .024, x, -.058, .048, seg=6))
    o.append(box(sh, W, .008, .008, 0, -.058, .072, bevel=.002, grain='x'))
    names = []
    for i, word in enumerate(('CANELA', 'COMINO', 'SAL', 'AJÍ', 'ORÉGANO')):
        names.append(mat(f'spice_label{i}', '#e2d5b2', rough=.85, spots=.08, spot_color='#8a6a3a', grime=.25)); overlay(names[i], f'spice_word{i}', lettering(word, 1.75), uv='ring')
    glazes = [mat(f'glaze{i}', c, rough=.2, grime=.55, spots=.18, spot_color='#4a331c', wear=.3, wear_color='#c8b48c') for i, c in enumerate(('#b9a27a', '#8d6a43', '#c0ad87', '#6f4a2c', '#a98c62'))]
    cork = mat('cork', '#9c7650', rough=.95, noise_bump=.8, noise_scale=200)
    for i in range(5):
        x = -.24 + i * .12; g = []
        g.append(lathe(glazes[i], [(0, 0), (.038, 0), (.046, .008), (.048, .075), (.042, .095), (.03, .104), (.031, .112), (.036, .115), (.034, .12), (0, .12)], 22))
        g.append(lathe(cork, [(.028, .118), (.03, .136), (.026, .14), (0, .141)], 14))
        g.append(lathe(names[i], [(.0478, .032), (.0486, .033), (.0486, .072), (.0478, .073)], 7, a0=-PI / 2 - .75, a1=-PI / 2 + .75))
        label = g[-1]; me = label.data; L = me.uv_layers.new(name='ring'); me.uv_layers.active = me.uv_layers['src']
        L = me.uv_layers['ring']
        for p in me.polygons:
            for q in p.loop_indices: c = me.vertices[me.loops[q].vertex_index].co; L.data[q].uv = ((math.atan2(c.y, c.x) + PI / 2 + .75) / 1.5, (c.z - .032) / .041)
        move(g, x, .005, .048); o += g
    return o


def knife_board():
    o = [ph_model('wooden_cutting_board')]; top = max(v.co.z for v in o[0].data.vertices) - .002
    k = ph_model('fish_knife'); move(k, z=-.12); move(k, rx=PI / 2); move(k, rz=PI / 2 + .25); o.append(move(k, .06, -.082, top + .008))
    st = metal('steel', key='chef_blade', color='#b4b3ae', rough=.22); hd = wood('ebony', key='chef_handle', color='#2a1c14')
    c = [extrude(st, [(0, -.028), (.11, -.025), (.17, -.012), (.205, .012), (.14, .018), (0, .018)], .0028, 'z', bevel=.0008),
         box(st, .016, .046, .012, -.006, -.004, -.006, bevel=.003),
         extrude(hd, [(-.014, -.016), (-.06, -.012), (-.11, -.018), (-.128, -.008), (-.126, .012), (-.1, .016), (-.014, .016)], .018, 'z', bevel=.006, seg=2)]
    for x in (-.04, -.09): c.append(lathe(metal('brass'), [(.0048, 0), (.003, .0015), (0, .002)], 8, x, 0, .009))
    move(c, rz=.12); move(c, -.02, .075, top + .009); o += c
    crust = mat('crust', '#9a5c22', rough=.6, noise_bump=.9, noise_scale=90, spots=.35, spot_color='#5c300e', spot_scale=14, grime=.3, grime_color='#c9a36a', rough_var=.15)
    crumb = mat('crumb', '#e2cd9a', rough=.95, noise_bump=1.0, noise_scale=170, spots=.25, spot_color='#b89a62', spot_scale=55, grime=0)
    def shape(t):  # the loaf's cross-section: a domed top on a flat base
        return [(.064 * t * math.copysign(abs(math.cos(a)) ** .75, math.cos(a)), .008 + .074 * t * max(math.sin(a), -.12) ** 1 if math.sin(a) > 0 else .008 + .06 * math.sin(a) * .13) for a in (2 * PI * i / 24 for i in range(24))]
    # the loaf lies along x with its cut face to the right
    xs = (-.17, -.158, -.13, -.09, -.05, -.02); ts = (.35, .72, .95, 1.0, .97, .95)
    bm = bmesh.new(); R = [[bm.verts.new((x, u, v)) for u, v in shape(t)] for x, t in zip(xs, ts)]
    for A, B in zip(R, R[1:]):
        for i in range(24): bm.faces.new((A[i], A[(i + 1) % 24], B[(i + 1) % 24], B[i]))
    bm.faces.new(R[0][::-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('loaf'); bm.to_mesh(me); bm.free(); me.materials.append(crust)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=1.0)
    l = bpy.data.objects.new('loaf', me); bpy.context.collection.objects.link(l); lay(l)
    for v in l.data.vertices: v.co += Vector((0, v.co.y, v.co.z - .008)).normalized() * .004 * noise.noise(v.co * 40)
    loaf = [l, extrude(crumb, [(u * .93, v * .94) for u, v in shape(ts[-1])], .004, 'x', xs[-1] + .001, 0, .0012)]
    for k in range(3): loaf.append(tube(crust, [(-.135 + k * .04, -.03, .065), (-.12 + k * .04, 0, .082), (-.105 + k * .04, .03, .065)], .005, 6, smooth_path=4, radii=[.001, .006, .001]))
    move(loaf, -.005, -.01, top - .001); o += loaf
    # two cut slices, one leaning on the other
    for i, (x, tilt, z) in enumerate(((.062, -1.5, 0), (.092, -1.18, .012))):
        s = [extrude(crust, shape(.95), .013, 'x', bevel=.002), extrude(crumb, [(u * .9, .003 + v * .9) for u, v in shape(.95)], .0145, 'x', bevel=.001)]
        move(s, z=-.008); move(s, ry=-tilt); move(s, x, .0 + i * .012, top + .007 + z); o += s
    rnd = random.Random(2)
    for i in range(14): o.append(lump(crumb, .004, .004, .003, rnd.uniform(-.02, .12), rnd.uniform(-.07, .05), top, i, .4, 200, 5, 3))
    return o


def bell_board():
    mah = wood('mahogany'); br = metal('brass'); o = []; W, H = .84, .44
    o.append(box(mah, W - .05, .022, H - .05, 0, 0, .025, bevel=.004, grain='x'))
    for z in (0, H - .045): o.append(box(mah, W, .036, .045, 0, -.004, z, bevel=.012, seg=2, grain='x'))
    for sx in (-1, 1): o.append(box(mah, .045, .036, H - .08, sx * (W / 2 - .0225), -.004, .04, bevel=.012, seg=2, grain='z'))
    o.append(extrude(mah, [(-.2, H), (.2, H), (.16, H + .03), (.08, H + .042), (0, H + .075), (-.08, H + .042), (-.16, H + .03)], .024, 'y', 0, -.002, 0, bevel=.007, grain='x'))
    o.append(front(br, [(.022, 0), (.02, .006), (.008, .012), (0, .013)], 0, -.014, H + .033, 16))
    rooms = ('COCINA', 'SALA', 'DESPACHO', 'ALCOBA', 'BALCÓN', 'PUERTA'); iron = metal('iron')
    f = -.011; rnd = random.Random(6)
    for i in range(6):
        x = -.31 + i * .124
        # the spring: a coil out of the board that curls down to the bell
        o.append(front(br, [(.018, 0), (.016, .005), (.007, .009), (0, .01)], x, f, .345, 14))
        coil = [(x + .011 * math.cos(a), f - .008 - .0022 * a, .345 + .011 * math.sin(a)) for a in (j * PI / 4 for j in range(29))]
        o.append(tube(br, coil, .0022, 4))
        ye = coil[-1][1]; swing = rnd.uniform(-.008, .008)
        o.append(tube(iron, [coil[-1], (x + .012, ye - .012, .338), (x + swing, ye - .012, .318), (x + swing, ye - .012, .305)], .0026, 5, smooth_path=4))
        bx = x + swing; by = ye - .012
        o.append(lathe(br, [(.043, .0), (.0455, .004), (.04, .008), (.033, .024), (.03, .044), (.022, .056), (.008, .061), (0, .062)], 22, bx, by, .245))
        o.append(lathe(br, [(.043, 0), (.036, .001), (.03, .02), (0, .05)][::-1], 16, bx, by, .246))
        o.append(rod(br, .006, .012, bx, by, .305, seg=8))
        o.append(tube(iron, [(bx, by, .29), (bx, by, .243)], .0025, 5)); o.append(lathe(iron, [(0, -.011), (.009, -.005), (.01, 0), (.007, .007), (0, .01)], 10, bx, by, .238))
        # the label window under it: brass frame, card with marks
        o.append(box(br, .118, .007, .062, x, f - .002, .108, bevel=.002))
        card = mat(f'bell_card{i}', '#e0d6b8', rough=.8, spots=.08, spot_color='#8a6a3a', grime=.25); overlay(card, f'bell_word{i}', lettering(rooms[i], 2.2), box_=(x - .0528, .115, .1056, .048))
        o.append(box(card, .1056, .003, .048, x, f - .0062, .115))
        for sx in (-1, 1): o.append(front(br, [(.0035, 0), (0, .002)], x + sx * .056, f - .0055, .112, 6))
        o.append(front(br, [(.006, 0), (.004, .004), (0, .005)], x, f, .092, 8))
        # the pull wire up and away
        o.append(tube(metal('copper', key='bell_wire'), [(x - .011, f - .004, .355), (x - .02, f - .001, .375), (x - .02, f - .001, H - .045)], .0015, 4))
    for sx in (-1, 1):
        for z in (.022, H - .022): o.append(front(br, [(.007, 0), (.0055, .004), (0, .005)], sx * (W / 2 - .022), -.022, z, 10))
    return o


def water_jug():
    return ph_model('jug_01')


def mixing_bowl():
    ware = mat('yellow_ware', '#c79a55', rough=.18, grime=.5, grime_color='#4a2c10', wear=.25, wear_color='#e3cfa4', rough_var=.04, bevel=.001)
    slip = mat('yellow_slip', '#eadfc2', rough=.18, grime=.35); blue = mat('bowl_band', '#2f4a7a', rough=.2, grime=.3)
    dough = mat('dough', '#e3d3ac', rough=.55, noise_bump=.35, noise_scale=45, grime=.25, grime_color='#8a7048', spots=.12, spot_color='#efe8d6', spot_scale=30)
    o = [lathe(ware, [(0, 0), (.075, 0), (.083, .006), (.085, .014), (.118, .035), (.146, .064), (.161, .095), (.166, .112), (.175, .117), (.176, .126), (.169, .131), (.16, .127)], 44),
         lathe(slip, [(.16, .127), (.154, .11), (.139, .078), (.11, .046), (.075, .026), (.03, .018), (0, .017)], 44)]
    for zz, r, m in ((.094, .1612, blue), (.084, .157, slip), (.074, .1522, blue)): o.append(lathe(m, [(r - .002, zz - .004), (r + .0012, zz), (r + .0005, zz + .004)], 44))
    d = lathe(dough, [(0, .02), (.07, .026), (.112, .05), (.126, .068), (.12, .082), (.092, .094), (.05, .104), (0, .107)], 40, smooth=180)
    for v in d.data.vertices:
        if v.co.z > .06: v.co.z += .011 * noise.noise(v.co * 24) + .005 * noise.noise(v.co * 60)
    o.append(d)
    wd = wood('pine', key='spoon', color='#b98a55', rough=.55)
    o.append(tube(wd, [(.045, -.012, .098), (.1, -.022, .118), (.168, -.036, .139), (.235, -.05, .156)], .008, 8, smooth_path=4, radii=[.011, .0075, .0085, .0105]))
    bowl_ = lathe(wd, [(0, -.008), (.02, -.006), (.028, 0), (.022, .004), (0, .002)], 16)
    for v in bowl_.data.vertices: v.co.y *= .75
    move(bowl_, ry=-.36); move(bowl_, rz=-.2); o.append(move(bowl_, .034, -.01, .097))
    return o


def oil_lamp():
    o = [ph_model('vintage_oil_lamp', pick=lambda n: 'flame' not in n and 'glass' not in n)]; h = max(v.co.z for v in o[0].data.vertices)
    milk = mat('lamp_milk', '#efe0bd', rough=.08, emission=0, grime=.5, grime_color='#4a3218', grime_dist=.02, rough_var=.02)
    z = h - .045
    o.append(lathe(milk, [(.027, z), (.029, z + .02), (.043, z + .05), (.047, z + .07), (.04, z + .1), (.026, z + .13), (.022, z + .17), (.022, z + .25), (.0245, z + .254), (.02, z + .254), (.019, z + .2)], 24))
    br = metal('brass'); o.append(lathe(br, [(.031, z - .004), (.033, z + .004), (.03, z + .014)], 24))
    return o


def small(build, tris, label, density=1.8, **o):
    return dict(build=build, tris=tris, density=density, label=label, solid=False, **o)


ITEMS = {
    'copper_pan': small(copper_pan, 1300, 'Copper pan'),
    'copper_stockpot': small(stockpot, 3200, 'Copper stockpot', spots=[dict(verb='open', at=[0, 0, .5], face=180)]),
    'soup_tureen': small(soup_tureen, 1800, 'Soup tureen'),
    'produce_basket': small(produce_basket, 8400, 'Basket of produce', density=2.0, hero=True, spots=[dict(verb='take', at=[0, 0, .55], face=180)]),
    'spice_jars': small(spice_jars, 2200, 'Spice jars', density=2.8),
    'knife_board': small(knife_board, 2200, 'Bread and knife board', density=2.0),
    'bell_board': small(bell_board, 2800, "Servants' bell board", density=2.4),
    'water_jug': small(water_jug, 1400, 'Water jug'),
    'mixing_bowl': small(mixing_bowl, 1800, 'Mixing bowl with dough'),
    'oil_lamp': small(oil_lamp, 1800, 'Oil lamp'),
}
