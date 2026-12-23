"""A victoria (the general's carriage: low body, folding hood, coachman's box, elliptic springs, lamps, shafts for one horse)
and a farm cart, both with wheels that turn. The horse stands where kits/street_1924/fine_horse.js puts it: shaft tips reach
its shoulders. Front -y. Origin: on the ground under the rear axle (victoria) or the axle (cart)."""
import math
from parts import *
from parts import _flat as P_flat

VW = dict(rear=.56, front=.42, wb=1.62, track=.72)   # victoria: wheel radii, rear to front axle, half track
CW = dict(r=.66, track=.74)


def wheel(r, spokes, m_wood, m_line, hub=.075, width=.042, cap='brass'):
    """A wooden carriage wheel standing in the y-z plane about the origin, outside toward +x: iron tyre, felloes, turned hub, tapered spokes."""
    iron, br = metal('steel', key='tyre', color='#6d6a66', rough=.42, spots=.3), metal(cap); o = []; w = width
    o.append(lathe(iron, [(r - .012, -w / 2), (r - .001, -w / 2), (r, -w / 2 + .003), (r, w / 2 - .003), (r - .001, w / 2), (r - .012, w / 2)], 48, axis='x'))
    o.append(lathe(m_wood, [(r - .06, -w * .42), (r - .052, -w * .48), (r - .012, -w * .5), (r - .012, w * .5), (r - .052, w * .48), (r - .06, w * .42), (r - .06, -w * .42)], 48, axis='x'))
    for i in range(spokes):
        a = 2 * math.pi * i / spokes; s = lathe(m_wood, [(.011, 0), (.017, .02), (.018, .06), (.0125, .14), (.0105, r * .55), (.0125, r - .055 - hub)], 8); move(s, 0, 0, hub - .004); move(s, rx=a); o.append(s)
        if i % 2 == 0: j = a + math.pi / spokes; o.append(box(iron, .05, .012, .03, 0, 0, r - .057, bevel=.003)); move(o[-1], rx=j)
    o.append(lathe(m_wood, [(0, -.10), (.045, -.10), (.05, -.095), (.055, -.06), (hub - .004, -.035), (hub, -.028), (hub, .028), (hub - .004, .035), (.052, .06), (.047, .10), (0, .10)], 24, axis='x'))
    for x in (-.062, .062): o.append(lathe(iron, [(.05, x - .008), (.058, x - .008), (.058, x + .008), (.05, x + .008)], 24, axis='x'))
    o.append(lathe(br, [(.044, .098), (.046, .102), (.045, .135), (.036, .146), (.03, .148), (0, .15)], 20, axis='x')); o.append(lathe(br, [(.018, .148), (.018, .156), (0, .158)], 6, axis='x'))
    for rr in (r - .036,): o.append(lathe(m_line, [(rr - .0035, w * .492), (rr - .0035, w * .515), (rr + .0035, w * .515), (rr + .0035, w * .492)], 48, axis='x'))
    return o


def smooth_loop(P, n):
    """A closed outline rounded through its points."""
    m, out = len(P), []
    for i in range(m):
        a, b, c, d = (P[(i + k) % m] for k in (-1, 0, 1, 2))
        for j in range(n): t = j / n; out.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    return out


def lacquer(): return paint('#241015', over='#5b3a2a', chips=.25, rough=.16, key='lacquer', noise_bump=.02, grime=.35)
def line(): return paint('#b48a3c', over='#7a5a2a', chips=.3, rough=.35, key='coachline')
def black(): return paint('#121214', over='#4d4640', chips=.4, rough=.3, key='ironblack', metal=.3)
def hide_(): return leather('#7c1f1b', key='seat_red', rough=.38)
def hoodm(): return leather('#17161a', key='hood_black', rough=.5, wear=.25, wear_color='#5a5550')
def spokes_(): return paint('#6b1a18', over='#b08a60', chips=.35, rough=.28, key='wheel_red')


def elliptic(m, x, y, z, length=.86, open_=.17, across=False, leaves=4):
    """A full elliptic leaf spring: two stacks of leaves bowed apart, eyes at the ends."""
    o = []
    for s in (1, -1):
        for k in range(leaves):
            L = length * (1 - .19 * k); pts = [((t - .5) * L, s * (open_ / 2 * (1 - (2 * (t - .5) * L / length) ** 2) - k * .0085) ) for t in (i / 12 for i in range(13))]
            p3 = [((q, 0, h) if across else (0, q, h)) for q, h in pts]; b = tube(m, p3, .024, 6, flat=.20 if not across else .2); move(b, x, y, z); o.append(b)
        o.append(box(m, .062, .05, .014, x, y, z + s * (open_ / 2 - leaves * .0085 * .5) - .007, bevel=.003))
    for e in (-1, 1): o.append(rod(m, .016, .058, *((x + e * length / 2, y - .029, z) if across else (x - .029, y + e * length / 2, z)), axis='y' if across else 'x', seg=12))
    return o


def lamp(x, y, z):
    br, bl, gl = metal('brass'), black(), mat('lampglass', '#e9dcb8', rough=.08, grime=.15); o = [box(bl, .10, .10, .15, 0, 0, 0, bevel=.008)]
    for f in ((0, -.052, 0), (.052, 0, 1)): o.append(box(gl, .072 if not f[2] else .006, .006 if not f[2] else .072, .112, f[0], f[1], .018)); o.append(box(br, .084 if not f[2] else .004, .004 if not f[2] else .084, .008, f[0], f[1], .012)); o.append(box(br, .084 if not f[2] else .004, .004 if not f[2] else .084, .008, f[0], f[1], .128))
    for a, b in ((-.05, -.05), (.05, -.05), (.05, .05), (-.05, .05)): o.append(rod(br, .006, .152, a, b, 0))
    o.append(box(br, .116, .116, .010, 0, 0, .148, bevel=.003)); o.append(lathe(br, [(.05, .158), (.046, .168), (.03, .182), (.026, .188), (.028, .200), (.018, .212), (.016, .22), (0, .226)], 20)); o.append(lathe(br, [(0, -.12), (.01, -.115), (.017, -.09), (.017, -.01), (.024, 0), (0, 0)], 14)); return move(o, x, y, z)


def victoria(part='body'):
    """part 'fore': the front axle, its springs, turntable, guards and shafts, about the pivot over the front axle, so they steer together."""
    la, li, bl, hi, ho, br, st = lacquer(), line(), black(), hide_(), hoodm(), metal('brass'), metal('steel'); V = VW; yr, yf = 0, -V['wb']; o = []; fo = []
    # the perch: a swept iron and wood underframe, axles, springs, turntable
    for y, r, dst in ((yr, V['rear'], o), (yf, V['front'], fo)): dst.append(tube(bl, [(-V['track'] + .05, y, r), (-.4, y, r - .012), (.4, y, r - .012), (V['track'] - .05, y, r)], .024, 12)); [dst.append(rod(bl, .034, .06, s * (V['track'] - .13) - .03, y, r, axis='x', seg=16)) for s in (-1, 1)]
    for s in (-1, 1): o += elliptic(bl, s * .50, yr, V['rear'] + .10, .95, .20); fo += elliptic(bl, s * .47, yf, V['front'] + .10, .78, .17)
    fo.append(lathe(bl, [(.20, .60), (.235, .605), (.235, .625), (.20, .63)], 36, 0, yf, 0)); o.append(lathe(bl, [(.20, .635), (.235, .64), (.235, .66), (.20, .665)], 36, 0, yf, 0)); fo.append(box(bl, .96, .07, .05, 0, yf, .585, bevel=.01)); o.append(box(bl, 1.04, .07, .05, 0, yr, .765, bevel=.01)); [o.append(tube(bl, [(s * .15, yf, .665), (s * .16, yf + .05, .70), (s * .20, yf + .2, .74)], .016, 8, smooth_path=3)) for s in (-1, 1)]
    # the body: one swept side profile, a tub for two with a deep step-in and the box carried on scrolled irons
    side = [(.50, .80), (.55, .98), (.545, 1.16), (.50, 1.30), (.40, 1.335), (.20, 1.27), (.02, 1.13), (-.16, .96), (-.32, .80), (-.52, .705), (-.80, .67), (-.98, .68), (-1.10, .75), (-1.16, .88), (-1.20, 1.04), (-1.27, 1.045), (-1.235, .84), (-1.15, .69), (-1.00, .61), (-.70, .585), (-.30, .60), (.10, .66), (.38, .71)]
    S = smooth_loop(side, 4)
    for s in (-1, 1): o.append(extrude(la, S, .032, 'x', s * .50, 0, 0, bevel=.006)); L = smooth_loop([(y * .985 + .003, z) for y, z in side], 4); o.append(tube(li, [(s * .5175, y, z) for y, z in S], .0035, 5, closed=True)); o.append(tube(bl, [(s * .50, y, z + .004) for y, z in S[: 4 * 15]], .016, 8))
    def shell(path, w=.98, m=la, t=.02): return grid(m, 1, 1, 8, len(path) - 1, lambda u, v: ((u - .5) * w, *path[min(len(path) - 1, int(round(v * (len(path) - 1))))]), thick=t)
    o.append(shell([(.52, .82), (.555, .98), (.55, 1.16), (.505, 1.30)])); o.append(shell([(-1.205, 1.03), (-1.165, .88), (-1.11, .75), (-.98, .665), (-.80, .65), (-.5, .665), (-.2, .69), (.1, .72), (.38, .74), (.52, .82)][::-1]))
    # buttoned seat and back, arms, floor mat
    def tuft(w, h, x0, y0, z0, tilt, n=5, m_=4):
        def f(u, v):
            a, b = u * n, v * m_; d = math.hypot((a - round(a)) / 1, (b - round(b)) / 1); d2 = math.hypot(a % 1 - .5, b % 1 - .5); k = min(d, d2); q = .045 * min(1, k / .42) ** .55 * (1 - abs(2 * u - 1) ** 8 * .6) * (1 - abs(2 * v - 1) ** 8 * .5); return (x0 + (u - .5) * w, y0 + math.sin(tilt) * v * h - math.cos(tilt) * q, z0 + math.cos(tilt) * v * h + math.sin(tilt) * q)
        return grid(hi, 1, 1, n * 7, m_ * 7, f, thick=.02)
    o.append(tuft(.94, .47, 0, .40, .98, .20)); c = cushion(hi, .95, .50, .15, 0, .16, .885, puff=.35, n=12); o.append(c); o.append(box(la, .96, .06, .22, 0, -.085, .69, bevel=.01)); o.append(tube(hi, [(-.47, -.09, 1.035), (.47, -.09, 1.035)], .010, 8))
    for s in (-1, 1): o.append(move(cushion(hi, .09, .44, .30, 0, 0, 0, puff=.5, n=8), s * .45, .20, .99))
    o.append(box(cloth('wool', '#3b2a22', key='mat_floor'), .90, .60, .012, 0, -.62, .682)); [o.append(rod(br, .0035, .006, x, y, .690)) for x in (-.4, .4) for y in (-.36, -.88)]
    # small folding seat for two facing back, under the box
    o.append(move(cushion(hi, .80, .26, .07, 0, 0, 0, puff=.4, n=8), 0, -.98, .93)); o.append(box(bl, .74, .03, .03, 0, -1.0, .90)); 
    # hood: folded down behind, a stack of leather pleats over the bows
    for k in range(5):
        a = .10 + k * .13; R = .60 - k * .015
        def pleat(u, v, a=a, R=R, k=k): t = (u - .5) * 2; r = R * (1 - .06 * (abs(t) ** 4)); b = a + .115 * v; bulge = (.034 + .010 * math.sin(t * 5 + k * 2.1) + .006 * math.sin(t * 13 + k)) * math.sin(math.pi * min(1, max(0, v))) ** .7; return (t * (.525 + .012 * math.sin(math.pi * v)), .50 + math.cos(b) * (r * .62 + bulge) * (1 - .12 * abs(t) ** 3) - .06, 1.20 + math.sin(b) * (r * .55 + bulge) + .02 * (1 - abs(t) ** 6))
        o.append(grid(ho, 1, 1, 24, 7, pleat, thick=.008)); o.append(tube(wood('dark'), [pleat(i / 14, 1.02) for i in range(15)], .007, 7))
    for s in (-1, 1): o.append(tube(bl, [(s * .535, .30, 1.20), (s * .55, .52, 1.32), (s * .55, .80, 1.36)], .009, 8, smooth_path=4)); o.append(rod(br, .020, .014, s * .545 - .007, .30, 1.20, axis='x', seg=16)); o.append(tube(bl, [(s * .55, .52, 1.32), (s * .55, .60, 1.20), (s * .545, .46, 1.10)], .008, 8, smooth_path=4))
    # coachman's box on scrolled irons, dash, footboard, rail
    by = -1.50; o.append(box(la, .92, .42, .20, 0, by, 1.06, bevel=.015, taper=(.97, .94))); o.append(cushion(hoodm(), .92, .42, .11, 0, by, 1.25, puff=.35, n=10)); o.append(tube(bl, [(-.45, by + .16, 1.28), (-.46, by + .24, 1.50), (0, by + .27, 1.53), (.46, by + .24, 1.50), (.45, by + .16, 1.28)], .011, 9, smooth_path=5)); [o.append(tube(bl, [(x, by + .20, 1.28), (x, by + .25, 1.515)], .006, 7)) for x in (-.25, 0, .25)]
    for s in (-1, 1):
        o.append(tube(bl, [(s * .40, by + .12, 1.07), (s * .41, by + .16, .90), (s * .42, by + .30, .74), (s * .42, by + .50, .67)], .017, 9, smooth_path=5)); o.append(tube(bl, [(s * .38, by - .12, 1.07), (s * .38, by - .16, .86), (s * .32, by - .10, .70), (s * .22, yf, .67)], .017, 9, smooth_path=5)); o.append(tube(bl, [(s * .43, by - .18, 1.06), (s * .43, by - .32, .98), (s * .42, by - .46, .945)], .014, 9, smooth_path=4))
    o.append(grid(wood('dark'), 1, 1, 8, 8, lambda u, v: ((u - .5) * .88, by - .30 - .34 * v, .945 + .12 * v ** 1.8), thick=.018)); o.append(grid(hoodm(), 1, 1, 10, 6, lambda u, v: ((u - .5) * (.90 + .03 * v), by - .64 - .07 * v + .02 * (2 * u - 1) ** 2, 1.06 + .30 * v), thick=.008)); o.append(tube(br, [(-.46, by - .69, 1.36), (-.465, by - .705, 1.375), (.465, by - .705, 1.375), (.46, by - .69, 1.36)], .008, 8))
    o += lamp(.565, by + .02, 1.16); other = lamp(0, 0, 0); o += move(copy(other, mirror='x'), -.565, by + .02, 1.16); [bpy.data.objects.remove(q) for q in other]
    # mudguards in patent leather over all four wheels, steps, whip in its socket
    for s in (-1, 1):
        for y, r, a0, a1, dst in ((yr, V['rear'], -.35, 2.55, o), (yf, V['front'], .15, 2.75, fo)): dst.append(grid(ho, 1, 1, 4, 20, lambda u, v, y=y, r=r, a0=a0, a1=a1, s=s: (s * (V['track'] - .10 + .23 * u), y + math.cos(a0 + (a1 - a0) * v) * (r + .075 + .012 * math.sin(math.pi * u)), r + .03 + math.sin(a0 + (a1 - a0) * v) * (r + .075 + .012 * math.sin(math.pi * u))), thick=.006)); dst.append(tube(bl, [(s * .52, y, r + .14), (s * .60, y, r + .55 - (.12 if y == yf else 0)), (s * (V['track'] - .02), y, 2 * r + .10)], .009, 7, smooth_path=4))
        for y, z in ((-.52, .40),): o.append(tube(bl, [(s * .48, y + .05, .60), (s * .56, y + .03, .50), (s * .62, y, .415)], .012, 8, smooth_path=4)); o.append(box(bl, .16, .24, .012, s * .64, y, z, bevel=.004)); [o.append(box(st, .14, .008, .005, s * .64, y - .09 + i * .045, z + .012)) for i in range(5)]
    o.append(tube(wood('oak'), [(-.42, by - .30, 1.05), (-.46, by - .36, 1.75), (-.52, by - .50, 2.35)], .008, 7, radii=[.010, .006, .003], smooth_path=5)); o.append(tube(hide_(), [(-.52, by - .50, 2.35), (-.54, by - .72, 2.38), (-.55, by - .86, 2.10), (-.55, by - .88, 1.95)], .002, 5, smooth_path=5)); o.append(lathe(br, [(.013, 0), (.016, .01), (.016, .14), (.02, .15)], 12, -.42, by - .30, .98))
    # shafts: bent ash, from the fore-carriage up and along the horse's sides to its shoulders, with leather and tugs' stops
    ash = wood('mahogany', key='shaft', rough=.25)
    for s in (-1, 1):
        fo.append(tube(ash, [(s * .36, yf + .02, .56), (s * .40, yf - .30, .60), (s * .44, yf - .62, .84), (s * .44, yf - 1.0, 1.02), (s * .425, yf - 1.7, 1.10), (s * .41, yf - 2.35, 1.12), (s * .45, yf - 2.62, 1.09)], .024, 10, smooth_path=5, radii=[.028, .028, .026, .025, .023, .020, .016])); fo.append(lathe(br, [(0, -.03), (.018, -.02), (.02, .02), (.016, .03), (0, .03)], 12, s * .45, yf - 2.62, 1.09, axis='y')); fo.append(box(bl, .05, .10, .012, s * .437, yf - 1.18, 1.062, bevel=.003))
    fo.append(tube(ash, [(-.40, yf - .34, .61), (.40, yf - .34, .61)], .022, 9)); fo.append(tube(ash, [(-.30, yf - .22, .66), (.30, yf - .22, .66)], .018, 9))
    le = leather('#2a1a11', key='trace', rough=.45)
    for s in (-1, 1): fo.append(tube(le, [(s * .31, yf - .24, .665), (s * .34, yf - .55, .76), (s * .365, yf - 1.20, .965)], .017, 6, flat=.3)); fo.append(lathe(metal('steel'), [(.012, -.02), (.018, -.02), (.018, .02), (.012, .02)], 10, s * .31, yf - .23, .665, axis='y'))  # traces, from the swingle bar to where the harness's own end
    if part == 'fore': [bpy.data.objects.remove(q) for q in P_flat(o)]; return move(list(P_flat(fo)), 0, -yf, 0)
    [bpy.data.objects.remove(q) for q in P_flat(fo)]; return o


def v_rear(): return wheel(VW['rear'], 14, spokes_(), line())
def v_front(): return wheel(VW['front'], 12, spokes_(), line())


def farm_cart():
    wd, gr, ir, pa = wood('raw'), wood('grey'), metal('iron'), paint('#40586b', over='#7d6a4f', chips=.95, rough=.75, key='cart_blue'); r = CW['r']; o = []; z = r + .19; W, L = 1.16, 2.0
    o.append(tube(ir, [(-CW['track'] + .06, 0, r), (CW['track'] - .06, 0, r)], .026, 12)); o.append(box(wd, .98, .11, .12, 0, 0, r - .06, bevel=.012)); 
    for s in (-1, 1): o.append(box(wd, .07, L + .1, .11, s * .42, .06, z - .11, bevel=.01)); o.append(box(wd, .08, .20, .09, s * .42, 0, r + .05, bevel=.01)); [o.append(tube(ir, [(s * .42 - .045, y, r - .05), (s * .42 - .045, y, z), (s * .42 + .045, y, z), (s * .42 + .045, y, r - .05)], .007, 6)) for y in (-.06, .06)]
    for y in (-.8, -.4, .0, .4, .8): o.append(box(wd, W, .06, .05, 0, y + .06, z - .045, bevel=.006))
    n = 7
    for i in range(n): o.append(box(gr, W / n - .008, L, .026, -W / 2 + W / n * (i + .5), .06, z + .005, bevel=.004))
    for s in (-1, 1):  # raked sides on stakes, two boards and a rail, iron straps
        for k, (h, hh) in enumerate(((.05, .17), (.235, .15))): o.append(box(pa, .024, L, hh, s * (W / 2 + .01 + .035 * k + .015), .06, z + h, bevel=.004, rot=Matrix.Rotation(s * .16, 3, 'Y')))
        o.append(box(wd, .05, L + .06, .045, s * (W / 2 + .105), .06, z + .40, bevel=.008))
        for y in (-.88, -.3, .3, .95): o.append(box(wd, .045, .05, .52, s * (W / 2 + .065), y + .04, z - .08, bevel=.006, rot=Matrix.Rotation(s * .16, 3, 'Y'))); [o.append(rod(ir, .008, .012, s * (W / 2 + .05 + .16 * (q - .1)) + (0 if s > 0 else -.012) + s * .02, y + .04, z + q, axis='x', seg=8)) for q in (.12, .30)]
    for k in range(2): o.append(box(pa, W + .04 + .06 * k, .024, .17 - .02 * k, 0, -L / 2 + .07, z + .05 + .185 * k, bevel=.004)); o.append(box(pa, W + .04 + .06 * k, .024, .17 - .02 * k, 0, L / 2 + .05, z + .05 + .185 * k, bevel=.004))
    for s in (-1, 1): o.append(tube(ir, [(s * .45, L / 2 + .07, z + .02), (s * .46, L / 2 + .075, z + .2), (s * .47, L / 2 + .075, z + .38)], .008, 6)); o.append(tube(ir, [(s * .62, L / 2 + .03, z + .36), (s * .60, L / 2 + .09, z + .30), (s * .52, L / 2 + .09, z + .28)], .004, 6, smooth_path=3))
    # driver's plank seat, footboard, shafts
    o.append(box(gr, W + .16, .30, .035, 0, -.70, z + .445, bevel=.006)); o.append(cushion(cloth('canvas', '#8d7a58', key='sackseat'), .62, .30, .07, 0, -.70, z + .475, puff=.5, n=8)); o.append(box(gr, W - .1, .26, .028, 0, -1.10, z + .05, bevel=.005, rot=Matrix.Rotation(-.35, 3, 'X')))
    for s in (-1, 1): o.append(tube(wd, [(s * .42, .3, z - .06), (s * .42, -.8, z - .055), (s * .44, -1.5, z + .06), (s * .44, -2.3, z + .20), (s * .43, -3.05, z + .24)], .03, 10, smooth_path=5, radii=[.036, .036, .034, .030, .024])); o.append(lathe(ir, [(0, -.045), (.022, -.044), (.029, -.036), (.030, .05), (.024, .052), (0, .052)], 12, s * .43, -3.04, z + .24, axis='y')); o.append(tube(ir, [(s * .44, -2.05, z + .19), (s * .47, -2.05, z + .24), (s * .44, -2.09, z + .25)], .006, 6))
    for s in (-1, 1): o.append(tube(leather('#2a1a11', key='trace', rough=.45), [(s * .40, -.98, z - .05), (s * .38, -1.3, z + .02), (s * .365, -1.58, .965)], .017, 6, flat=.3))
    # a load: sacks, a barrel, straw
    import random; rnd = random.Random(5); sack = cloth('canvas', '#94784d', key='sack', bump=1.2, contrast=2.2, blotch=.3)
    def bag(w, d, h, seed):
        b = cushion(sack, w, d, h, puff=.55, n=12, square=5); q = random.Random(seed); ph = [q.uniform(0, 6) for _ in range(4)]
        for v in b.data.vertices: c = v.co; v.co += Vector((.018 * math.sin(c.y * 23 + ph[0]) + .012 * math.sin(c.z * 37 + ph[1]), .012 * math.sin(c.x * 17 + ph[2]), .016 * math.sin(c.x * 17 + c.y * 9 + ph[3]) + .010 * math.sin(c.x * 41 + c.y * 27 + ph[0])))
        ear = [tube(sack, [(e * w * .42, d * .30 * t, h * .55), (e * w * .52, d * .36 * t, h * .62)], .018, 7, radii=[.03, .008]) for e in (-1, 1) for t in (1,)]; return [b] + ear
    for i, (x, y, zz, a) in enumerate(((-.28, .75, 0, .1), (.27, .72, 0, -.15), (-.25, .36, 0, 1.62), (.02, .70, .19, .5))): o += move(bag(.50, .36, .21, i), x, y, z + .03 + zz, rz=a)
    o.append(lathe(wood('oak', key='keg'), [(.13, 0), (.15, .08), (.165, .22), (.15, .36), (.13, .44), (.12, .43), (0, .43)], 24, .30, .22, z + .03)); [o.append(lathe(ir, [(q - .002, h - .014), (q + .004, h - .014), (q + .004, h + .014), (q - .002, h + .014)], 24, .30, .22, z + .03)) for q, h in ((.139, .04), (.158, .14), (.158, .30), (.139, .40))]
    straw = mat('straw', '#b8964f', rough=.95, tex='rough_wood', scale=6, gray_tex=True, contrast=1.6, bump=.8); 
    for i in range(70): a = rnd.uniform(0, 3.14); x, y = rnd.uniform(-.5, .5), rnd.uniform(-.75, .95); q = .10 + rnd.random() * .12; o.append(tube(straw, [(x - math.cos(a) * q, y - math.sin(a) * q, z + .036), (x, y, z + .045 + rnd.random() * .02), (x + math.cos(a) * q, y + math.sin(a) * q, z + .034)], .003, 3))
    return o


def c_wheel(): return wheel(CW['r'], 12, paint('#40586b', over='#7d6a4f', chips=.95, rough=.75, key='cart_blue'), wood('raw'), hub=.095, width=.06, cap='iron')


def turn(): return dict(axis='x', deg=20)
ITEMS = {
    'victoria': dict(build=victoria, tris=8900, hero=True, density=1.15, centre=False, ground=False, label='Victoria carriage', spots=[dict(verb='drive', at=[0, 1.36, 1.50], face=0), dict(verb='sit', at=[-.24, 1.03, -.16], face=0), dict(verb='sit', at=[.24, 1.03, -.16], face=0)],
                     parts={k: dict(item='victoria_wheel_' + ('front' if 'front' in k else 'rear'), at=[s * VW['track'], VW['front' if 'front' in k else 'rear'], VW['wb'] if 'front' in k else 0], rot=[0, 0 if s > 0 else math.pi, 0], turn=turn()) for k, s in (('wheel_front_left', 1), ('wheel_front_right', -1), ('wheel_rear_left', 1), ('wheel_rear_right', -1))} | dict(fore=dict(item='victoria_fore', at=[0, 0, VW['wb']], turn=dict(axis='y', deg=20)))),
    'victoria_fore': dict(build=lambda: victoria('fore'), tris=5200, hero=True, density=1.05, centre=False, ground=False, partOf='victoria'),
    'victoria_wheel_rear': dict(build=v_rear, tris=2600, density=1.2, centre=False, ground=False, partOf='victoria'),
    'victoria_wheel_front': dict(build=v_front, tris=2300, density=1.2, centre=False, ground=False, partOf='victoria'),
    'farm_cart': dict(build=farm_cart, tris=8600, hero=True, density=1, centre=False, ground=False, label='Farm cart', spots=[dict(verb='drive', at=[0, 1.40, .70], face=0)],
                      parts={k: dict(item='farm_cart_wheel', at=[s * CW['track'], CW['r'], 0], rot=[0, 0 if s > 0 else math.pi, 0], turn=turn()) for k, s in (('wheel_left', 1), ('wheel_right', -1))}),
    'farm_cart_wheel': dict(build=c_wheel, tris=2200, density=1, centre=False, ground=False, partOf='farm_cart'),
}
