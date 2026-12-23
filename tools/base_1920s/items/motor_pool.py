"""The motor pool: a stack of narrow 1920s tyres, fuel drums on their cradle, a tray of oil cans, a flathead motor on
its stand and the step ladder."""
import math, random
import bpy, numpy as np
from mathutils import Matrix, Vector
from parts import *
import parts as P
from bake import ph_model
from items.barracks import screw, picture, lay_uv, hexrgb, words
from items.workshop import thin


def tyre_stack():
    """Three narrow high-pressure tyres, two flat on each other and one leaning, the top one still on its wooden-spoked wheel."""
    base = thin(ph_model('old_tyre'), 1500)
    base.data.transform(Matrix.Translation((0, 0, -.3))); base.data.transform(Matrix.Diagonal((1.27, .55, 1.27, 1)))  # tall and narrow, hub axis y
    R = max(v.co.x for v in base.data.vertices); T = max(v.co.y for v in base.data.vertices) * 2
    wd = wood('oak', key='spoke', color='#7a4f2a'); ir = metal('iron', spots=.35); rim = paint('#1c1c1a', over='#5a3a22', chips=.7, key='rim_black'); o = []

    def wheel():
        q = []; ri = R * .66
        q.append(P.lathe(rim, [(ri - .03, -.038), (ri + .012, -.042), (ri - .008, -.018), (ri - .008, .018), (ri + .012, .042), (ri - .03, .038), (ri - .03, -.038)], 28, 0, 0, 0, axis='y'))
        for i in range(12):
            a = i * math.pi / 6
            q.append(tube(wd, [(.05 * math.cos(a), 0, .05 * math.sin(a)), ((ri - .028) * math.cos(a), 0, (ri - .028) * math.sin(a))], .02, 6, radii=[.022, .014], cap=False))
        q.append(P.lathe(wd, [(0, -.05), (.05, -.048), (.075, -.03), (.075, .03), (.05, .048), (0, .05)], 20, 0, 0, 0, axis='y'))
        q.append(P.lathe(ir, [(0, -.085), (.022, -.083), (.03, -.05), (.04, -.048), (.04, -.035)], 14, 0, 0, 0, axis='y'))
        for i in range(6): a = i * math.pi / 3; q.append(screw(ir, .056 * math.cos(a), -.05, .056 * math.sin(a), r=.009))
        return q
    for k, (x, y, rz) in enumerate(((0, 0, .3), (.025, -.015, 2.0), (-.015, .01, 4.1))):
        q = [copy(base)] + (wheel() if k == 2 else [])
        for p in q: p.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
        move(q, x, y, T / 2 + k * (T * .97), rz=rz); o += q
    q = [copy(base)] + wheel(); lean = .27
    for p in q: p.data.transform(Matrix.Translation((0, 0, R)))
    for p in q: p.data.transform(Matrix.Rotation(lean, 4, 'Y'))
    move(q, -R - .2, -.08, 0, rz=.45); o += q
    bpy.data.objects.remove(base)
    return o


def fuel_drums():
    """Three riveted drums lying on a timber cradle, ends to the front, a brass tap with a drip pan under the middle one."""
    cols = (paint('#5a3326', over='#4a2a18', chips=.8, key='drum_red'), paint('#4c533a', over='#5a3a22', chips=.8, key='drum_olive'), paint('#545a5e', over='#5a3a22', chips=.8, key='drum_grey'))
    ir = metal('iron', spots=.4); br = metal('brass'); wd = wood('raw', key='cradle', wear=.6); o = []; R, L = .24, .72; Z = .44
    for k, x in enumerate((-.5, 0, .5)):
        m = cols[k]
        prof = [(0, .02), (R - .04, .02), (R - .025, 0), (R, .004), (R + .008, .018), (R - .006, .03)]
        for y in (L * .33, L * .66): prof += [(R - .006, y - .022), (R + .014, y - .008), (R + .014, y + .008), (R - .006, y + .022)]
        prof += [(R - .006, L - .03), (R + .008, L - .018), (R, L - .004), (R - .025, L), (R - .04, L - .02), (0, L - .02)]
        d = P.lathe(m, prof, 28); d.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X')); move(d, x, -L / 2, Z); o.append(d)
        for y in (-L / 2 + .006, L / 2 - .006): o.append(tube(ir, [(x + (R + .004) * math.cos(a), y, Z + (R + .004) * math.sin(a)) for a in (2 * math.pi * i / 28 for i in range(28))], .009, 5, closed=True))
        o.append(P.lathe(br, [(0, 0), (.035, 0), (.035, .012), (.022, .016), (.022, .026), (0, .026)], 8, x + .09, -L / 2 + .02, Z + .1, axis='y')); v = o[-1]; v.data.transform(Matrix.Translation((0, -L / 2 + .02, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0)) @ Matrix.Translation((0, L / 2 - .02, 0))); v.data.flip_normals()
        ph, pw = 128, 256; c = np.ones((ph, pw, 3)) * hexrgb(('#d8cba4', '#d8cba4', '#d8cba4')[k]); mk = words(pw, ph, [(('NAFTA', 'ACEITE', 'KEROSENE')[k], .5, .5, .42)]); c = c * (1 - .9 * mk[..., None]) + hexrgb('#1c1610') * .9 * mk[..., None]
        g = grid(picture(f'drum_label{k}', c, .6), 1, 1, 1, 1, lambda u, v: ((u - .5) * .26, 0, (v - .5) * .1), smooth=False); lay_uv(g, lambda q: (q.x / .26 + .5, q.z / .1 + .5)); move(g, x, -L / 2 + .0185, Z - .045); o.append(g)
    for y in (-.24, .24):
        outline = [(-.8, .1)] + [(.8, .1), (.8, .27)]
        for x in (.5, 0, -.5): outline += [(x + R * math.sin(a), Z - R * math.cos(a) - .004) for a in (math.radians(62 - 124 * i / 8) for i in range(9))]
        outline += [(-.8, .27)]
        o.append(extrude(wd, outline, .08, 'y', 0, y, 0, bevel=.008, grain='x'))
        for x in (-.72, -.25, .25, .72): o.append(box(wd, .09, .1, .11, x, y, 0, bevel=.01, grain='z'))
        for x in (-.72, -.25, .25, .72): o.append(screw(ir, x, y - .042, .16, r=.014))
    for x in (-.72, .72): o.append(box(wd, .07, .56, .06, x, 0, .04, bevel=.008, grain='y'))
    y = -L / 2 + .012
    o.append(tube(br, [(0, y, Z - .15), (0, y - .08, Z - .15), (0, y - .1, Z - .17), (0, y - .1, Z - .2)], .016, 8, smooth_path=3))
    o.append(P.rod(br, .019, .045, 0, y - .06, Z - .158)); o.append(box(br, .07, .012, .014, 0, y - .06, Z - .112, bevel=.003))
    tin = metal('tin', key='drip')
    o.append(P.lathe(tin, [(0, 0), (.11, 0), (.14, .06), (.146, .062), (.134, .062), (.105, .008), (0, .008)], 24, 0, y - .11, 0))
    o.append(P.lathe(mat('fuel', '#3a2a0e', rough=.04, grime=0), [(.115, 0), (0, .001)], 24, 0, y - .11, .025))
    return o


def oil_cans():
    """A tin tray with a pump oiler, two square oil tins, a funnel, a tall measure and a rag."""
    tin = metal('tin', key='tray_tin', spots=.45); cu = metal('copper'); o = []
    o.append(box(tin, .56, .34, .008, 0, 0, 0, bevel=.002))
    for sy in (-1, 1): o.append(tube(tin, [(-.28, sy * .17, .026), (.28, sy * .17, .026)], .006, 6)); o.append(box(tin, .56, .006, .024, 0, sy * .17, .004))
    for sx in (-1, 1): o.append(tube(tin, [(sx * .28, -.17, .026), (sx * .28, .17, .026)], .006, 6)); o.append(box(tin, .006, .34, .024, sx * .28, 0, .004))
    def put(obj, x, y, rz): move(obj, x, y, .008, rz=rz); o.append(obj)
    put(thin(ph_model('small_oil_can_01'), 1100, .012), -.13, -.05, -.25)
    put(ph_model('oil_tin'), .08, .06, .2)
    put(thin(ph_model('oil_tin'), 500), .205, -.02, -.5)
    fx, fy = .06, -.09
    o.append(P.lathe(cu, [(.014, .0), (.018, .0), (.022, .06), (.062, .115), (.068, .118), (.066, .122), (.058, .117), (.018, .062), (.014, .004)], 20, fx, fy, .008))
    o.append(tube(cu, [(fx + .064, fy, .122), (fx + .098, fy, .11), (fx + .07, fy, .082), (fx + .034, fy, .086)], .006, 6, smooth_path=3))
    o.append(P.lathe(tin, [(0, 0), (.042, 0), (.045, .006), (.04, .11), (.046, .118), (.042, .12), (.036, .11), (.038, .008), (0, .008)], 20, -.2, .09, .008))
    o.append(tube(tin, [(-.158, .09, .105), (-.128, .09, .09), (-.13, .09, .045), (-.162, .09, .035)], .007, 6, smooth_path=3, flat=.5))
    o.append(tube(tin, [(-.238, .09, .105), (-.262, .09, .135)], .013, 8, radii=[.016, .006]))
    rag = cloth('cotton', '#7d6a50', grime=.9, key='oil_rag')
    o.append(grid(rag, 1, 1, 12, 12, lambda u, v: (-.1 + u * .14 + .012 * math.sin(v * 8), .03 + v * .11 + .01 * math.sin(u * 7), .012 + .022 * abs(math.sin(u * 7 + v * 3) * math.sin(v * 6 - u * 4))), thick=.003))
    return o


def engine_on_stand():
    """A four-cylinder side-valve motor out of its lorry: crankcase and sump, block, bolted head with four plugs, both
    manifolds, carburettor, magneto, fan and belt, toothed flywheel, on a pair of timber bearers."""
    block = paint('#3d4644', over='#4a3020', chips=.7, rough=.55, key='engine_block'); cast = metal('cast', color='#3a3836', wear=.8, key='engine_cast'); alu = metal('tin', key='alloy', color='#9a9c9a', spots=.3); rust = metal('iron', key='exhaust', color='#4a2c1c', spots=.55, spot_color='#7a4020'); br = metal('brass'); ir = metal('iron'); steel = metal('steel'); rub = mat('rubber', '#141312', rough=.75, noise_bump=.3); wd = wood('raw', key='engine_stand', wear=.6); o = []
    for y in (-.2, .2):
        o.append(box(wd, 1.06, .09, .1, 0, y, .4, bevel=.012, grain='x'))
        for x in (-.44, .44):
            o.append(box(wd, .09, .09, .4, x, y, .0, bevel=.012, grain='z')); o.append(screw(ir, x, y - .048 if y < 0 else y + .048, .45, r=.016, out=-1 if y < 0 else 1))
    for x in (-.44, .44):
        o.append(box(wd, .07, .4, .07, x, 0, .1, bevel=.01, grain='y'))
        o.append(tube(wd, [(x * .93, -.2, .1), (x * .2, -.2, .39)], .028, 4))
    z = .42
    o.append(extrude(cast, [(-.33, z + .08), (-.26, z - .09), (.14, z - .11), (.3, z - .02), (.34, z + .08)], .28, 'y', 0, 0, 0, bevel=.022, seg=2))  # sump
    o.append(box(alu, .74, .32, .15, 0, 0, z + .08, bevel=.022, seg=2))
    for i in range(10): o.append(screw(steel, -.33 + i * .073, -.163, z + .095, r=.012))
    o.append(box(block, .66, .22, .2, 0, 0, z + .22, bevel=.016, seg=2))
    for x in (-.24, -.08, .08, .24): o.append(box(block, .13, .024, .15, x, -.116, z + .245, bevel=.012, seg=2))
    o.append(box(cast, .68, .24, .014, 0, 0, z + .42, bevel=.003))
    o.append(box(block, .66, .23, .065, 0, 0, z + .434, bevel=.022, seg=2))
    for x in (-.3, -.18, -.06, .06, .18, .3):
        for y in (-.085, .085): o.append(P.rod(steel, .012, .022, x, y, z + .494, seg=10))
    for x in (-.24, -.08, .08, .24):
        o.append(P.lathe(steel, [(.018, 0), (.018, .016), (.009, .018), (.009, .02)], 6, x, 0, z + .499)); o.append(P.lathe(mat('porcelain', '#d9d4c4', rough=.2, grime=.6), [(.009, 0), (.012, .012), (.008, .018), (.011, .026), (.007, .05), (0, .052)], 10, x, 0, z + .519))
        o.append(P.rod(br, .005, .018, x, 0, z + .571))
        o.append(tube(rub, [(x, 0, z + .586), (x * .9, .03, z + .625), (.26 + x * .05, .13, z + .56), (.37, .19, z + .36)], .007, 5, smooth_path=3))
        # exhaust runners into a collector along the near side, inlet on the far
        o.append(tube(rust, [(x, -.11, z + .37), (x + .02, -.18, z + .36), (x + .07, -.2, z + .31)], .03, 10, smooth_path=3))
        o.append(tube(alu, [(x, .11, z + .36), (x * .8, .17, z + .38), (x * .5, .19, z + .39)], .024, 8, smooth_path=3))
    o.append(tube(rust, [(-.2, -.2, z + .31), (.27, -.2, z + .31), (.36, -.2, z + .25), (.4, -.19, z + .08)], .038, 12, smooth_path=3))
    o.append(tube(alu, [(-.15, .19, z + .39), (.15, .19, z + .39)], .028, 10))
    o.append(tube(alu, [(0, .19, z + .39), (0, .23, z + .33), (0, .23, z + .27)], .026, 8, smooth_path=3))
    o.append(P.lathe(br, [(0, 0), (.04, 0), (.055, .02), (.055, .055), (.03, .07), (.028, .09), (.042, .1), (0, .102)], 18, 0, .24, z + .17))
    o.append(P.lathe(br, [(.028, 0), (.028, .08), (.042, .095), (.046, .11), (.04, .11), (.022, .085)], 16, -.02, .24, z + .23, axis='x'))
    o.append(box(cast, .12, .11, .11, .37, .2, z + .26, bevel=.025, seg=2)); o.append(P.lathe(br, [(0, 0), (.042, 0), (.042, .02), (.02, .032), (0, .034)], 16, .37, .2, z + .37))
    o.append(P.rod(block, .032, .09, .22, -.02, z + .49, seg=14)); o.append(P.lathe(br, [(.038, 0), (.042, .006), (.042, .022), (.03, .03), (0, .032)], 12, .22, -.02, z + .575))
    o.append(tube(rub, [(-.29, 0, z + .48), (-.37, 0, z + .53), (-.46, 0, z + .53)], .04, 12, smooth_path=4))
    for x in (-.31, -.45): o.append(tube(steel, [(x, .043 * math.cos(a), z + (.485 if x > -.4 else .53) + .043 * math.sin(a)) for a in (2 * math.pi * i / 16 for i in range(16))], .006, 4, closed=True))
    # front: crank pulley, fan pulley, belt and four blades
    cz, fz = z + .07, z + .33
    for zz, r in ((cz, .095), (fz, .065)): o.append(P.lathe(cast, [(0, -.026), (r - .015, -.026), (r, -.022), (r - .015, 0), (r, .022), (r - .015, .026), (0, .026)], 24, -.39, 0, zz, axis='x'))
    o.append(P.rod(steel, .022, .1, -.42, 0, cz, axis='x')); o.append(P.rod(steel, .018, .12, -.43, 0, fz, axis='x'))
    o.append(tube(rub, [(-.39, .095 * math.sin(a), cz - .095 * math.cos(a)) for a in (math.radians(-90 + 180 * i / 8) for i in range(9))] + [(-.39, .065 * math.sin(a), fz - .065 * math.cos(a)) for a in (math.radians(90 + 180 * i / 8) for i in range(9))], .012, 6, closed=True, flat=.6))
    for i in range(4):
        b = extrude(block, [(-.02, .03), (.02, .03), (.062, .17), (.04, .21), (-.03, .2), (-.045, .14)], .006, 'x', 0, 0, 0, bevel=.002)
        b.data.transform(Matrix.Rotation(.35, 4, 'Z')); b.data.transform(Matrix.Rotation(i * math.pi / 2 + .5, 4, 'X')); move(b, -.47, 0, fz); o.append(b)
    o.append(P.lathe(br, [(0, -.02), (.03, -.015), (.034, .01), (0, .014)], 14, -.49, 0, fz, axis='x'))
    # flywheel with its ring gear
    n = 56; ring = []
    for i in range(n * 2):
        a = math.pi * i / n; r = .2 if (i % 2) else .186
        ring.append((r * math.cos(a), cz + r * math.sin(a)))
    o.append(extrude(steel, ring, .025, 'x', .385, 0, 0))
    o.append(P.lathe(cast, [(0, 0), (.17, 0), (.182, .012), (.182, .05), (.16, .06), (.07, .045), (.05, .07), (0, .07)], 32, .395, 0, cz, axis='x'))
    for i in range(6): a = i * math.pi / 3; o.append(screw(steel, .462, .038 * math.cos(a), cz + .038 * math.sin(a), 'x', out=1, r=.011))
    o.append(tube(steel, [(-.1, -.12, z + .2), (-.1, -.15, z + .33), (-.13, -.15, z + .37)], .008, 5))
    return o


def ladder():
    return ph_model('wooden_ladder')


ITEMS = {
    'tyre_stack': dict(build=tyre_stack, rays=True, tris=6800, hero=True, density=1.0, label='Tyre stack', spots=[dict(verb='hide', at=[0, 0, -.55], face=0)]),
    'fuel_drums': dict(build=fuel_drums, tris=4900, density=1.0, label='Fuel drums on a cradle', spots=[dict(verb='hide', at=[0, 0, -.65], face=0), dict(verb='use', at=[0, 0, .85], face=180)]),
    'oil_cans': dict(build=oil_cans, rays=True, tris=4000, density=1.6, label='Oil cans', solid=False),
    'engine_on_stand': dict(build=engine_on_stand, rays=True, tris=8800, hero=True, density=1.2, label='Engine on a stand', spots=[dict(verb='use', at=[0, 0, .75], face=180)]),
    'ladder': dict(build=ladder, tris=3000, density=1.1, label='Step ladder', solid=False),
}
