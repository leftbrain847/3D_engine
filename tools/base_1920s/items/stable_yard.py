"""The stable yard: a stone water trough, the cast iron pump (its handle moves), a wooden wheelbarrow, feed sacks and an
open barrel of oats with its scoop."""
import math, random
import bpy, numpy as np
from mathutils import Matrix, Vector
from parts import *
import parts as P
from bake import ph_model
from items.barracks import screw, picture, lay_uv, hexrgb, words
from items.barracks_shared import loft, straw_mat, strands


def _stone(key, color):
    return mat(key, color, rough=.88, noise_bump=1.0, noise_scale=38, spots=.28, spot_color='#5e5c48', spot_scale=11, grime=.75, bevel=.012, blotch=.3)


def _rock(o, rnd, k=.006):
    """Knock a block out of true."""
    for v in o.data.vertices: v.co += Vector((rnd.uniform(-k, k), rnd.uniform(-k, k), rnd.uniform(-k, k) * (v.co.z > .02)))
    return o


def _algae(m, low, high):
    """Stain a stone dark green from the floor up, fading out between two heights with a ragged soft edge."""
    N, L = m.node_tree.nodes, m.node_tree.links; b = next(q for q in N if q.type == 'BSDF_PRINCIPLED'); base = b.inputs['Base Color']
    geo = N.new('ShaderNodeNewGeometry'); xyz = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], xyz.inputs[0])
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 7; nz.inputs['Detail'].default_value = 4; L.new(geo.outputs['Position'], nz.inputs['Vector'])
    wob = N.new('ShaderNodeMath'); wob.operation = 'MULTIPLY_ADD'; wob.inputs[1].default_value = .45; wob.inputs[2].default_value = -.225; L.new(nz.outputs[0], wob.inputs[0])
    z = N.new('ShaderNodeMath'); L.new(xyz.outputs[2], z.inputs[0]); L.new(wob.outputs[0], z.inputs[1])
    f = N.new('ShaderNodeMapRange'); f.interpolation_type = 'SMOOTHSTEP'; L.new(z.outputs[0], f.inputs[0])
    f.inputs[1].default_value, f.inputs[2].default_value, f.inputs[3].default_value, f.inputs[4].default_value = low, high, .82, 0
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(f.outputs[0], mx.inputs[0])
    if base.links: L.new(base.links[0].from_socket, mx.inputs[6])
    else: mx.inputs[6].default_value = base.default_value
    mx.inputs[7].default_value = (.022, .040, .010, 1); L.new(mx.outputs[2], base)


def water_trough():
    """Four dressed slabs on two bearers, cramped with iron, green along the waterline, dark still water."""
    st = [_stone('trough_a', '#7d7668'), _stone('trough_b', '#6e685c'), _stone('trough_c', '#837c6c')]; ir = metal('iron'); o = []; rnd = random.Random(4)
    W, D, H, t = 1.7, .62, .56, .09
    for x in (-.52, .52): o.append(_rock(box(st[1], .24, D + .08, .12, x, 0, 0, bevel=.025), rnd))
    o.append(box(st[1], W - 2 * t + .02, D - 2 * t + .02, .09, 0, 0, .115, bevel=.008))
    for sy in (-1, 1):
        o.append(_rock(box(st[0 if sy < 0 else 2], W, t, H - .12, 0, sy * (D / 2 - t / 2), .12, bevel=.022), rnd))
        o.append(_rock(box(st[2], W - .2, .022, .26, 0, sy * (D / 2 + .004), .21, bevel=.01), rnd, .003))  # a raised panel
    for sx in (-1, 1): o.append(_rock(box(st[1], t, D - 2 * t, H - .125, sx * (W / 2 - t / 2), 0, .12, bevel=.018), rnd))
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (W / 2 - .07), sy * (D / 2 - .045)
            o.append(box(ir, .11, .022, .01, x, y, H - .004, bevel=.002)); o.append(box(ir, .022, .075, .01, sx * (W / 2 - .045), sy * (D / 2 - .075), H - .003, bevel=.002))
    o.append(box(mat('water', '#16221c', rough=.03, grime=0, rough_var=0, blotch=.1, noise_bump=.12, noise_scale=12), W - 2 * t, D - 2 * t, .006, 0, 0, H - .09))
    for m in st: _algae(m, .2, .38)
    moss = [mat('moss' + c[1:], c, rough=.95, noise_bump=.7, noise_scale=120, grime=.3, blotch=.45) for c in ('#2c3a18', '#39471d')]
    r = random.Random(11)

    def tuft(x, y, z, sx, sy, sz):
        b = P.lathe(moss[r.random() < .4], [(1, 0), (.82, .55), (.42, .9), (0, 1)], 8, smooth=180)
        b.data.transform(Matrix.Diagonal((sx, sy, sz, 1))); move(b, x, y, z); o.append(b)
    wi, di = W / 2 - t, D / 2 - t
    for sy in (-1, 1):  # a thin rim along the waterline, and clumps where the splashed water runs down
        x = -wi + .03
        while x < wi - .02:
            k = r.uniform(.022, .055)
            if r.random() < .8: tuft(x, sy * (di - .002), H - .087, k, .012, r.uniform(.008, .017))
            x += k * 1.3
        for cx in (-.62, -.2, .55):
            for _ in range(9):
                k = r.uniform(.018, .045)
                tuft(cx + r.gauss(0, .07), sy * (D / 2 - .004), .122 + abs(r.gauss(0, .018)), k, .013, k * r.uniform(.35, .6))
    return o


PUMP_PIVOT = (.11, .97)  # the handle's pin: how far back, how high


def hand_pump():
    """Cast iron pitcher pump on a flagstone: flanged column, spout, rod and fulcrum, a bucket waiting under the spout."""
    ci = metal('cast', key='pump_iron', color='#2e4038', wear=.85, wear_color='#8a8880', spots=.2, spot_color='#5a3018'); ir = metal('iron'); wd = wood('oak'); o = []; rnd = random.Random(8)
    st = _stone('flag', '#8e877a')
    o.append(_rock(box(st, .78, .9, .09, 0, -.1, 0, bevel=.025), rnd, .005))
    py, pz = PUMP_PIVOT
    o.append(P.lathe(ci, [(0, .085), (.125, .085), (.125, .11), (.1, .12), (.068, .15), (.055, .2), (.055, .56), (.066, .575), (.066, .6), (.055, .61), (.072, .66), (.082, .68), (.082, .9), (.096, .915), (.096, .94), (.08, .95), (.05, .975), (.02, .985), (0, .986)], 28))
    for a in range(4): t = a * math.pi / 2 + math.pi / 4; o.append(screw(ir, .105 * math.cos(t), .105 * math.sin(t), .115, 'z', out=1, r=.012))
    o.append(tube(ci, [(0, -.06, .8), (0, -.17, .81), (0, -.25, .8), (0, -.285, .76), (0, -.29, .7)], .034, 14, smooth_path=4, radii=[.046, .036, .03, .03, .032]))
    o.append(P.lathe(ci, [(.028, 0), (.038, .004), (.038, .016), (.028, .02)], 16, 0, -.29, .69))
    o.append(tube(ci, [(0, .05, .93), (0, py, pz)], .022, 8))  # the fulcrum arm
    for sx in (-1, 1): o.append(box(ci, .012, .055, .07, sx * .025, py, pz - .035, bevel=.004))
    o.append(P.rod(ir, .009, .085, -.042, py, pz, axis='x'))
    o.append(P.rod(ir, .009, .12, 0, 0, .975, seg=10))
    # the bucket
    bx, by = 0, -.31
    pine = wood('pine', key='bucket_pine', color='#9a7248'); hoop = metal('iron', key='hoop')
    for i in range(16):
        a = i * math.pi / 8
        s = box(pine, .05, .016, .25, 0, .128, 0, bevel=.003, taper=(1.14, 1), grain='z'); s.data.transform(Matrix.Rotation(math.radians(-4.5), 4, 'X')); move(s, 0, 0, .09, rz=a); move(s, bx, by); o.append(s)
    for z, r in ((.12, .14), (.29, .153)): o.append(P.lathe(hoop, [(r - .004, 0), (r + .003, .004), (r + .003, .024), (r - .004, .028)], 24, bx, by, z))
    o.append(P.lathe(pine, [(0, 0), (.13, 0)], 20, bx, by, .11))
    o.append(P.lathe(mat('water', '#16221c', rough=.03, grime=0, rough_var=0, blotch=.1), [(.14, 0), (0, .001)], 24, bx, by, .29))
    o.append(tube(ir, [(bx - .152, by, .31), (bx - .12, by - .1, .34), (bx, by - .16, .345), (bx + .12, by - .1, .34), (bx + .152, by, .31)], .006, 6, smooth_path=3))
    return o


def hand_pump_handle():
    """About its pin: the long curved lever running back and up, the short end forked onto the pump rod."""
    ci = metal('cast', key='pump_iron', color='#2e4038', wear=.85, wear_color='#8a8880', spots=.2, spot_color='#5a3018'); o = []
    o.append(tube(ci, [(0, -.11, .03), (0, -.04, .012), (0, 0, 0), (0, .09, .012), (0, .2, .075), (0, .33, .1), (0, .47, .09)], .018, 10, smooth_path=4, radii=[.015, .02, .028, .022, .017, .015, .014]))
    o.append(P.lathe(ci, [(0, -.02), (.026, -.018), (.03, -.01), (.03, .01), (.026, .018), (0, .02)], 16, 0, 0, 0, axis='x'))
    o.append(tube(wood('dark'), [(0, .45, .092), (0, .47, .09), (0, .54, .08), (0, .6, .072)], .024, 12, radii=[.018, .025, .026, .018]))
    return o


def wheelbarrow():
    """A navvy's barrow: splayed plank tray, two shafts that are its handles, two legs, a spoked wheel with an iron tyre."""
    wd = [wood('pine', key=f'barrow{i}', color=c, tex='weathered_planks', scale=.9, wear=.6, rough=.75) for i, c in enumerate(('#8a6842', '#7a5a38', '#94724a'))]
    fr = wood('oak', key='barrow_frame', color='#6e4c2c'); ir = metal('iron', spots=.35); o = []
    R = .21; wy = -.64
    o.append(P.lathe(ir, [(R - .012, -.026), (R, -.022), (R, .022), (R - .012, .026)], 32, 0, wy, R, axis='x'))
    o.append(P.lathe(fr, [(R - .048, -.024), (R - .012, -.024), (R - .012, .024), (R - .048, .024), (R - .048, -.024)], 32, 0, wy, R, axis='x'))
    for i in range(8):
        a = i * math.pi / 4 + .2
        o.append(tube(fr, [(0, wy + .03 * math.cos(a), R + .03 * math.sin(a)), (0, wy + (R - .045) * math.cos(a), R + (R - .045) * math.sin(a))], .016, 8, radii=[.019, .013], flat=.8))
    o.append(P.lathe(fr, [(0, -.07), (.03, -.068), (.048, -.035), (.052, 0), (.048, .035), (.03, .068), (0, .07)], 18, 0, wy, R, axis='x'))
    for x in (-.05, .05): o.append(P.lathe(ir, [(.04, -.006), (.045, 0), (.04, .006)], 18, x, wy, R, axis='x'))
    o.append(P.rod(ir, .012, .22, -.11, wy, R, axis='x'))
    for sx in (-1, 1):
        o.append(tube(fr, [(sx * .09, wy - .03, R), (sx * .2, -.2, .29), (sx * .28, .35, .37), (sx * .31, .62, .47), (sx * .315, .8, .5)], .03, 6, smooth_path=2, radii=[.028, .034, .034, .027, .019]))
        o.append(tube(fr, [(sx * .27, .22, .36), (sx * .31, .28, .015)], .028, 4)); o.append(box(ir, .06, .07, .012, sx * .31, .28, 0, bevel=.002))
        o.append(tube(ir, [(sx * .3, .27, .12), (sx * .23, -.02, .3)], .009, 5))
    o.append(box(fr, .48, .05, .04, 0, .26, .17, bevel=.006))
    # the tray: floor, splayed sides, a high front board
    z0 = .37
    for i in range(4):
        x = -.195 + i * .13
        o.append(box(wd[i % 3], .124, .7, .025, x, -.08, z0, bevel=.005, grain='y'))
    for sx in (-1, 1):
        for k in range(2):
            q = [(-.47, 0), (.28, 0), (.3 - .03 * k, .12), (-.5 - .03, .12)] if k == 0 else [(-.53, .125), (.27, .125), (.2, .24), (-.57, .24)]
            e = extrude(wd[(k + 1) % 3], q, .024, 'x', 0, 0, 0, bevel=.005, grain='y'); e.data.transform(Matrix.Translation((sx * .262, 0, z0)) @ Matrix.Rotation(sx * math.radians(17), 4, 'Y')); o.append(e)
        for y in (-.36, .12):
            s = box(fr, .03, .045, .27, 0, y, 0, bevel=.004); s.data.transform(Matrix.Translation((sx * .278, 0, z0 - .02)) @ Matrix.Rotation(sx * math.radians(17), 4, 'Y')); o.append(s)
    for k in range(2):
        e = box(wd[k], .52 + k * .09, .024, .15, 0, 0, 0, bevel=.005, grain='x'); e.data.transform(Matrix.Translation((0, -.47, z0)) @ Matrix.Rotation(math.radians(17), 4, 'X') @ Matrix.Translation((0, 0, k * .153))); o.append(e)
    o.append(box(wd[2], .48, .024, .12, 0, .27, z0 + .01, bevel=.005, grain='x'))
    rnd = random.Random(1)
    o += strands(rnd, 90, lambda: (Vector((rnd.uniform(-.2, .2), rnd.uniform(-.38, .2), z0 + .028 + rnd.random() * .02)), Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0, .25)))), .05, .14, .003)
    return o


def _sack(m, x, y, z, w, d, h, rz=0, lie=True, seed=0):
    """A filled sack lying down: pillow-shaped, slack at the corners, with stitched ears at both ends."""
    rnd = random.Random(seed); rings = []; n = 20
    for i in range(13):
        t = i / 12; s = (t - .5) * 2
        k = max(0, 1 - abs(s) ** 4) ** .5
        rw = w / 2 * (.72 + .28 * k); hh = h * (.16 + .84 * k)
        ring = []
        for j in range(n):
            a = 2 * math.pi * j / n; c, sn = math.cos(a), math.sin(a)
            X = rw * math.copysign(abs(c) ** .7, c) * (1 + .03 * math.sin(3 * a + i + seed))
            Z = hh / 2 * math.copysign(abs(sn) ** .75, sn) * (1 + .05 * math.sin(5 * a - i * 1.7 + seed))
            ring.append(Vector((s * d / 2 + rnd.uniform(-.004, .004), X, max(Z + h * .42, .004))))
        rings.append(ring)
    s = [loft(m, rings)]
    hem = cloth('canvas', '#8a744c', key='sack_hem')
    for sx in (-1, 1):
        s.append(tube(hem, [(sx * d / 2, -w * .36, h * .42), (sx * (d / 2 + .008), 0, h * .43), (sx * d / 2, w * .36, h * .42)], .012, 5, smooth_path=2))
        for sy in (-1, 1): s.append(tube(m, [(sx * (d / 2 - .02), sy * w * .32, h * .42), (sx * (d / 2 + .06), sy * w * .42, h * .44)], .03, 5, radii=[.03, .004], flat=.5))
    move(s, x, y, z, rz=rz); return s


def _print(o, lines, w, h, z, name, turn=0.0):
    """Stencil lines onto the sack's own cloth: its front, seen along -y, takes ink where the letters fall."""
    ph = 256; pw = int(ph * w / h); mk = words(pw, ph, lines); holder = picture('stencil_' + name, np.dstack([mk] * 3), .9)
    img = next(q for q in holder.node_tree.nodes if q.type == 'TEX_IMAGE').image
    m = o.data.materials[0].copy(); m.name = 'sack_' + name; o.data.materials[0] = m
    N, L = m.node_tree.nodes, m.node_tree.links; b = next(q for q in N if q.type == 'BSDF_PRINCIPLED'); base = b.inputs['Base Color']
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'print'; tx = N.new('ShaderNodeTexImage'); tx.image = img; tx.extension = 'CLIP'; L.new(uv.outputs[0], tx.inputs[0])
    ink = N.new('ShaderNodeMath'); ink.operation = 'MULTIPLY'; ink.inputs[1].default_value = .88; L.new(tx.outputs[0], ink.inputs[0])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(ink.outputs[0], mx.inputs[0])
    if base.links: L.new(base.links[0].from_socket, mx.inputs[6])
    else: mx.inputs[6].default_value = base.default_value
    mx.inputs[7].default_value = (.035, .012, .006, 1); L.new(mx.outputs[2], base)
    layer = o.data.uv_layers.new(name='print', do_init=False); c, sn = math.cos(turn), math.sin(turn)
    for f in o.data.polygons:
        front = f.normal.y < -.25
        for li in f.loop_indices:
            p = o.data.vertices[o.data.loops[li].vertex_index].co
            layer.data[li].uv = ((p.x * c + p.y * sn) / w + .5, (p.z - z) / h + .5) if front else (-2, -2)


def feed_sacks():
    """Four hessian sacks of feed, stacked two, one and one leaning, their contents stencilled on the cloth."""
    cv = [cloth('canvas', c, key=f'feed{i}', grime=.55) for i, c in enumerate(('#a98f62', '#98825a', '#b39a6c'))]; o = []
    a = _sack(cv[0], -.34, 0, 0, .5, .66, .26, .05, seed=1); b = _sack(cv[1], .34, .02, 0, .5, .66, .26, -.07, seed=2); o += a + b
    o += _sack(cv[2], .02, .03, .215, .48, .68, .25, .12, seed=3)

    # a fourth sack standing, open-topped and tied
    rings = []; n = 20
    for z, r in ((.004, .16), (.05, .2), (.16, .215), (.3, .2), (.4, .17), (.46, .09), (.485, .055), (.51, .075), (.555, .095)):
        rings.append([Vector((r * math.cos(a) * (1 + .05 * math.sin(3 * a + z * 17)), r * .86 * math.sin(a) * (1 + .06 * math.sin(5 * a - z * 29)), z + (.014 * math.sin(a * 6) if z > .53 else 0))) for a in (2 * math.pi * k / n for k in range(n))])
    s = [loft(cv[0], rings)]
    s[0].data.flip_normals()  # the flared neck makes loft's own face-the-outside guess come out inward
    s.append(tube(cloth('canvas', '#5a3c1e', key='tie'), [(.058 * math.cos(a), .05 * math.sin(a), .485) for a in (2 * math.pi * k / 12 for k in range(12))], .011, 5, closed=True))
    _print(s[0], [('AVENA', .5, .3, .36), ('40 KG', .5, .74, .25)], .3, .19, .23, 'avena')
    move(s, .86, -.02, 0, rz=-.2); o += s
    for q, x, rz, lines, name in ((a, -.34, .05, [('MAÍZ', .5, .36, .5), ('No 3', .5, .8, .26)], 'maiz'), (b, .34, -.07, [('SALVADO', .5, .5, .4)], 'salvado')):
        move(q[0], -x, 0, 0); _print(q[0], lines, .34, .18, .125, name, turn=rz); move(q[0], x, 0, 0)
    rnd = random.Random(3)
    o += strands(rnd, 40, lambda: (Vector((rnd.uniform(-.6, .9), rnd.uniform(-.42, -.3), .004)), Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), .02))), .04, .11)
    return o


def oat_barrel():
    """A barrel with its head off, heaped with oats, a tin scoop dug in and the lid leaning against it."""
    b = ph_model('wine_barrel_01', pick=lambda n: 'Lid' not in n)
    H = max(v.co.z for v in b.data.vertices); R = max(math.hypot(v.co.x, v.co.y) for v in b.data.vertices if v.co.z > H - .04)
    lid = ph_model('wine_barrel_01', pick=lambda n: 'Lid' in n)
    lid.data.transform(Matrix.Rotation(math.radians(76), 4, 'X'))
    lo = min(v.co.z for v in lid.data.vertices); move(lid, .12, -.46, -lo)
    grain = straw_mat('oats', '#bd9c5a', per_metre=4.5); o = [b, lid]; r = R - .04; rnd = random.Random(6)
    heap = P.lathe(grain, [(r, -.02), (r * .82, .012), (r * .55, .038), (r * .25, .056), (0, .06)], 28, 0, 0, H - .075)
    for v in heap.data.vertices:
        if math.hypot(v.co.x, v.co.y) < r - .01: v.co.z += rnd.uniform(-.012, .012)
    lay(heap, 'x'); o.append(heap)
    tin = metal('tin', key='scoop_tin'); s = []
    prof = [(math.cos(a) * .075, math.sin(a) * .062) for a in (math.pi + math.pi * i / 10 for i in range(11))]
    s.append(grid(tin, 1, 1, 10, 4, lambda u, v: (prof[round(u * 10)][0] * (1 - .15 * (1 - v)), -.1 + .2 * v, prof[round(u * 10)][1] * (1 - .25 * max(0, .4 - v))), thick=.004))
    s.append(extrude(tin, prof, .006, 'y', 0, .1, 0, bevel=.0015))
    s.append(tube(wood('dark'), [(0, .1, -.015), (0, .15, -.005), (0, .24, .012)], .018, 8, radii=[.012, .018, .016]))
    move(s, 0, 0, 0, rx=math.radians(38), rz=.7); move(s, .07, .0, H + .02); o += s
    o += strands(rnd, 70, lambda: (Vector((rnd.uniform(-.45, .45), rnd.uniform(-.55, -.2), .003)), Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), .01))), .012, .03, .0035)
    return o


ITEMS = {
    'water_trough': dict(build=water_trough, tris=3000, density=1.0, label='Water trough', spots=[dict(verb='drink', at=[0, 0, .65], face=180)]),
    'hand_pump': dict(build=hand_pump, tris=4900, density=1.2, label='Hand pump', centre=False, spots=[dict(verb='use', at=[.5, 0, -.1], face=-90)],
                      parts={'handle': dict(item='hand_pump_handle', at=[0, PUMP_PIVOT[1], -PUMP_PIVOT[0]], turn=dict(axis='x', deg=-32))}),
    'hand_pump_handle': dict(build=hand_pump_handle, tris=1000, density=1.3, label='Pump handle', partOf='hand_pump', ground=False, centre=False),
    'wheelbarrow': dict(build=wheelbarrow, tris=4900, density=1.1, label='Wheelbarrow'),
    'feed_sacks': dict(build=feed_sacks, tris=4900, density=1.0, label='Feed sacks', spots=[dict(verb='hide', at=[0, 0, -.55], face=0)]),
    'oat_barrel': dict(build=oat_barrel, rays=True, tris=4000, density=1.1, label='Oat barrel', spots=[dict(verb='take', at=[0, 0, .75], face=180)]),
}
