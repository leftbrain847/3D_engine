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
SIGN = dict(x=2.05, r=.14, h=.062)  # the halt disc on the pole: where, how big, letter height
# strokes of each letter on a cell .62 wide and 1 tall
LETTERS = {'A': [((0, 0), (.31, 1)), ((.31, 1), (.62, 0)), ((.13, .36), (.49, .36))], 'L': [((.04, 1), (.04, 0)), ((0, .07), (.55, .07))],
           'T': [((0, .93), (.62, .93)), ((.31, .93), (.31, 0))], 'O': [((.06, .2), (.06, .8)), ((.06, .8), (.18, .95)), ((.18, .95), (.44, .95)), ((.44, .95), (.56, .8)),
           ((.56, .8), (.56, .2)), ((.56, .2), (.44, .05)), ((.44, .05), (.18, .05)), ((.18, .05), (.06, .2))]}


def lettering(m, word, x, y, z, h, side=-1, thick=.0032):
    """A word in raised strokes, centred on (x, z), facing side * y."""
    o = []; w = len(word) * .8 * h - .18 * h; t = h * .17
    for k, ch in enumerate(word):
        for (a0, b0), (a1, b1) in LETTERS[ch]:
            p, q = Vector((a0 * h + k * .8 * h - w / 2, b0 * h - h / 2)), Vector((a1 * h + k * .8 * h - w / 2, b1 * h - h / 2))
            d = (q - p).normalized(); n = Vector((-d.y, d.x)) * t / 2; p, q = p - d * t * .3, q + d * t * .3
            pts = [p - n, q - n, q + n, p + n]
            o.append(extrude(m, [(x - side * u, z + v) for u, v in (pts if side < 0 else pts[::-1])], thick, 'y', 0, y, 0))
    return o


def rivet(m, x, y, z, side, r=.011):
    o = P.lathe(m, [(r, 0), (r * .8, r * .55), (0, r * .8)], 7, 0, 0, 0, axis='y')
    if side < 0: o.data.transform(Matrix.Scale(-1, 4, (0, 1, 0))); o.data.flip_normals()
    return move(o, x, y, z)


def checkpoint_gate():
    """The barrier's standing iron: a braced pivot post with its toothed quadrant and hand lever on a stone block, and the
    forked rest at the far end with a red lantern."""
    ir = metal('iron', key='gate_iron', spots=.35); st = mat('gate_stone', '#837d70', rough=.9, noise_bump=1.0, noise_scale=40, spots=.3, spot_color='#565444', spot_scale=12, grime=.7, bevel=.015); br = metal('brass'); o = []
    wash = paint('#d9d3c0', over='#77705f', chips=.6, rough=.85, key='gate_wash'); red = paint('#94261c', over='#8a6a48', chips=.55, key='pole_red')
    x, z = GATE['x'], GATE['z']
    for xx in (x, x + 4.0):
        o.append(box(st, .42, .42, .11, xx, 0, 0, bevel=.028)); o.append(box(wash, .34, .34, .065, xx, 0, .11, bevel=.018)); o.append(box(st, .26, .26, .055, xx, 0, .175, bevel=.015))
        for sx in (-1, 1):
            for sy in (-1, 1): o.append(P.lathe(ir, [(.02, 0), (.018, .014), (0, .016)], 6, xx + sx * .15, sy * .15, .11))
    for sy in (-1, 1):
        o.append(extrude(ir, [(x - .09, .22), (x + .09, .22), (x + .062, z - .04), (x + .075, z + .03), (x + .03, z + .075), (x - .03, z + .075), (x - .075, z + .03), (x - .062, z - .04)], .03, 'y', 0, sy * .098, 0, bevel=.006))
        o.append(tube(ir, [(x + .26, sy * .1, .23), (x + .05, sy * .1, .66)], .022, 6)); o.append(tube(ir, [(x - .26, sy * .1, .23), (x - .05, sy * .1, .66)], .022, 6))
        o.append(box(ir, .46, .04, .025, x, sy * .1, .23, bevel=.005))
        boss = P.lathe(br, [(.048, 0), (.04, .02), (.016, .024), (.014, .034), (0, .036)], 14, 0, 0, 0, axis='y')
        if sy < 0: boss.data.transform(Matrix.Scale(-1, 4, (0, 1, 0))); boss.data.flip_normals()
        o.append(move(boss, x, sy * .113, z))
        for xx, zz in ((-.055, .27), (.055, .27), (-.045, .5), (.045, .5), (-.038, .72), (.038, .72), (0, .86)): o.append(rivet(ir, x + xx, sy * .112, zz, sy))
    for zz in (.42, .72): o.append(box(ir, .08, .17, .03, x, 0, zz, bevel=.005))
    o.append(P.rod(ir, .022, .26, x, -.13, z, axis='y'))
    # the quadrant the lever catches in, and the lever with its brass grip
    arc = [(x + r * math.cos(a), .76 + r * math.sin(a)) for r, a in [(.19, math.radians(t)) for t in range(35, 146, 11)]] + [(x + .14 * math.cos(math.radians(t)), .76 + .14 * math.sin(math.radians(t))) for t in range(145, 34, -22)]
    o.append(extrude(ir, arc, .012, 'y', 0, -.135, 0, bevel=.002))
    for t in range(45, 140, 18): o.append(rivet(br, x + .165 * math.cos(math.radians(t)), -.141, .76 + .165 * math.sin(math.radians(t)), -1, .007))
    o.append(tube(ir, [(x, -.155, .58), (x - .09, -.155, .86), (x - .125, -.155, .97)], .012, 6))
    o.append(tube(br, [(x - .122, -.155, .962), (x - .154, -.155, 1.078)], .019, 8))
    # the rest: a square post with collars, its fork, and a lantern on a bracket
    xx = x + 4.0
    o.append(box(ir, .09, .09, z - .3, xx, 0, .23, bevel=.012, grain='z'))
    for zz in (.25, .66): o.append(box(wash, .105, .105, .06, xx, 0, zz, bevel=.008))
    o.append(tube(ir, [(xx, -.1, z + .07), (xx, -.075, z - .06), (xx, 0, z - .085), (xx, .075, z - .06), (xx, .1, z + .07)], .02, 8, smooth_path=3))
    lx, ly = xx, -.115
    o.append(box(ir, .025, .09, .016, lx, -.07, .73, bevel=.003))
    o.append(P.lathe(ir, [(0, .48), (.052, .48), (.058, .5), (.045, .52), (.05, .535)], 14, lx, ly, 0))
    o.append(P.lathe(mat('lamp_red', '#b3190f', rough=.05, metal=.2, grime=0, rough_var=.02), [(.04, .535), (.055, .57), (.052, .61), (.036, .64)], 14, lx, ly, 0))
    o.append(P.lathe(ir, [(.042, .64), (.055, .65), (.028, .675), (.02, .69), (.03, .7), (0, .71)], 14, lx, ly, 0))
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4; o.append(tube(ir, [(lx + .048 * math.cos(a), ly + .048 * math.sin(a), .53), (lx + .062 * math.cos(a), ly + .062 * math.sin(a), .59), (lx + .045 * math.cos(a), ly + .045 * math.sin(a), .645)], .0045, 4))
    o.append(tube(br, [(lx - .03, ly, .7), (lx, ly, .745), (lx + .03, ly, .7)], .004, 4, smooth_path=3))
    return o


def checkpoint_gate_pole():
    """About the pivot pin: the striped pole running out along x, its halt disc, iron strap and the counterweight behind."""
    red = paint('#94261c', over='#8a6a48', chips=.55, key='pole_red'); white = paint('#dcd3ba', over='#8a6a48', chips=.5, key='pole_white'); ir = metal('iron', key='gate_iron', spots=.35); o = []
    black = paint('#161412', over='#6a5a44', chips=.3, rough=.55, key='sign_black')
    edges = [-.55] + [i * .46 - .09 for i in range(10)]
    edges[-1] = 4.05
    for i, (a, b) in enumerate(zip(edges, edges[1:])):
        r = lambda x: .07 - .024 * max(0, x) / 4.05
        o.append(P.lathe(red if i % 2 else white, [(r(a), 0), (r(b), b - a)], 14, a, 0, 0, axis='x'))
    o.append(P.lathe(red, [(0, 0), (.046, 0), (.05, .02), (.03, .05), (0, .055)], 14, 4.05, 0, 0, axis='x'))
    for x in (-.14, .14): o.append(P.lathe(ir, [(.072, 0), (.078, .006), (.078, .04), (.072, .046)], 14, x - .023, 0, 0, axis='x'))
    o.append(box(ir, .34, .17, .05, 0, 0, -.025, bevel=.008))
    for x in (-.14, .14): o.append(screw(ir, x, -.086, 0, r=.016))
    # the counterweight: a strapped iron block
    o.append(box(ir, .32, .18, .28, -.68, 0, -.17, bevel=.03))
    for x in (-.78, -.58): o.append(box(ir, .035, .2, .29, x, 0, -.175, bevel=.006))
    o.append(box(ir, .36, .06, .04, -.68, 0, .1, bevel=.008))
    for x in (-.78, -.58):
        for zz in (-.12, .06): o.append(rivet(ir, x, -.1, zz, -1, .016)); o.append(rivet(ir, x, .1, zz, 1, .016))
    # the halt disc, lettered both sides
    x, R = SIGN['x'], SIGN['r']
    for side in (-1, 1):
        d = P.lathe(white, [(0, 0), (R - .004, 0), (R, .004), (R - .004, .01), (0, .01)], 24, 0, 0, 0, axis='y'); o.append(move(d, x, -.072 if side < 0 else .062, 0))
        o.append(tube(red, [(x + (R - .013) * math.cos(a), side * .072, (R - .013) * math.sin(a)) for a in (2 * math.pi * i / 24 for i in range(24))], .011, 4, closed=True, flat=.6))
        o += lettering(black, 'ALTO', x, side * .0735, 0, SIGN['h'], side)
    o.append(box(ir, .05, .13, .11, x, 0, -.055, bevel=.006))
    return o


WIRE = dict(coils=((0, 9, .34), (2.4, 8, .29)), per_turn=14, barb_every=3)  # (phase, turns, radius) of each strand


def barbed_wire_coil():
    """Two metres of concertina between two timber knife-rests: two barbed strands coiled on a pole frame, lashed at the
    crossings, with tin cans hung to rattle."""
    wd = wood('raw', key='wire_frame', color='#6a5238', wear=.6); wire = metal('iron', key='barb', color='#3a3430', rough=.45, spots=.4, spot_color='#7a3c1c'); rust = metal('iron', key='barb_rust', color='#6e3a20', rough=.6, spots=.3, spot_color='#35201a')
    tin = metal('tin', key='can_tin'); o = []
    for x in (-.92, .92):
        for s in (-1, 1): o.append(tube(wd, [(x + s * .02, -.4 * s, .02), (x + s * .02, .4 * s, .76)], .034, 7, radii=[.038, .029]))
        for dx in (-.028, 0, .028): o.append(tube(wire, [(x + dx, .056 * math.cos(a), .39 + .056 * math.sin(a)) for a in (2 * math.pi * i / 8 for i in range(8))], .006, 3, closed=True))
    o.append(tube(wd, [(-1.02, 0, .39), (1.02, 0, .39)], .032, 8))
    for k, (phase, turns, R) in enumerate(WIRE['coils']):
        n = turns * WIRE['per_turn']; pts = []; m = rust if k else wire
        for i in range(n + 1):
            t = i / n; a = phase + t * turns * 6.283; r = R * (1 + .08 * math.sin(a * .37 + phase) + .05 * math.sin(a * 1.71))
            pts.append(Vector((-.92 + 1.84 * t + .06 * math.sin(a * .53 + k) + .02 * math.sin(a * 2.3), r * math.cos(a), max(.012, .39 + r * math.sin(a)))))
        o.append(tube(m, pts, .0062, 3, cap=False))
        for i in range(1, n, WIRE['barb_every']):
            p = (pts[i] + pts[i + 1]) / 2; d = (pts[i + 1] - pts[i]).normalized(); u = d.orthogonal().normalized(); v = d.cross(u)
            for q in (u, v): o.append(tube(wire, [p - q * .036, p + q * .036], .004, 3, cap=False, radii=[.0007, .0046]))
    for z, y in ((.72, -.33), (.72, .33), (.08, -.33), (.08, .33)):
        line = [(-.92, y, z), (-.46, y * 1.02, z - .018), (0, y * .99, z - .024), (.46, y * 1.01, z - .016), (.92, y, z)]
        o.append(tube(wire, line, .0052, 3, cap=False))
        for a, b in zip(line, line[1:]):
            p = (Vector(a) + Vector(b)) / 2
            for q in (Vector((0, .6, .8)), Vector((0, -.8, .6))): o.append(tube(wire, [p - q * .03, p + q * .03], .0036, 3, cap=False, radii=[.0007, .0042]))
    for x, y, drop in ((-.55, -.33, .09), (-.47, -.33, .12), (.38, -.33, .07), (.6, .33, .1)):
        top = .72 - .02
        o.append(tube(wire, [(x, y * 1.01, top), (x + .008, y * 1.01, top - drop)], .002, 3, cap=False))
        o.append(P.lathe(tin, [(0, 0), (.034, 0), (.037, .006), (.034, .012), (.034, .075), (.037, .081), (.033, .087), (0, .085)], 9, x + .008, y * 1.01, top - drop - .086))
    return o


FLAG = dict(hoist=1.45, fly=1.55, bands=('#2f6b3a', '#f2d04a', '#b3302c'))


def cloth_picture(color, phase):
    """A band of bunting as it hangs: light on the fold crests, deep shade in the troughs, a woven grain and a stitched hem."""
    W, H = 512, 128; v, u = np.mgrid[0:H, 0:W].astype(float); u = (u + .5) / W; v = (v + .5) / H
    img = np.zeros((H, W, 3)); img[:] = hexrgb(color)
    wave = np.sin(u * 17 + (phase + v / 3) * 2.2 + .9) * np.minimum(1, u * 3)
    img *= (1 + .24 * wave - .2 * np.clip(-wave, 0, 1) ** 2)[..., None]
    img *= (1 + .1 * np.sin(u * 39 + v * 7 + phase * 9) * u)[..., None]
    rnd = np.random.default_rng(int(phase * 30) + 1)
    img *= (.93 + .14 * rnd.random((H // 2, W // 2)).repeat(2, 0).repeat(2, 1))[..., None]
    img[(u > .975) | (u < .03)] *= .72; img[(np.abs(u - .962) < .003) | (np.abs(u - .045) < .003)] *= 1.3
    return np.clip(img, 0, 1)


def bunting(key, a):
    H, W = a.shape[:2]; im = bpy.data.images.new(key, W, H); rgba = np.ones((H, W, 4), np.float32); rgba[..., :3] = a; im.pixels.foreach_set(rgba.ravel()); im.pack()
    m = bpy.data.materials.new(key); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'paint'; t = N.new('ShaderNodeTexImage'); t.image = im; t.extension = 'EXTEND'; L.new(uv.outputs[0], t.inputs[0]); L.new(t.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .82
    return m


def flagpole_fine():
    """A six and a half metre pole on a stepped stone base: iron bands, cleat and halyard, a gilt ball, and the colours
    hanging in deep folds."""
    pole = paint('#d9d2bc', over='#8a6a48', chips=.45, rough=.5, key='flag_white'); st = mat('flag_stone', '#8a8375', rough=.9, noise_bump=1.0, noise_scale=40, spots=.3, spot_color='#565444', spot_scale=12, grime=.7, bevel=.015)
    ir = metal('iron'); gold = metal('gold', key='finial', wear=.15, spots=.1); br = metal('brass'); rope = cloth('canvas', '#8d7a52', key='halyard'); o = []; H = 6.5
    for w, h, z in ((.95, .14, 0), (.66, .14, .14), (.4, .24, .28)): o.append(box(st, w, w, h, 0, 0, z, bevel=.025))
    o.append(P.lathe(ir, [(.12, 0), (.125, .02), (.09, .06), (.085, .2), (.092, .22)], 20, 0, 0, .52))
    for k in range(4):  # iron stays from the foot of the pole down to the top stone
        a = k * math.pi / 2; c, sn = math.cos(a), math.sin(a)
        o.append(tube(ir, [(.17 * c, .17 * sn, .525), (.13 * c, .13 * sn, .66), (.085 * c, .085 * sn, .98)], .017, 5, smooth_path=2))
        o.append(P.lathe(ir, [(.028, 0), (.022, .018), (0, .02)], 7, .17 * c, .17 * sn, .52))
    o.append(P.lathe(pole, [(.082, .52), (.074, 2.2), (.078, 2.24), (.068, 2.28), (.056, 4.4), (.06, 4.44), (.05, 4.48), (.037, H - .12)], 16))
    for z, r in ((1.0, .083), (2.24, .08), (4.44, .062)): o.append(P.lathe(br, [(r - .004, -.04), (r + .006, -.032), (r + .006, .032), (r - .004, .04)], 16, 0, 0, z))
    o.append(P.lathe(gold, [(.035, 0), (.045, .012), (.022, .03), (.02, .05), (.052, .075), (.068, .11), (.052, .145), (.02, .165), (0, .17)], 20, 0, 0, H - .13))
    o.append(P.rod(br, .03, .03, 0, -.075, H - .17, axis='y', seg=12))
    o.append(box(br, .035, .045, .1, 0, -.095, 1.2, bevel=.008)); o.append(tube(br, [(0, -.13, 1.14), (0, -.145, 1.25), (0, -.13, 1.36)], .013, 8, radii=[.01, .015, .01]))
    for x in (-.018, .018): o.append(tube(rope, [(x, -.11, 1.25), (x * 2, -.105, 2.6), (x * 1.4, -.084, 4.6), (x, -.09, H - .16)], .009, 4, smooth_path=2))
    for k, (dz, a) in enumerate(((0, 0), (.035, 2.1), (-.025, 4.2))): o.append(tube(rope, [(.034 * math.cos(a + t), -.115 + .024 * math.sin(a + t), 1.24 + dz + .065 * math.sin(t)) for t in (2 * math.pi * i / 10 for i in range(10))], .009, 4, closed=True))
    # the colours, limp: the hoist edge up the halyard, the fly falling in folds
    top = H - .22; HO, FLY = FLAG['hoist'], FLAG['fly']

    def f(u, v, lift=0.0):  # u: along the fly, v: up the hoist
        droop = u ** 1.25
        x = .03 + FLY * (.55 * u - .12 * u * u)
        z = top - HO * (1 - v) - .95 * droop * (.55 + .45 * v) - .06 * math.sin(u * 9 + v * 3) * u
        amp = .04 + .15 * u
        y = -.09 + amp * math.sin(u * 17 + v * 2.2) * min(1, u * 3) + .03 * math.sin(v * 8 + u * 5) * u + lift
        return (x, y, z)
    for i, c in enumerate(FLAG['bands']):
        lo = 1 - (i + 1) / 3
        q = grid(bunting(f'flag{i}', cloth_picture(c, lo)), 1, 1, 30, 6, lambda u, v, lo=lo: f(u, lo + v / 3), thick=.006)
        # the cloth's own UVs: along the fly, and across this band
        L = q.data.uv_layers.new(name='paint'); pts = [(Vector(f(a / 60, lo + b / 36)), a / 60, b / 12) for a in range(61) for b in range(13)]
        near = [min(pts, key=lambda t: (t[0] - v.co).length_squared) for v in q.data.vertices]
        for loop in q.data.loops: L.data[loop.index].uv = (near[loop.vertex_index][1], min(.99, max(.01, near[loop.vertex_index][2])))
        o.append(q)
    return o


ITEMS = {
    # first: the baker's margin spills onto islands already baked, and the flag's colours show on sacking
    'flagpole_fine': dict(build=flagpole_fine, rays=True, tris=4900, density=1.0, label='Flagpole'),
    'sandbag_wall_long': dict(build=sandbag_wall_long, rays=True, tris=6500, hero=True, density=.9, label='Sandbag wall', spots=[dict(verb='hide', at=[0, 0, -.55], face=0)]),
    'sandbag_corner': dict(build=sandbag_corner, rays=True, tris=6500, hero=True, density=.9, label='Sandbag corner', spots=[dict(verb='hide', at=[-.5, 0, -.3], face=0)]),
    'sentry_box_fine': dict(build=sentry_box_fine, tris=4900, density=1.0, label='Sentry box', spots=[dict(verb='hide', at=[0, .11, 0], face=0)], solid=False),
    'checkpoint_gate': dict(build=checkpoint_gate, tris=2800, density=1.0, label='Checkpoint barrier', centre=False, solid=False, spots=[dict(verb='use', at=[-1.9, 0, .8], face=180)],
                            parts={'pole': dict(item='checkpoint_gate_pole', at=[GATE['x'], GATE['z'], 0], turn=dict(axis='z', deg=80))}),
    'checkpoint_gate_pole': dict(build=checkpoint_gate_pole, tris=2200, density=1.4, label='Barrier pole', partOf='checkpoint_gate', ground=False, centre=False),
    'barbed_wire_coil': dict(build=barbed_wire_coil, tris=4900, density=1.0, label='Barbed wire'),
}
