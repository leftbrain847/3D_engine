"""The bank: a teller counter behind brass grilles, the round vault door and a free-standing cashier's cage."""
import math
from parts import *
from items.town_trades import mahog, brass, disc, spoked, marble, ring_board, gilt


def bank_counter():
    """Three metres of teller counter: panelled mahogany, marble top, a brass grille with two arched wickets."""
    m = mahog(); br = brass(); o = []; W = 3.0; D = .7
    top_m = marble('counter_marble', '#2f4a40', '#b9c4b4', 4.0)
    o.append(box(mahog(color='#2a150c', key='plinth_wood'), W, D - .04, .11, 0, 0, 0, bevel=.01))
    o.append(box(m, W - .04, D - .1, .92, 0, .01, .11, bevel=.004, grain='x'))
    f = .01 - (D - .1) / 2
    for i in range(5):
        x = -W / 2 + .02 + (i + .5) * (W - .04) / 5; w = (W - .04) / 5
        ring_board(o, m, x, f - .012, .2, w - .14, .68, .05, .03)
        o.append(box(m, w - .3, .02, .52, x, f - .006, .28, bevel=.012, grain='z'))
    for i in range(6):
        x = -W / 2 + .055 + i * (W - .11) / 5
        o.append(box(m, .085, .03, .8, x, f - .012, .14, bevel=.008, grain='z'))
        o.append(box(m, .11, .05, .08, x, f - .018, .94, bevel=.012)); o.append(disc(br, .022, .012, x, f - .042, .98, 14, .003))
    o.append(box(m, W, D - .04, .045, 0, 0, 1.03, bevel=.014, seg=2, grain='x'))
    o.append(box(top_m, W + .08, D + .08, .045, 0, -.01, 1.075, bevel=.014, seg=2))
    o.append(tube(br, [(-W / 2 + .05, -D / 2 - .075, .22), (W / 2 - .05, -D / 2 - .075, .22)], .022, 12))
    for x in (-1.3, -.45, .45, 1.3): o.append(tube(br, [(x, f, .16), (x, -D / 2 - .075, .16), (x, -D / 2 - .075, .22)], .012, 8))
    # the grille: posts, a top rail, bars, two wickets
    top = 1.12; gy = -.16; wickets = (-.75, .75)
    for x in (-W / 2 + .04, -.2, .2, W / 2 - .04):
        o.append(box(m, .09, .09, .92, x, gy, top, bevel=.012, grain='z'))
        o.append(lathe(br, [(.045, 0), (.02, .02), (.034, .05), (.042, .075), (.02, .1), (0, .12)], 14, x, gy, top + .99))
    o.append(box(m, W + .02, .11, .075, 0, gy, top + .91, bevel=.02, seg=2, grain='x'))
    for z in (top + .012, top + .74): o.append(box(br, W - .1, .022, .022, 0, gy, z, bevel=.005))
    x = -W / 2 + .14
    while x < W / 2 - .1:
        if abs(abs(x) - .2) > .07:
            wk = [c for c in wickets if abs(x - c) < .25]
            z0 = top + .02
            if wk: z0 = top + .31 + math.sqrt(max(0, .25 ** 2 - (x - wk[0]) ** 2)) * .72
            o.append(tube(br, [(x, gy, z0), (x, gy, top + .91)], .0085, 6))
            o.append(lathe(br, [(0, -.02), (.016, 0), (0, .02)], 8, x, gy, top + .83))
        x += .095
    for c in wickets:
        o.append(tube(br, [(c - .25, gy, top), (c - .25, gy, top + .31)] + [(c - .25 * math.cos(a), gy, top + .31 + .18 * math.sin(a)) for a in (i * math.pi / 12 for i in range(1, 12))] + [(c + .25, gy, top + .31), (c + .25, gy, top)], .017, 10))
        o.append(box(br, .44, .34, .012, c, gy - .03, top + .001, bevel=.004))
        for s in (-1, 1): o.append(tube(br, [(c + s * .06, gy, top + .49), (c + s * .12, gy, top + .56), (c + s * .08, gy, top + .6), (c + s * .05, gy, top + .57)], .0075, 6, smooth_path=4))
    o.append(box(br, .3, .014, .075, 0, gy - .05, top + .79, bevel=.004))
    for k, ww in enumerate((.22, .15)): o.append(box(mat('plate_ink', '#1b130c', grime=0), ww, .002, .012, 0, gy - .058, top + .838 - k * .028))
    # behind the glass: a ledger, coins, a stamp
    o.append(box(leather('#4a1a12', key='bank_ledger'), .34, .26, .045, .75, .1, top, bevel=.008)); o.append(box(mat('paper', '#ddd3b6', rough=.9), .31, .24, .008, .75, .1, top + .046))
    for i in range(5): o.append(lathe(gilt(), [(.022, 0), (.022, .012 * (i % 3 + 1)), (0, .012 * (i % 3 + 1))], 12, -.82 + i * .05, -.2, top + .012))
    o.append(lathe(m, [(.028, 0), (.028, .02), (.012, .03), (.02, .07), (0, .085)], 12, -.5, .05, top))
    return o


VZ, VR = 1.2, .82   # the vault door's centre height and radius


def vault_door():
    """The strongroom: a steel surround with a round opening, riveted, with its hinge post. The door is a part."""
    st = paint('#4a4f4c', over='#6a5a48', chips=.25, rough=.4, key='vault_frame', metal=.5); ir = metal('steel', color='#77756f'); br = brass(); o = []; W, H = 2.2, 2.34
    hole = [((VR + .02) * math.cos(a), VZ + (VR + .02) * math.sin(a)) for a in (-i * math.pi / 24 for i in range(48))]
    o.append(extrude(st, [(-W / 2, 0), (W / 2, 0), (W / 2, H), (-W / 2, H)], .22, 'y', 0, .13, 0, bevel=.02, holes=[hole]))
    o.append(box(mat('vault_dark', '#17130f', rough=.7), 1.74, .02, 1.74, 0, .23, VZ - .87))
    for z in (VZ - .4, VZ, VZ + .4):
        o.append(box(ir, 1.5, .14, .025, 0, .15, z - .2, bevel=.004))
        for i in range(5): o.append(box(gilt(), .2, .09, .055, -.52 + i * .26, .16, z - .175, bevel=.012))
    for r, t, m_ in ((VR + .06, .035, ir), (VR + .15, .018, br)): o.append(tube(m_, [(r * math.cos(a), .015, VZ + r * math.sin(a)) for a in (i * math.pi / 24 for i in range(48))], t, 8, closed=True))
    for i in range(24):
        a = i * math.pi / 12 + .13; o.append(disc(ir, .025, .016, (VR + .115) * math.cos(a), .022, VZ + (VR + .115) * math.sin(a), 10, .006))
    for x in (-W / 2 + .09, W / 2 - .09):
        for k in range(7): o.append(disc(ir, .028, .018, x, .022, .12 + k * (H - .24) / 6, 10, .007))
    o.append(box(st, W + .1, .3, .08, 0, .13, H, bevel=.016)); o.append(box(st, W + .06, .3, .07, 0, .13, 0, bevel=.014))
    hx = -VR - .12
    for z in (VZ - .52, VZ + .42):
        o.append(rod(ir, .055, .16, hx, -.08, z)); o.append(box(ir, .14, .1, .12, hx - .03, -.02, z + .02, bevel=.016))
    return o


def vault_leaf():
    """The round door, about its hinge (the origin, at the hinge's foot level with the door's centre minus its radius)."""
    st = paint('#565c58', over='#6a5a48', chips=.2, rough=.3, key='vault_leaf', metal=.6); ir = metal('steel', color='#8a877f'); br = brass(); o = []; cx, cz = VR + .12, VR
    o.append(disc(st, VR, .2, cx, .06, cz, 56, .03))
    for r, y, t in ((VR - .07, -.14, .022), (VR - .2, -.14, .012), (.3, -.15, .016)): o.append(tube(ir, [(cx + r * math.cos(a), y, cz + r * math.sin(a)) for a in (i * math.pi / 24 for i in range(48))], t, 8, closed=True))
    o.append(disc(st, VR - .22, .03, cx, -.135, cz, 48, .01))
    for i in range(20): a = i * math.pi / 10; o.append(disc(br, .024, .02, cx + (VR - .135) * math.cos(a), -.14, cz + (VR - .135) * math.sin(a), 10, .006))
    for i in range(10):  # the bolts at the rim
        a = i * math.pi / 5 + .3
        o.append(tube(ir, [(cx + (VR - .06) * math.cos(a), -.04, cz + (VR - .06) * math.sin(a)), (cx + (VR + .045) * math.cos(a), -.04, cz + (VR + .045) * math.sin(a))], .032, 10))
    o.append(disc(br, .2, .025, cx, -.165, cz, 32, .008))
    o.append(tube(br, [(cx, -.17, cz), (cx, -.27, cz)], .045, 16))
    spoked(o, br, cx, -.25, cz, .34, 5, .024, .065)
    for k in range(5): a = k * 2 * math.pi / 5; o.append(lathe(br, [(0, -.03), (.024, -.02), (.03, .01), (.02, .03), (0, .036)], 12, cx + .365 * math.cos(a), -.25, cz + .365 * math.sin(a)))
    for s in (-1, 1):  # two combination dials
        x = cx + s * .26
        o.append(disc(br, .075, .024, x, -.165, cz + .38, 24, .006)); o.append(disc(metal('nickel'), .05, .035, x, -.189, cz + .38, 24, .008)); o.append(disc(metal('nickel'), .018, .03, x, -.224, cz + .38, 14, .006))
    o.append(box(br, .42, .014, .1, cx, -.166, cz - .52, bevel=.004))
    for k, ww in enumerate((.32, .22)): o.append(box(mat('plate_ink', '#1b130c', grime=0), ww, .002, .016, cx, -.175, cz - .455 - k * .04))
    for z in (cz - .52, cz + .42):  # hinge arms
        o.append(box(ir, VR + .14, .05, .11, (VR + .14) / 2 - .02, -.165, z + .03, bevel=.014)); o.append(rod(ir, .06, .17, 0, -.08, z + .0))
        for x in (.2, .42): o.append(disc(ir, .028, .018, x, -.19, z + .085, 10, .007))
    return o


def teller_cage():
    """A free-standing cashier's cage: panelled mahogany to the counter, brass bars on the front and sides under a moulded
    cornice, an arched wicket over a marble ledge, the cash drawer, a plate, and the back left open for the clerk."""
    m = mahog(); br = brass(); o = []; W, D = 1.3, .95; hc, top = 1.04, 2.14
    top_m = marble('counter_marble', '#2f4a40', '#b9c4b4', 4.0)
    plinth = mahog(color='#2a150c', key='plinth_wood')
    o.append(box(plinth, W + .04, .08, .1, 0, -D / 2 + .03, 0, bevel=.01, grain='x'))
    for s in (-1, 1): o.append(box(plinth, .08, D - .02, .1, s * (W / 2 - .02), .01, 0, bevel=.01, grain='y'))
    o.append(box(m, W - .06, .045, hc - .1, 0, -D / 2 + .03, .1, bevel=.004, grain='x'))
    for x in (-W / 4 + .01, W / 4 - .01):
        ring_board(o, m, x, -D / 2 - .002, .2, W / 2 - .17, .7, .05, .028)
        o.append(box(m, W / 2 - .33, .02, .52, x, -D / 2 + .004, .29, bevel=.012, grain='z'))
    for s in (-1, 1):
        x = s * (W / 2 - .03)
        o.append(box(m, .045, D - .1, hc - .1, x, 0, .1, bevel=.004, grain='y'))
        for y in (-D / 4 + .01, D / 4):
            o.append(box(m, .02, D / 2 - .14, .66, x + s * .026, y, .22, bevel=.012, grain='z'))
    posts = [(-W / 2 + .03, -D / 2 + .03), (W / 2 - .03, -D / 2 + .03), (-W / 2 + .03, D / 2 - .03), (W / 2 - .03, D / 2 - .03)]
    for x, y in posts:
        o.append(box(m, .085, .085, top, x, y, 0, bevel=.012, grain='z'))
        o.append(box(m, .11, .11, .07, x, y, hc - .04, bevel=.014))
        o.append(lathe(br, [(.035, 0), (.016, .015), (.028, .04), (.034, .062), (.016, .085), (0, .1)], 14, x, y, top + .1))
    # the cornice on three sides and a rail across the open back
    o.append(box(m, W + .08, .13, .08, 0, -D / 2 + .03, top, bevel=.022, seg=2, grain='x'))
    o.append(box(m, W + .04, .1, .03, 0, -D / 2 + .03, top + .08, bevel=.008, grain='x'))
    for s in (-1, 1):
        o.append(box(m, .12, D - .06, .075, s * (W / 2 - .03), 0, top, bevel=.022, seg=2, grain='y'))
    o.append(box(m, W - .1, .06, .06, 0, D / 2 - .03, top + .01, bevel=.012, grain='x'))
    o.append(box(top_m, W - .02, .24, .04, 0, -D / 2 - .01, hc, bevel=.012, seg=2))
    for s in (-1, 1): o.append(box(m, .09, D - .1, .04, s * (W / 2 - .03), .02, hc, bevel=.01, grain='y'))
    gy = -D / 2 + .03; WR = .2; spring = hc + .34
    for z in (hc + .06, top - .2):
        o.append(box(br, W - .09, .022, .022, 0, gy, z + (.6 if z < hc + .5 else 0), bevel=.005))
        for s in (-1, 1): o.append(box(br, .022, D - .1, .022, s * (W / 2 - .03), 0, z + (.6 if z < hc + .5 else 0), bevel=.005))
    x = -W / 2 + .115
    while x < W / 2 - .09:
        z0 = spring + math.sqrt(max(0, WR ** 2 - x * x)) * 1.0 + .02 if abs(x) < WR else hc + .045
        o.append(tube(br, [(x, gy, z0), (x, gy, top)], .0085, 6))
        o.append(lathe(br, [(0, -.02), (.016, 0), (0, .02)], 8, x, gy, top - .1))
        x += .087
    for s in (-1, 1):
        for i in range(8):
            y = -D / 2 + .13 + i * (D - .26) / 7
            o.append(tube(br, [(s * (W / 2 - .03), y, hc + .045), (s * (W / 2 - .03), y, top)], .0085, 6))
    arch = [(-WR, gy, hc + .04), (-WR, gy, spring)] + [(-WR * math.cos(a), gy, spring + WR * math.sin(a)) for a in (i * math.pi / 12 for i in range(1, 12))] + [(WR, gy, spring), (WR, gy, hc + .04)]
    o.append(tube(br, arch, .018, 10))
    for s in (-1, 1): o.append(tube(br, [(s * .2, gy, top - .2), (s * .3, gy, top - .1), (s * .25, gy, top - .05), (s * .21, gy, top - .09)], .0075, 6, smooth_path=4))
    o.append(box(br, .46, .018, .11, 0, gy - .08, top - .015, bevel=.006))
    ink = mat('plate_ink', '#1b130c', grime=0)
    for k, ww in enumerate((.34, .22)): o.append(box(ink, ww, .002, .016, 0, gy - .09, top + .052 - k * .035))
    # inside: the clerk's shelf with its drawer, ledger, coin stacks, a moneybag and a stool
    o.append(box(m, W - .1, .34, .035, 0, -D / 2 + .22, .86, bevel=.008, grain='x'))
    o.append(box(m, .5, .02, .12, -.2, -D / 2 + .39, .73, bevel=.006, grain='x'))
    o.append(lathe(br, [(0, -.018), (.018, 0), (0, .018)], 10, -.2, -D / 2 + .41, .79))
    o.append(box(leather('#4a1a12', key='bank_ledger'), .3, .22, .045, .25, -D / 2 + .22, .895, bevel=.008))
    o.append(box(mat('paper', '#ddd3b6', rough=.9), .27, .2, .008, .25, -D / 2 + .22, .94))
    for i in range(6): o.append(lathe(gilt(), [(.022, 0), (.022, .012 * (i % 3 + 1)), (0, .012 * (i % 3 + 1))], 12, -.4 + i * .052, -D / 2 + .16, .895))
    o.append(lathe(cloth('canvas', '#b6a27a', key='moneybag'), [(0, 0), (.075, .005), (.095, .05), (.075, .11), (.028, .15), (.045, .19), (0, .18)], 14, -.02, -D / 2 + .27, .895))
    o.append(lathe(m, [(0, 0), (.17, 0), (.175, .02), (.16, .045), (0, .045)], 24, .12, .2, .6))
    for k in range(4):
        a = k * math.pi / 2 + .78; c, s = math.cos(a), math.sin(a)
        o.append(tube(m, [(.12 + c * .11, .2 + s * .11, .6), (.12 + c * .18, .2 + s * .18, .01)], .022, 8))
    o.append(tube(br, [(.12 + .15 * math.cos(a), .2 + .15 * math.sin(a), .2) for a in (i * math.pi / 12 for i in range(24))], .01, 6, closed=True))
    return o


ITEMS = {
    'bank_counter': dict(build=bank_counter, label='Teller counter', hero=True, tris=5000, density=1.0, spots=[dict(verb='use', at=[-.75, 0, .75], face=180), dict(verb='hide', at=[0, 0, -.7], face=0)]),
    'vault_door': dict(build=vault_door, label='Strongroom doorway', hero=True, tris=3000, density=1.0, centre=False,
                       parts={'door': dict(item='vault_door_leaf', at=[-(VR + .12), VZ - VR, -.01], turn=dict(axis='y', deg=-105))}, spots=[dict(verb='open', at=[0, 0, 1.1], face=180)]),
    'vault_door_leaf': dict(build=vault_leaf, label='Vault door', tris=3200, density=1.2, partOf='vault_door', ground=False, centre=False, solid=False),
    'teller_cage': dict(build=teller_cage, label="Cashier's cage", hero=True, tris=5000, density=1.0, spots=[dict(verb='use', at=[0, 0, .75], face=180), dict(verb='hide', at=[0, 0, -.15], face=0)]),
}
