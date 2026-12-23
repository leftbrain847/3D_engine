"""The market: a striped stall with its fruit, crates of oranges, limes and bananas, water jars in an iron stand.
(Dry goods, pots, flowers and hens are baked as market_goods; the traders' cart, bicycle and chair as market_street.)"""
import math, random
import bpy, numpy as np
from mathutils import Matrix, Vector
from parts import *
import parts as P
from bake import ph_model
from items.barracks import screw, picture, lay_uv, hexrgb, words
from items.barracks_shared import loft, strands


def peel(key, color, spot, rough=.42):
    return mat(key, color, rough=rough, noise_bump=.5, noise_scale=220, spots=.25, spot_color=spot, spot_scale=60, grime=.45, blotch=.3)


def ball(m, x, y, z, r, rnd, squash=1.0):
    o = P.lathe(m, [(0, 0), (r * .66, r * .14), (r * .98, r * .7), (r, r * 1.05), (r * .72, r * 1.7), (r * .16, r * 1.92), (0, r * 1.86)], 10)
    o.data.transform(Matrix.Translation((0, 0, -r)) ); o.data.transform(Matrix.Diagonal((1, 1, squash, 1)))
    move(o, x, y, z, rx=rnd.uniform(-.5, .5), ry=rnd.uniform(-.5, .5), rz=rnd.uniform(0, 6)); return o


def heap(o, m, x, y, z, w, d, rows, cols, r, rnd, squash=1.0, dome=.03):
    """A mound of the fruit's colour (it stays when far) with the top layer of separate fruit on it."""
    def f(u, v): return (x - w / 2 + w * u, y - d / 2 + d * v, z - r * .9 + dome * math.sin(math.pi * u) * math.sin(math.pi * v))
    o.append(grid(m, 1, 1, 5, 4, f))
    for j in range(rows):
        for i in range(cols):
            u = (i + .5) / cols + rnd.uniform(-.2, .2) / cols; v = (j + .5) / rows + rnd.uniform(-.2, .2) / rows
            o.append(ball(m, x - w / 2 + w * u, y - d / 2 + d * v, z + dome * math.sin(math.pi * u) * math.sin(math.pi * v) + rnd.uniform(-.008, .008), r * rnd.uniform(.9, 1.08), rnd, squash))


def FRUIT():
    return dict(orange=peel('orange', '#e07a14', '#a84a08'), lime=peel('lime', '#5e8c1e', '#3a5a10'), lemon=peel('lemonskin', '#e8c22a', '#b08a10'),
                tomato=peel('tomato', '#b8271a', '#701208', .28), onion=peel('onion', '#c2955a', '#7a5428', .55))


def bunch(o, x, y, z, rz=0.0, s=1.0):
    """A hand of bananas."""
    skin = peel('banana', '#e3bc2c', '#6a4a10', .5); tip = mat('banana_tip', '#3a2a10', rough=.8); q = []
    for i in range(6):
        a = (i - 2.5) * .2
        pts = [(math.sin(a) * (.012 + .05 * t) + (i - 2.5) * .006, -.17 * t + .02, .055 * math.sin(t * 2.6) + .012 + .006 * (i % 2)) for t in (0, .22, .5, .78, 1)]
        q.append(tube(skin, pts, .019, 7, radii=[.009, .019, .021, .017, .006]))
    q.append(tube(tip, [(0, .045, .02), (0, .015, .02)], .016, 6, radii=[.008, .018]))
    move(q, x, y, z, rz=rz, s=s); o.extend(q)


def fruit_box(o, x, y, z, rz, kind, tilt=0.0, seed=1):
    """A slat crate: corner posts, two slats a side, a slatted floor, a stencilled end."""
    wd = [wood('pine', key=f'slat{i}', color=c, scale=1.3, wear=.6, rough=.8) for i, c in enumerate(('#a9844f', '#977445', '#b69361'))]; ir = metal('iron', spots=.4); q = []; rnd = random.Random(seed)
    W, D, H = .56, .38, .24
    for sx in (-1, 1):
        for sy in (-1, 1): q.append(box(wd[1], .035, .035, H, sx * (W / 2 - .018), sy * (D / 2 - .018), 0, bevel=.004, grain='z'))
        q.append(box(wd[2], .016, D, H * .8, sx * (W / 2 + .006), 0, 0, bevel=.003, grain='y'))
        q.append(box(wd[0], .03, D * .5, .03, sx * (W / 2 + .014), 0, H * .84, bevel=.004))
    for sy in (-1, 1):
        for k in range(3):
            q.append(box(wd[(k + seed) % 3], W, .012, .06, 0, sy * (D / 2 + .004), .004 + k * .087, bevel=.003, grain='x'))
        for sx in (-1, 1):
            for zz in (.034, .12, .208): q.append(screw(ir, sx * (W / 2 - .018), sy * (D / 2 + .01), zz, out=sy, r=.006))
    for i in range(4): q.append(box(wd[i % 3], W / 4 - .012, D, .01, -W / 2 + W / 8 + i * W / 4, 0, 0, grain='y'))
    F = FRUIT()
    if kind == 'banana':
        q.append(grid(peel('banana_mass', '#b8961e', '#5a3a10'), 1, 1, 4, 3, lambda u, v: (-.25 + .5 * u, -.16 + .32 * v, H - .07 + .02 * math.sin(u * 9))))
        for i in range(6): bunch(q, -.17 + (i % 3) * .17 + rnd.uniform(-.02, .02), -.02 + (i // 3) * .12, H - .06 + rnd.uniform(0, .02), rnd.uniform(-.35, .35), 1.05)
    else:
        r = dict(orange=.042, lime=.03, lemon=.033, tomato=.037, onion=.037)[kind]
        heap(q, F[kind], 0, 0, H - .02, W - .06, D - .06, round((D - .06) / (r * 2)), round((W - .06) / (r * 2)), r, rnd, .92, .045)
    for p in q: p.data.transform(Matrix.Translation((0, 0, -H / 2)))
    move(q, 0, 0, 0, rx=tilt); move(q, x, y, z + H / 2, rz=rz); o.extend(q)


def plate(o, text, x, y, z, w=.14, h=.08, ground='#e6dcc0', rz=0.0, name=None):
    ph, pw = 128, int(128 * w / h); c = np.ones((ph, pw, 3)) * hexrgb(ground) * (.9 + .15 * np.random.default_rng(len(text)).random((16, pw // 8 + 1)).repeat(8, 0).repeat(8, 1)[:ph, :pw])[..., None]
    mk = words(pw, ph, [(t, .5, (i + .5) / len(text), .7 / len(text)) for i, t in enumerate(text)]); c = c * (1 - .9 * mk[..., None]) + hexrgb('#231610') * .9 * mk[..., None]
    g = grid(picture(name or 'card_' + text[0], c, .75), 1, 1, 1, 1, lambda u, v: ((u - .5) * w, 0, (v - .5) * h), smooth=False); lay_uv(g, lambda q: (q.x / w + .5, q.z / h + .5))
    move(g, x, y, z, rz=rz); o.append(g)


def market_stall():
    """Four poles, a sagging striped awning with a scalloped valance, a plank counter with sloped trays of fruit, hands of
    bananas hung from the rail and a price card."""
    wd = wood('oak', key='stall_wood', color='#7a5330', wear=.6); pl = wood('pine', key='stall_plank', color='#9c7a4c', scale=1.1, wear=.6); ir = metal('iron'); rope = cloth('canvas', '#b59f70', key='hemp'); o = []; rnd = random.Random(6)
    W, D = 1.9, 1.1; zf, zb = 1.98, 2.3
    for sx in (-1, 1):
        for y, h in ((-D / 2, zf), (D / 2, zb)):
            o.append(tube(wd, [(sx * W / 2, y, 0), (sx * W / 2, y, h)], .033, 10, radii=[.038, .03]))
            o.append(P.lathe(ir, [(.036, 0), (.042, .006), (.042, .05), (.036, .056)], 14, sx * W / 2, y, .01))
        o.append(tube(wd, [(sx * W / 2, -D / 2, zf - .03), (sx * W / 2, D / 2, zb - .03)], .024, 6))
    for y, h in ((-D / 2, zf), (D / 2, zb)): o.append(tube(wd, [(-W / 2 - .06, y, h - .02), (W / 2 + .06, y, h - .02)], .026, 8))
    red = cloth('canvas', '#9c3326', key='awn_red', grime=.4); cream = cloth('canvas', '#dccfa8', key='awn_cream', grime=.5)
    n = 10; X0 = -W / 2 - .1; dx = (W + .2) / n
    for i in range(n):
        m = red if i % 2 == 0 else cream; x0 = X0 + i * dx

        def roof(u, v, x0=x0):
            x = x0 + dx * u; y = -D / 2 - .12 + (D + .18) * v
            sag = .06 * math.sin(math.pi * min(1, max(0, (y + D / 2) / D))) + .012 * math.sin(math.pi * ((x - X0) / dx % 1))
            return (x, y, zf - .03 + (zb - zf) * (y + D / 2) / D + .022 - sag)

        def valance(u, v, x0=x0):
            x = x0 + dx * u; drop = .13 + .05 * math.sin(math.pi * u)
            top = roof(u, 0, x0)[2]
            return (x, -D / 2 - .12 - .025 * math.sin(math.pi * u * 2) * (1 - v), top - drop * (1 - v))
        o.append(grid(m, 1, 1, 2, 6, roof, thick=.006)); o.append(grid(m, 1, 1, 4, 1, valance, thick=.005))
    # counter: trestle frame, plank apron, the sloped display and its lip
    cz = .78
    for sx in (-1, 1):
        for y in (-.36, .3): o.append(box(wd, .07, .07, cz, sx * (W / 2 - .12), y, 0, bevel=.008, grain='z'))
        o.append(box(wd, .05, .62, .06, sx * (W / 2 - .12), -.03, .2, bevel=.006, grain='y'))
    for i in range(5): o.append(box(pl, W - .06, .022, .115, 0, -.41, .18 + i * .122, bevel=.005, grain='x'))
    for sx in (-1, 1): o.append(box(wd, .06, .035, .66, sx * (W / 2 - .06), -.43, .16, bevel=.006, grain='z'))
    for i in range(5): o.append(box(pl, W, .15, .028, 0, -.34 + i * .155, cz, bevel=.005, grain='x'))
    slope = math.radians(17)
    e = box(pl, W - .04, .66, .022, 0, 0, -.011, bevel=.004, grain='x'); e.data.transform(Matrix.Translation((0, -.1, cz + .13)) @ Matrix.Rotation(slope, 4, 'X')); o.append(e)
    o.append(box(wd, W, .03, .075, 0, -.43, cz + .02, bevel=.008, grain='x'))
    for x in (-W / 2 + .03, -.47, .0, .47, W / 2 - .03):
        e = box(wd, .02, .66, .07, x, 0, 0, bevel=.004, grain='y'); e.data.transform(Matrix.Translation((0, -.1, cz + .125)) @ Matrix.Rotation(slope, 4, 'X')); o.append(e)
    F = FRUIT()
    for k, (kind, r) in enumerate((('orange', .044), ('lime', .033), ('tomato', .04), ('onion', .04))):
        q = []; heap(q, F[kind], 0, 0, .0, .42, .56, int(.56 / (r * 2)), int(.42 / (r * 2)), r, rnd, .92, .075)
        for p in q: p.data.transform(Matrix.Translation((-.705 + k * .47, -.1, cz + .17)) @ Matrix.Rotation(slope, 4, 'X'))
        o += q
    o.append(box(pl, W - .1, .22, .025, 0, .33, cz + .2, bevel=.004, grain='x'))
    for x in (-.7, .7): o.append(box(wd, .05, .2, .2, x, .33, cz, bevel=.006))
    for k, x in enumerate((-.6, -.05)):  # baskets on the back shelf
        o.append(P.lathe(cloth('canvas', '#9a7438', key='basket', bump=1.0, scale=3.5), [(0, 0), (.12, 0), (.165, .11), (.175, .12), (.16, .13), (.14, .105), (.11, .02), (0, .02)], 20, x, .33, cz + .225))
        heap(o, F[('lemon', 'lime')[k]], x, .33, cz + .335, .2, .2, 3, 3, .032, rnd, 1.0, .045)
    bunch(o, .5, .3, cz + .24, .3, 1.1); bunch(o, .68, .36, cz + .24, -.5, 1.0)
    for x in (.38, .62, -.74):  # hung hands
        o.append(tube(rope, [(x, -D / 2, zf - .04), (x, -D / 2 - .005, zf - .3)], .006, 5))
        q = []; bunch(q, 0, 0, 0, 0, 1.25)
        for p in q: p.data.transform(Matrix.Rotation(math.radians(82), 4, 'X'))
        move(q, x, -D / 2 - .03, zf - .28); o += q
    o.append(tube(rope, [(.18, -.45, cz + .09), (.18, -.45, cz + .14)], .006, 5))
    plate(o, ['NARANJA', '5 ctvs'], .18, -.452, cz - .03, .26, .16)
    return o


def fruit_crates():
    """Slat crates stacked: oranges and limes tipped toward the buyer, bananas on top."""
    o = []
    fruit_box(o, -.31, .03, 0, .04, 'lemon', seed=2); fruit_box(o, .31, .05, 0, -.05, 'tomato', seed=4)
    fruit_box(o, -.34, -.02, .247, .09, 'orange', tilt=.16, seed=3); fruit_box(o, .3, 0, .247, -.1, 'lime', tilt=.16, seed=5)
    fruit_box(o, -.02, .14, .52, .03, 'banana', tilt=.1, seed=7)
    rnd = random.Random(8); F = FRUIT()
    for i in range(5): o.append(ball(F['orange'], -.5 + rnd.uniform(-.2, .25), -.3 + rnd.uniform(-.06, .04), .04, .042, rnd, .92))
    plate(o, ['LIMÓN', '2 ctvs'], .31, -.178, .12, .17, .11)
    return o


def water_jars():
    """Three great terracotta jars in a wrought iron stand, wooden lids, a gourd dipper on a hook, a cup."""
    clay = [mat(f'terracotta{i}', c, rough=.82, noise_bump=.7, noise_scale=90, spots=.3, spot_color='#6a3218', spot_scale=9, grime=.6, blotch=.35) for i, c in enumerate(('#a9552c', '#98492a', '#b56438'))]
    band = mat('slip', '#d9c49a', rough=.8, spots=.4, spot_color='#9a7a50'); damp = mat('damp_clay', '#6a3420', rough=.4, noise_bump=.5, noise_scale=90)
    ir = metal('iron', spots=.4); wd = wood('oak', key='jar_lid', color='#6a4a2c'); o = []
    for k, x in enumerate((-.5, 0, .5)):
        z = .16
        prof = [(0, 0), (.09, 0), (.13, .03), (.19, .14), (.215, .27), (.2, .39), (.14, .48), (.1, .52), (.095, .56), (.125, .58), (.128, .6), (.105, .602), (.08, .585), (0, .585)]
        o.append(P.lathe(clay[k], prof, 28, x, 0, z))
        o.append(P.lathe(damp, [(.094, 0), (.15, .025), (.199, .135)], 28, x, 0, z + .005) if False else P.lathe(damp, [(.1335, .03), (.1935, .14)], 28, x, 0, z))
        for zz, r in ((.33, .2115), (.365, .207)): o.append(P.lathe(band, [(r - .004, -.006), (r + .004, 0), (r - .004, .006)], 28, x, 0, z + zz))
        o.append(P.lathe(wd, [(0, .602), (.13, .602), (.132, .625), (.12, .63), (0, .632)], 24, x, 0, z))
        o.append(P.lathe(wd, [(.022, 0), (.014, .018), (.03, .036), (.024, .05), (0, .052)], 14, x, 0, z + .63))
        for sx in (-1, 1): o.append(tube(clay[k], [(x + sx * .09, 0, z + .545), (x + sx * .15, 0, z + .55), (x + sx * .165, 0, z + .48), (x + sx * .165, 0, z + .44)], .019, 8, smooth_path=3))
        o.append(tube(ir, [(x + .15 * math.cos(a), .15 * math.sin(a), z + .045) for a in (2 * math.pi * i / 24 for i in range(24))], .012, 6, closed=True))
    for sy in (-1, 1):
        o.append(tube(ir, [(-.74, sy * .17, .2), (.74, sy * .17, .2)], .016, 8))
        for x in (-.74, -.25, .25, .74):
            o.append(tube(ir, [(x, sy * .25, .012), (x, sy * .18, .1), (x, sy * .17, .2)], .016, 6, smooth_path=3))
            o.append(P.lathe(ir, [(0, 0), (.032, 0), (.028, .012), (0, .016)], 10, x, sy * .25, 0))
    for x in (-.74, .74): o.append(tube(ir, [(x, -.17, .2), (x, .17, .2)], .014, 8)); o.append(tube(ir, [(x, -.17, .2), (x + (.06 if x > 0 else -.06), -.19, .42), (x + (.04 if x > 0 else -.04), -.18, .52), (x + (.1 if x > 0 else -.1), -.18, .5)], .01, 6, smooth_path=4))
    gourd = mat('gourd', '#a4763a', rough=.45, spots=.3, spot_color='#5a3a16', spot_scale=14)
    o.append(P.lathe(gourd, [(0, 0), (.04, .008), (.058, .04), (.052, .07), (.048, .07), (.052, .042), (.036, .016), (0, .01)], 18, .84, -.18, .33))
    o.append(tube(gourd, [(.84, -.18, .39), (.845, -.18, .45), (.838, -.18, .5)], .011, 8, radii=[.012, .009, .007]))
    o.append(P.lathe(clay[1], [(0, 0), (.035, 0), (.048, .075), (.052, .078), (.044, .08), (.033, .01), (0, .01)], 18, -.3, -.24, 0))
    return o


def _speckle(name, base, cols, shape, count, rough=.75):
    """A picture of many small dry things seen from above (beans, rice, chillies), with its brightness as relief."""
    n = 384; rs = np.random.default_rng(len(name)); c = np.ones((n, n, 3)) * hexrgb(base); a, b = shape
    yy, xx = np.mgrid[-a - 1:a + 2, -a - 1:a + 2]
    for i in range(count):
        x, y = rs.integers(0, n, 2); t = rs.random() * math.pi
        u = xx * math.cos(t) + yy * math.sin(t); v = -xx * math.sin(t) + yy * math.cos(t); d = (u / a) ** 2 + (v / b) ** 2
        ys, xs = np.nonzero(d < 1); col = hexrgb(cols[rs.integers(0, len(cols))])
        c[(ys + y) % n, (xs + x) % n] = col * (1.2 - .55 * d[ys, xs])[:, None]
    m = picture(name, c, rough); N, L = m.node_tree.nodes, m.node_tree.links; tx = next(q for q in N if q.type == 'TEX_IMAGE'); bs = next(q for q in N if q.type == 'BSDF_PRINCIPLED'); tx.extension = 'REPEAT'
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1.0; bp.inputs['Distance'].default_value = .006; L.new(tx.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], bs.inputs['Normal'])
    return m


def sacks_of_beans():
    """Three open sacks with their mouths rolled down: black beans, rice and dried chillies, a tin scoop and price cards."""
    cv = [cloth('canvas', c, key=f'drysack{i}', grime=.55, bump=1.0) for i, c in enumerate(('#a48c5e', '#96805a', '#ac9568'))]; o = []; rnd = random.Random(3)
    fill = [_speckle('beans', '#140c08', ('#3a1c10', '#24110a', '#4a2614', '#190e0c'), (13, 9), 1600, .4), _speckle('rice', '#b8ac8c', ('#eee6cc', '#dcd2b2', '#f6f0da', '#cfc3a0'), (8, 3), 4200), _speckle('chilli', '#3a0c06', ('#8a1a0c', '#a8260e', '#6a1008', '#b83c12'), (30, 8), 650, .45)]
    n = 24
    for k, (x, y) in enumerate(((-.46, .02), (0, -.07), (.46, .04))):
        rings = []
        for z, r in ((.004, .17), (.05, .215), (.18, .228), (.32, .205), (.42, .195), (.47, .2)):
            rings.append([Vector((x + r * math.cos(a) * (1 + .055 * math.sin(3 * a + z * 17 + k) + .025 * math.sin(7 * a - z * 40)), y + r * .9 * math.sin(a) * (1 + .06 * math.sin(5 * a - z * 29 + k)), z + (.012 * math.sin(a * 4 + k) if z > .4 else 0))) for a in (2 * math.pi * i / n for i in range(n))])
        o.append(loft(cv[k], rings, caps=(True, False)))
        roll = [(p.x + (p.x - x) * .05, p.y + (p.y - y) * .05, p.z - .004) for p in rings[-1]]
        o.append(tube(cv[k], roll, .03, 8, closed=True)); o.append(tube(cv[(k + 1) % 3], [(q[0] + (q[0] - x) * .08, q[1] + (q[1] - y) * .08, q[2] - .022) for q in roll], .016, 6, closed=True))
        h = P.lathe(fill[k], [(.19, 0), (.15, .035), (.09, .065), (.035, .082), (0, .086)], n, x, y, .425)
        for v in h.data.vertices:
            if math.hypot(v.co.x - x, v.co.y - y) < .17: v.co.z += rnd.uniform(-.008, .008)
        lay_uv(h, lambda q, x=x, y=y: ((q.x - x) * 2.4 + .5, (q.y - y) * 2.4 + .5)); o.append(h)
        o.append(tube(wood('dark'), [(x + .08, y - .02, .46), (x + .1, y - .035, .57)], .007, 5))
        plate(o, [('FRIJOL', 'ARROZ', 'CHILE')[k], ('8 ctvs', '10 ctvs', '6 ctvs')[k]], x + .105, y - .045, .6, .17, .1, rz=.1 * (k - 1), name=f'sack_card{k}')
    red = [mat('chile_skin' + c, c, rough=.3, noise_bump=.4, noise_scale=60, grime=.4) for c in ('#8c160a', '#b42a0c')]
    for i in range(26):
        if i < 18: a, q = rnd.random() * 6.28, rnd.random() ** .5 * .14; p = Vector((.46 + q * math.cos(a), .04 + q * math.sin(a), .505 - q * .25))
        else: p = Vector((.25 + rnd.uniform(-.1, .45), -.24 + rnd.uniform(-.06, .03), .016))
        a = rnd.random() * 6.28; d = Vector((math.cos(a), math.sin(a), 0))
        o.append(tube(red[i % 2], [p, p + d * .04 + Vector((0, 0, .006)), p + d * .085 + d.cross(Vector((0, 0, 1))) * .015], .012, 5, radii=[.011, .011, .002]))
    tin = metal('tin', key='scoop_tin')
    prof = [(math.cos(a) * .06, math.sin(a) * .05) for a in (math.pi + math.pi * i / 8 for i in range(9))]
    s = [grid(tin, 1, 1, 8, 3, lambda u, v: (prof[round(u * 8)][0], -.08 + .16 * v, prof[round(u * 8)][1]), thick=.004), extrude(tin, prof, .005, 'y', 0, .08, 0), tube(wood('dark'), [(0, .08, -.012), (0, .19, .008)], .016, 8)]
    move(s, 0, 0, 0, rx=math.radians(32), rz=-.6); move(s, -.02, -.1, .53); o += s
    return o


def clay_pottery():
    """Cooking pots, water bottles and stacked bowls set out on straw, some with painted bands."""
    clay = [mat(f'pot{i}', c, rough=r, noise_bump=.6, noise_scale=100, spots=.25, spot_color='#4a2414', spot_scale=11, grime=.6, blotch=.35) for i, (c, r) in enumerate((('#a85a30', .8), ('#8a3e22', .35), ('#c07a48', .85), ('#4a2c20', .3)))]
    band = mat('slip', '#d9c49a', rough=.7, spots=.4, spot_color='#9a7a50'); blue = mat('slip_blue', '#2c4a6a', rough=.4, spots=.25, spot_color='#d9c49a'); o = []; rnd = random.Random(5)
    straw = mat('mat_straw', '#a98a48', rough=.9, noise_bump=1.0, noise_scale=70, spots=.45, spot_color='#6a5020', spot_scale=50)
    o.append(P.cushion(straw, 1.3, .85, .045, 0, 0, 0, .25, 8))

    def turned(m, x, y, z, prof, s=1.0, band_at=None, bm=None):
        o.append(P.lathe(m, [(r * s, h * s) for r, h in prof], 24, x, y, z))
        if band_at: h, r = band_at; o.append(P.lathe(bm or band, [(r * s - .002, (h - .012) * s), (r * s + .004, h * s), (r * s - .002, (h + .012) * s)], 24, x, y, z))
    pot = [(0, 0), (.07, 0), (.11, .02), (.145, .09), (.13, .16), (.095, .19), (.09, .205), (.108, .225), (.095, .23), (.078, .205), (0, .205)]
    bottle = [(0, 0), (.06, 0), (.095, .05), (.105, .12), (.08, .19), (.035, .23), (.03, .29), (.045, .31), (.033, .315), (.022, .29), (0, .29)]
    bowl = [(0, 0), (.055, 0), (.065, .012), (.125, .062), (.135, .066), (.124, .072), (.06, .026), (0, .022)]
    dish = [(0, 0), (.14, 0), (.185, .035), (.192, .04), (.178, .045), (.135, .014), (0, .012)]
    jug = [(0, 0), (.08, 0), (.12, .06), (.128, .14), (.1, .23), (.062, .28), (.064, .33), (.085, .36), (.07, .362), (.048, .33), (0, .33)]
    z = .04
    turned(clay[0], -.45, .18, z, pot, 1.15, (.11, .1455)); turned(clay[1], -.17, .22, z, jug, 1.1, (.17, .123), blue); turned(clay[2], .13, .2, z, pot, 1.0, (.09, .146), blue)
    turned(clay[3], .45, .22, z, jug, .95); turned(clay[2], -.5, -.14, z, bottle, 1.0, (.13, .1045)); turned(clay[0], -.29, -.2, z, bottle, .8, (.12, .105))
    for i in range(5): turned(clay[(i % 2) * 2], .02 + rnd.uniform(-.006, .006), -.17 + rnd.uniform(-.006, .006), z + i * .034, bowl, 1.0, (.062, .128), (band, blue)[i % 2])
    for i in range(4): turned(clay[i % 2], .38 + rnd.uniform(-.008, .008), -.13, z + i * .024, dish, 1.0)
    turned(clay[1], .38, -.13, z + .11, bowl, .8)
    for x, y, s in ((-.45, .18, 1.15), (.13, .2, 1.0)):
        for sx in (-1, 1): o.append(tube(clay[1], [(x + sx * .105 * s, y, z + .2 * s), (x + sx * .165 * s, y, z + .19 * s), (x + sx * .132 * s, y, z + .12 * s)], .014, 8, smooth_path=3))
    for x, y, s in ((-.17, .22, 1.1), (.45, .22, .95)): o.append(tube(clay[1], [(x + .065 * s, y, z + .33 * s), (x + .14 * s, y, z + .31 * s), (x + .15 * s, y, z + .22 * s), (x + .112 * s, y, z + .16 * s)], .018, 8, smooth_path=3))
    o.append(P.lathe(clay[3], [(.09 * 1.15, 0), (.075, .022), (.02, .032), (.022, .05), (0, .056)], 20, -.45, .18, z + .225))
    o += strands(rnd, 60, lambda: (Vector((rnd.uniform(-.64, .64), rnd.uniform(-.42, .42), .042)) if rnd.random() < .5 else Vector((rnd.choice((-1, 1)) * .62, rnd.uniform(-.4, .4), .025)), Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0, .12)))), .06, .16, .003)
    return o


ITEMS = {
    'market_stall': dict(build=market_stall, rays=True, tris=8800, lod2=690, hero=True, density=1.0, label='Market stall', spots=[dict(verb='hide', at=[0, 0, -.05], face=0), dict(verb='use', at=[0, 0, .9], face=180)]),
    'fruit_crates': dict(build=fruit_crates, rays=True, tris=7500, hero=True, density=1.2, label='Fruit crates', spots=[dict(verb='take', at=[0, 0, .65], face=180)]),
    'water_jars': dict(build=water_jars, rays=True, tris=4900, density=1.1, label='Water jars', spots=[dict(verb='drink', at=[0, 0, .65], face=180)]),
}
