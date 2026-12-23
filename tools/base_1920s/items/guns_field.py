"""The guns: a 1900s field gun, stacked ammunition crates, a field telephone, a water-cooled machine gun on its tripod and
a signal brazier. (The earthworks and posts are in field_works.py.)"""
import math, random
import bpy, numpy as np
from mathutils import Matrix, Vector
from parts import *
import parts as P
from items.barracks import screw, picture, lay_uv, hexrgb, words

GUN = lambda: paint('#4b5236', over='#3a2a1c', chips=.7, rough=.5, key='gun_olive')


def label(o, name, lines, w, h, x, y, z, ground='#a88a5a', ink='#1d140c', rz=0.0):
    """Stencilled or printed words on a thin plate facing -y."""
    ph, pw = 128, int(128 * w / h); c = np.ones((ph, pw, 3)) * hexrgb(ground) * (.88 + .22 * np.random.default_rng(len(name)).random((16, pw // 8 + 1)).repeat(8, 0).repeat(8, 1)[:ph, :pw])[..., None]
    mk = words(pw, ph, lines); c = c * (1 - .9 * mk[..., None]) + hexrgb(ink) * .9 * mk[..., None]
    g = grid(picture(name, c, .7), 1, 1, 1, 1, lambda u, v: ((u - .5) * w, 0, (v - .5) * h), smooth=False); lay_uv(g, lambda q: (q.x / w + .5, q.z / h + .5))
    move(g, x, y, z, rz=rz); o.append(g)


def wheel(o, x, z, R, seg=36):
    """A wooden artillery wheel in the y-z plane: iron tyre, felloes, twelve dished spokes, banded nave."""
    wd = wood('oak', key='wheel_oak', color='#6a4a2a', wear=.6); ir = metal('iron', spots=.3); br = metal('brass'); s = 1 if x > 0 else -1
    o.append(P.lathe(ir, [(R - .025, -.042), (R, -.036), (R, .036), (R - .025, .042), (R - .025, -.042)], seg, x, 0, z, axis='x'))
    o.append(P.lathe(wd, [(R - .09, -.035), (R - .025, -.038), (R - .025, .038), (R - .09, .035), (R - .09, -.035)], seg, x, 0, z, axis='x'))
    for i in range(12):
        a = i * math.pi / 6 + .13
        o.append(tube(wd, [(x + s * .03, .08 * math.cos(a), z + .08 * math.sin(a)), (x, (R - .085) * math.cos(a), z + (R - .085) * math.sin(a))], .028, 8, radii=[.034, .023]))
        o.append(screw(ir, x + s * .042, (R - .057) * math.cos(a), z + (R - .057) * math.sin(a), 'x', out=s, r=.011))
    o.append(P.lathe(wd, [(0, -.11), (.07, -.11), (.105, -.06), (.11, .02), (.085, .09), (.06, .13), (0, .13)] if s > 0 else [(0, -.13), (.06, -.13), (.085, -.09), (.11, -.02), (.105, .06), (.07, .11), (0, .11)], 24, x, 0, z, axis='x'))
    for d, r in ((-.05, .112), (.055, .103)): o.append(P.lathe(ir, [(r - .008, -.012), (r + .006, -.008), (r + .006, .008), (r - .008, .012)], 24, x + s * d, 0, z, axis='x'))
    o.append(P.lathe(br, [(0, -.03), (.035, -.028), (.045, 0), (.035, .028), (0, .03)], 14, x + s * .15, 0, z, axis='x'))


def field_cannon():
    """A 75 mm quick-firer of the 1900s: barrel on its recoil cradle, breech, splinter shield, spoked wheels, box trail with
    spade, layer's seat and the elevating wheel. Muzzle to the front."""
    pm = GUN(); ir = metal('iron', spots=.3); steel = metal('steel', key='gun_steel', color='#5e5e5a', rough=.38); br = metal('brass'); lt = leather('#4a2a16'); o = []
    R = .66; Z = .98; X = .72
    for sx in (-1, 1): wheel(o, sx * X, R, R)
    o.append(P.rod(ir, .045, 2 * X + .1, -X - .05, 0, R, axis='x', seg=14))
    # barrel: stepped tube along y, muzzle at -y
    bar = [(0, 0), (.034, 0), (.036, .03), (.072, .034), (.075, .06), (.062, .075), (.058, .1), (.066, .75), (.078, .76), (.078, .8), (.074, .81), (.086, 1.35), (.098, 1.36), (.098, 1.75), (.09, 1.76), (0, 1.76)]
    b = P.lathe(pm, bar, 28); b.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X')); move(b, 0, -1.18, Z + .06); o.append(b)
    o.append(P.lathe(mat('bore', '#060505', rough=.9, grime=0), [(.034, 0), (0, .001)], 20, 0, -1.182, Z + .06, axis='y'))
    o.append(box(steel, .2, .2, .2, 0, .64, Z - .04, bevel=.02)); o.append(box(steel, .09, .06, .14, 0, .76, Z - .01, bevel=.012))
    o.append(tube(br, [(.1, .7, Z + .05), (.19, .72, Z + .06), (.2, .74, Z - .05)], .016, 8, smooth_path=3))
    # recoil cradle under the barrel
    c = P.lathe(pm, [(0, 0), (.062, 0), (.075, .03), (.075, 1.3), (.062, 1.33), (0, 1.33)], 24); c.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X')); move(c, 0, -.78, Z - .1); o.append(c)
    for y in (-.62, -.1, .42): o.append(box(ir, .18, .04, .2, 0, y, Z - .13, bevel=.02))
    for sx in (-1, 1): o.append(extrude(pm, [(-.18, R - .06), (.2, R - .06), (.1, Z - .04), (-.08, Z - .04)], .035, 'x', sx * .13, 0, 0, bevel=.006))
    # splinter shield: two halves and a hinged lower flap, riveted
    for sx in (-1, 1):
        q = [(.1, .62), (.66, .62), (.7, .66), (.7, 1.45), (.6, 1.55), (.24, 1.55), (.2, 1.3), (.1, 1.22)]
        o.append(extrude(pm, [(sx * u, v) for u, v in q][::sx], .012, 'y', 0, -.16, 0, bevel=.003))
        for u, v in [(.14, .66), (.34, .66), (.54, .66), (.66, .72), (.66, .96), (.66, 1.2), (.66, 1.42), (.46, 1.51), (.28, 1.51), (.14, 1.18), (.14, .92)]: o.append(screw(steel, sx * u, -.168, v, r=.011))
        o.append(box(pm, .5, .012, .26, sx * .4, -.17, .34, bevel=.003))
        for u in (.24, .56): o.append(P.rod(ir, .016, .08, sx * u - .04, -.17, .61, axis='x'))
    o.append(extrude(pm, [(-.1, .62), (.1, .62), (.1, .8), (-.1, .8)], .012, 'y', 0, -.16, 0, bevel=.003))
    # box trail back to the spade
    for sx in (-1, 1):
        o.append(tube(pm, [(sx * .15, -.05, R + .02), (sx * .13, .5, R - .1), (sx * .09, 1.7, .12)], .045, 4, radii=[.055, .05, .042]))
    for y, z, w in ((.45, .55, .26), (.95, .39, .22), (1.45, .22, .18)): o.append(box(pm, w, .12, .035, 0, y, z, bevel=.006))
    o.append(extrude(ir, [(-.17, .0), (.17, .0), (.11, .17), (-.11, .17)], .03, 'y', 0, 1.74, 0, bevel=.004))
    o.append(tube(ir, [(-.09, 1.68, .15), (-.09, 1.86, .17), (.09, 1.86, .17), (.09, 1.68, .15)], .016, 8, smooth_path=3))
    # seat, elevating and traversing wheels, sight
    o.append(tube(ir, [(.14, .55, .56), (.42, .72, .62), (.45, .8, .72)], .018, 8))
    o.append(P.lathe(lt, [(0, .018), (.1, .022), (.13, .04), (.135, .05), (.1, .045), (0, .032)], 24, .45, .84, .7))
    for x, y, z, rr in ((-.23, .42, Z - .08, .12), (.23, .3, Z - .02, .085)):
        o.append(tube(br, [(x, y + rr * math.cos(a), z + rr * math.sin(a)) for a in (2 * math.pi * i / 18 for i in range(18))], .011, 6, closed=True))
        for i in range(3): a = i * math.pi / 3 * 2; o.append(tube(br, [(x, y, z), (x, y + rr * math.cos(a), z + rr * math.sin(a))], .008, 6))
        o.append(tube(ir, [(x * .4, y, z), (x, y, z)], .016, 8))
    o.append(P.rod(br, .022, .2, -.2, .1, Z + .1, axis='y', seg=14)); o.append(box(br, .03, .06, .08, -.19, .2, Z + .02, bevel=.006))
    label(o, 'gun_plate', [('75 mm  No 12', .5, .5, .5)], .2, .06, .3, -.168, 1.3, '#b8934a')
    return o


def _shell(o, br, steel, x, y, z):
    """A fixed 75 mm round lying along y."""
    s = [P.lathe(br, [(0, 0), (.042, 0), (.042, .008), (.037, .012), (.037, .25), (.034, .262)], 16), P.lathe(steel, [(.034, .262), (.035, .3), (.033, .33), (.022, .375), (.008, .4), (0, .405)], 16), P.lathe(br, [(.0352, .278), (.0366, .284), (.0352, .292)], 16)]
    for q in s: q.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    move(s, x, y, z); o.extend(s)


def ammo_crates():
    """Four planked crates with rope handles and stencilled ends; the top one open, rounds bedded in it."""
    pl = [wood('pine', key=f'crate{i}', color=c, tex='weathered_planks', scale=1.1, wear=.6, rough=.8) for i, c in enumerate(('#8a7048', '#7b6440', '#957a50'))]
    bat = wood('pine', key='crate_batten', color='#6a5432', wear=.6); ir = metal('iron', spots=.4); rope = cloth('canvas', '#a98e60', key='rope'); br = metal('brass'); steel = metal('steel'); o = []
    W, D, H = .82, .46, .27

    def crate(k, x, y, z, rz, open_=False):
        q = []
        for sy in (-1, 1):
            for i in range(2): q.append(box(pl[(i + k) % 3], W, .022, H / 2 - .006, 0, sy * (D / 2 - .011), i * H / 2 + .003, bevel=.004, grain='x'))
        for sx in (-1, 1):
            q.append(box(pl[(k + 2) % 3], .022, D - .044, H - .006, sx * (W / 2 - .011), 0, .003, bevel=.004, grain='y'))
            for sy in (-1, 1): q.append(box(bat, .05, .016, H + .004, sx * (W / 2 - .06), sy * (D / 2 + .008), 0, bevel=.003, grain='z'))
            q.append(box(bat, .03, D * .62, .045, sx * (W / 2 + .012), 0, H * .62, bevel=.005))
            q.append(tube(rope, [(sx * (W / 2 + .022), -.11, H * .66), (sx * (W / 2 + .055), -.07, H * .42), (sx * (W / 2 + .058), 0, H * .34), (sx * (W / 2 + .055), .07, H * .42), (sx * (W / 2 + .022), .11, H * .66)], .013, 6, smooth_path=2))
            for sy in (-1, 1):
                for zz in (.04, H - .04): q.append(screw(ir, sx * (W / 2 - .06), sy * (D / 2 + .016), zz, out=sy, r=.008))
        q.append(box(pl[k % 3], W - .04, D - .04, .012, 0, 0, .006, grain='x'))
        label(q, f'crate{k}', [(('CARTUCHOS 7 mm', 'GRANADAS 75 mm', 'MUNICIÓN', 'EJÉRCITO')[k], .5, .34, .3), (('LOTE 1923', 'No 48', 'NO VOLCAR', 'LOTE 7')[k], .5, .74, .24)], .42, .16, 0, -D / 2 - .0012, H / 2, '#8c744a')
        if not open_:
            for i in range(3): q.append(box(pl[(i + k + 1) % 3], W + .012, D / 3 - .006, .022, 0, -D / 3 + i * D / 3, H, bevel=.004, grain='x'))
            for sx in (-1, 1): q.append(box(bat, .05, D + .03, .014, sx * (W / 2 - .06), 0, H + .02, bevel=.003, grain='y'))
        else:
            for sx in (-.22, .16): q.append(box(bat, .045, D - .05, .05, sx, 0, H - .13, bevel=.004))
            for i in range(4): _shell(q, br, steel, -.0 + (i % 2) * .012, 0, 0); del q[-3:]
            for i in range(4):
                before = len(q); _shell(q, br, steel, 0, -.2, 0); r = q[before:]
                for p in r: p.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Z'))
                move(r, -.0, -.135 + i * .09, H - .043)
            for p in (-.1, .02): q.append(grid(mat('straw_pack', '#b09654', rough=.9, noise_bump=1.0, noise_scale=90, spots=.45, spot_color='#6a5426', spot_scale=60), 1, 1, 10, 5, lambda u, v: (-.36 + .72 * u, p + .08 * v, H - .1 + .02 * math.sin(u * 23 + v * 9))))
        move(q, x, y, z, rz=rz); o.extend(q)
    crate(0, -.46, 0, 0, .03); crate(1, .46, .02, 0, -.05); crate(2, -.17, 0, H + .033, .08); crate(3, .1, -.02, 2 * H + .066, -.12, True)
    lid = []
    for i in range(3): lid.append(box(pl[i], W + .012, D / 3 - .006, .022, 0, -D / 3 + i * D / 3, 0, bevel=.004, grain='x'))
    for sx in (-1, 1): lid.append(box(bat, .05, D + .03, .014, sx * (W / 2 - .06), 0, .02, bevel=.003, grain='y'))
    for q in lid: q.data.transform(Matrix.Rotation(math.radians(68), 4, 'X') @ Matrix.Translation((0, D / 2, 0)))
    move(lid, .5, -.52, 0, rz=.12); o += lid
    return o


def field_telephone():
    """A leather-cased field set: handset across the top, brass terminals and bell gongs, the generator crank, a reel of wire."""
    lt = leather('#6a3a1a', key='phone_case'); dk = leather('#3a2010'); br = metal('brass'); ni = metal('nickel'); eb = mat('ebonite', '#14110f', rough=.25, grime=.5); wd = wood('walnut'); o = []
    W, D, H = .28, .15, .18
    o.append(box(lt, W, D, H, 0, 0, 0, bevel=.022, seg=2)); o.append(box(dk, W + .008, D + .008, .014, 0, 0, H - .05, bevel=.005)); o.append(box(wd, W - .03, D - .03, .012, 0, 0, H, bevel=.003))
    for sx in (-1, 1):
        o.append(box(dk, .03, .006, H - .012, sx * .085, -D / 2 - .001, .006, bevel=.002))
        o.append(tube(br, [(sx * .085 - .018, -D / 2 - .008, .12), (sx * .085 + .018, -D / 2 - .008, .12), (sx * .085 + .018, -D / 2 - .008, .095), (sx * .085 - .018, -D / 2 - .008, .095)], .004, 5, closed=True))
        o.append(box(ni, .016, .05, .03, sx * .085, 0, H + .012, bevel=.004))  # the cradle
        for y in (-1, 1):
            for x in (W / 2 - .012,):
                o.append(screw(br, sx * x, y * (D / 2 + .001), .02, out=y, r=.006))
    # handset
    o.append(tube(ni, [(-.085, 0, H + .045), (-.04, 0, H + .066), (.04, 0, H + .066), (.085, 0, H + .045)], .011, 8, smooth_path=3))
    o.append(tube(wd, [(-.032, 0, H + .067), (.032, 0, H + .067)], .017, 12))
    for sx, r in ((-1, .034), (1, .03)):
        o.append(P.lathe(eb, [(0, 0), (r, 0), (r + .004, .008), (r * .7, .018), (.014, .032), (0, .034)], 20, sx * .092, 0, H + .02))
    o.append(tube(cloth('canvas', '#2a2018', key='flex'), [(.092, .02, H + .04), (.13, .05, H + .02), (.12, .08, .12), (.05, .082, .07)], .006, 5, smooth_path=4))
    # crank on the right side
    o.append(P.lathe(br, [(0, 0), (.026, 0), (.022, .012), (0, .014)], 16, W / 2, 0, .09, axis='x'))
    o.append(tube(ni, [(W / 2 + .01, 0, .09), (W / 2 + .034, 0, .09), (W / 2 + .036, -.02, .06), (W / 2 + .038, -.045, .045)], .007, 8))
    o.append(tube(wd, [(W / 2 + .036, -.045, .045), (W / 2 + .078, -.045, .045)], .012, 10))
    for x in (-.04, .04):
        o.append(P.lathe(br, [(.01, 0), (.01, .006), (.005, .01), (.005, .022), (.008, .024), (.006, .03), (0, .03)], 10, x, -D / 2 - .002, .04, axis='y'))
        v = o[-1]; v.data.transform(Matrix.Translation((0, -D / 2 - .002, 0)) @ Matrix.Scale(-1, 4, (0, 1, 0)) @ Matrix.Translation((0, D / 2 + .002, 0))); v.data.flip_normals()
    label(o, 'phone_plate', [('TELÉFONO No 5', .5, .5, .5)], .11, .03, 0, -D / 2 - .0015, .115, '#b8934a')
    # a small reel of field wire beside it
    for x in (-.27, -.19): o.append(P.lathe(wd, [(0, -.006), (.06, -.006), (.064, 0), (.06, .006), (0, .006)], 20, x, 0, .064, axis='x'))
    o.append(P.lathe(cloth('canvas', '#3a3a2a', key='wire_wound'), [(.04, -.04), (.047, -.02), (.044, 0), (.048, .02), (.04, .04)], 20, -.23, 0, .064, axis='x'))
    o.append(tube(mat('wire', '#2c2c24', rough=.5), [(-.23, -.046, .065), (-.2, -.08, .006), (-.12, -.11, .004), (-.04, -.1, .006), (-.04, -.085, .04)], .0035, 5, smooth_path=4))
    return o


def machine_gun_post():
    """A water-cooled gun on its tripod: fluted jacket, receiver with spade grips and sights, a belt of rounds rising from the
    open ammunition box, the condensing can and hose."""
    pm = GUN(); steel = metal('steel', key='mg_steel', color='#3c3c3a', rough=.36, wear=.6, wear_color='#8a8880'); br = metal('brass'); ir = metal('iron'); wd = wood('walnut'); web = cloth('canvas', '#a2906a', key='belt'); o = []
    Z = .62
    for tip in ((0, -.62, 0), (-.5, .42, 0), (.5, .42, 0)):
        o.append(tube(pm, [(tip[0] * .12, tip[1] * .12, Z - .2), tip[:2] + (.03,)], .03, 10, radii=[.034, .022]))
        o.append(P.lathe(ir, [(0, 0), (.04, 0), (.046, .014), (.02, .045), (0, .05)], 12, tip[0], tip[1], 0))
        o.append(P.lathe(br, [(0, -.03), (.036, -.026), (.036, .026), (0, .03)], 12, tip[0] * .14, tip[1] * .14, Z - .22))
    o.append(P.lathe(pm, [(0, 0), (.075, 0), (.085, .02), (.06, .05), (.042, .07), (.042, .12), (.055, .13), (0, .13)], 24, 0, 0, Z - .22))
    for sx in (-1, 1): o.append(extrude(pm, [(-.05, Z - .1), (.05, Z - .1), (.04, Z + .03), (-.04, Z + .03)], .018, 'x', sx * .062, 0, 0, bevel=.004))
    o.append(P.rod(br, .022, .17, -.085, 0, Z, axis='x'))
    # receiver and jacket
    o.append(box(steel, .095, .34, .13, 0, .1, Z - .005, bevel=.012, seg=2)); o.append(box(steel, .105, .2, .02, 0, .12, Z + .125, bevel=.006)); o.append(box(br, .11, .03, .05, 0, -.02, Z + .02, bevel=.008))
    for y in (-.02, .08, .18, .24):
        for sx in (-1, 1): o.append(screw(steel, sx * .048, y, Z + .09, 'x', out=sx, r=.008))
    j = []
    for i in range(36):
        pass
    n = 28
    def ring(y, r): return [Vector(((r - (.004 if i % 2 else 0)) * math.cos(2 * math.pi * i / n), y, Z + .055 + (r - (.004 if i % 2 else 0)) * math.sin(2 * math.pi * i / n))) for i in range(n)]
    from items.barracks_shared import loft
    o.append(loft(pm, [ring(-.07, .05), ring(-.085, .064), ring(-.5, .064), ring(-.515, .05)], smooth=25))
    for y, r in ((-.075, .068), (-.5, .068)): o.append(P.lathe(br, [(r - .006, -.012), (r, -.008), (r, .008), (r - .006, .012)], 28, 0, y, Z + .055, axis='y'))
    o.append(P.lathe(steel, [(.022, 0), (.026, .005), (.028, .06), (.04, .065), (.04, .09), (.02, .095), (.016, .075), (0, .075)], 16)); v = o[-1]; v.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X')); move(v, 0, -.515, Z + .055)
    o.append(box(steel, .008, .02, .045, 0, -.48, Z + .11, bevel=.002)); o.append(box(steel, .03, .014, .07, 0, .2, Z + .145, bevel=.003))
    for sx in (-1, 1):  # spade grips
        o.append(tube(steel, [(sx * .025, .27, Z + .09), (sx * .06, .33, Z + .09)], .011, 8))
        o.append(tube(wd, [(sx * .062, .33, Z + .045), (sx * .062, .335, Z + .14)], .016, 10, radii=[.014, .017]))
    o.append(box(br, .012, .03, .05, 0, .285, Z + .06, bevel=.004))
    # belt from the box up into the feed
    bx, by = .26, .02
    o.append(box(pm, .1, .3, .012, bx, by, 0, bevel=.003))
    for sx in (-1, 1): o.append(box(pm, .012, .3, .19, bx + sx * .05, by, 0, bevel=.003))
    for sy in (-1, 1): o.append(box(pm, .1, .012, .19, bx, by + sy * .15, 0, bevel=.003))
    o.append(box(pm, .112, .3, .012, bx + .115, by, .17, rot=Matrix.Rotation(.5, 3, 'Y'), bevel=.003))
    label(o, 'mg_box', [('250 CART.', .5, .5, .55)], .2, .07, bx, by - .157, .1, '#4b5236', '#e2d8b0')
    pts = [(bx - .02, .14), (bx, .26), (bx - .02, .42), (bx - .07, .55), (.13, Z + .06), (.05, Z + .075)]
    path = [Vector((x, by, z)) for x, z in pts]
    cum = [0]
    for a, b in zip(path, path[1:]): cum.append(cum[-1] + (b - a).length)
    d = .0
    while d < cum[-1]:
        k = max(i for i in range(len(cum) - 1) if cum[i] <= d); p = path[k].lerp(path[k + 1], (d - cum[k]) / (cum[k + 1] - cum[k]))
        o.append(P.lathe(br, [(0, 0), (.0062, 0), (.0062, .052), (.0042, .062), (.0042, .07), (0, .086)], 7, p.x, p.y - .045, p.z, axis='y')); d += .0175
    for dy in (-.02, .012): o.append(tube(web, [p + Vector((0, dy, -.007)) for p in path], .012, 4, flat=.25, smooth_path=2))
    # condensing can and hose
    o.append(P.lathe(pm, [(0, 0), (.085, 0), (.095, .012), (.095, .2), (.085, .215), (.04, .23), (.028, .25), (0, .25)], 24, -.34, -.22, 0))
    o.append(tube(ir, [(-.4, -.22, .2), (-.38, -.22, .29), (-.3, -.22, .29), (-.28, -.22, .2)], .007, 6, smooth_path=3))
    o.append(tube(mat('hose', '#1c1a16', rough=.7, noise_bump=.4), [(-.34, -.22, .25), (-.36, -.3, .34), (-.25, -.42, .24), (-.12, -.45, .45), (-.03, -.44, Z + .0)], .016, 8, smooth_path=4))
    return o


FIRE = dict(lumps=62, tongues=9, bars=16)


def glow_picture(kind):
    """'coal': black crust split by glowing cracks, the underside white-hot (v runs up the lump). 'flame': yellow root to red tip."""
    W, H = 256, 256; v, u = np.mgrid[0:H, 0:W].astype(float); u = (u + .5) / W; v = (v + .5) / H
    def ramp(t, stops):
        return np.stack([np.interp(t, [a for a, _ in stops], [hexrgb(c)[i] for _, c in stops]) for i in range(3)], -1)
    if kind == 'flame':
        t = v + .09 * np.sin(u * 4 * 2 * math.pi + v * 7)
        return np.clip(ramp(t, [(0, '#fff1b0'), (.25, '#ffc43a'), (.55, '#ff7a10'), (.82, '#d8340a'), (1, '#6e1505')]), 0, 1)
    rnd = np.random.default_rng(21); n = 8; pts = (np.stack(np.mgrid[0:n, 0:n], -1) + rnd.random((n, n, 2))) / n
    d = np.full((H, W, n * n), 9.0)
    for k, (py, px) in enumerate(pts.reshape(-1, 2)): d[..., k] = np.hypot((u - px + .5) % 1 - .5, v - py)
    d.sort(axis=-1); edge = d[..., 1] - d[..., 0]  # nought along the borders between cells: the cracks
    hot = np.clip(1.32 - v * 1.3, 0, 1)
    img = ramp(hot, [(0, '#1b1614'), (.3, '#241612'), (.52, '#7c1e06'), (.72, '#e2540a'), (1, '#ffd25a')])
    crack = np.clip(1 - edge / (.014 + .03 * hot), 0, 1)[..., None]; img += (ramp(hot, [(0, '#a5300a'), (.5, '#ff7a12'), (1, '#fff0a8')]) - img) * crack
    ash = (rnd.random((H // 4, W // 4)).repeat(4, 0).repeat(4, 1) > .8) & (v > .6); img[ash] = img[ash] * .5 + hexrgb('#8d857c') * .5
    return np.clip(img, 0, 1)


def fire_mat(kind):
    a = glow_picture(kind); H, W = a.shape[:2]; im = bpy.data.images.new('fire_' + kind, W, H); rgba = np.ones((H, W, 4), np.float32); rgba[..., :3] = a; im.pixels.foreach_set(rgba.ravel()); im.pack()
    m = bpy.data.materials.new('fire_' + kind); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'paint'; t = N.new('ShaderNodeTexImage'); t.image = im; L.new(uv.outputs[0], t.inputs[0]); L.new(t.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .75
    return m


def glow_uv(o, z0, z1, turn=0.0):
    """u round the part (offset by `turn` so no two lumps match), v from z0 to z1."""
    me = o.data; L = me.uv_layers.new(name='paint'); c = sum((v.co for v in me.vertices), Vector()) / len(me.vertices)
    for p in me.polygons:
        us = [(math.atan2(me.vertices[me.loops[i].vertex_index].co.y - c.y, me.vertices[me.loops[i].vertex_index].co.x - c.x) / 6.283) % 1 for i in p.loop_indices]
        if max(us) - min(us) > .5: us = [a if a > .5 else a + 1 for a in us]
        for i, a in zip(p.loop_indices, us): L.data[i].uv = (a * .5 + turn, min(.99, max(.01, (me.vertices[me.loops[i].vertex_index].co.z - z0) / (z1 - z0))))
    return o


def signal_brazier():
    """An iron fire basket on three legs: banded bars, a pan, a heap of burning coals with low flames, ash and cinders beneath."""
    ir = metal('iron', key='brazier_iron', color='#24211f', spots=.22, spot_color='#5a3018', spot_scale=30); o = []; rnd = random.Random(12)
    for k in range(3):
        a = k * 2.094 + .5; c, s = math.cos(a), math.sin(a)
        o.append(tube(ir, [(c * .34, s * .34, .012), (c * .24, s * .24, .3), (c * .19, s * .19, .55), (c * .22, s * .22, .72)], .022, 6, smooth_path=2))
        o.append(P.lathe(ir, [(0, 0), (.038, 0), (.033, .014), (0, .018)], 8, c * .345, s * .345, 0))
        o.append(P.lathe(ir, [(.024, -.014), (.03, -.008), (.03, .008), (.024, .014)], 8, c * .198, s * .198, .5))
    for z, r in ((.56, .19), (.72, .235), (.88, .275)): o.append(tube(ir, [(r * math.cos(t), r * math.sin(t), z) for t in (2 * math.pi * i / 24 for i in range(24))], .018 if z > .8 else .013, 5, closed=True))
    for i in range(FIRE['bars']):
        a = 2 * math.pi * i / FIRE['bars']; c, s = math.cos(a), math.sin(a)
        o.append(tube(ir, [(c * .185, s * .185, .555), (c * .235, s * .235, .72), (c * .275, s * .275, .88), (c * .3, s * .3, .95)], .0095, 4))
        o.append(P.lathe(ir, [(.009, 0), (.016, .012), (0, .05)], 5, c * .3, s * .3, .945))
    o.append(P.lathe(ir, [(0, .545), (.19, .55), (.2, .565), (0, .57)], 24))
    o.append(tube(ir, [(.2 * math.cos(t), .2 * math.sin(t), .3) for t in (2 * math.pi * i / 18 for i in range(18))], .01, 4, closed=True))
    coal = fire_mat('coal'); flame = fire_mat('flame')
    def lump(x, y, z, r, heat=1.0):
        q = P.lathe(coal, [(0, -r), (r * .82, -r * .45), (r, r * .2), (r * .55, r * .72), (0, r * .82)], 5, smooth=30)
        for v in q.data.vertices: v.co *= rnd.uniform(.72, 1.3)
        move(q, x, y, z, rx=rnd.uniform(-.7, .7), ry=rnd.uniform(-.7, .7), rz=rnd.uniform(0, 6))
        o.append(glow_uv(q, z - r / heat, z + r, rnd.random()))
    for i in range(FIRE['lumps']):  # packed in rings, so the heap fills the basket and shows between the bars
        t = (i + rnd.random()) / FIRE['lumps']; z = .6 + t ** .9 * .3; a = i * 2.39996
        rr = (.155 + .085 * t) * (1 if i % 3 else rnd.random() * .6); lump(rr * math.cos(a), rr * math.sin(a), z + (1 - rr / .25) * .03, rnd.uniform(.036, .05), rnd.uniform(.55, 1.0))
    for k in range(FIRE['tongues']):  # short tongues licking up from the middle of the heap
        a = k * 2.39996; rr = .02 + .13 * (k / FIRE['tongues']) ** .7; x, y = rr * math.cos(a), rr * math.sin(a); h = rnd.uniform(.11, .2) * (1.25 - rr * 2.2); z = .84; lean = rnd.uniform(-.03, .03); h = min(h, .974 - z)
        q = tube(flame, [(x, y, z), (x + lean * .3, y - lean * .2, z + h * .3), (x + lean, y + lean * .5, z + h * .65), (x - lean * .2, y + lean, z + h)], .03, 5, radii=[.03, .036, .019, .002], smooth_path=2)
        o.append(glow_uv(q, z, z + h, rnd.random()))
    ash = P.lathe(mat('ash', '#58524c', rough=.95, noise_bump=1.0, noise_scale=50, spots=.45, spot_color='#24211f', grime=0), [(.185, 0), (.13, .024), (.065, .048), (0, .06)], 18)
    for v in ash.data.vertices:
        k = 1 + .22 * math.sin(math.atan2(v.co.y, v.co.x) * 3 + 1) + .1 * math.sin(math.atan2(v.co.y, v.co.x) * 7); v.co.x *= k; v.co.y *= k
    o.append(ash)
    for x, y, r in ((.03, -.05, .03), (-.11, .06, .022), (.12, .1, .02), (.19, -.14, .018), (-.05, -.21, .022), (-.19, -.07, .016)):
        lump(x, y, .045 if math.hypot(x, y) < .15 else r * 1.3, r, .45)
    return o


ITEMS = {
    'field_cannon': dict(build=field_cannon, tris=8800, hero=True, density=1.0, label='Field gun', spots=[dict(verb='use', at=[-.45, 0, -1.2], face=0), dict(verb='hide', at=[0, 0, -.55], face=0)]),
    'ammo_crates': dict(build=ammo_crates, rays=True, tris=4900, density=1.1, label='Ammunition crates', spots=[dict(verb='hide', at=[0, 0, -.6], face=0), dict(verb='take', at=[0, 0, .95], face=180)]),
    'field_telephone': dict(build=field_telephone, tris=3600, density=1.8, label='Field telephone', solid=False),
    'machine_gun_post': dict(build=machine_gun_post, rays=True, tris=8800, hero=True, density=1.2, label='Machine gun', spots=[dict(verb='use', at=[0, 0, -.75], face=0)]),
    'signal_brazier': dict(build=signal_brazier, tris=4900, density=1.0, label='Brazier'),
}
