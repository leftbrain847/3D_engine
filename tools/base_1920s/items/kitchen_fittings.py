"""The kitchen's fittings: butcher's block, enamel sink, hanging pan rack and wine rack."""
import math, random
from mathutils import Vector, noise
from parts import *

PI = math.pi


def front(m, prof, x, y, z, seg=20):
    """Turned work pointing out of the front (-y)."""
    o = lathe(m, prof, seg); move(o, rx=PI / 2); return move(o, x, y, z)


def screw(m, x, y, z, r=.0045):
    return front(m, [(r, 0), (r * .8, r * .5), (0, r * .65)], x, y, z, 6)


def knob(m, x, y, z, r=.022):
    return front(m, [(r * .55, 0), (r * .6, .004), (r * .32, .009), (r * .3, .016), (r * .9, .022), (r, .028), (r * .75, .035), (0, .038)], x, y, z, 16)


def arch(w, h, rise=None, n=12):
    rise = w / 2 if rise is None else rise
    return [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * math.cos(PI * i / n), h - rise + rise * math.sin(PI * i / n)) for i in range(n + 1)]


def butcher_block():
    W, D = .72, .6; o = []; top, H = .66, .88; rnd = random.Random(7)
    woods = [wood('raw', key=f'end{i}', color=c, rough=.7, tex='oak_veneer_01', scale=4, wear=.5, grime=.65) for i, c in enumerate(('#b98a55', '#a5743f', '#c59a63', '#946535'))]
    dk = wood('oak', key='bb_leg', color='#7d5229')
    nx, ny = 10, 8; cw, cd = W / nx, D / ny
    for i in range(nx):
        for j in range(ny):
            x, y = -W / 2 + cw * (i + .5), -D / 2 + cd * (j + .5)
            hollow = .012 * math.exp(-((x / .2) ** 2 + (y / .18) ** 2))  # years of chopping
            o.append(box(woods[(i * 3 + j * 5 + rnd.randrange(2)) % 4], cw, cd, H - top - .005 - hollow + rnd.uniform(-.0012, .0012), x, y, top, grain='xy'[(i + j) % 2]))
    o.append(box(woods[1], W - .01, D - .01, H - top - .03, 0, 0, top + .002, bevel=.004))
    for sx in (-1, 1): o.append(box(woods[3], .014, D + .012, H - top - .006, sx * (W / 2 + .004), 0, top, bevel=.006, grain='y'))
    for sy in (-1, 1): o.append(box(woods[3], W + .024, .014, H - top - .006, 0, sy * (D / 2 + .004), top, bevel=.006, grain='x'))
    iron = metal('iron')
    for sy in (-1, 1):
        o.append(box(iron, W + .034, .006, .03, 0, sy * (D / 2 + .013), top + .05, bevel=.002))
        for i in range(5): o.append(front(iron, [(.008, 0), (.006, .004), (0, .005)], -.28 + i * .14, -(D / 2 + .016), top + .065, 8)) if sy < 0 else None
    for sx in (-1, 1): o.append(box(iron, .006, D + .03, .03, sx * (W / 2 + .013), 0, top + .05, bevel=.002))
    prof = [(0, 0), (.032, 0), (.042, .018), (.034, .045), (.026, .065), (.038, .09), (.046, .14), (.038, .24), (.03, .34), (.044, .38), (.03, .4), (.05, .44), (.052, .47), (0, .47)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (W / 2 - .07), sy * (D / 2 - .07)
            o.append(lathe(dk, prof, 28, x, y, 0)); o.append(box(dk, .1, .1, .2, x, y, .46, bevel=.006, grain='z'))
    for sx in (-1, 1): o.append(box(dk, .035, D - .2, .05, sx * (W / 2 - .07), 0, .12, bevel=.008, grain='y')); o.append(box(dk, .025, D - .2, .09, sx * (W / 2 - .07), 0, .55, bevel=.004, grain='y'))
    for sy in (-1, 1): o.append(box(dk, W - .22, .025, .09, 0, sy * (D / 2 - .07), .55, bevel=.004, grain='x'))
    o.append(box(dk, W - .19, .2, .025, 0, 0, .14, bevel=.008, grain='x'))
    # the cleaver, its corner sunk in the top
    st = metal('steel', key='cleaver', color='#9a9a97', rough=.3); hd = wood('dark', key='cleaver_h')
    c = [extrude(st, [(-.1, 0), (.085, -.012), (.095, .012), (.092, .1), (.07, .112), (-.09, .105), (-.1, .09)], .008, 'y', bevel=.002),
         extrude(st, [(-.1, .07), (-.13, .075), (-.13, .095), (-.1, .098)], .007, 'y'),
         tube(hd, [(-.125, 0, .085), (-.17, 0, .086), (-.23, 0, .082), (-.255, 0, .078)], .017, 10, smooth_path=3, radii=[.016, .018, .02, .017], flat=1.25)]
    c.append(rod(st, .019, .012, -.13, 0, .085, axis='x'))
    for x in (-.165, -.215): c.append(front(metal('brass'), [(.006, 0), (.004, .003), (0, .004)], x, -.0215, .084, 8))
    c.append(box(metal('steel', key='edge', color='#cfcdc6', rough=.18), .17, .0095, .008, -.008, 0, -.002, bevel=.002))
    move(c, ry=.32); move(c, .04, -.02, H - .05, rz=-.5); o += c
    return o


def enamel_sink():
    white = mat('enamel', '#e8e5d8', rough=.14, wear=.55, wear_color='#2a2826', wear_rough=.5, grime=.55, grime_color='#4a3a22', spots=.05, spot_color='#3a2a1c', rough_var=.04, bevel=.004)
    blue = mat('enamel_rim', '#27365c', rough=.2, wear=.5, wear_color='#201c1a', grime=.3)
    br, iron = metal('brass'), metal('cast'); o = []
    W, D, top = .72, .5, .9; h = .2; t = .022; z = top - h; cx = -.23  # basin to the left, drainboard to the right
    o.append(box(white, W - .03, D - .03, .025, cx, 0, z, bevel=.012, seg=3))
    def rrect(w, d, r, n=6):
        return [(sx * (w / 2 - r) + r * math.cos(a), sy * (d / 2 - r) + r * math.sin(a)) for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))) for a in (PI / 2 * (k + i / n) for i in range(n + 1))]
    o.append(extrude(white, rrect(W, D, .08), h - .004, 'z', cx, 0, z + h / 2, bevel=.008, seg=2, holes=[rrect(W - 2 * t, D - 2 * t, .065)]))
    rim = [(x + cx, y, top) for x, y in rrect(W - t, D - t, .072)]
    o.append(tube(white, rim, .0135, 8, closed=True)); o.append(tube(blue, [(x + cx, y, top + .011) for x, y in rrect(W - t, D - t, .072)], .0048, 6, closed=True))
    o.append(rod(br, .028, .006, cx, .04, z + .025, seg=20)); [o.append(box(metal('cast'), .034, .004, .002, cx, .04 + dy, z + .031)) for dy in (-.01, 0, .01)]
    # backsplash with rolled top and the two pillar taps
    o.append(extrude(white, arch(W, .3, .06), .022, 'y', cx, D / 2 + .008, top - .03, bevel=.006, seg=2))
    o.append(tube(blue, [(cx + x, D / 2 + .008, top - .03 + v) for x, v in arch(W - .008, .298, .058)[1:]], .0048, 6))
    for sx, cap in ((-1, '#8a2a22'), (1, '#e6e1d0')):
        x = cx + sx * .13; y = D / 2 - .002; zt = top + .13
        o.append(front(br, [(.032, 0), (.032, .006), (.022, .012), (.017, .016), (.017, .05), (0, .05)], x, y, zt))
        o.append(tube(br, [(x, y - .045, zt), (x, y - .1, zt + .012), (x, y - .135, zt - .005), (x, y - .14, zt - .045)], .011, 10, smooth_path=5))
        o.append(rod(br, .014, .016, x, y - .14, zt - .058, seg=14))
        o.append(rod(br, .011, .055, x, y - .045, zt, seg=12)); o.append(rod(br, .017, .016, x, y - .045, zt + .045, seg=8))
        for a in (.4, .4 + PI / 2):
            dx, dy = math.cos(a) * .037, math.sin(a) * .037
            o.append(rod(br, .0042, .001, x, y - .045, zt + .07)); o.append(tube(br, [(x - dx, y - .045 - dy, zt + .068), (x + dx, y - .045 + dy, zt + .068)], .0048, 8))
            for s in (-1, 1): o.append(lathe(br, [(0, -.008), (.007, -.004), (.008, 0), (.007, .004), (0, .008)], 10, x + s * dx, y - .045 + s * dy, zt + .068))
        o.append(lathe(mat('tapcap' + cap, cap, rough=.2), [(.01, 0), (.009, .006), (0, .008)], 14, x, y - .045, zt + .072))
    # drainboard: scrubbed wood with grooves, sloping to the basin
    pine = wood('pine', key='drain', color='#b99566', rough=.5, wear=.6, grime=.8)
    dw = .48; dx0 = cx + W / 2; bd = []
    bd.append(box(pine, dw, D - .02, .026, dx0 + dw / 2, 0, top - .035, bevel=.005, grain='x'))
    for i in range(9): y = -D / 2 + .055 + i * (D - .11) / 8; bd.append(box(pine, dw - .05, .026, .01, dx0 + dw / 2, y, top - .011, bevel=.004, grain='x'))
    for sy in (-1, 1): bd.append(box(pine, dw, .024, .04, dx0 + dw / 2, sy * (D / 2 - .022), top - .035, bevel=.006, grain='x'))
    bd.append(box(pine, .024, D - .02, .04, dx0 + dw - .012, 0, top - .035, bevel=.006, grain='y')); o += bd
    # cast iron brackets: an L with a curled brace
    for x, dz in ((cx - W / 2 + .09, z), (cx + W / 2 - .09, z), (dx0 + dw - .06, top - .035)):
        yb = D / 2 + .01
        o.append(box(iron, .04, yb + D / 2 - .07, .018, x, (yb - D / 2 + .07) / 2, dz - .018, bevel=.004))
        o.append(box(iron, .04, .016, .42, x, yb, dz - .42, bevel=.004))
        o.append(tube(iron, [(x, yb - .01, dz - .39), (x, yb - .07, dz - .31), (x, yb - .1, dz - .17), (x, yb - .19, dz - .07), (x, -D / 2 + .12, dz - .025)], .012, 8, smooth_path=5, flat=.7))
        o.append(tube(iron, [(x, yb - .09, dz - .16), (x, yb - .14, dz - .17), (x, yb - .16, dz - .13), (x, yb - .13, dz - .11), (x, yb - .11, dz - .13)], .007, 6, smooth_path=5))
        for q in (.06, .36): o.append(front(iron, [(.009, 0), (.007, .005), (0, .006)], x, yb - .008, dz - q, 8))
    # waste: trap under the basin down into the floor
    lead = metal('tin', key='lead', color='#5d6062', rough=.45)
    o.append(rod(br, .026, .05, cx, .04, z - .05, seg=16))
    o.append(tube(lead, [(cx, .04, z - .04), (cx, .04, z - .2), (cx, .07, z - .27), (cx, .12, z - .25), (cx, .14, z - .19), (cx, .18, z - .17), (cx, .2, z - .24), (cx, .2, .01)], .022, 12, smooth_path=5))
    for zz in (z - .075, .3): o.append(lathe(br, [(.024, 0), (.03, .004), (.03, .024), (.024, .028)], 16, cx, .04 if zz > .5 else .2, zz))
    o.append(lathe(lead, [(.05, 0), (.048, .008), (.03, .014), (.023, .016)], 20, cx, .2, 0))
    # supply pipes
    for sx in (-1, 1): o.append(tube(metal('copper'), [(cx + sx * .13, D / 2 + .02, top + .12), (cx + sx * .13, D / 2 + .035, top - .1), (cx + sx * .13, D / 2 + .035, .01)], .009, 8, smooth_path=4))
    return o


def pot(o, m, x, y, z, r, depth, rot=0.0, lining=None):
    """A copper pan hanging by its long iron handle from (x, y, z): the handle up, the mouth to the room."""
    lining = lining or metal('tin', key='tinned', color='#a9a69c', rough=.35)
    L = r * 1.15 + .07
    g = [lathe(m, [(0, 0), (r * .9, 0), (r * .985, depth * .1), (r, depth * .9), (r * 1.045, depth), (r * .99, depth * 1.04), (r * .95, depth)], 20),
         lathe(lining, [(r * .95, depth), (r * .925, depth * .16), (r * .85, depth * .09), (0, depth * .08)], 20)]
    move(g, rx=PI / 2); move(g, 0, depth / 2, -L - r)  # mouth to -y
    iron = metal('iron')
    g.append(tube(iron, [(0, -depth * .42, -L + .0), (0, -depth * .36, -L + .045), (0, -.008, -.045), (0, 0, -.022)], .011, 8, flat=.5, smooth_path=4, radii=[.017, .012, .01, .013]))
    g.append(tube(iron, [(.017 * math.sin(a), 0, -.02 + .017 * math.cos(a)) for a in (2 * PI * i / 12 for i in range(12))], .005, 6, closed=True))
    g.append(box(iron, .055, .008, .05, 0, -depth * .48, -L - .04, bevel=.002))
    for dx in (-.015, .015): g.append(front(metal('copper'), [(.006, 0), (.004, .004), (0, .005)], dx, -depth * .48 - .004, -L - .015, 8))
    move(g, rz=rot); move(g, x, y, z); o += g


def pan_rack():
    iron, cu = metal('iron'), metal('copper'); o = []; L, D, zr = 1.25, .42, .72
    def oval(a, b, z, n=44): return [(a * math.copysign(abs(math.cos(t)) ** .6, math.cos(t)), b * math.copysign(abs(math.sin(t)) ** .6, math.sin(t)), z) for t in (2 * PI * i / n for i in range(n))]
    o.append(tube(iron, oval(L / 2, D / 2, zr), .012, 8, closed=True, flat=1.8)); o.append(tube(iron, oval(L / 2 - .015, D / 2 - .015, zr + .06), .007, 6, closed=True))
    for x in (-.4, -.2, 0, .2, .4):
        for sy in (-1, 1): o.append(tube(iron, [(x, sy * (D / 2 - .012), zr), (x, sy * (D / 2 - .02), zr + .03), (x, sy * (D / 2 - .025), zr + .06)], .005, 6))
    for x in (-.3, .3): o.append(tube(iron, [(x, -D / 2 + .01, zr), (x, D / 2 - .01, zr)], .008, 8, flat=.6))
    o.append(tube(iron, [(-L / 2 + .01, 0, zr), (L / 2 - .01, 0, zr)], .008, 8, flat=.6))
    # four wrought iron hangers, an eye at each end and a forged bead halfway, up to a ceiling ring
    ring = Vector((0, 0, zr + .62))
    def eye(c, u, r=.018): t = u.orthogonal().normalized(); o.append(tube(iron, [c + u * (r * math.cos(k)) + t * (r * math.sin(k)) for k in (2 * PI * j / 8 for j in range(8))], .005, 4, closed=True))
    for sx in (-1, 1):
        for sy in (-1, 1):
            a = Vector((sx * .42, sy * (D / 2 - .008), zr + .065)); d = ring - a; u = d.normalized()
            eye(a, u); eye(ring - u * .02, u)
            o.append(tube(iron, [a + u * .016, a + d * .47, a + d * .5, a + d * .53, ring - u * .036], .0065, 6, radii=[.0065, .0065, .014, .0065, .0065]))
    o.append(tube(iron, [(0, .028 * math.sin(k), ring.z + .02 + .028 * math.cos(k)) for k in (2 * PI * j / 12 for j in range(12))], .007, 8, closed=True))
    o.append(rod(iron, .006, .09, 0, 0, ring.z + .045)); o.append(lathe(iron, [(0, 0), (.04, .0), (.045, .012), (.012, .02), (0, .02)], 16, 0, 0, ring.z + .125))
    def hook(x, y, drop):
        o.append(tube(iron, [(x, y - .012, zr - .004), (x, y - .002, zr + .016), (x, y + .012, zr), (x, y + .002, zr - .025), (x, y, zr - drop), (x, y - .012, zr - drop - .018), (x, y - .022, zr - drop - .004)], .0045, 6, smooth_path=4))
    front_y = -D / 2 + .004
    for x, r, dp, rz in ((-.47, .14, .085, .12), (-.19, .115, .075, -.1), (.07, .098, .1, .08), (.3, .08, .06, -.15), (.485, .066, .052, .1)):
        y = front_y if abs(x) < .45 else -D / 2 + .05
        hook(x, y, .045); pot(o, cu, x, y - .012, zr - .046, r, dp, rz)
    # ladles and a skimmer at the back
    br = metal('brass')
    for x, kind, l in ((-.36, 'ladle', .36), (-.12, 'skim', .4), (.13, 'ladle', .3), (.36, 'fork', .34)):
        y = D / 2 - .01; hook(x, y, .02); zt = zr - .025
        o.append(tube(iron, [(x, y, zt), (x, y - .006, zt - l * .55), (x, y - .012, zt - l)], .0065, 8, smooth_path=4, flat=.55, radii=[.01, .006, .0065]))
        if kind == 'ladle':
            b = lathe(br, [(0, -.04), (.028, -.034), (.046, -.016), (.052, .006), (.048, .008), (.042, -.012), (.024, -.028), (0, -.033)], 20); move(b, rx=1.15); o.append(move(b, x, y - .04, zt - l - .012))
        elif kind == 'skim':
            b = lathe(br, [(0, 0), (.062, .006), (.068, .012), (.062, .013), (0, .006)], 24); move(b, rx=PI / 2 - .1); o.append(move(b, x, y - .016, zt - l - .06))
            for k in range(12): a = k * 2.4; rr = .012 + .0035 * k; o.append(front(iron, [(.0055, 0), (0, .001)], x + rr * math.cos(a), y - .03, zt - l - .06 + rr * math.sin(a), 6))
        else:
            for dx in (-.022, 0, .022): o.append(tube(iron, [(x, y - .012, zt - l), (x + dx, y - .014, zt - l - .035), (x + dx, y - .022, zt - l - .1)], .0045, 6, smooth_path=4, radii=[.006, .0048, .001]))
    return o


def bottle(o, x, y, z, glass, foil, label, mark):
    """Lying on its side, neck to the front."""
    g = lathe(glass, [(0, 0), (.022, .008), (.036, 0), (.0385, .008), (.0385, .055), (.0388, .0555), (.0388, .076), (.0388, .084), (.0388, .1415), (.0385, .142), (.0385, .19),
                      (.034, .21), (.02, .235), (.0145, .248), (.0145, .258), (.0156, .2585), (.0156, .296), (.0175, .298), (.0175, .309), (0, .31)], 22)
    for m in (foil, label, mark): g.data.materials.append(m)
    for p in g.data.polygons:
        h = sum(g.data.vertices[i].co.z for i in p.vertices) / len(p.vertices)
        p.material_index = 1 if h > .258 else 3 if .076 < h < .084 else 2 if .055 < h < .1418 else 0
    move(g, rx=PI / 2); move(g, x, y + .155, z); o.append(g)


def wine_rack():
    w = wood('oak', key='rack', color='#8a5c31', rough=.55, wear=.65, grime=.75); iron = metal('iron'); o = []
    nx, nz = 4, 4; cw, ch = .148, .148; W = nx * cw + .1; D = .32; f = -D / 2; z0 = .13
    H = z0 + nz * ch + .05
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (W / 2 - .022), sy * (D / 2 - .022)
            o.append(box(w, .044, .044, H - .03, x, y, 0, bevel=.006, grain='z')); o.append(lathe(w, [(.02, 0), (.014, .008), (.022, .02), (.012, .032), (0, .034)], 14, x, y, H - .03))
    for k in range(nz + 1):
        z = z0 + k * ch - .02
        for y in (f + .025, D / 2 - .05):
            top = [(W / 2 - .044, z + .022)]
            for i in range(nx - 1, -1, -1):
                xc = -nx * cw / 2 + cw * (i + .5)
                if k < nz: top += [(xc + .046 * math.cos(PI * j / 8), z + .022 - .02 * math.sin(PI * j / 8)) for j in range(9)]
            top.append((-W / 2 + .044, z + .022))
            o.append(extrude(w, [(-W / 2 + .044, z - .012), (W / 2 - .044, z - .012)] + top, .026, 'y', 0, y, 0, bevel=.004, grain='x'))
    for sx in (-1, 1):
        for k in (0, nz): o.append(box(w, .022, D - .07, .045, sx * (W / 2 - .022), 0, z0 + k * ch - .034, bevel=.005, grain='y'))
        o.append(tube(iron, [(sx * (W / 2 - .02), D / 2 - .02, z0), (-sx * (W / 2 - .02), D / 2 - .02, H - .06)], .005, 6, flat=.4))
    glasses = [mat(k, c, rough=.04, grime=.3, grime_color='#8a7a5c', rough_var=.03) for k, c in (('gl_green', '#16301c'), ('gl_dark', '#0f1a12'), ('gl_amber', '#3a220e'))]
    foils = [mat('foil_red', '#6e1d1a', rough=.35, metal=.6, noise_bump=.3), mat('foil_gold', '#9a7a34', rough=.3, metal=.9, noise_bump=.3), mat('foil_black', '#1a1a1c', rough=.4, metal=.3)]
    labels = [mat('lab_cream', '#d8ccae', rough=.85, spots=.2, spot_color='#8a6e44'), mat('lab_white', '#e0dbcc', rough=.85, spots=.15, spot_color='#8a6e44'), mat('lab_tan', '#b89a6a', rough=.85, grime=.5)]
    marks = [mat('mk_red', '#6e2019', rough=.8), mat('mk_ink', '#232030', rough=.8)]
    rnd = random.Random(9); empty = {(1, 3), (3, 2), (0, 1), (2, 0)}
    for i in range(nx):
        for k in range(nz):
            if (i, k) in empty: continue
            x = -nx * cw / 2 + cw * (i + .5); z = z0 + k * ch + .0405
            bottle(o, x, rnd.uniform(-.035, .0), z, glasses[rnd.randrange(3)], foils[rnd.randrange(3)], labels[rnd.randrange(3)], marks[rnd.randrange(2)])
    return o


ITEMS = {
    'butcher_block': dict(build=butcher_block, tris=3000, density=1.4, label="Butcher's block", spots=[dict(verb='use', at=[0, 0, .6], face=180)]),
    'enamel_sink': dict(build=enamel_sink, tris=4500, label='Enamel sink', spots=[dict(verb='wash', at=[-.23, 0, .55], face=180)]),
    'pan_rack': dict(build=pan_rack, tris=5600, hero=True, density=1.2, label='Hanging pan rack', solid=False),
    'wine_rack': dict(build=wine_rack, tris=8200, hero=True, density=1.2, label='Wine rack', spots=[dict(verb='take', at=[0, 0, .6], face=180)]),
}
