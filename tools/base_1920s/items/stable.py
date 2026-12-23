"""The stable: a split Dutch door in its frame, the saddle rack with a cavalry saddle and bridle, the tack board, a stack
of hay bales and the pitchfork and broom. (The yard's pieces are in stable_yard.py.)"""
import math, random
import bpy, numpy as np
from mathutils import Matrix, Vector
from parts import *
import parts as P
from items.barracks import screw, picture, lay_uv, hexrgb
from items.barracks_shared import loft, straw_mat, strands


def hay_bale_stack():
    """Three pressed bales, two below and one across them, each tied twice with twine; loose straws stick out."""
    straw = straw_mat(); twine = cloth('canvas', '#4a3018', key='twine'); o = []; rnd = random.Random(2)
    L, D, H = .92, .46, .38
    for k, (x, y, z, rz) in enumerate(((-.47, 0, 0, .03), (.47, .02, 0, -.04), (.02, .0, H - .012, .11))):
        # pressed in rings along its length: ragged all over, and bitten in where each twine is drawn tight
        xs = [-.46, -.445, -.4, -.31, -.245, -.22, -.195, -.1, 0, .1, .195, .22, .245, .31, .4, .445, .46]; n = 22; rings = []; ties = {}
        for x_ in xs:
            end = .86 if abs(x_) > .455 else .96 if abs(x_) > .44 else 1.0
            tie = abs(abs(x_) - .22) < .001; pinch = .91 if tie else 1.0
            ring = []
            for q in range(n):
                a = 2 * math.pi * (q + .5) / n; c_, sn = math.cos(a), math.sin(a)
                rag = 0 if tie else .019
                ring.append(Vector((x_ + rnd.uniform(-rag, rag) * .8,
                                    D / 2 * math.copysign(abs(c_) ** .36, c_) * end * pinch + rnd.uniform(-rag, rag),
                                    max(.003, H / 2 + H / 2 * math.copysign(abs(sn) ** .36, sn) * end * pinch + rnd.uniform(-rag, rag)))))
            rings.append(ring)
            if tie: ties[1 if x_ > 0 else -1] = [Vector((p.x, p.y * 1.025, max(.004, H / 2 + (p.z - H / 2) * 1.025))) for p in ring]
        b = loft(straw, rings, smooth=50); lay(b, 'x'); s = [b]
        for sx in (-1, 1):
            tx = sx * .22; s.append(tube(twine, ties[sx], .008, 4, closed=True))
            s.append(tube(twine, [(tx, -D / 2 * .93, H * .62), (tx + .02, -D / 2 - .02, H * .5), (tx + .026, -D / 2 - .015, H * .36)], .004, 4))
        s += strands(rnd, 62, lambda: _on_box(rnd, L, D, H), .05, .14, .0045)
        move(s, x, y, z, rz=rz); o += s
    o += strands(rnd, 28, lambda: (Vector((rnd.uniform(-.95, .95), rnd.uniform(-.34, -.22), .004)), Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), .02))), .1, .22, .004)
    return o


def _on_box(rnd, L, D, H):
    """A point on a bale's face and the way a straw leaves it."""
    f = rnd.choice((0, 0, 1, 1, 2, 2, 3))
    if f == 0: p, n = Vector((rnd.uniform(-L, L) * .48, -D / 2 + .01, rnd.uniform(.03, H - .03))), Vector((0, -1, 0))
    elif f == 1: p, n = Vector((rnd.choice((-1, 1)) * (L / 2 - .02), rnd.uniform(-D, D) * .45, rnd.uniform(.03, H - .03))), None
    elif f == 2: p, n = Vector((rnd.uniform(-L, L) * .47, rnd.uniform(-D, D) * .45, H - .02)), Vector((0, 0, 1))
    else: p, n = Vector((rnd.uniform(-L, L) * .48, D / 2 - .01, rnd.uniform(.03, H - .03))), Vector((0, 1, 0))
    if n is None: n = Vector((1 if p.x > 0 else -1, 0, 0))
    return p, (n * .55 + Vector((rnd.uniform(-.9, .9), rnd.uniform(-.5, .5), rnd.uniform(-.3, .6)))).normalized()


def saddle_rack():
    """A trestle rack with a ridge beam: blanket, cavalry saddle with stirrups and girth, a bridle on the end peg."""
    wd = wood('oak', key='rack_oak', color='#7c5632'); lt = leather('#6a3416', rough=.36, wear=.6); dk = leather('#3c2010'); ir = metal('steel', key='tack_steel'); br = metal('brass'); o = []
    Z = .9
    for sx in (-1, 1):
        x = sx * .36
        for sy in (-1, 1): o.append(tube(wd, [(x, sy * .25, .0), (x, sy * .04, Z - .04)], .03, 8, radii=[.032, .027]))
        o.append(box(wd, .05, .34, .045, x, 0, .3, bevel=.008)); o.append(box(wd, .07, .14, .06, x, 0, Z - .06, bevel=.008))
    o.append(box(wd, .76, .05, .045, 0, 0, .29, bevel=.008))
    o.append(extrude(wd, [(-.1, Z - .03), (-.03, Z + .02), (.03, Z + .02), (.1, Z - .03)], .9, 'x', 0, 0, 0, bevel=.008, grain='x'))

    def over(u, v, half, drop, lift, x0, x1, wave=0.0):
        """A sheet lying over the ridge: u along the beam, v from the front hem over to the back hem."""
        x = x0 + (x1 - x0) * u; s = (v - .5) * 2; a = abs(s)
        y = math.copysign(half * min(1, a * 1.7) ** .8, s) + wave * math.sin(u * 11) * max(0, a - .5)
        z = Z + lift - drop * max(0, a - .25) ** 1.25 / .75 ** 1.25 + .012 * (1 - min(1, a * 3))
        return (x, y, z)
    wool = cloth('wool', '#7c2e22', key='saddle_blanket'); stripe = cloth('wool', '#c3a566', key='saddle_stripe')
    o.append(grid(wool, 1, 1, 12, 20, lambda u, v: over(u, v, .17, .3, .03, -.34, .3, .012), thick=.012))
    for a, b in ((.06, .11), (.89, .94)): o.append(grid(stripe, 1, 1, 12, 2, lambda u, v, a=a, b=b: over(u, a + (b - a) * v, .173, .303, .034, -.34, .3, .012), thick=.003))
    # skirts and flaps
    def flap(u, v):
        x0, x1, lift = -.27, .2, .05
        s = (v - .5) * 2; a = abs(s); round_ = max(0, a - .6) / .4
        x = x0 + .07 * round_ ** 2 + (x1 - x0 - .13 * round_ ** 2) * u
        return (x, over(u, v, .19, .24, lift, x0, x1)[1], over(u, v, .19, .24, lift, x0, x1)[2])
    o.append(grid(lt, 1, 1, 12, 20, flap, thick=.011))
    for v in (.02, .98): o.append(tube(dk, [flap(i / 10, v) for i in range(11)], .007, 5))
    # the seat: deep in the middle, rising to pommel (-x) and cantle (+x)
    rings = []
    for x, w, h, z in ((-.24, .045, .06, .1), (-.215, .085, .08, .085), (-.15, .115, .055, .068), (-.06, .13, .042, .06), (.04, .14, .048, .063), (.11, .14, .068, .075), (.165, .125, .085, .1), (.19, .09, .06, .14)):
        rings.append([Vector((x, w * math.cos(t), Z + z - .02 + h * math.sin(t))) for t in (math.pi * i / 10 for i in range(11))] + [Vector((x, -w * .7, Z + z - .045)), Vector((x, w * .7, Z + z - .045))])
    o.append(loft(lt, rings))
    for x, h, w in ((-.23, .17, .07), (.19, .2, .11)):  # the bound edges of pommel and cantle
        o.append(tube(dk, [(x, w * math.cos(t), Z + .05 + (h - .05) * math.sin(t)) for t in (math.pi * i / 10 for i in range(11))], .012, 6))
    o.append(tube(br, [(-.232, 0, Z + .165), (-.262, 0, Z + .2), (-.262, 0, Z + .215)], .009, 6)); o.append(P.lathe(br, [(0, 0), (.02, .004), (.022, .012), (0, .018)], 12, -.262, 0, Z + .21))
    # stirrup leathers and irons, girth
    for sy in (-1, 1):
        y = sy * .215
        o.append(tube(dk, [(-.07, sy * .12, Z + .1), (-.07, sy * .2, Z + .0), (-.07, y, Z - .14), (-.07, y + sy * .008, Z - .4)], .024, 6, smooth_path=2, flat=.22))
        o.append(tube(br, [(-.095, y + sy * .012, Z - .2), (-.045, y + sy * .012, Z - .2), (-.045, y + sy * .012, Z - .25), (-.095, y + sy * .012, Z - .25)], .004, 4, closed=True))
        c = Vector((-.07, y + sy * .008, Z - .475))
        o.append(tube(ir, [c + Vector((.062 * math.sin(t), 0, .07 * math.cos(t) if math.cos(t) > -.5 else -.042)) for t in (2 * math.pi * i / 16 for i in range(16))], .0085, 6, closed=True))
        o.append(box(ir, .11, .045, .012, c.x, c.y, c.z - .055, bevel=.003))
        for i in range(4): o.append(tube(dk, [(.06 + i * .022, sy * .2, Z - .13), (.06 + i * .022, sy * .205, Z - .2)], .004, 4))
    o.append(tube(cloth('canvas', '#b3a07a', key='girth'), [(.07, -.21, Z - .1), (.07, -.16, .5), (.07, -.02, .43), (.07, .13, .48), (.07, .21, Z - .1)], .042, 8, smooth_path=3, flat=.12))
    # bridle on the end peg
    o.append(P.rod(wd, .02, .11, .42, 0, Z - .02, axis='x')); px = .505
    for dx, dy, low in ((0, .07, .38), (.012, -.08, .44), (-.012, .025, .3)):
        o.append(tube(dk, [(px + dx, 0, Z + .005), (px + dx + .008, dy * .7, Z - .12), (px + dx + .012, dy, Z - .3), (px + dx + .006, dy * .6, low)], .012, 5, smooth_path=3, flat=.3))
    o.append(tube(dk, [(px + .02, -.085, Z - .22), (px + .026, 0, Z - .25), (px + .02, .075, Z - .22)], .01, 5, smooth_path=3, flat=.35))
    for y in (-.05, .045): o.append(tube(ir, [(px + .015, y + .035 * math.cos(t), .33 + .035 * math.sin(t)) for t in (2 * math.pi * i / 12 for i in range(12))], .006, 5, closed=True))
    o.append(tube(ir, [(px + .015, -.05, .33), (px + .015, .045, .33)], .007, 5))
    for y, z in ((.066, Z - .26), (-.08, Z - .27)): o.append(tube(br, [(px + .022, y - .018, z + .02), (px + .022, y + .018, z + .02), (px + .022, y + .018, z - .02), (px + .022, y - .018, z - .02)], .0035, 4, closed=True))
    return o


def horseshoe_board():
    """A plank board on the wall: shoes on nails, a curry comb, a dandy brush, a coil of rope and a halter."""
    pl = [wood('pine', key=f'tackplank{i}', color=c, tex='weathered_planks', scale=.8, wear=.5) for i, c in enumerate(('#8a6a45', '#7a5b39', '#94744c'))]
    ir = metal('iron', key='shoe_iron', color='#4a4642', spots=.3); steel = metal('steel', key='tack_steel'); dk = leather('#4a2812'); rope = cloth('canvas', '#b59f70', key='hemp'); o = []
    W, H = 1.1, .72
    for i in range(3):
        o.append(box(pl[i], W, .024, H / 3 - .006, 0, 0, i * H / 3, bevel=.006, grain='x'))
    for x in (-W / 2 + .09, W / 2 - .09):
        o.append(box(wood('dark'), .065, .02, H + .03, x, -.018, -.015, bevel=.005))
        for z in (.04, H / 2, H - .04): o.append(screw(ir, x, -.028, z, r=.011))

    def shoe(x, z, turn, s=1.0):
        outer = [(.062 * math.sin(a) * (1 + .06 * math.cos(a)), .068 * math.cos(a)) for a in (math.radians(-150 + 300 * i / 14) for i in range(15))]
        inner = [(.038 * math.sin(a), .046 * math.cos(a) - .004) for a in (math.radians(150 - 300 * i / 14) for i in range(15))]
        q = [extrude(ir, outer + inner, .013, 'y', 0, 0, 0, bevel=.003)]
        for a in (-112, -78, -45, 45, 78, 112):
            t = math.radians(a); q.append(box(mat('nail_hole', '#0c0a09', rough=.9, grime=0), .006, .002, .011, .05 * math.sin(t), -.0075, .057 * math.cos(t) - .0055))
        for sx in (-1, 1): q.append(box(ir, .022, .016, .014, sx * .025, 0, -.064, bevel=.003))
        move(q, 0, 0, 0, ry=turn, s=s); move(q, x, -.022, z); o.extend(q); o.append(screw(steel, x, -.028, z + .058 * s, r=.008))
    for x, z, t, s in ((-.3, .58, .06, 1), (-.14, .58, -.08, 1), (.02, .58, .04, 1), (.18, .58, -.03, .88), (.31, .58, .1, .88), (-.3, .39, -.05, 1.1)): shoe(x, z, t, s)
    # curry comb
    o.append(box(steel, .13, .014, .095, -.12, -.02, .14, bevel=.004))
    for i in range(6): o.append(box(steel, .118, .008, .006, -.12, -.03, .147 + i * .016))
    o.append(tube(wood('dark'), [(-.055, -.028, .187), (-.01, -.03, .187), (.012, -.03, .187)], .013, 8, radii=[.006, .013, .012]))
    # dandy brush with bristles
    o.append(extrude(wood('oak', key='brush_oak'), [(-.085, -.02), (-.065, -.033), (.065, -.033), (.085, -.02), (.085, .02), (.065, .033), (-.065, .033), (-.085, .02)], .022, 'y', -.31, -.047, .17, bevel=.006))
    hair = mat('bristle', '#5a4128', rough=.85, noise_bump=1.0, noise_scale=300, spots=.45, spot_color='#20150c', spot_scale=200)
    for i in range(10):
        for j in range(3): o.append(P.box(hair, .011, .022, .015, -.375 + i * .0145, -.025, .147 + j * .017, taper=(.8, .9)))
    # coil of rope
    o.append(P.rod(wood('dark'), .016, .09, .2, -.09, .36, axis='y'))
    for k, (r, dy) in enumerate(((.105, -.04), (.115, -.052), (.098, -.064), (.11, -.074))):
        o.append(tube(rope, [(.2 + r * math.sin(a) * .85, dy - .004 * math.sin(a * 2 + k), .36 - r * 1.1 + r * 1.1 * math.cos(a) + .012 * k) for a in (2 * math.pi * i / 16 for i in range(16))], .0095, 5, closed=True))
    o.append(tube(rope, [(.27, -.075, .28), (.3, -.06, .16), (.28, -.05, .05)], .0095, 5, smooth_path=3))
    # halter
    o.append(P.rod(wood('dark'), .016, .07, .4, -.07, .5, axis='y'))
    o.append(tube(dk, [(.4, -.055, .52), (.46, -.05, .42), (.47, -.045, .25), (.4, -.045, .13), (.33, -.045, .25), (.34, -.05, .42)], .014, 5, closed=True, smooth_path=3, flat=.3))
    o.append(tube(dk, [(.34, -.052, .3), (.4, -.055, .29), (.47, -.052, .3)], .014, 5, flat=.3))
    o.append(tube(steel, [(.4 + .022 * math.cos(a), -.05, .11 + .022 * math.sin(a)) for a in (2 * math.pi * i / 10 for i in range(10))], .0045, 5, closed=True))
    return o


def pitchfork_and_broom():
    """Resting on a pegged wall rail: a three-tined fork on an ash shaft and a bound birch broom."""
    ash = wood('pine', key='ash', color='#b5915f', rough=.5, wear=.3); iron = metal('steel', key='fork_steel', color='#6f6c66', spots=.35); twig = mat('birch', '#6e5034', rough=.85, noise_bump=.6, noise_scale=90, spots=.3, spot_color='#3a2616'); wire = metal('iron'); o = []
    a, b = Vector((-.36, -.22, .28)), Vector((-.24, .19, 1.55)); d = (b - a).normalized()
    o.append(tube(ash, [a, a.lerp(b, .5), b], .019, 10, radii=[.019, .018, .017]))
    o.append(P.lathe(ash, [(0, -.015), (.02, -.008), (.022, .004), (.014, .018), (0, .02)], 12, b.x, b.y, b.z))
    o.append(tube(iron, [a + d * .06, a - d * .03, a - d * .08], .022, 10, radii=[.021, .024, .012]))
    hub = a - d * .08; side = Vector((1, -.3, 0)).normalized()
    for k in (-1, 0, 1):
        p1 = hub - d * .03 + side * k * .06; p2 = hub - d * .11 + side * k * .075; tip = Vector((p2.x - d.x * .1, p2.y - d.y * .12, .008))
        o.append(tube(iron, [hub, p1, p2, tip], .0075, 6, smooth_path=3, radii=[.009, .0085, .007, .0015]))
    a, b = Vector((.3, -.16, .42)), Vector((.18, .2, 1.5)); d = (b - a).normalized()
    o.append(tube(ash, [a - d * .08, b], .018, 10))
    s1 = d.cross(Vector((0, 1, 0))).normalized(); s2 = d.cross(s1).normalized(); rnd = random.Random(7)
    for i in range(64):
        t = rnd.random() * 6.283; r = rnd.random() ** .5
        p0 = a + (s1 * math.cos(t) + s2 * math.sin(t)) * r * .028 + d * .03
        foot = a - d * .34 + (s1 * math.cos(t) * .13 + s2 * math.sin(t) * .07) * r
        foot.z = max(.004, foot.z + rnd.uniform(-.03, .03))
        o.append(tube(twig, [p0, foot], .005, 3, cap=False, radii=[.0065, .0022]))
    for k in (-.035, .0, .035):
        c = a + d * k
        o.append(tube(wire, [c + (s1 * math.cos(t) + s2 * math.sin(t)) * (.036 + max(0, -k) * .18) for t in (2 * math.pi * i / 14 for i in range(14))], .0045, 5, closed=True))
    # the wall rail they rest on, a pair of pegs for each
    rail = wood('oak', key='tool_rail', color='#6a4626', wear=.6); z = 1.4
    o.append(box(rail, .84, .035, .12, 0, .232, z - .055, bevel=.008, grain='x'))
    for x in (-.37, .37): o.append(screw(wire, x, .214, z + .005, r=.014))
    for x, y in ((-.252, .143), (.19, .166)):
        for sx in (-1, 1): o.append(tube(rail, [(x + sx * .036, .225, z - .012), (x + sx * .036, y - .045, z), (x + sx * .036, y - .06, z + .018)], .012, 6))
    return o


# the doorway: leaves W wide, the lower from Z0 to the split, the upper above it
W, Z0, SPLIT, TOP = 1.2, .03, 1.2, 2.16


def stable_door():
    """The frame of a Dutch door: heavy posts on stone blocks, lintel with a drip board, braces pegged in the corners."""
    wd = wood('dark', key='door_frame', color='#4e3624', rough=.6, wear=.6); stone = mat('stone', '#8f897c', rough=.9, noise_bump=1.0, noise_scale=45, spots=.3, spot_color='#62604e', spot_scale=12, grime=.7, bevel=.01); ir = metal('iron'); o = []
    for sx in (-1, 1):
        x = sx * (W / 2 + .075)
        o.append(box(stone, .18, .22, .1, x, 0, 0, bevel=.02)); o.append(box(wd, .14, .16, TOP + .02, x, 0, .09, bevel=.012, grain='z'))
        o.append(box(wd, .03, .03, TOP - .1, sx * (W / 2 + .012), .035, .09, bevel=.006, grain='z'))
        o.append(tube(wd, [(sx * (W / 2 + .03), 0, TOP - .22), (sx * (W / 2 - .2), 0, TOP + .02)], .035, 8, flat=.7))
        for z in (TOP - .24, TOP + .16): o.append(screw(wood('oak', key='peg'), x, -.082, z, r=.018))
        for z in (.45, .93, 1.45, 1.93): o.append(box(ir, .045, .014, .05, sx * (W / 2 + .022), -.078, z - .025, bevel=.004))  # the hinge pins
    o.append(box(wd, W + .42, .17, .17, 0, 0, TOP + .08, bevel=.014, grain='x'))
    o.append(box(wd, W + .48, .24, .035, 0, -.02, TOP + .25, bevel=.008, grain='x'))
    o.append(box(stone, W + .02, .18, .03, 0, 0, 0, bevel=.01))
    return o


def _leaf(z0, z1, latch):
    """About its hinge line (the left jamb): planks, a ledge-and-brace, strap hinges and a latch."""
    pl = [wood('oak', key=f'doorplank{i}', color=c, tex='weathered_planks', scale=.7, wear=.6, rough=.75) for i, c in enumerate(('#7d5a38', '#6e4d30', '#866240'))]
    led = wood('oak', key='door_ledge', color='#70502f'); ir = metal('iron'); o = []; n = 7; bw = (W - .01) / n; h = z1 - z0; rnd = random.Random(int(z0 * 10) + 3)
    for i in range(n):
        o.append(box(pl[(i + latch) % 3], bw - .006, .035, h - rnd.random() * .008, .005 + bw * (i + .5), 0, z0, bevel=.007, grain='z'))
    lo, hi = z0 + .09, z1 - .16
    for z in (lo, hi): o.append(box(led, W - .05, .028, .11, W / 2, -.031, z, bevel=.006, grain='x'))
    o.append(tube(led, [(.07, -.032, lo + .1), (W - .09, -.032, hi + .01)], .05, 4, flat=.3))
    for z in (lo + .055, hi + .055):
        o.append(extrude(ir, [(0, -.03), (.5, -.02), (.54, -.035), (.6, 0), (.54, .035), (.5, .02), (0, .03)], .008, 'y', .01, -.049, z, bevel=.002))
        o.append(P.rod(ir, .019, .09, .0, -.052, z - .045, seg=8))
        for x in (.08, .2, .32, .44, .55): o.append(screw(ir, x, -.054, z, r=.01))
        for x in (W - .12, W - .25): o.append(screw(ir, x, -.047, z, r=.01))
    z = (z0 + z1) / 2 - .02
    o.append(box(ir, .26, .012, .03, W - .16, -.028 - .018, z, bevel=.003)); o.append(tube(ir, [(W - .24, -.05, z + .015), (W - .24, -.08, z + .015), (W - .24, -.085, z - .03), (W - .24, -.052, z - .05)], .007, 6, smooth_path=3))
    o.append(box(ir, .03, .016, .09, W - .03, -.046, z - .03, bevel=.003)); o.append(screw(ir, W - .03, -.056, z - .015)); o.append(screw(ir, W - .03, -.056, z + .045))
    return o


def stable_door_bottom(): return _leaf(0, SPLIT - Z0 - .008, 0)


def stable_door_top(): return _leaf(0, TOP - SPLIT - .01, 1)


ITEMS = {
    'hay_bale_stack': dict(build=hay_bale_stack, tris=7600, hero=True, density=1.0, label='Hay bales', spots=[dict(verb='hide', at=[0, 0, -.55], face=0)]),
    'saddle_rack': dict(build=saddle_rack, tris=6000, hero=True, density=1.3, label='Saddle rack'),
    'horseshoe_board': dict(build=horseshoe_board, tris=4900, density=1.4, label='Tack board', solid=False),
    'pitchfork_and_broom': dict(build=pitchfork_and_broom, tris=2000, density=1.3, label='Pitchfork and broom', solid=False),
    'stable_door': dict(build=stable_door, tris=1600, density=1.0, label='Stable door', solid=False, centre=False, spots=[dict(verb='open', at=[0, 0, .9], face=180)],
                        parts={'top': dict(item='stable_door_top', at=[-W / 2, SPLIT, 0], turn=dict(axis='y', deg=-100)), 'bottom': dict(item='stable_door_bottom', at=[-W / 2, Z0, 0], turn=dict(axis='y', deg=-100))}),
    'stable_door_top': dict(build=stable_door_top, tris=1700, density=1.0, label='Upper half door', partOf='stable_door', ground=False, centre=False),
    'stable_door_bottom': dict(build=stable_door_bottom, tris=1700, density=1.0, label='Lower half door', partOf='stable_door', ground=False, centre=False),
}
