"""Field works and posts: a length of sandbag wall (it tiles) and its corner, the sentry box, the checkpoint barrier, a
barbed wire entanglement and the flagpole."""
import math, random
import bpy, numpy as np
from mathutils import Matrix, Vector
from parts import *
import parts as P
from items.barracks import screw, picture, lay_uv, hexrgb
from items.barracks_shared import loft

BAG = dict(l=.5, w=.3, h=.15)


def _bag(cvs, hem, x, y, z, rz, seed, tie=True):
    """A filled sandbag laid flat along x: slumped, creased, pinched at the tied neck."""
    rnd = random.Random(seed); n = 12; rings = []; L, W, H = BAG['l'], BAG['w'], BAG['h']
    for i, t in enumerate((0, .04, .14, .32, .5, .68, .86, .96, 1)):
        s = t * 2 - 1; k = max(0, 1 - abs(s) ** 4) ** .45; rw = W / 2 * (.62 + .38 * k) * rnd.uniform(.95, 1.06); hh = H * (.3 + .72 * k) * rnd.uniform(.94, 1.08)
        ring = []
        for j in range(n):
            a = 2 * math.pi * j / n; c, sn = math.cos(a), math.sin(a)
            yy = rw * math.copysign(abs(c) ** .65, c); zz = hh / 2 * math.copysign(abs(sn) ** .7, sn)
            zz -= .012 * (abs(yy) / (W / 2)) ** 2 * (1 - k * .3)  # the edges slump
            ring.append(Vector((s * L / 2 + rnd.uniform(-.006, .006), yy, max(0, zz + H * .46) + rnd.uniform(-.004, .004))))
        rings.append(ring)
    q = [loft(cvs[seed % len(cvs)], rings, smooth=60)]
    q.append(tube(hem, [(-L / 2 + .012, -W * .28, H * .46), (-L / 2 - .006, 0, H * .5), (-L / 2 + .012, W * .28, H * .46)], .008, 4))
    if tie:
        q.append(tube(cvs[seed % len(cvs)], [(L / 2 - .02, 0, H * .46), (L / 2 + .035, .01, H * .42)], .045, 6, radii=[.05, .022], flat=.6))
        q.append(tube(hem, [(L / 2 + .012, -.028, H * .42), (L / 2 + .014, 0, H * .62), (L / 2 + .012, .03, H * .42)], .006, 4))
    move(q, x, y, z, rz=rz); return q


def _bags():
    return [cloth('canvas', c, key=f'sandbag{i}', grime=.65, bump=1.0) for i, c in enumerate(('#97855c', '#877752', '#a18f66', '#7c704e'))], cloth('canvas', '#5c4c30', key='bag_hem')


def sandbag_wall_long():
    """Two metres of wall, six staggered courses with a header course, the ends square so lengths butt together."""
    cvs, hem = _bags(); o = []; rnd = random.Random(5); s = 0
    for row in range(6):
        z = row * .132
        if row in (2, 5):  # headers, end on
            for i in range(6):
                s += 1; q = _bag(cvs, hem, 0, 0, 0, 0, s, False); move(q, 0, 0, 0, s=1); move(q, -1.0 + (i + .5) * 2 / 6, rnd.uniform(-.015, .015), z, rz=math.pi / 2 + rnd.uniform(-.05, .05)); o += q
        else:
            off = .25 if row % 2 else 0
            for i in range(4):
                s += 1; x = -.75 + i * .5 + off
                if x > .8: x -= 2.0
                o += _bag(cvs, hem, x + rnd.uniform(-.008, .008), rnd.uniform(-.018, .018), z, rnd.uniform(-.04, .04), s, False)
    return o


def sandbag_corner():
    """A right angle of the same courses, the bags crossing at the corner."""
    cvs, hem = _bags(); o = []; rnd = random.Random(9); s = 7
    for row in range(6):
        z = row * .132; a = row % 2
        for i in range(2):
            s += 1; o += _bag(cvs, hem, (-.33 - i * .5) + (.16 if a else -.0), rnd.uniform(-.015, .015), z, rnd.uniform(-.04, .04), s)
            s += 1; o += _bag(cvs, hem, rnd.uniform(-.015, .015), (.33 + i * .5) - (0 if a else .16), z, math.pi / 2 + rnd.uniform(-.04, .04), s)
        s += 1; o += _bag(cvs, hem, -.02 if a else .02, .02, z, math.pi / 4 * (1 if a else 1) + math.pi / 2 * (not a) * 0, s, False)
    return o


def sentry_box_fine():
    """A planked sentry box, striped red and cream, on a raised floor, with a gabled weatherboard roof and a finial."""
    red = paint('#8a2c20', over='#7a5a38', chips=.65, rough=.65, key='sentry_red'); cream = paint('#cdbf96', over='#7a5a38', chips=.6, rough=.65, key='sentry_cream')
    dk = paint('#2e4230', over='#6a4a2a', chips=.6, key='sentry_green'); fl = wood('raw', key='sentry_floor', wear=.7); ir = metal('iron'); o = []
    W, D, H = 1.1, 1.0, 2.15; rnd = random.Random(2)
    for sx in (-1, 1): o.append(box(fl, .12, D + .1, .08, sx * (W / 2 - .08), 0, 0, bevel=.012, grain='y'))
    for i in range(6): o.append(box(fl, W, D / 6 - .006, .035, 0, -D / 2 + D / 12 + i * D / 6, .08, bevel=.005, grain='x'))
    z0 = .1
    for i in range(7):
        o.append(box(red if i % 2 == 0 else cream, W / 7 - .006, .024, H - rnd.random() * .006, -W / 2 + W / 14 + i * W / 7, D / 2 - .012, z0, bevel=.005, grain='z'))
    for sx in (-1, 1):
        for i in range(6):
            m = red if i % 2 == 0 else cream; y = -D / 2 + D / 12 + i * D / 6
            if i in (2, 3):  # a lookout slot
                o.append(box(m, .024, D / 6 - .006, 1.35, sx * (W / 2 - .012), y, z0, bevel=.005, grain='z')); o.append(box(m, .024, D / 6 - .006, H - 1.6, sx * (W / 2 - .012), y, z0 + 1.6, bevel=.005, grain='z'))
            else: o.append(box(m, .024, D / 6 - .006, H, sx * (W / 2 - .012), y, z0, bevel=.005, grain='z'))
        for z in (1.45, 1.71): o.append(box(dk, .045, D / 3 + .03, .035, sx * (W / 2 - .008), 0, z - .018, bevel=.006))
        for sy in (-1, 1): o.append(box(dk, .07, .07, H + .02, sx * (W / 2 - .018), sy * (D / 2 - .018), z0, bevel=.012, grain='z'))
        for z in (z0 + .08, 1.15, z0 + H - .12):
            o.append(box(dk, .02, D - .1, .08, sx * (W / 2 + .006), 0, z, bevel=.005, grain='y'))
            for y in (-.3, .0, .3): o.append(screw(ir, sx * (W / 2 + .018), y, z + .04, 'x', out=sx, r=.01))
    o.append(box(dk, W, .07, .14, 0, -D / 2 + .018, z0 + H - .12, bevel=.012, grain='x'))
    top = z0 + H; peak = top + .42
    for sy in (-1, 1):
        o.append(extrude(cream, [(-W / 2 + .02, top), (W / 2 - .02, top), (0, peak - .05)], .024, 'y', 0, sy * (D / 2 - .012), 0, bevel=.003))
        for sx in (-1, 1): o.append(tube(dk, [(sx * (W / 2 + .1), sy * (D / 2 + .1), top - .05), (0, sy * (D / 2 + .1), peak + .02)], .035, 4, flat=.5))
    half = math.hypot(W / 2 + .1, peak - top + .06); ang = math.atan2(peak - top + .06, W / 2 + .1)
    for sx in (-1, 1):
        for i in range(5):
            t = (i + .5) / 5; x = sx * (W / 2 + .1) * (1 - t); z = top - .05 + (peak - top + .08) * t
            e = box(dk, half / 5 + .045, D + .22, .022, 0, 0, -.011, bevel=.005, grain='y'); e.data.transform(Matrix.Translation((x, 0, z)) @ Matrix.Rotation(sx * (ang + .05), 4, 'Y')); o.append(e)
    o.append(box(red, .08, D + .24, .05, 0, 0, peak + .015, bevel=.012, grain='y'))
    o.append(P.lathe(red, [(.02, 0), (.045, .03), (.02, .06), (.035, .09), (0, .14)], 14, 0, -D / 2 - .09, peak + .04))
    return o


GATE = dict(x=-1.9, z=1.0)


def checkpoint_gate():
    """The barrier's standing iron: a braced pivot post on a stone block and the forked rest at the far end."""
    ir = metal('iron', key='gate_iron', spots=.35); st = mat('gate_stone', '#837d70', rough=.9, noise_bump=1.0, noise_scale=40, spots=.3, spot_color='#565444', spot_scale=12, grime=.7, bevel=.015); br = metal('brass'); o = []
    x, z = GATE['x'], GATE['z']
    for xx in (x, x + 4.0): o.append(box(st, .42, .42, .16, xx, 0, 0, bevel=.03)); o.append(box(st, .3, .3, .07, xx, 0, .16, bevel=.02))
    for sy in (-1, 1):
        o.append(box(ir, .11, .035, z - .12, x, sy * .1, .22, bevel=.006, grain='z'))
        o.append(tube(ir, [(x + .26, sy * .1, .23), (x + .04, sy * .1, .66)], .022, 6)); o.append(tube(ir, [(x - .26, sy * .1, .23), (x - .04, sy * .1, .66)], .022, 6))
        o.append(P.lathe(br, [(0, 0), (.05, 0), (.04, .022), (0, .028)], 16, x, sy * .118, z, axis='y'))
        if sy < 0: v = o[-1]; v.data.transform(Matrix.Translation((0, -.118, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0)) @ Matrix.Translation((0, .118, 0))); v.data.flip_normals()
        for zz in (.3, .55, .8): o.append(screw(ir, x, sy * .12, zz, out=sy, r=.014))
    o.append(P.rod(ir, .022, .28, x, -.14, z, axis='y'))
    xx = x + 4.0
    o.append(box(ir, .09, .09, z - .3, xx, 0, .22, bevel=.012, grain='z'))
    o.append(tube(ir, [(xx, -.1, z + .07), (xx, -.075, z - .06), (xx, 0, z - .085), (xx, .075, z - .06), (xx, .1, z + .07)], .018, 8, smooth_path=3))
    return o


def checkpoint_gate_pole():
    """About the pivot pin: the striped pole running out along x, its iron strap and the counterweight behind."""
    red = paint('#94261c', over='#8a6a48', chips=.55, key='pole_red'); white = paint('#dcd3ba', over='#8a6a48', chips=.5, key='pole_white'); ir = metal('iron', key='gate_iron', spots=.35); o = []
    edges = [-.55] + [i * .46 - .09 for i in range(10)]
    edges[-1] = 4.05
    for i, (a, b) in enumerate(zip(edges, edges[1:])):
        r = lambda x: .07 - .024 * max(0, x) / 4.05
        o.append(P.lathe(red if i % 2 else white, [(r(a), 0), (r(b), b - a)], 18, a, 0, 0, axis='x'))
    o.append(P.lathe(red, [(0, 0), (.046, 0), (.05, .02), (.03, .05), (0, .055)], 18, 4.05, 0, 0, axis='x'))
    for x in (-.14, .14): o.append(P.lathe(ir, [(.072, 0), (.078, .006), (.078, .04), (.072, .046)], 18, x - .023, 0, 0, axis='x'))
    o.append(box(ir, .34, .17, .05, 0, 0, -.025, bevel=.008))
    for x in (-.14, .14): o.append(screw(ir, x, -.086, 0, r=.016))
    o.append(box(ir, .34, .2, .28, -.68, 0, -.17, bevel=.04)); o.append(box(ir, .36, .06, .04, -.68, 0, .1, bevel=.008))
    for x in (-.8, -.56): o.append(screw(ir, x, -.102, -.02, r=.02))
    return o


def barbed_wire_coil():
    """Two metres of concertina between two timber knife-rests: barbed strand coiled on a pole frame."""
    wd = wood('raw', key='wire_frame', color='#6a5238', wear=.6); wire = metal('iron', key='barb', color='#4a4038', rough=.45, spots=.5, spot_color='#7a3c1c'); o = []; rnd = random.Random(4)
    for x in (-.92, .92):
        for s in (-1, 1): o.append(tube(wd, [(x + s * .02, -.4 * s, .02), (x + s * .02, .4 * s, .76)], .033, 6, radii=[.036, .03]))
        o.append(P.rod(wire, .05, .07, x - .035, 0, .39, axis='x', seg=10))
    o.append(tube(wd, [(-1.02, 0, .39), (1.02, 0, .39)], .032, 8))
    for phase, turns, R in ((0, 9, .34), (2.4, 7, .3)):
        n = turns * 10; pts = []
        for i in range(n + 1):
            t = i / n; a = phase + t * turns * 6.283; r = R * (1 + .08 * math.sin(a * .37 + phase))
            pts.append(Vector((-.92 + 1.84 * t + .045 * math.sin(a * .53), r * math.cos(a), max(.012, .39 + r * math.sin(a)))))
        o.append(tube(wire, pts, .0045, 3, cap=False))
        for i in range(2, n, 4):
            p = pts[i]; d = (pts[i + 1] - pts[i - 1]).normalized(); u = d.orthogonal().normalized(); v = d.cross(u)
            for q in (u, v): o.append(tube(wire, [p - q * .028, p + q * .028], .0028, 3, cap=False, radii=[.0006, .0034]))
    for z, y in ((.72, -.33), (.72, .33), (.08, -.33)): o.append(tube(wire, [(-.92, y, z), (-.3, y * 1.02, z - .015), (.3, y * .98, z - .01), (.92, y, z)], .004, 3))
    return o


def flagpole_fine():
    """A six and a half metre pole on a stepped stone base: iron bands, cleat and halyard, a gilt ball, and the colours
    hanging in deep folds."""
    pole = paint('#d9d2bc', over='#8a6a48', chips=.45, rough=.5, key='flag_white'); st = mat('flag_stone', '#8a8375', rough=.9, noise_bump=1.0, noise_scale=40, spots=.3, spot_color='#565444', spot_scale=12, grime=.7, bevel=.015)
    ir = metal('iron'); gold = metal('gold', key='finial', wear=.15, spots=.1); br = metal('brass'); rope = cloth('canvas', '#c9b98e', key='halyard'); o = []; H = 6.5
    for w, h, z in ((.95, .14, 0), (.66, .14, .14), (.4, .24, .28)): o.append(box(st, w, w, h, 0, 0, z, bevel=.025))
    o.append(P.lathe(ir, [(.12, 0), (.125, .02), (.09, .06), (.085, .2), (.092, .22)], 24, 0, 0, .52))
    o.append(P.lathe(pole, [(.078, .52), (.07, 2.2), (.074, 2.24), (.064, 2.28), (.052, 4.4), (.056, 4.44), (.046, 4.48), (.033, H - .12)], 20))
    for z, r in ((2.24, .076), (4.44, .058)): o.append(P.lathe(br, [(r - .004, -.035), (r + .004, -.028), (r + .004, .028), (r - .004, .035)], 20, 0, 0, z))
    o.append(P.lathe(gold, [(.035, 0), (.045, .012), (.022, .03), (.02, .05), (.052, .075), (.068, .11), (.052, .145), (.02, .165), (0, .17)], 24, 0, 0, H - .13))
    o.append(P.rod(br, .03, .03, 0, -.075, H - .17, axis='y', seg=14))
    o.append(box(br, .03, .04, .09, 0, -.09, 1.2, bevel=.008)); o.append(tube(br, [(0, -.12, 1.15), (0, -.13, 1.25), (0, -.12, 1.34)], .011, 8, radii=[.009, .012, .009]))
    for x in (-.018, .018): o.append(tube(rope, [(x, -.105, 1.25), (x * 2, -.1, 2.6), (x * 1.4, -.078, 4.6), (x, -.09, H - .16)], .0065, 5, smooth_path=3))
    for k, (dz, a) in enumerate(((0, 0), (.03, 2.1), (-.02, 4.2))): o.append(tube(rope, [(.028 * math.cos(a + t), -.1 + .02 * math.sin(a + t), 1.25 + dz + .05 * math.sin(t)) for t in (2 * math.pi * i / 10 for i in range(10))], .0065, 5, closed=True))
    # the colours, limp: the hoist edge up the halyard, the fly falling in folds
    top = H - .22; HO, FLY = 1.05, 1.55

    def f(u, v, lift=0.0):  # u: along the fly, v: up the hoist
        droop = u ** 1.25
        x = .03 + FLY * (.55 * u - .12 * u * u)
        z = top - HO * (1 - v) - .98 * droop * (.55 + .45 * v) - .05 * math.sin(u * 9 + v * 3) * u
        amp = .035 + .14 * u
        y = -.09 + amp * math.sin(u * 17 + v * 2.2) * min(1, u * 3) + .03 * math.sin(v * 8 + u * 5) * u + lift
        return (x, y, z)
    for i, c in enumerate(('#2f6b3a', '#f2d04a', '#b3302c')):
        lo = 1 - (i + 1) / 3
        o.append(grid(cloth('cotton', c, key=f'flag{i}', bump=.5, grime=.25), 1, 1, 30, 7, lambda u, v, lo=lo: f(u, lo + v / 3), thick=.006))
    return o


ITEMS = {
    'sandbag_wall_long': dict(build=sandbag_wall_long, rays=True, tris=6500, hero=True, density=.9, label='Sandbag wall', spots=[dict(verb='hide', at=[0, 0, -.55], face=0)]),
    'sandbag_corner': dict(build=sandbag_corner, rays=True, tris=6500, hero=True, density=.9, label='Sandbag corner', spots=[dict(verb='hide', at=[-.5, 0, -.3], face=0)]),
    'sentry_box_fine': dict(build=sentry_box_fine, tris=4900, density=1.0, label='Sentry box', spots=[dict(verb='hide', at=[0, .11, 0], face=0)], solid=False),
    'checkpoint_gate': dict(build=checkpoint_gate, tris=2400, density=1.0, label='Checkpoint barrier', centre=False, solid=False, spots=[dict(verb='use', at=[-1.9, 0, .8], face=180)],
                            parts={'pole': dict(item='checkpoint_gate_pole', at=[GATE['x'], GATE['z'], 0], turn=dict(axis='z', deg=80))}),
    'checkpoint_gate_pole': dict(build=checkpoint_gate_pole, tris=1600, density=1.0, label='Barrier pole', partOf='checkpoint_gate', ground=False, centre=False),
    'barbed_wire_coil': dict(build=barbed_wire_coil, tris=4900, density=1.0, label='Barbed wire'),
    'flagpole_fine': dict(build=flagpole_fine, rays=True, tris=4900, density=1.0, label='Flagpole'),
}
