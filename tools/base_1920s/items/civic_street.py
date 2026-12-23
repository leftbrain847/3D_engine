"""The town's places of business, part two: a cigar maker's bench, a shoeshine stand, a stone fountain and a poster
column. Every poster is invented and carries no readable words."""
import math, random
from mathutils import Vector
from parts import *


def oak(): return wood('oak', color='#6e4524', key='shop_oak')
def top(): return wood('oak', color='#86582f', key='shop_top', wear=.9, rough=.34)
def walnut(): return wood('walnut', color='#4e2c19', key='shop_walnut')
def field(): return wood('walnut', color='#6a3a22', key='shop_field')
def brass(): return metal('brass', key='shop_brass')
def cast(): return metal('cast', key='shop_cast', wear=.75)
def steel(): return metal('steel', key='shop_steel', wear=.6)
def marble(): return mat('marble', '#d5cfc2', rough=.16, spots=.22, spot_color='#8d8a86', spot_scale=6, wear=.3, wear_color='#eae6da', grime=.5, grime_color='#5a5042', bevel=.006)
def stone(): return mat('fountain_stone', '#a99f8c', rough=.86, noise_bump=.6, noise_scale=80, spots=.08, spot_color='#7a7258', spot_scale=14, bevel=.01, wear=.45, wear_color='#cfc7b4', grime=.85, grime_color='#343a24', grime_dist=.14)
def white(): return paint('#d7d2c2', over='#2b2724', chips=.45, rough=.18, key='barber_enamel', noise_bump=0, grime=.7, grime_color='#4a3a24')


def raised(o, w, h, x, z, y):
    m = walnut(); t = .045
    for dz in (z, z + h - t): o.append(box(m, w, .02, t, x, y - .01, dz, bevel=.007, grain='x'))
    for dx in (x - w / 2 + t / 2, x + w / 2 - t / 2): o.append(box(m, t, .02, h - 2 * t, dx, y - .01, z + t, bevel=.007, grain='z'))
    o.append(box(field(), w - 2 * t - .045, .016, h - 2 * t - .045, x, y - .006, z + t + .022, bevel=.008, grain='z'))


def cigar_bench():
    """A cigar maker's low-sided bench: leaf spread and stacked, a cutting board and curved knife, a wooden mould, tied bundles."""
    w, p = oak(), top(); o = []; W, D, H = 1.15, .66, .76; rnd = random.Random(21)
    o.append(box(p, W, D, .045, 0, 0, H - .045, bevel=.01, grain='x'))
    o.append(box(w, W, .025, .1, 0, D / 2 - .012, H, bevel=.006))
    for s in (-1, 1): o.append(extrude(w, [(-D / 2, 0), (D / 2, 0), (D / 2, .1), (D / 2 - .2, .1), (-D / 2, .025)], .025, 'x', s * (W / 2 - .012), 0, H, bevel=.005))
    for x in (-W / 2 + .06, W / 2 - .06):
        for y in (-D / 2 + .06, D / 2 - .06): o.append(box(w, .055, .055, H - .045, x, y, 0, bevel=.01, grain='z', taper=(1.15, 1.15)))
        o.append(box(w, .03, D - .17, .05, x, 0, .2, bevel=.006))
    o.append(box(w, W - .17, .03, .05, 0, D / 2 - .06, .2, bevel=.006)); o.append(box(w, W - .17, .022, .08, 0, D / 2 - .06, H - .13, bevel=.004))
    leaves = [mat('tobacco' + c, c, rough=.62, spots=.35, spot_color='#3a2010', spot_scale=22, noise_bump=.35, noise_scale=45, grime=.45) for c in ('#7a4a1e', '#8e5f26', '#5e3514')]

    def leaf(x, y, z, a, L, k):
        def f(u, v):
            t = v - .5; half = L * .26 * math.sin(math.pi * min(.98, max(.02, v))) ** .8 * (1 - .25 * v)
            s = (u - .5) * 2
            return (s * half, t * L, .006 * s * s + .0022 * math.sin(v * 19 + u * 7) - .002 * (abs(s) < .1))
        q = grid(leaves[k], 1, 1, 5, 8, f, thick=.0012); move(q, x, y, z, rz=a); o.append(q)
        o.append(tube(leaves[2], [(x + math.sin(a) * L * .55, y - math.cos(a) * L * .55, z + .002), (x - math.sin(a) * L * .38, y + math.cos(a) * L * .38, z + .002)], .0022, 4, radii=[.0035, .0008]))
    for i in range(9): leaf(-.34 + rnd.uniform(-.07, .07), .04 + rnd.uniform(-.06, .06), H + .002 + i * .0042, rnd.uniform(-.9, .9), rnd.uniform(.3, .4), i % 3)
    o.append(box(wood('pine', key='cut_board', wear=.9), .36, .27, .025, .03, -.09, H, bevel=.006, grain='x')); leaf(.0, -.09, H + .027, 1.35, .3, 1)
    o.append(extrude(steel(), [(-.07, 0), (-.05, -.024), (0, -.036), (.05, -.024), (.07, 0)], .0022, 'z', .1, -.16, H + .03)); o.append(rod(walnut(), .011, .09, .055, -.152, H + .032, axis='x', seg=8))
    roll = mat('wrapper', '#6b3c18', rough=.55, spots=.25, spot_color='#3c2210', noise_bump=.3, noise_scale=60)
    cigar = [(0, 0), (.0075, .002), (.0095, .012), (.0095, .105), (.0075, .122), (0, .132)]
    for i in range(3): o.append(lathe(roll, cigar, 9, -.02 + i * .012, -.05 + i * .025, H + .035, axis='x'))
    o.append(box(w, .34, .13, .035, .33, .17, H, bevel=.006, grain='x'))
    for i in range(10):
        x = .18 + i * .033; o.append(box(walnut(), .022, .11, .004, x, .17, H + .033))
        if i % 4 != 3: o.append(lathe(roll, cigar, 8, x, .105, H + .044, axis='y'))
    for bx, by in ((.42, -.06), (.3, -.2)):
        for j, (dx, dz) in enumerate(((-.019, 0), (0, 0), (.019, 0), (-.0095, .0165), (.0095, .0165))): o.append(lathe(roll, cigar, 8, bx + dx, by - .066, H + .0096 + dz, axis='y'))
        o.append(box(cloth('cotton', '#a8321f', key='cigar_band'), .062, .02, .033, bx, by, H - .001, bevel=.008))
    return o


def shoeshine():
    """A shoeshine stand: a chair on a raised box, two brass foot lasts, a low stool, brushes, tins and bottles."""
    w, p, br = oak(), top(), brass(); o = []; rnd = random.Random(9)
    o.append(box(walnut(), .8, .9, .06, 0, .05, 0, bevel=.012)); o.append(box(w, .72, .56, .34, 0, .2, .06, bevel=.008, grain='z'))
    raised(o, .62, .26, 0, .09, -.08); o.append(box(p, .78, .62, .04, 0, .2, .4, bevel=.012, grain='x'))
    for x in (-.28, .28):
        o.append(box(w, .055, .055, .45, x, .02, .44, bevel=.012, grain='z')); o.append(box(w, .055, .055, 1.0, x, .42, .44, bevel=.012, grain='z'))
        o.append(box(p, .07, .5, .04, x, .21, .89, bevel=.016)); o.append(lathe(br, [(0, 0), (.03, 0), (.038, .02), (.02, .045), (0, .055)], 10, x, .42, 1.44))
    o.append(box(p, .5, .42, .04, 0, .22, .64, bevel=.012, grain='x')); o.append(cushion(leather('#3b1d12', key='shine_seat'), .46, .38, .055, 0, .22, .68, puff=.45, n=5))
    for z, h in ((.95, .12), (1.15, .2)): o.append(box(w, .5, .03, h, 0, .43, z, bevel=.01, grain='x'))
    for x in (-.15, .15):
        o.append(box(br, .07, .07, .16, x, -.2, .06, bevel=.01, taper=(.6, .6)))
        o.append(extrude(br, [(-.11, 0), (-.085, -.014), (.02, -.012), (.085, -.02), (.11, 0), (.085, .022), (.02, .016), (-.085, .018)], .018, 'z', 0, 0, .23, bevel=.004)); move(o[-1], rz=math.pi / 2); move(o[-1], x, -.22, 0)
    q = [box(p, .26, .2, .035, 0, 0, .22, bevel=.012)] + [box(w, .03, .16, .22, x, 0, 0, bevel=.006, grain='z') for x in (-.1, .1)] + [box(w, .2, .02, .04, 0, 0, .09)]
    move(q, -.52, -.34, 0); o.extend(q)
    o.append(box(w, .26, .18, .1, .45, -.3, 0, bevel=.008)); o.append(tube(br, [(.34, -.3, .1), (.34, -.3, .2), (.56, -.3, .2), (.56, -.3, .1)], .008, 6))
    hair = mat('bristle_dark', '#241a12', rough=.95, noise_bump=.9, noise_scale=300)
    for x, y, z, a in ((.4, -.27, .1, .3), (.52, -.33, .1, -.5), (-.5, -.34, .255, 1.2)):
        q = [box(p, .15, .055, .022, 0, 0, .024, bevel=.01, seg=2), box(hair, .135, .045, .024, 0, 0, 0, bevel=.004)]; move(q, rz=a); move(q, x, y, z); o.extend(q)
    for i, col in enumerate(('#1d1b19', '#5a2a14', '#8a6a3a')):
        x, y = .27 + i * .075, -.14; t = paint(col, over='#8f8f8c', chips=.5, rough=.3, key='tin' + col)
        o.append(rod(t, .033, .024, x, -.34 - .0, .1 + .0, seg=16)) if i == 0 else o.append(rod(t, .033, .024, x, y, .06, seg=16))
    for x in (.62, .68): o.append(lathe(mat('dye', '#2a1a10', rough=.08, grime=.3), [(0, 0), (.027, 0), (.029, .09), (.012, .11), (.011, .135), (0, .136)], 12, x - .24, -.36, .1))
    o.append(tube(cloth('cotton', '#9a3a28', key='shine_rag'), [(-.28, -.0, .93), (-.33, .02, .9), (-.335, .03, .76), (-.33, .05, .66)], .035, 8, smooth_path=4, flat=.18))
    return o


def fountain():
    """An eight-sided stone basin, a stem carrying an upper bowl and a finial, water standing and running over."""
    s = stone(); o = []; water = mat('pool', '#4d776c', rough=.1, grime=0, noise_bump=.5, noise_scale=14, rough_var=0)
    o.append(lathe(s, [(0, 0), (1.12, 0), (1.12, .1), (1.04, .13), (1.0, .16), (.98, .42), (1.05, .46), (1.07, .52), (1.04, .56), (.9, .56), (.87, .52), (.86, .2), (0, .18)], 8, smooth=25))
    o.append(lathe(water, [(.87, 0), (.6, 0), (.3, 0), (0, 0)], 32, 0, 0, .44))
    o.append(lathe(s, [(.24, .18), (.26, .3), (.16, .38), (.13, .62), (.15, .86), (.22, .94), (.16, 1.0), (0, 1.0)], 18))
    o.append(lathe(s, [(.1, .98), (.3, 1.04), (.46, 1.14), (.5, 1.19), (.49, 1.23), (.44, 1.23), (.4, 1.19), (.24, 1.14), (.08, 1.12), (0, 1.12)], 24, smooth=30))
    o.append(lathe(water, [(.42, 0), (.2, 0), (0, 0)], 24, 0, 0, 1.19))
    o.append(lathe(s, [(.09, 1.1), (.07, 1.3), (.11, 1.36), (.06, 1.42), (.09, 1.5), (.1, 1.56), (.06, 1.63), (.02, 1.66), (0, 1.72)], 16))
    fall = mat('falling_water', '#b9d2d0', rough=.05, grime=0, rough_var=0, noise_bump=.6, noise_scale=40)
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4; c, sn = math.cos(a), math.sin(a)
        o.append(tube(fall, [(.49 * c, .49 * sn, 1.215), (.56 * c, .56 * sn, 1.12), (.6 * c, .6 * sn, .82), (.62 * c, .62 * sn, .44)], .012, 6, smooth_path=4, radii=[.016, .012, .008, .011], flat=.5))
        o.append(lathe(s, [(0, -.03), (.055, -.015), (.065, .01), (.04, .035), (0, .045)], 10, .985 * math.cos(i * math.pi / 2 + math.pi / 8), .985 * math.sin(i * math.pi / 2 + math.pi / 8), .31, axis='z'))
    return o


def poster_column():
    """A street column under a domed cap, pasted round with invented posters: suns, hills, a bull, a ship, stripes and
    rows of marks that spell nothing."""
    o = []; R, z0, z1 = .46, .26, 2.3; green = paint('#2e473a', over='#4a3524', chips=.6, rough=.42, key='column_paint')
    o.append(lathe(stone(), [(0, 0), (.56, 0), (.56, .12), (.51, .16), (.5, .24), (R, .26), (0, .26)], 32))
    o.append(lathe(mat('paste', '#b9ab8a', rough=.85, spots=.4, spot_color='#7d6d4e', grime=.7), [(R, z0), (R, z1)], 32))
    o.append(lathe(green, [(R, z1), (.5, z1 + .03), (.5, z1 + .1), (.56, z1 + .13), (.57, z1 + .17), (.52, z1 + .19), (.44, z1 + .3), (.28, z1 + .42), (.09, z1 + .48), (.06, z1 + .52), (.09, z1 + .57), (.05, z1 + .63), (0, z1 + .72)], 32))
    for i in range(32): a = i * math.pi / 16; o.append(box(green, .03, .025, .06, .53 * math.cos(a), .53 * math.sin(a), z1 + .045, rot=Matrix.Rotation(a + math.pi / 2, 3, 'Z')))
    def ink(c): return mat('post' + c, c, rough=.72, spots=.1, spot_color='#8a7650', grime=.25)
    rnd = random.Random(31)

    def patch(a0, a1, z, h, col, lift, shape=None, n=8):
        def f(u, v):
            a = a0 + (a1 - a0) * u; zz = z + h * v
            if shape: a, zz = shape(u, v)
            return ((R + lift) * math.sin(a), -(R + lift) * math.cos(a), zz)
        o.append(grid(ink(col), 1, 1, n, 2, f))

    def disc(ac, zc, r, col, lift):
        patch(0, 1, 0, 0, col, lift, lambda u, v: (ac + r / R * math.cos(math.pi * (1 - u)), zc + r * math.sin(math.pi * u) * (v * 2 - 1)), 10)
    papers = ('#d9c99c', '#c98a3a', '#2f5a66', '#d6d0bd', '#8e2f26', '#3d5a3a')
    slots = [(k * math.pi / 3 + .04, k) for k in range(6)]
    for a0, k in slots:
        for tier, (z, h) in enumerate(((.42, .82), (1.34, .84))):
            j = (k + tier * 2) % 6; kind = (k + tier) % 3; a1 = a0 + .97; ac = (a0 + a1) / 2; z += rnd.uniform(-.03, .03); bg = papers[j]; fg = '#26211c' if j in (0, 3) else '#e6d9b0'
            patch(a0, a1, z, h, bg, .004 + .0006 * tier)
            if kind == 0:  # a sun over hills
                disc(ac, z + h * .5, .13, '#a8371f', .0065)
                patch(a0 + .03, a1 - .03, z + .16, .2, '#3d5a3a', .008, lambda u, v: (a0 + .03 + .91 * u, z + .14 + v * (.12 + .1 * math.sin(u * 3.2) ** 2 + .04 * math.sin(u * 11))), 16)
            elif kind == 1:  # stripes and a diamond
                for s in range(3): patch(a0 + .05 + s * .1, a0 + .11 + s * .1, z + .22, .34, '#e6d9b0' if j != 0 else '#8e2f26', .0065, n=2)
                patch(0, 1, 0, 0, '#26211c', .008, lambda u, v: (ac + .18 + (u - .5) * .34 * (1 - abs(v * 2 - 1)), z + .24 + v * .3), 6)
            else:  # a ship on a sea
                patch(0, 1, 0, 0, '#26211c', .0065, lambda u, v: (ac + (u - .5) * (.42 + .22 * v), z + .24 + .09 * v), 8)
                for m, sh in ((-.1, .24), (.09, .3)): patch(0, 1, 0, 0, '#e6d9b0', .008, lambda u, v, m=m, sh=sh: (ac + m + (u - .5) * .24 * (1 - v), z + .35 + v * sh), 6)
                disc(ac + .27, z + .58, .05, '#c98a3a', .0065)
            # headline blocks and small rows: marks only
            x = a0 + .1
            while x < a1 - .14: l = rnd.uniform(.045, .1); patch(x, x + l, z + h - .14, .085, fg, .0085, n=1); x += l + .035
            for row in range(2):
                x = a0 + .12
                while x < a1 - .16: l = rnd.uniform(.03, .11); patch(x, x + l, z + .05 + row * .045, .018, fg, .0085, n=1); x += l + .03
    return o


ITEMS = {
    'cigar_bench': dict(build=cigar_bench, tris=4999, lod1=550, density=1.0, label="Cigar maker's bench", spots=[dict(verb='sit', at=[0, .46, .55], face=180)]),
    'shoeshine_stand': dict(build=shoeshine, tris=4999, lod1=500, density=1.0, label='Shoeshine stand', spots=[dict(verb='sit', at=[0, .72, -.2], face=0), dict(verb='kneel', at=[0, 0, .6], face=180)]),
    'stone_fountain': dict(build=fountain, tris=3000, lod1=500, density=.7, label='Stone fountain', spots=[dict(verb='sit', at=[0, .56, .98], face=0)]),
    'poster_column': dict(build=poster_column, tris=4999, lod1=600, density=.85, label='Poster column', spots=[dict(verb='read', at=[0, 0, .95], face=180)]),
}
