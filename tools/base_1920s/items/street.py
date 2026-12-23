"""The street: a cast iron lamp standard, the plaza fountain, a green pillar letter box, a two-faced post clock and a cable
drum. (Benches, awning, cafe table, planter and water cart are street_shop.)"""
import math, random
from parts import *


def cast(color='#1f2b27', key='street_iron'): return paint(color, over='#6a4a30', chips=.3, rough=.38, key=key, metal=.45)
def stone(): return mat('fountain_stone', '#b4a78d', rough=.75, spots=.22, spot_color='#7d715a', spot_scale=9, noise_bump=.4, noise_scale=55, grime=.85, grime_color='#3f3a2c', grime_dist=.1, blotch=.25)


def ring(m, r, z, rt, n=28, seg=8, x=0, y=0):
    return tube(m, [(x + r * math.cos(a), y + r * math.sin(a), z) for a in (i * 2 * math.pi / n for i in range(n))], rt, seg, closed=True)


def street_lamp_fine():
    """A 3.6 m cast iron standard: moulded foot, fluted shaft, ladder bar with scrolls, a four-pane lantern."""
    ir = cast(); br = metal('brass', wear=.35); o = []
    o.append(lathe(ir, [(0, 0), (.21, 0), (.215, .04), (.18, .07), (.17, .09)], 8, smooth=25))
    o.append(lathe(ir, [(.17, .09), (.15, .12), (.14, .45), (.165, .48), (.165, .52), (.12, .55), (.085, .66), (.11, .7), (.11, .73), (.07, .77), (.062, .9), (.085, .93), (.085, .96), (.058, 1.0), (.04, 2.55), (.062, 2.58), (.062, 2.62), (.042, 2.66), (.036, 2.86), (.07, 2.9), (.05, 2.93), (.09, 2.96), (.09, 2.985), (0, 2.985)], 20))
    for k in range(8):
        a = k * math.pi / 4 + math.pi / 8
        o.append(tube(ir, [(.059 * math.cos(a), .059 * math.sin(a), 1.02), (.042 * math.cos(a), .042 * math.sin(a), 2.52)], .011, 6))
        o.append(box(ir, .018, .07, .22, .148 * math.cos(a - math.pi / 8), .148 * math.sin(a - math.pi / 8), .18, bevel=.006, rot=Matrix.Rotation(a - math.pi / 8 + math.pi / 2, 3, 'Z')))
    for r, z in ((.172, .1), (.115, .715), (.088, .945)): o.append(ring(ir, r, z, .014, 24, 6))
    o.append(tube(ir, [(-.36, 0, 2.6), (.36, 0, 2.6)], .019, 10))
    for s in (-1, 1):
        o.append(lathe(br, [(0, -.03), (.022, -.018), (.03, 0), (.022, .022), (0, .032)], 12, s * .38, 0, 2.6))
        pts = [(s * .04, 0, 2.36), (s * .1, 0, 2.48), (s * .2, 0, 2.57), (s * .3, 0, 2.55), (s * .31, 0, 2.48), (s * .25, 0, 2.45), (s * .215, 0, 2.49), (s * .24, 0, 2.515)]
        o.append(tube(ir, pts, .011, 7, smooth_path=4))
    glass = mat('lamp_glass', '#f4e2b0', rough=.12, grime=.5, grime_color='#7a5c30', grime_dist=.04)
    zb, zt, wb, wt = 3.02, 3.37, .12, .19
    for k in range(4):
        p = extrude(glass, [(-wb + .008, zb), (wb - .008, zb), (wt - .008, zt), (-wt + .008, zt)], .005, 'y', 0, 0, 0)
        for v in p.data.vertices: v.co.y -= wb + (wt - wb) * (v.co.z - zb) / (zt - zb)
        move(p, rz=k * math.pi / 2); o.append(p)
    sq = lambda w, z: [(sx * w, sy * w, z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    B, T = sq(wb, zb), sq(wt, zt)
    for i in range(4):
        o.append(tube(ir, [B[i], T[i]], .013, 8)); o.append(tube(ir, [B[i], B[(i + 1) % 4]], .014, 8)); o.append(tube(ir, [T[i], T[(i + 1) % 4]], .015, 8))
        o.append(tube(ir, [(T[i][0], T[i][1], zt), (T[i][0] * 1.16, T[i][1] * 1.16, zt + .04), (T[i][0] * 1.12, T[i][1] * 1.12, zt + .08)], .008, 6, smooth_path=4))
    roof = lathe(ir, [(.3, 0), (.305, .012), (.2, .06), (.11, .12), (.085, .14)], 4, smooth=20); move(roof, rz=math.pi / 4); move(roof, 0, 0, zt + .005); o.append(roof)
    o.append(lathe(ir, [(.075, .135), (.075, .17), (.11, .175), (.07, .21), (.025, .23), (.04, .26), (.025, .29), (.008, .31), (.012, .34), (0, .38)], 16, 0, 0, zt))
    o.append(lathe(br, [(.03, 0), (.035, .03), (.015, .05), (.012, .09), (0, .09)], 12, 0, 0, 2.99))
    o.append(lathe(mat('lamp_flame', '#ffd27a', rough=.1, grime=0), [(.018, 0), (.035, .045), (.025, .09), (.008, .13), (0, .14)], 14, 0, 0, 3.08))
    return o


def fountain():
    """A three-tier plaza fountain: octagonal basin, two bowls on turned stems, a finial, standing and falling water."""
    st = stone(); o = []; R = 1.25
    water = mat('fountain_water', '#3f6a68', rough=.03, metal=.35, grime=0, blotch=0, noise_bump=.4, noise_scale=9)
    fall = mat('falling_water', '#b8d4d4', rough=.05, grime=0, blotch=0)
    o.append(lathe(st, [(0, 0), (R + .14, 0), (R + .14, .09), (R + .05, .12), (R, .15), (R, .46), (R + .07, .5), (R + .1, .53), (R + .1, .6), (R + .04, .62), (R - .12, .62), (R - .14, .58), (R - .15, .14), (0, .14)], 8, smooth=15))
    for k in range(8):
        a = k * math.pi / 4 + math.pi / 8; d = R * math.cos(math.pi / 8)
        h_ = [box(st, .7, .035, .24, 0, -d - .012, .19, bevel=.014), box(st, .56, .03, .13, 0, -d - .03, .245, bevel=.012)]
        h_.append(move(lathe(st, [(.055, 0), (.045, .02), (.02, .03), (0, .036)], 14), 0, -d - .045, .31, rx=math.pi / 2)); move(h_, rz=a + math.pi / 2); o += h_
        o.append(box(st, .12, .1, .47, (R + .01) * math.cos(a - math.pi / 8), (R + .01) * math.sin(a - math.pi / 8), .12, bevel=.016, rot=Matrix.Rotation(a - math.pi / 8 + math.pi / 2, 3, 'Z')))
    o.append(lathe(water, [(R - .16, 0), (0, .004)], 32, 0, 0, .5))
    o.append(lathe(st, [(.34, .14), (.34, .5), (.3, .55), (.2, .6), (.16, .72), (.21, .85), (.24, .95), (.17, 1.06), (.12, 1.12), (.15, 1.18), (.12, 1.22)], 20))
    for k in range(8): a = k * math.pi / 4; o.append(tube(st, [(r * math.cos(a), r * math.sin(a), z) for r, z in ((.2, .62), (.17, .73), (.22, .85), (.25, .94), (.18, 1.05))], .028, 6, smooth_path=3, radii=[.012, .024, .032, .03, .012]))

    def bowl(r, z, n):
        o.append(lathe(st, [(.12, z), (r * .45, z + .04), (r * .8, z + .11), (r * .97, z + .17), (r, z + .2), (r, z + .235), (r - .035, z + .248), (r - .07, z + .225), (r * .6, z + .15), (0, z + .13)], 32, smooth=45))
        for k in range(n):
            a = k * 2 * math.pi / n
            o.append(tube(st, [(q * math.cos(a), q * math.sin(a), h) for q, h in ((r * .4, z + .035), (r * .76, z + .1), (r * .95, z + .165))], .03, 6, radii=[.01, .03 * r / .7, .045 * r / .7], smooth_path=3))
        o.append(ring(st, r - .006, z + .216, .022, 36, 6))
        o.append(lathe(water, [(r - .055, 0), (0, .003)], 28, 0, 0, z + .212))
    bowl(.74, 1.18, 16)
    o.append(lathe(st, [(.11, 1.31), (.14, 1.42), (.085, 1.5), (.07, 1.72), (.11, 1.82), (.08, 1.9)], 16))
    bowl(.42, 1.86, 10)
    o.append(lathe(st, [(.07, 1.99), (.09, 2.08), (.045, 2.14), (.055, 2.2), (.1, 2.27), (.11, 2.33), (.07, 2.4), (.025, 2.44), (.04, 2.49), (0, 2.56)], 16))
    for n, r0, z0, z1, ph in ((8, .73, 1.39, .5, .2), (6, .41, 2.07, 1.4, .5)):
        for k in range(n):
            a = k * 2 * math.pi / n + ph; c, s = math.cos(a), math.sin(a)
            pts = [((r0 + .14 * t) * c, (r0 + .14 * t) * s, z0 + .03 - (z0 - z1) * t * t) for t in (i / 7 for i in range(8))]
            o.append(tube(fall, pts, .012, 5, radii=[.016, .014, .012, .011, .01, .011, .014, .02]))
            e = pts[-1]; o.append(ring(fall, .05, z1 + .006, .008, 12, 4, e[0], e[1]))
    return o


GLYPHS = {
    'C': [[(1, .82), (.7, 1), (.3, 1), (0, .75), (0, .25), (.3, 0), (.7, 0), (1, .18)]],
    'O': [[(.3, 0), (.7, 0), (1, .25), (1, .75), (.7, 1), (.3, 1), (0, .75), (0, .25), (.3, 0)]],
    'R': [[(0, 0), (0, 1), (.75, 1), (1, .85), (1, .63), (.75, .48), (0, .48)], [(.55, .48), (1, 0)]],
    'E': [[(1, 1), (0, 1), (0, 0), (1, 0)], [(0, .5), (.75, .5)]],
    'S': [[(1, .85), (.7, 1), (.3, 1), (0, .8), (.2, .58), (.8, .42), (1, .2), (.7, 0), (.3, 0), (0, .15)]],
}


def letter_box():
    """A dark green pillar box: moulded foot, the door with its frame, lock and CORREOS plate in raised letters, the
    posting slot under a hood, a domed cap."""
    red = cast('#1d4a33', key='pillar_green'); blk = cast('#17181a', key='pillar_black'); br = metal('brass', wear=.35); o = []; R = .23
    o.append(lathe(blk, [(0, 0), (R + .06, 0), (R + .065, .05), (R + .03, .08), (R + .03, .16), (R, .19)], 32))
    o.append(lathe(red, [(R, .18), (R, 1.2), (R + .02, 1.22), (R + .02, 1.25), (R, 1.27), (R, 1.36), (R + .05, 1.39), (R + .055, 1.43), (R + .02, 1.45), (R - .04, 1.52), (R - .12, 1.56), (.045, 1.58), (.04, 1.6), (.06, 1.62), (.03, 1.66), (0, 1.68)], 32))
    for k in range(32): a = k * math.pi / 16; o.append(lathe(red, [(0, -.011), (.011, 0), (0, .011)], 6, (R + .045) * math.cos(a), (R + .045) * math.sin(a), 1.405))

    def wrap(m, w, h, z, lift, t=.012):
        rr = R + lift
        o.append(grid(m, 1, 1, 10, 2, lambda u, v: (rr * math.sin((u - .5) * w / R), -rr * math.cos((u - .5) * w / R), z + (v - .5) * h), thick=t))
    wrap(red, .3, .6, .62, .014)
    for z, h in ((.31, .028), (.93, .028)): wrap(red, .34, h, z, .024)
    for s in (-1, 1): a = s * .165 / R; o.append(tube(red, [((R + .02) * math.sin(a), -(R + .02) * math.cos(a), .3), ((R + .02) * math.sin(a), -(R + .02) * math.cos(a), .94)], .011, 8))
    wrap(mat('slot', '#0a0808', rough=.8), .2, .028, 1.1, .006, .004)
    wrap(red, .28, .03, 1.135, .032, .03); wrap(br, .24, .012, 1.077, .016)
    wrap(br, .3, .105, .78, .03, .004); wrap(mat('enamel_cream', '#e9e1c6', rough=.3, grime=.25), .278, .083, .78, .036, .003)
    black = mat('letter_black', '#12100e', rough=.35, grime=0); w, h, pitch, rr = .025, .052, .0375, R + .0385
    for n, ch in enumerate('CORREOS'):
        for line in GLYPHS[ch]:
            for (u0, v0), (u1, v1) in zip(line, line[1:]):
                dx, dz = (u1 - u0) * w, (v1 - v0) * h; L_ = math.hypot(dx, dz) + .0062
                q = box(black, L_, .005, .0064, 0, 0, -.0032)
                q.data.transform(Matrix.Rotation(-math.atan2(dz, dx), 4, 'Y'))
                x = (n - 3) * pitch + ((u0 + u1) / 2 - .5) * w; a = x / rr
                move(q, rr * math.sin(a), -rr * math.cos(a), .78 + ((v0 + v1) / 2 - .5) * h, rz=a); o.append(q)
    o.append(move(lathe(br, [(.026, 0), (.022, .012), (.01, .016), (0, .016)], 16), .08, -R - .022, .55, rx=math.pi / 2))
    for z in (.4, .9): o.append(rod(blk, .012, .08, -.135, -R - .012, z - .04))
    return o


def street_clock():
    """A two-faced clock on a cast post: drum, bezels, Roman-stroke dials, hands, a finial."""
    ir = cast(); br = metal('brass', wear=.35); o = []; zc, R = 2.72, .3
    o.append(lathe(ir, [(0, 0), (.19, 0), (.2, .05), (.15, .09), (.13, .5), (.16, .54), (.11, .6), (.075, .7), (.095, .74), (.06, .8), (.042, 2.2), (.065, 2.24), (.045, 2.28), (.04, 2.34), (.09, 2.39), (0, 2.4)], 20))
    for k in range(8): a = k * math.pi / 4; o.append(tube(ir, [(.058 * math.cos(a), .058 * math.sin(a), .84), (.044 * math.cos(a), .044 * math.sin(a), 2.18)], .01, 6))
    for s in (-1, 1): o.append(tube(ir, [(s * .04, 0, 2.05), (s * .16, 0, 2.2), (s * .24, 0, 2.38), (s * .2, 0, 2.45), (s * .13, 0, 2.41), (s * .15, 0, 2.37)], .014, 7, smooth_path=4))
    o.append(move(lathe(ir, [(0, -.09), (R - .03, -.09), (R, -.075), (R + .015, -.04), (R + .015, .04), (R, .075), (R - .03, .09), (0, .09)], 44), 0, 0, zc, rx=math.pi / 2))
    face = mat('clock_face', '#e9e1c8', rough=.25, grime=.45, grime_dist=.03); ink = mat('clock_ink', '#14110e', rough=.4, grime=0)
    for s in (-1, 1):  # the front dial, and the same turned half round for the back
        h_ = [lathe(face, [(0, 0), (R - .045, 0), (R - .045, .008), (0, .008)], 44, axis='y')]
        move(h_, 0, -.1, zc)
        h_.append(tube(br, [((R - .022) * math.cos(a), -.104, zc + (R - .022) * math.sin(a)) for a in (i * math.pi / 24 for i in range(48))], .024, 8, closed=True))
        for k in range(12):
            a = k * math.pi / 6; n = (2, 1, 2, 3, 2, 1, 3, 2, 1, 3, 2, 1)[k]
            for j in range(n):
                t = box(ink, .007, .002, .042, (j - (n - 1) / 2) * .012, -.102, .165); t.data.transform(Matrix.Rotation(a, 4, 'Y')); move(t, 0, 0, zc); h_.append(t)
        for a, L_, w, y in ((-math.pi / 3.3, .13, .022, -.108), (math.pi / 3, .2, .013, -.112)):
            p = extrude(ink, [(-w / 2, -.04), (w / 2, -.04), (w * .9, L_ * .7), (0, L_), (-w * .9, L_ * .7)], .003, 'y', 0, 0, 0); p.data.transform(Matrix.Rotation(a, 4, 'Y')); move(p, 0, y, zc); h_.append(p)
        h_.append(move(lathe(br, [(.018, 0), (.012, .01), (0, .013)], 14), 0, -.114, zc, rx=math.pi / 2))
        if s > 0: move(h_, rz=math.pi)
        o += h_
    o.append(lathe(ir, [(.05, 0), (.03, .03), (.07, .05), (.075, .07), (.03, .11), (.012, .13), (.028, .16), (.012, .19), (0, .23)], 16, 0, 0, zc + R))
    o.append(lathe(ir, [(.05, 0), (.07, .03), (.05, .06)], 16, 0, 0, zc - R - .04))
    return o


def cable_reel():
    """A wooden cable drum on its rims: two boarded flanges with iron bolts, a wound black cable and its loose end."""
    m = wood('raw', color='#8b6a44', key='reel_wood'); ir = metal('iron'); o = []; R, W = .52, .5
    for s in (-1, 1):
        x = s * W / 2
        for k in range(6):
            y0 = -R + k * R / 3 + (.002 if k else 0); y1 = -R + (k + 1) * R / 3 - .004
            ya, yb = max(-R * .995, y0), min(R * .995, y1)
            top = [(ya + (yb - ya) * i / 4, math.sqrt(R * R - (ya + (yb - ya) * i / 4) ** 2)) for i in range(5)]
            o.append(extrude(m, [(y, -h) for y, h in top] + [(y, h) for y, h in reversed(top)], .055, 'x', x, 0, R, bevel=.006, grain='z'))
        o.append(box(m, .03, R * 1.6, .11, x + s * .042, 0, R - .055, bevel=.006, grain='y'))
        hub = lathe(ir, [(0, 0), (.11, 0), (.105, .016), (.05, .02), (.045, .05), (0, .052)], 24, axis='x')
        if s < 0: hub.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))
        move(hub, x + s * .057, 0, R); o.append(hub)
        for k in range(8):
            a = k * math.pi / 4 + .39
            o.append(lathe(ir, [(0, -.012), (.022, -.006), (.022, .006), (0, .012)], 8, x + s * .032, .34 * math.cos(a), R + .34 * math.sin(a), axis='x'))
    o.append(lathe(m, [(.17, 0), (.17, W)], 24, -W / 2, 0, R, axis='x'))
    rubber = mat('cable', '#141312', rough=.42, grime=.4)
    for rr, n, off in ((.195, 11, 0), (.234, 10, .02)):
        for i in range(n):
            x = -W / 2 + .05 + off + i * .04
            o.append(tube(rubber, [(x + .002 * math.sin(3 * a), rr * math.cos(a), R + rr * math.sin(a)) for a in (k * math.pi / 10 for k in range(20))], .0195, 6, closed=True))
    o.append(tube(rubber, [(.12, 0, R + .25), (.14, -.2, R + .12), (.16, -.33, R - .2), (.17, -.45, .05), (.1, -.62, .022), (-.14, -.66, .022), (-.3, -.55, .022), (-.2, -.45, .022)], .019, 8, smooth_path=6))
    return o


ITEMS = {
    'street_lamp_fine': dict(build=street_lamp_fine, label='Cast iron street lamp', tris=4200, density=1.0),
    'fountain': dict(build=fountain, label='Plaza fountain', hero=True, tris=7600, density=.9),
    'letter_box': dict(build=letter_box, label='Pillar letter box', tris=4600, density=1.1, spots=[dict(verb='use', at=[0, 0, .6], face=180)]),
    'street_clock': dict(build=street_clock, label='Post clock', tris=3600, density=1.0),
    'cable_reel': dict(build=cable_reel, label='Cable drum', tris=3200, density=1.0, spots=[dict(verb='hide', at=[0, 0, -.8], face=0)]),
}
