"""The street traders: a vendor's handcart under a parasol, a rod-brake roadster, buckets of cut
flowers and a wicker coop with two hens. Wheels are part of each mesh. (The stall and its goods are in market.py.)"""
import math, random
import bpy, numpy as np
from mathutils import Matrix, Vector
from parts import *
import parts as P
from items.barracks import screw, lay_uv
from items.barracks_shared import loft
from items.market import plate, peel


def ring(c, r, n, axis='y', a0=0.0):
    """Points of a circle about an axis."""
    out = []
    for i in range(n):
        a = a0 + 2 * math.pi * i / n; u, v = r * math.cos(a), r * math.sin(a)
        out.append((c[0] + u, c[1], c[2] + v) if axis == 'y' else (c[0] + u, c[1] + v, c[2]) if axis == 'z' else (c[0], c[1] + u, c[2] + v))
    return out


def cylinder(m, r, length, x, y, z, axis, seg):
    """A rod centred on (x, y, z)."""
    h = length / 2; return P.rod(m, r, length, x - (h if axis == 'x' else 0), y - (h if axis == 'y' else 0), z - (h if axis == 'z' else 0), axis, seg)


def ball(m, x, y, z, r, rnd, squash=1.0, seg=10):
    """A small round thing with shared, smooth faces, so it unwraps in a few pieces."""
    prof = [(0, -r), (r * .7, -r * .72), (r, 0), (r * .7, r * .72), (0, r)] if seg > 6 else [(0, -r), (r, 0), (0, r)]
    o = P.lathe(m, prof, seg, smooth=180); o.data.transform(Matrix.Diagonal((1, 1, squash, 1)))
    move(o, x, y, z, rx=rnd.uniform(-.5, .5), ry=rnd.uniform(-.5, .5), rz=rnd.uniform(0, 6)); return o


def handcart():
    """Two tall spoked wheels, a plank bed with sideboards, shafts and a prop leg, a load of melons and a folded parasol's
    worth of canvas opened on a pole."""
    wd = wood('oak', key='cart_wood', color='#6d4a2a', wear=.65); paint = wood('pine', key='cart_paint', color='#3f6a54', wear=.8, rough=.6); ir = metal('iron', spots=.45); o = []; rnd = random.Random(2)
    R = .36
    for sy in (-1, 1):
        c = (0, sy * .42, R)
        o.append(tube(wd, ring(c, R - .03, 24), .026, 6, closed=True)); o.append(tube(ir, ring(c, R - .006, 28), .011, 6, closed=True))
        for i in range(12):
            a = 2 * math.pi * i / 12
            o.append(tube(wd, [(0, sy * .42, R), (math.cos(a) * (R - .04), sy * .42, R + math.sin(a) * (R - .04))], .014, 5, radii=[.019, .012]))
        o.append(cylinder(wd, .06, .1, 0, sy * .42, R, 'y', 14)); o.append(cylinder(ir, .025, .13, 0, sy * .425, R, 'y', 10))
    o.append(tube(ir, [(0, -.42, R), (0, .42, R)], .018, 6))
    z = R + .07
    for sy in (-1, 1): o.append(box(wd, .1, .08, .06, 0, sy * .28, R + .012, bevel=.008))
    for i in range(5): o.append(box(wd, 1.15, .128, .03, 0, -.264 + i * .132, z, bevel=.005, grain='x'))
    for sy in (-1, 1):
        o.append(box(paint, 1.15, .025, .19, 0, sy * .345, z, bevel=.006, grain='x'))
        o.append(box(paint, 1.17, .032, .028, 0, sy * .345, z + .19, bevel=.006, grain='x'))
        for x in (-.53, 0, .53):
            o.append(box(wd, .05, .022, .25, x, sy * .366, z - .02, bevel=.005, grain='z'))
            for zz in (z + .04, z + .16): o.append(screw(ir, x, sy * .378, zz, out=sy, r=.008))
        o.append(tube(wd, [(.5, sy * .28, z + .005), (.86, sy * .26, z + .05), (1.04, sy * .25, z + .08)], .024, 8, smooth_path=3))
    for sx in (-1, 1): o.append(box(paint, .025, .665, .19, sx * .565, 0, z, bevel=.006, grain='y'))
    o.append(tube(wd, [(1.02, -.3, z + .078), (1.02, .3, z + .078)], .02, 8))
    for sy in (-1, 1): o.append(tube(wd, [(.5, sy * .24, z), (.56, sy * .26, .012)], .024, 8))
    # the load: striped water melons and green coconuts
    melon = [mat('melon', '#2c5220', rough=.4, noise_bump=.3, noise_scale=40, spots=.75, spot_color='#7c9c48', spot_scale=13, grime=.4)]
    for x, y, zz, r, rz in ((-.4, -.16, 0, .115, .3), (-.41, .15, 0, .12, -.2), (-.16, -.14, 0, .11, 1.3), (-.15, .16, 0, .105, .7), (-.29, 0, .15, .108, 1.6)):
        b = ball(melon[0], 0, 0, 0, r, random.Random(int(x * 100)), .92); b.data.transform(Matrix.Diagonal((1.28, 1, 1, 1))); move(b, x, y, z + .03 + r * .9 + zz, rz=rz); o.append(b)
    coco = peel('coco', '#7c8a2c', '#8a6a2a', .5)
    for i in range(9):
        o.append(ball(coco, .14 + (i % 3) * .145 + rnd.uniform(-.015, .015), -.19 + (i // 3) * .18 + rnd.uniform(-.015, .015), z + .1, .068, rnd, 1.05))
    for x, y in ((.21, -.09), (.36, .1)): o.append(ball(coco, x, y, z + .19, .066, rnd, 1.05))
    plate(o, ['SANDÍA', '3 ctvs'], -.36, -.362, z + .29, .24, .14); o.append(tube(wd, [(-.36, -.355, z + .19), (-.36, -.355, z + .24)], .007, 5))
    # parasol: a pole lashed to the side, eight ribs, canvas that sags between them
    top = Vector((.12, .24, 2.02)); o.append(tube(wd, [(.12, .31, z - .02), (.12, .27, 1.3), (top.x, top.y, top.z + .06)], .018, 8, smooth_path=3))
    o.append(P.lathe(wd, [(.02, 0), (.012, .02), (.024, .045), (0, .065)], 10, top.x, top.y, top.z + .06))
    cols = [cloth('canvas', '#b0402e', key='par_red', grime=.4), cloth('canvas', '#e0d2a6', key='par_cream', grime=.5)]
    S = 8; R2 = .72
    for i in range(S):
        a0, a1 = 2 * math.pi * i / S, 2 * math.pi * (i + 1) / S

        def f(u, v, a0=a0, a1=a1):
            a = a0 + (a1 - a0) * u; r = .02 + (R2 - .02) * v; fold = math.sin(math.pi * u)
            rr = r * (1 - .07 * fold * v * v)
            return (top.x + rr * math.cos(a), top.y + rr * math.sin(a), top.z + .07 - .27 * v ** 1.6 - .05 * fold * v + .014 * math.sin(math.pi * u * 3) * v)
        o.append(grid(cols[i % 2], 1, 1, 4, 4, f, thick=.004))
        o.append(grid(cols[i % 2], 1, 1, 4, 1, lambda u, v, f=f: (lambda p: (p[0], p[1], p[2] - .075 * (1 - v) * (.55 + .45 * math.sin(math.pi * u))))(f(u, 1)), thick=.003))
        tip = f(0, 1); o.append(tube(wd, [(top.x, top.y, top.z + .06), (top.x + .36 * math.cos(a0), top.y + .36 * math.sin(a0), top.z - .03), (tip[0], tip[1], tip[2] - .006)], .006, 4))
    return o


def bicycle():
    """A 1920s roadster seen side on: tube frame, wire wheels, mudguards, chain wheel, leather saddle, rod brakes, bell."""
    black = metal('iron', key='enamel', color='#141416', rough=.28, spots=.12); nick = metal('steel', key='nickel', color='#b8bcc0', rough=.25, spots=.2)
    rubber = mat('tyre', '#1c1b1a', rough=.85, noise_bump=.6, noise_scale=160, grime=.6); leather = P.cloth('canvas', '#5a3118', key='saddle_leather', bump=.3, rough=.45, scale=5); o = []
    R = .345; fx, rx, hz = -.56, .55, R + .002
    for x in (fx, rx):
        c = (x, 0, hz)
        o.append(tube(rubber, ring(c, R - .022, 32), .022, 6, closed=True)); o.append(tube(nick, ring(c, R - .05, 32), .009, 5, closed=True))
        for i in range(28):
            a = 2 * math.pi * i / 28; b = a + (.42 if i % 2 else -.42); s = .014 if i % 4 < 2 else -.014
            o.append(tube(nick, [(x + .022 * math.cos(b), s, hz + .022 * math.sin(b)), (x + (R - .05) * math.cos(a), 0, hz + (R - .05) * math.sin(a))], .0022, 3))
        o.append(cylinder(nick, .026, .085, x, 0, hz, 'y', 12))
    bb = Vector((.09, 0, .29)); st = Vector((.22, 0, .82)); ht = Vector((-.33, 0, .83)); hb = Vector((-.385, 0, .67)); fa = Vector((fx, 0, hz)); ra = Vector((rx, 0, hz))
    for a, b, r in ((bb, st, .016), (st, ht + Vector((0, 0, -.015)), .015), (hb, bb, .017), (ht + Vector((-.012, 0, .035)), hb + Vector((.006, 0, -.02)), .021)):
        o.append(tube(black, [a, b], r, 10))
    for s in (-.042, .042):
        o.append(tube(black, [bb + Vector((0, s * .6, 0)), ra + Vector((0, s, 0))], .01, 6)); o.append(tube(black, [st + Vector((-.01, s * .4, -.04)), ra + Vector((0, s, 0))], .009, 6))
        o.append(tube(black, [hb + Vector((0, s * .8, -.015)), Vector((-.45, s, .52)), fa + Vector((0, s, 0))], .011, 6, smooth_path=4))
    o.append(tube(black, [hb + Vector((0, -.045, -.01)), hb + Vector((0, .045, -.01))], .014, 6))
    # mudguards
    for x, a0, a1 in ((fx, 20, 160), (rx, 12, 188)):
        def f(u, v, x=x, a0=a0, a1=a1):
            a = math.radians(a0 + (a1 - a0) * u); w = (v - .5) * .075; r = R + .026 - .02 * (2 * v - 1) ** 2
            return (x + r * math.cos(a), w, hz + r * math.sin(a))
        o.append(grid(black, 1, 1, 18, 3, f, thick=.004))
        for s in (-.04, .04): o.append(tube(nick, [(x, s, hz), (x + (R + .01) * math.cos(math.radians(a1 - 12 if x > 0 else a1 - 4)), s * .8, hz + (R + .01) * math.sin(math.radians(a1 - 12 if x > 0 else a1 - 4)))], .0035, 4))
    # saddle on its springs
    o.append(tube(nick, [st, st + Vector((.022, 0, .075))], .012, 8))
    def sad(u, v):
        x = .155 + .25 * u; w = .016 + .072 * u ** 1.7; s = (v - .5) * 2
        return (x, s * w, .935 - .018 * s * s - .014 * math.sin(math.pi * u) + .012 * max(0, u - .75) * 4)
    o.append(grid(leather, 1, 1, 10, 6, sad, thick=.018))
    for s in (-.045, .045):
        for k in range(3): o.append(tube(nick, ring((.375, s, .88 + k * .016), .018, 10, 'z'), .003, 3, closed=True))
        o.append(tube(nick, [(.17, s * .1, .91), (.24, s * .4, .875), (.375, s, .875)], .004, 4, smooth_path=3))
    # stem, swept bars, grips, rod brakes, bell, lamp
    top = ht + Vector((-.03, 0, .09)); o.append(tube(nick, [ht + Vector((-.012, 0, .03)), top, top + Vector((-.045, 0, .012))], .012, 8, smooth_path=3))
    head = top + Vector((-.045, 0, .012))
    for s in (-1, 1):
        o.append(tube(nick, [head, head + Vector((0, s * .13, .005)), head + Vector((.04, s * .23, .012)), head + Vector((.13, s * .265, 0))], .01, 8, smooth_path=5))
        o.append(tube(leather, [head + Vector((.09, s * .256, .004)), head + Vector((.185, s * .272, -.006))], .016, 10))
        o.append(tube(nick, [head + Vector((.165, s * .266, -.032)), head + Vector((.06, s * .245, -.028)), head + Vector((.015, s * .2, -.02)), head + Vector((.02, s * .055, -.08)), Vector((-.405, s * .048, .66)), Vector((-.53 if s < 0 else -.45, s * .048, .66 if s < 0 else .6))], .0045, 4, smooth_path=2))
    bell = P.lathe(nick, [(.012, 0), (.033, .004), (.028, .02), (.008, .028), (0, .029)], 14, head.x + .01, -.12, head.z + .012); o.append(bell)
    o.append(tube(black, [(-.4, 0, .74), (-.47, 0, .76)], .007, 5))
    o.append(cylinder(black, .045, .075, -.5, 0, .775, 'x', 16)); o.append(cylinder(nick, .049, .012, -.54, 0, .775, 'x', 16)); o.append(cylinder(mat('milk', '#e8e0c4', rough=.2), .038, .006, -.548, 0, .775, 'x', 14))
    # chain wheel, cranks, pedals, chain and guard, carrier, stand
    for r, th in ((.092, .006), (.072, .004)): o.append(tube(nick, ring((bb.x, -.05, bb.z), r, 24), th, 4, closed=True))
    for i in range(5):
        a = 2 * math.pi * i / 5; o.append(tube(nick, [(bb.x, -.05, bb.z), (bb.x + .09 * math.cos(a), -.05, bb.z + .09 * math.sin(a))], .007, 4))
    o.append(tube(nick, ring((rx, -.048, hz), .038, 14), .005, 4, closed=True))
    for dz, r1 in ((.094, .04), (-.094, -.04)): o.append(tube(black, [(bb.x, -.05, bb.z + dz), (rx, -.048, hz + r1)], .006, 4))
    o.append(tube(black, [(bb.x - .02, -.058, bb.z + .118), (bb.x + .1, -.058, bb.z + .12), (rx + .02, -.056, hz + .062)], .014, 6, smooth_path=3))
    o.append(cylinder(nick, .022, .12, bb.x, 0, bb.z, 'y', 10))
    for s, dx, dz in ((-1, -.085, -.125), (1, .085, .125)):
        p = bb + Vector((dx, s * .085, dz)); o.append(tube(nick, [bb + Vector((0, s * .068, 0)), p], .009, 6))
        o.append(box(rubber, .085, .075, .024, p.x, p.y + s * .045, p.z - .012, bevel=.006)); o.append(tube(nick, [p, p + Vector((0, s * .08, 0))], .006, 5))
    for s in (-.055, .055):
        o.append(tube(black, [(rx - .2, s, .745), (rx + .22, s, .745)], .007, 5)); o.append(tube(black, [(rx + .14, s, .745), (rx, s * .8, hz)], .006, 4))
    for x in (.42, .55, .66, .77): o.append(tube(black, [(x, -.055, .745), (x, .055, .745)], .006, 4))
    o.append(tube(black, [(.2, -.02, .3), (.25, -.11, .17), (.3, -.2, .008)], .01, 6))
    return o


PETALS = ('red', 'pink', 'gold', 'lily', 'leaf')  # the cells of the flowers' picture, left to right


def flower_picture():
    """Every flower head seen from above (petal over petal, shaded at the root, pale at the lip) and one leaf with its veins."""
    n = 192; y, x = (np.mgrid[0:n, 0:n].astype(float) + .5) / n * 2 - 1; r = np.hypot(x, y); t = np.arctan2(y, x) / (2 * math.pi)
    def ramp(v, stops):
        rgb = lambda c: [int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        return np.stack([np.interp(v, [a for a, _ in stops], [rgb(c)[k] for _, c in stops]) for k in range(3)], -1)
    cells = []
    for deep, mid, lip in (('#4a0309', '#c0101c', '#ff5a50'), ('#8e2448', '#e4668a', '#ffc4d2')):  # roses: petals wound round a tight heart
        ring = r * 3.4 + t + .09 * np.sin(2 * math.pi * t * 5); f = ring % 1; k = np.floor(ring)
        petal = ramp(f, [(0, deep), (.45, mid), (.82, mid), (.93, lip), (1, deep)])
        notch = np.abs(((t * 3 + k * .37) % 1) - .5); petal[(notch > .465) & (r > .2)] *= .55
        petal *= np.clip(.72 + .4 * r, 0, 1)[..., None]; petal[r < .09] = ramp(np.array(0.0), [(0, deep), (1, deep)])
        cells.append(petal)
    ring = r * 4.6 + .28 * np.abs(np.sin(math.pi * (t * 13 + np.floor(r * 4.6) * .5))); f = ring % 1  # marigold: ruffle on ruffle
    cells.append(ramp(f, [(0, '#8a3800'), (.3, '#e57c04'), (.75, '#ffac10'), (.92, '#ffd650'), (1, '#8a3800')]) * np.clip(.7 + .42 * r, 0, 1)[..., None])
    lily = ramp(r, [(0, '#c8a810'), (.2, '#a9bc4a'), (.45, '#e6ead2'), (.8, '#fbf8ec'), (1, '#e4ddc6')])
    lily *= (1 - .14 * (np.abs(np.sin(2 * math.pi * t * 9)) < .18) * (r > .25))[..., None]; cells.append(lily)
    u = (x + 1) / 2; leaf = ramp(u, [(0, '#2f5018'), (.6, '#4c7c28'), (1, '#7aa23c')])  # leaf: x along it, y across
    vein = (np.abs(y) < .045) | ((np.abs((u * 6 - np.abs(y) * 1.7) % 1 - .5) > .44) & (np.abs(y) < .75)); leaf[vein] = leaf[vein] * .5 + np.array([.62, .72, .34]) * .5
    leaf *= (1 - .3 * np.clip(np.abs(y) - .65, 0, 1) * 2)[..., None]; cells.append(leaf)
    return np.clip(np.concatenate(cells, axis=1), 0, 1)


def flower_mat():
    a = flower_picture(); H, W = a.shape[:2]; im = bpy.data.images.new('flower_heads', W, H); rgba = np.ones((H, W, 4), np.float32); rgba[..., :3] = a; im.pixels.foreach_set(rgba.ravel()); im.pack()
    m = bpy.data.materials.new('flower_heads'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'paint'; t = N.new('ShaderNodeTexImage'); t.image = im; L.new(uv.outputs[0], t.inputs[0]); L.new(t.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .62
    return m


def _cell(o, kind, uv):
    """Give a part its place in the flowers' picture: uv(vertex co) -> (0..1, 0..1) within the kind's cell."""
    me = o.data; L = me.uv_layers.new(name='paint'); k = PETALS.index(kind); n = len(PETALS)
    for loop in me.loops:
        a, b = uv(me.vertices[loop.vertex_index].co); L.data[loop.index].uv = ((k + min(.985, max(.015, a))) / n, min(.99, max(.01, b)))
    return o


def _head(m, kind, tip, R, rnd, lean):
    """One flower head at tip, tipped outward by lean (a direction): its petals are real and its heart is painted."""
    out = []; planar = lambda v: (.5 + v.x / (2.3 * R), .5 + v.y / (2.3 * R)); turn = rnd.uniform(0, 6.28)
    def add(o): out.append(_cell(o, kind, planar)); return o
    def petal(a, r0, r1, z0, z1, wide, along):
        c, s = math.cos(a), math.sin(a)
        def f(u, v):
            rr = r0 + (r1 - r0) * v; w = (u - .5) * wide * (.45 + .75 * math.sin(math.pi * min(.85, v * .8 + .1)))
            zz = z0 + (z1 - z0) * v ** .6 + .22 * R * (abs(u - .5) * 2) ** 2 - (.18 * R if v == 1 and abs(u - .5) > .4 else 0)
            return (c * rr - s * w, s * rr + c * w, zz)
        add(grid(m, 1, 1, 2, along, f)).data.flip_normals()  # the kit draws front faces only: petals face up
    if kind in ('red', 'pink'):
        for k in range(5): petal(turn + k * 1.2566, R * .18, R * 1.08, -R * .22, R * .42, R * 1.25, 2)
        add(P.lathe(m, [(0, -R * .2), (R * .62, R * .02), (R * .72, R * .42), (R * .48, R * .66), (R * .2, R * .6), (0, R * .7)], 7, smooth=70))
    elif kind == 'gold':
        for k in range(9): petal(turn + k * .698, R * .2, R * 1.1, -R * .08, R * .14, R * .66, 1)
        add(P.lathe(m, [(0, -R * .2), (R * .72, R * .05), (R * .66, R * .34), (R * .36, R * .55), (0, R * .6)], 7, smooth=80))
    else:  # a calla's trumpet: one white sheet flared and drawn to a point, the yellow spadix in it
        def f(u, v):
            a = 6.2832 * u + turn; rr = .006 + R * 1.05 * v ** 1.6 * (1 + .25 * v ** 3 * math.cos(a - turn))
            return (rr * math.cos(a), rr * math.sin(a), 1.75 * R * v + .55 * R * v ** 4 * math.cos(a - turn))
        out.append(_cell(grid(m, 1, 1, 8, 2, f), kind, lambda v: (.5 + v.x / (2.6 * R), .5 + v.y / (2.6 * R))))
        out.append(copy(out[-1])); out[-1].data.flip_normals()
        out.append(_cell(P.lathe(m, [(.006, .2 * R), (.008, 1.5 * R), (0, 2.1 * R)], 5, smooth=60), 'gold', lambda v: (.5 + v.x * 8, .9)))
    tilt = Matrix.Rotation(rnd.uniform(.25, .7), 4, Vector((-lean.y, lean.x, 0)).normalized())
    for o in out: o.data.transform(Matrix.Translation(tip) @ tilt)
    return out


def _leaf(m, base, d, ln, w):
    d = d.normalized(); side = d.cross(Vector((0, 0, 1)))
    side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0))
    at = lambda u, v: base + d * ln * u + side * w * (v - .5) * math.sin(math.pi * min(.96, u * .9 + .05)) + Vector((0, 0, -.35 * ln * u * u + .012 * abs(v - .5) * 2))
    q = grid(m, 1, 1, 3, 2, lambda u, v: tuple(at(u, v))); L = q.data.uv_layers.new(name='paint'); k = PETALS.index('leaf'); n = len(PETALS)
    where = [((at(i / 3, j / 2) - v.co).length, i / 3, j / 2) for v in q.data.vertices for i in range(4) for j in range(3)]
    best = [min(where[x * 12:x * 12 + 12]) for x in range(len(q.data.vertices))]
    q.data.flip_normals()  # the top of the leaf
    for loop in q.data.loops: _, a, b = best[loop.vertex_index]; L.data[loop.index].uv = ((k + .02 + .96 * a) / n, .02 + .96 * b)
    return q


def flower_buckets():
    """Zinc pails of cut flowers on the pavement and on a low bench: red and pink roses, marigolds, white calla lilies."""
    zinc = metal('steel', key='zinc', color='#98a0a2', rough=.4, spots=.22, spot_color='#5e6260'); ir = metal('iron'); wd = wood('pine', key='flower_wood', color='#8a6a44', wear=.7)
    stem = mat('stem', '#3f6420', rough=.7); water = mat('pail_water', '#20302a', rough=.08); petals = flower_mat()
    o = []; rnd = random.Random(9)
    for k in range(3): o.append(box(wd, .5, .11, .024, .02, .17 + k * .12, .26, bevel=.005, grain='x'))
    for x in (-.2, .24):
        o.append(box(wd, .05, .34, .05, x, .29, .21, bevel=.006, grain='y'))
        for y in (.15, .43): o.append(box(wd, .05, .04, .26, x, y, 0, bevel=.006, grain='z'))
    spots_ = ((-.435, -.08, 0, 'red'), (0, -.16, 0, 'gold'), (.445, -.07, 0, 'lily'), (-.12, .29, .284, 'pink'), (.18, .3, .284, 'gold'))
    for k, (x, y, z0, kind) in enumerate(spots_):
        H = .3 - .04 * (z0 > 0); r0, r1 = .105, .145
        o.append(P.lathe(zinc, [(0, 0), (r0, 0), (r1, H), (r1 + .008, H + .006), (r1 - .006, H + .01), (r0 - .008, .02), (0, .02)], 16, x, y, z0))
        for f in (.25, .8): o.append(tube(zinc, ring((x, y, z0 + H * f), r0 + (r1 - r0) * f + .003, 16, 'z'), .007, 3, closed=True))
        o.append(P.lathe(water, [(r1 - .02, 0), (0, .001)], 16, x, y, z0 + H - .06))
        if k % 2 == 0:
            o.append(tube(ir, [(x - r1, y, z0 + H - .02), (x - .08, y - .16, z0 + H - .07), (x + .08, y - .16, z0 + H - .07), (x + r1, y, z0 + H - .02)], .005, 3, smooth_path=3))
        n = 9 if kind != 'lily' else 7
        for i in range(n):
            a = i * 2.4 + rnd.random(); q = math.sqrt((i + .6) / n); base = Vector((x + .05 * math.cos(a), y + .05 * math.sin(a), z0 + H - .12))
            tip = Vector((x + q * .17 * math.cos(a), y + q * .17 * math.sin(a), z0 + H + .25 - .1 * q * q + rnd.uniform(-.03, .03) + (.075 if kind == 'lily' else 0)))
            o.append(tube(stem, [base, base.lerp(tip, .55) + Vector((0, 0, .03)), tip], .005, 3, cap=False))
            o += _head(petals, kind, tip, .052 if kind == 'lily' else .056, rnd, Vector((math.cos(a), math.sin(a), 0)))
            if i % 3 == 0: o.append(_leaf(petals, base.lerp(tip, .5), Vector((math.cos(a + .6), math.sin(a + .6), .5)), .13, .065))
        for i in range(7):  # the greenery massed at the rim, which the heads stand against
            a = i * .898 + k; o.append(_leaf(petals, Vector((x + .08 * math.cos(a), y + .08 * math.sin(a), z0 + H - .02)), Vector((math.cos(a), math.sin(a), .8 - .35 * (i % 2))), .16, .09))
    for i in range(6):
        p = Vector((rnd.uniform(-.25, .25), rnd.uniform(-.445, -.32), .008)); o.append(_leaf(petals, p, Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), .05)), .07, .035))
    plate(o, ['FLORES', '10 ctvs'], 0, -.305, .17, .17, .1)
    return o


def _hen(o, x, y, z, rz, body, dark, seed):
    rnd = random.Random(seed); comb = mat('comb', '#b0180e', rough=.5); beak = mat('beak', '#d9a02c', rough=.4); eye = mat('hen_eye', '#0a0806', rough=.1); q = []
    # body: rings along its length (head end at -x), rounder at the breast, lifting to the tail
    rings = []
    for t, ry, rh, cz in ((-.13, .025, .03, .13), (-.105, .064, .072, .122), (-.05, .082, .086, .112), (.02, .08, .08, .115), (.08, .06, .062, .135), (.12, .032, .038, .165), (.14, .008, .012, .18)):
        rings.append([Vector((t, ry * math.cos(a), cz + rh * math.sin(a))) for a in (2 * math.pi * i / 14 for i in range(14))])
    q.append(loft(body, rings, caps=(True, True), smooth=True))
    q.append(tube(body, [(-.09, 0, .14), (-.122, 0, .2), (-.132, 0, .235)], .04, 10, radii=[.052, .033, .026], smooth_path=3))
    q.append(ball(body, -.14, 0, .248, .033, rnd, 1.0))
    q.append(tube(beak, [(-.166, 0, .247), (-.198, 0, .238)], .012, 6, radii=[.013, .002]))
    q.append(extrude(comb, [(-.163, .272), (-.155, .296), (-.147, .283), (-.138, .302), (-.128, .284), (-.118, .292), (-.112, .268), (-.14, .272)], .008, 'y', 0, 0, 0))
    for s in (-1, 1):
        q.append(ball(comb, -.158, s * .011, .222, .012, rnd, 1.4)); q.append(ball(eye, -.154, s * .029, .256, .006, rnd))

        def wing(u, v, s=s):
            xx = -.075 + .19 * u; h = .062 * (1 - .65 * u) * (v - .5) * 2
            return (xx, s * (.076 + .016 * math.sin(math.pi * u) * math.sin(math.pi * v) - .045 * u * u), .118 + .035 * u * u + h - .008 * math.sin(u * 16) * (v < .5))
        q.append(grid(body if s else dark, 1, 1, 6, 3, wing, thick=.006))
        for k in range(3): q.append(tube(dark, [(.05, s * (.07 - k * .012), .11 + k * .016), (.13, s * (.042 - k * .01), .14 + k * .02)], .008, 4, radii=[.012, .002]))
        q.append(tube(beak, [(-.01, s * .03, .05), (-.012, s * .032, .008)], .008, 5))
        for a in (-.8, 0, .8): q.append(tube(beak, [(-.012, s * .032, .008), (-.012 - .032 * math.cos(a), s * .032 + .032 * math.sin(a), .006)], .0055, 4))
    for i in range(5):
        a = (i - 2) * .3
        q.append(tube(dark, [(.1, a * .02, .17), (.17, a * .05, .23 - abs(a) * .03), (.215, a * .09, .255 - abs(a) * .07)], .016, 5, radii=[.02, .018, .003], smooth_path=3))
    move(q, x, y, z, rz=rz); o.extend(q)


def chicken_coop():
    """A wicker coop on a slat floor, domed and tied, with two hens in straw, a water dish and spilt corn."""
    wk = [mat(f'wicker{i}', c, rough=.7, noise_bump=.6, noise_scale=80, grime=.5, blotch=.35) for i, c in enumerate(('#b08a4c', '#8c6a36', '#c4a064'))]; wd = wood('pine', key='coop_wood', color='#7a5c38', wear=.7); o = []; rnd = random.Random(12)
    A, B = .42, .3
    for i in range(7): o.append(box(wd, .11, .56 - .17 * (abs(i - 3) / 3) ** 2, .022, -.36 + i * .12, 0, .012, bevel=.004, grain='y'))
    for y in (-.17, .17): o.append(box(wd, .76, .04, .014, 0, y, 0, bevel=.003, grain='x'))

    def at(a, z):
        k = 1.0 if z < .26 else max(.16, math.cos((z - .26) / .27 * math.pi / 2) ** .7)
        return Vector((A * k * math.cos(a), B * k * math.sin(a), z))
    n = 44
    for i in range(n):
        a = 2 * math.pi * (i + .5) / n
        o.append(tube(wk[i % 3], [at(a, .03), at(a, .26), at(a, .36), at(a, .45), at(a, .515)], .0062, 4))
    for z, r, m in ((.035, .016, 1), (.062, .01, 0), (.084, .01, 2), (.255, .012, 1), (.275, .009, 0), (.44, .011, 2), (.517, .016, 1)):
        for w in (1,):
            o.append(tube(wk[m], [at(2 * math.pi * i / 40, z) * (1.0 + .012 * (-1) ** i) if False else at(2 * math.pi * i / 40, z) + Vector((0, 0, .004 * (-1) ** i)) for i in range(40)], r, 5, closed=True))
    o.append(tube(wk[1], [(-.09, 0, .52), (-.06, 0, .6), (.06, 0, .6), (.09, 0, .52)], .014, 6, smooth_path=5))
    straw = mat('coop_straw', '#c0a052', rough=.85, noise_bump=1.0, noise_scale=90, spots=.45, spot_color='#7a5c24', spot_scale=60)
    for i in range(60):
        a, q = rnd.random() * 6.28, rnd.random() ** .5 * .92; p = Vector((A * q * math.cos(a), B * q * math.sin(a), .038 + rnd.random() * .018))
        d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.1, .1))).normalized() * rnd.uniform(.03, .06)
        o.append(tube(straw, [p - d * .5, p + d * .5], .0028, 3))
    _hen(o, -.15, -.03, .035, .25, mat('hen_red', '#9c4a18', rough=.6, noise_bump=.9, noise_scale=55, spots=.45, spot_color='#5a2408', spot_scale=32), mat('hen_tail', '#2c1c12', rough=.4, noise_bump=.4, noise_scale=60), 1)
    _hen(o, .17, .05, .035, 3.4, mat('hen_white', '#e4dccb', rough=.65, noise_bump=.9, noise_scale=55, spots=.35, spot_color='#a89c84', spot_scale=32), mat('hen_grey', '#8a8274', rough=.5), 2)
    o.append(P.lathe(metal('tin', key='coop_dish'), [(0, 0), (.06, 0), (.072, .03), (.064, .032), (.052, .008), (0, .008)], 18, .47, -.2, 0))
    corn = mat('corn', '#e0ac28', rough=.5)
    for i in range(26): o.append(ball(corn, -.3 + rnd.gauss(0, .1), -.36 + rnd.gauss(0, .03), .006, .007, rnd, seg=5))
    return o


ITEMS = {
    'handcart': dict(build=handcart, rays=True, tris=8800, lod2=690, hero=True, density=1.0, label='Vendor handcart', spots=[dict(verb='take', at=[0, 0, .75], face=180), dict(verb='hide', at=[0, 0, -.8], face=0)]),
    'bicycle': dict(build=bicycle, tris=8800, lod1=1190, lod2=690, hero=True, density=1.3, label='Bicycle', spots=[dict(verb='use', at=[.15, 0, .55], face=180)]),
}
