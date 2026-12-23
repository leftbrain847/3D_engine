"""Extra shop fittings: a free-standing cashier's cage."""
import math
from parts import *


def mahog(**o): return wood('mahogany', **{'color': '#4c2819', 'wear': .25, 'wear_color': '#86502e', 'rough': .3, 'grime': .4, **o})
def brass(): return metal('brass', wear=.35, spots=.14)


def marble(key, base, vein, scale=3.0):
    """Veined polished stone: a noise ridge of the second colour through the first."""
    m = mat(key, base, rough=.14, grime=.45, blotch=.12)
    if '_veined' not in m:
        m['_veined'] = 1; N, L = m.node_tree.nodes, m.node_tree.links; bs = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); was = bs.inputs[0].links[0].from_socket
        t = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 9; n.inputs['Distortion'].default_value = 1.6; L.new(t.outputs['Object'], n.inputs['Vector'])
        r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .45; e[0].color = (0, 0, 0, 1); e[1].position = .5; e[1].color = (1, 1, 1, 1); k = e.new(.56); k.color = (0, 0, 0, 1); L.new(n.outputs[0], r.inputs[0])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(r.outputs[0], mx.inputs[0]); L.new(was, mx.inputs[6]); mx.inputs[7].default_value = srgb(vein); L.new(mx.outputs[2], bs.inputs[0])
    return m


def ring_board(o, m, x, y, z, w, h, b, t):
    """A mitred moulding round a rectangle whose foot is at z."""
    out = [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)]; inn = [(-w / 2 + b, b), (-w / 2 + b, h - b), (w / 2 - b, h - b), (w / 2 - b, b)]
    o.append(extrude(m, out, t, 'y', x, y, z, holes=[inn]))


def gilt(): return metal('gold', wear=.3, spots=.12)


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
    'teller_cage': dict(build=teller_cage, label="Cashier's cage", hero=True, tris=5000, density=1.0, spots=[dict(verb='use', at=[0, 0, .75], face=180), dict(verb='hide', at=[0, 0, -.15], face=0)]),
}
