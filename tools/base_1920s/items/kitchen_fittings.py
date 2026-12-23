"""The kitchen's fittings: butcher's block, enamel sink, hanging pan rack and wine rack."""
import math, random
import numpy as np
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


def picture(name, rgba):
    """A painted RGBA array (row 0 at the bottom) as a packed image."""
    h, w = rgba.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=True); img.pixels.foreach_set(np.ascontiguousarray(rgba, np.float32).ravel()); img.pack(); return img


def overlay(m, name, rgba, axes=(0, 2), box_=None, depth=None, uv=None, bump=0.0, repeat=False, facing=None):
    """Lay a painted picture over a material: by world position (box_ = u0, v0, width, height on `axes`,
    depth = axis, low, high) or by a UV layer. Alpha says how much; bump cuts the painted marks in."""
    N, L = m.node_tree.nodes, m.node_tree.links
    if name in N: return
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    def math_(op, a, c):
        n = N.new('ShaderNodeMath'); n.operation = op
        for i, v in enumerate((a, c)):
            if hasattr(v, 'links'): L.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]
    t = N.new('ShaderNodeTexImage'); t.name = name; t.image = picture(name, rgba); t.extension = 'REPEAT' if repeat else 'CLIP'
    mask = 1.0
    if uv:
        u = N.new('ShaderNodeUVMap'); u.uv_map = uv; L.new(u.outputs[0], t.inputs[0])
    else:
        geo = N.new('ShaderNodeNewGeometry'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sp.inputs[0]); cv = N.new('ShaderNodeCombineXYZ')
        for i in range(2): L.new(math_('DIVIDE', math_('SUBTRACT', sp.outputs[axes[i]], box_[i]), box_[i + 2]), cv.inputs[i])
        L.new(cv.outputs[0], t.inputs[0])
        if depth: mask = math_('MULTIPLY', math_('GREATER_THAN', sp.outputs[depth[0]], depth[1]), math_('LESS_THAN', sp.outputs[depth[0]], depth[2]))
        if facing is not None:  # only faces turned along this axis, so the picture does not smear across the others
            nr = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['True Normal'], nr.inputs[0]); mask = math_('MULTIPLY', mask, math_('GREATER_THAN', math_('MULTIPLY', nr.outputs[facing], nr.outputs[facing]), .5))
    f = math_('MULTIPLY', t.outputs['Alpha'], mask)
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; was = b.inputs['Base Color'].links[0].from_socket
    L.new(f, mx.inputs[0]); L.new(was, mx.inputs[6]); L.new(t.outputs['Color'], mx.inputs[7]); L.new(mx.outputs[2], b.inputs['Base Color'])
    if bump:
        bp = N.new('ShaderNodeBump'); bp.invert = True; bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .004
        L.new(f, bp.inputs['Height'])
        if b.inputs['Normal'].links: L.new(b.inputs['Normal'].links[0].from_socket, bp.inputs['Normal'])
        L.new(bp.outputs[0], b.inputs['Normal'])


def grid(w, h):
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); return (x + .5) / w, (y + .5) / h


def paint_on(rgba, f, color):
    """Alpha-composite `color` with coverage f onto a painted array."""
    f = np.clip(f, 0, 1)[..., None]; a0 = rgba[..., 3:4]; a = f + a0 * (1 - f)
    rgba[..., :3] = (np.asarray(color, np.float32) * f + rgba[..., :3] * a0 * (1 - f)) / np.maximum(a, 1e-5); rgba[..., 3:4] = a


def value_noise(w, h, cells, seed):
    g = np.random.default_rng(seed).random((cells[1] + 2, cells[0] + 2)).astype(np.float32); u, v = grid(w, h)
    x, y = u * cells[0], v * cells[1]; i, j = x.astype(int), y.astype(int); fx, fy = x - i, y - j; fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    return (g[j, i] * (1 - fx) + g[j, i + 1] * fx) * (1 - fy) + (g[j + 1, i] * (1 - fx) + g[j + 1, i + 1] * fx) * fy


def rings(seed, w=256, h=256):
    """End grain: growth rings about a pith outside the piece, pores and a drying check."""
    rnd = random.Random(seed); u, v = grid(w, h); px, py = rnd.uniform(.1, .9), rnd.choice((-.35, -.15, 1.2))
    r = np.hypot(u - px, v - py) + (value_noise(w, h, (7, 7), seed) - .5) * .07
    wave = .5 + .5 * np.cos(r * 2 * PI * rnd.uniform(9, 12) + value_noise(w, h, (4, 4), seed + 1) * 3)
    rgba = np.zeros((h, w, 4), np.float32); tone = rnd.uniform(-.05, .05)
    paint_on(rgba, np.ones((h, w), np.float32), (.66 + tone, .49 + tone, .30 + tone))
    paint_on(rgba, wave ** 4 * .85, (.34, .20, .10))
    paint_on(rgba, np.clip(value_noise(w, h, (90, 90), seed + 2) - .62, 0, 1) * 2.2, (.25, .15, .08))
    a = np.arctan2(v - py, u - px); a0 = math.atan2(.5 - py, .5 - px) + rnd.uniform(-.25, .25)
    paint_on(rgba, np.exp(-((a - a0) / .012) ** 2) * (r < abs(py - .5) + rnd.uniform(-.1, .2)) * .8, (.18, .10, .05))
    edge = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)); paint_on(rgba, np.clip(1 - edge / .045, 0, 1) * .75, (.20, .12, .06))
    return rgba


def face_uv(o, cx, cy, sx, sy, axes):
    """Map a part's end face 0..1 in its own 'ring' layer."""
    me = o.data; L = me.uv_layers.get('ring') or me.uv_layers.new(name='ring'); me.uv_layers.active = me.uv_layers['src']
    for p in me.polygons:
        for i in p.loop_indices:
            c = me.vertices[me.loops[i].vertex_index].co; L.data[i].uv = ((c[axes[0]] - cx) / sx + .5, (c[axes[1]] - cy) / sy + .5)


def arch(w, h, rise=None, n=12):
    rise = w / 2 if rise is None else rise
    return [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * math.cos(PI * i / n), h - rise + rise * math.sin(PI * i / n)) for i in range(n + 1)]


def block_marks(W, D):
    """Dark oil soaked into the middle and along the edges, blood-brown stains and the cuts of years."""
    w, h = 768, 640; u, v = grid(w, h); x, y = (u - .5) * W, (v - .5) * D; rnd = random.Random(23)
    rgba = np.zeros((h, w, 4), np.float32); n = value_noise(w, h, (16, 13), 31); n2 = value_noise(w, h, (64, 52), 32)
    for cx, cy, r, a in ((-.2, .14, .14, .6), (.23, -.17, .1, .55), (.19, .19, .075, .5), (-.25, -.2, .07, .45), (.02, 0, .2, .26)):
        d = np.hypot(x - cx, (y - cy) * 1.25) / r + (n - .5) * 1.4 + (n2 - .5) * .6
        paint_on(rgba, np.clip((1.1 - d) * 1.8, 0, 1) * a, (.16, .085, .035))
    for k in range(230):
        busy = k < 180; cx, cy = (rnd.gauss(0, .12), rnd.gauss(-.02, .09)) if busy else (rnd.uniform(-.34, .34), rnd.uniform(-.28, .28))
        ang = rnd.gauss(.35, .3) if k % 3 else rnd.gauss(1.9, .25); ln = rnd.uniform(.03, .15); dx, dy = math.cos(ang), math.sin(ang)
        along = (x - cx) * dx + (y - cy) * dy; off = -(x - cx) * dy + (y - cy) * dx
        line = np.clip(1 - np.abs(off) / .0024, 0, 1) * np.clip(1 - (np.abs(along) / (ln / 2)) ** 2, 0, 1)
        paint_on(rgba, line * rnd.uniform(.7, 1.0), (.14, .08, .035) if k % 4 else (.90, .74, .50))
    return rgba


def butcher_block():
    W, D = .72, .6; o = []; top, H = .66, .88; rnd = random.Random(7)
    woods = [wood('raw', key=f'end{i}', color=c, rough=.66, tex='oak_veneer_01', scale=4, wear=.45, grime=.55) for i, c in enumerate(('#b98a55', '#a5743f', '#c59a63', '#946535'))]
    marks = block_marks(W, D)
    for i, m in enumerate(woods):
        overlay(m, f'block_rings{i}', rings(70 + i), uv='ring')
        overlay(m, f'block_marks{i}', marks, axes=(0, 1), box_=(-W / 2, -D / 2, W, D), depth=(2, H - .06, H + .02), bump=.6, facing=2)
    dk = wood('oak', key='bb_leg', color='#7d5229')
    nx, ny = 8, 6; cw, cd = W / nx, D / ny
    for i in range(nx):
        for j in range(ny):
            x, y = -W / 2 + cw * (i + .5), -D / 2 + cd * (j + .5)
            b = box(woods[(i + 2 * j + rnd.randrange(2)) % 4], cw - .0012, cd - .0012, H - top - .004 + rnd.uniform(-.0012, .0012), x, y, top, grain='xy'[(i + j) % 2])
            face_uv(b, x, y, cw * rnd.choice((-1, 1)), cd * rnd.choice((-1, 1)), (0, 1))
            for v in b.data.vertices:
                if v.co.z > H - .03: v.co.z -= .034 * math.exp(-((v.co.x / .19) ** 2 + (v.co.y / .16) ** 2))  # dished by years of chopping
            o.append(b)
    o.append(box(mat('gap', '#2a1a0e', rough=.9), W - .01, D - .01, H - top - .05, 0, 0, top + .002))
    side = wood('oak', key='bb_side', color='#8d5f31', wear=.6)
    for sx in (-1, 1): o.append(box(side, .014, D + .012, H - top - .006, sx * (W / 2 + .004), 0, top, bevel=.006, grain='y'))
    for sy in (-1, 1): o.append(box(side, W + .024, .014, H - top - .006, 0, sy * (D / 2 + .004), top, bevel=.006, grain='x'))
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
    move(c, ry=.32); move(c, .16, -.05, H - .058, rz=-.5); o += c
    return o


def sink_marks(cx, D, top):
    """Enamel knocked off to the black iron along the rim and corners, and rust run down under each tap."""
    x0, w_, z0, h_ = cx - .4, .8, top - .22, .5; w, h = 800, 500; u, v = grid(w, h); x, z = x0 + u * w_, z0 + v * h_
    n = value_noise(w, h, (60, 38), 41); n2 = value_noise(w, h, (180, 110), 42); rnd = random.Random(19)
    front_, floor, rust = (np.zeros((h, w, 4), np.float32) for _ in range(3))
    def chip(rgba, x, y, cx_, cy_, r):
        d = np.hypot(x - cx_, (y - cy_) * 1.3) / r + (n - .5) * 1.3 + (n2 - .5) * .6
        paint_on(rgba, np.clip((1.45 - d) * 4, 0, 1) * .75, (.45, .24, .10)); paint_on(rgba, np.clip((1.0 - d) * 6, 0, 1), (.12, .10, .095))
    for sx in (-1, 1):
        xt = cx + sx * .13; wob = (value_noise(w, h, (8, 22), 43 + sx) - .5) * .022
        run = np.clip((z - (top - .19)) / .08, 0, 1) * np.clip((top + .105 - z) / .02, 0, 1)
        paint_on(rust, np.exp(-((x - xt - wob) / (.011 + .016 * np.clip(top + .1 - z, 0, 1))) ** 2) * run * (.55 + .7 * n), (.55, .27, .08))
        paint_on(rust, np.exp(-((x - xt - wob) / .0045) ** 2) * run * .7, (.36, .16, .05))
    for k in range(17): chip(front_, x, z, cx + rnd.uniform(-.36, .36), top + rnd.uniform(-.008, .012), rnd.uniform(.007, .02))
    for cx_, cz_, r in ((cx - .33, top - .12, .022), (cx + .31, top - .17, .017), (cx - .12, top - .19, .013), (cx + .2, top + .25, .014), (cx - .3, top + .2, .019)): chip(front_, x, z, cx_, cz_, r)
    xf, yf = x0 + u * w_, (v - .5) * h_
    for sx in (-1, 1):
        d = np.hypot((xf - (cx + sx * .13)) / .045, (yf - (D / 2 - .15)) / .07) + (n - .5) * 1.2
        paint_on(floor, np.clip(1.15 - d, 0, 1) * .95, (.52, .26, .08))
    d = np.hypot(xf - cx, yf - .04); paint_on(floor, np.exp(-((d - .045) / .012) ** 2) * (.3 + .6 * n), (.45, .30, .14))
    for k in range(5): chip(floor, xf, yf, cx + rnd.choice((-1, 1)) * rnd.uniform(.28, .34), rnd.uniform(-.21, .2), rnd.uniform(.008, .018))
    return front_, floor, rust, (x0, z0, w_, h_), (x0, -h_ / 2, w_, h_)


def enamel_sink():
    white = mat('enamel', '#e8e5d8', rough=.14, wear=.6, wear_color='#2a2826', wear_rough=.5, grime=.55, grime_color='#4a3a22', spots=.05, spot_color='#3a2a1c', rough_var=.04, bevel=.004)
    blue = mat('enamel_rim', '#27365c', rough=.2, wear=.5, wear_color='#201c1a', grime=.3)
    front_, floor, rust, b1, b2 = sink_marks(-.23, .5, .9)
    for m in (white, blue): overlay(m, 'sink_front', front_, box_=b1, depth=(1, -.3, .29), bump=.5)
    overlay(white, 'sink_rust', rust, box_=b1, depth=(1, .17, .29))  # only the splash plate and the basin's back wall
    overlay(white, 'sink_floor', floor, axes=(0, 1), box_=b2, depth=(2, .68, .73), bump=.35, facing=2)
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
    # supply pipes: from each tap back through the splash plate, down to a flange on the floor, with a stop valve
    cu = metal('copper'); yp = D / 2 + .05
    for sx in (-1, 1):
        x = cx + sx * .13; zt = top + .13
        o.append(tube(cu, [(x, D / 2 - .012, zt), (x, yp - .012, zt), (x, yp, zt - .012), (x, yp, top - .2), (x, yp, .02)], .0125, 10))
        o.append(front(br, [(.03, 0), (.028, .005), (.017, .009), (.016, .02), (0, .02)], x, D / 2 + .038, zt, 16))  # nut at the plate
        o.append(lathe(br, [(.05, 0), (.05, .007), (.036, .013), (.022, .018), (.019, .045), (0, .045)], 20, x, yp, 0))
        o.append(lathe(br, [(.018, 0), (.022, .006), (.022, .048), (.018, .054)], 12, x, yp, .42))
        o.append(rod(br, .009, .04, x, yp - .03, .447, axis='y', seg=8))
        o.append(tube(br, [(x + .032 * math.cos(a), yp - .052, .447 + .032 * math.sin(a)) for a in (2 * PI * j / 12 for j in range(12))], .006, 6, closed=True))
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
    'butcher_block': dict(build=butcher_block, tris=3000, density=1.5, label="Butcher's block", spots=[dict(verb='use', at=[0, 0, .6], face=180)]),
    'enamel_sink': dict(build=enamel_sink, tris=4500, label='Enamel sink', spots=[dict(verb='wash', at=[-.23, 0, .55], face=180)]),
    'pan_rack': dict(build=pan_rack, tris=5600, hero=True, density=1.2, label='Hanging pan rack', solid=False),
    'wine_rack': dict(build=wine_rack, tris=8200, hero=True, density=1.2, label='Wine rack', spots=[dict(verb='take', at=[0, 0, .6], face=180)]),
}
