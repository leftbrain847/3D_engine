"""The big kitchen: icebox, painted dresser, wood-fired bread oven and its door, scrubbed pine table and flour sacks."""
import math, random
import numpy as np
from mathutils import Vector, noise
import bmesh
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


def arch(w, h, rise=None, n=12):
    rise = w / 2 if rise is None else rise
    return [(-w / 2, 0), (w / 2, 0)] + [(w / 2 * math.cos(PI * i / n), h - rise + rise * math.sin(PI * i / n)) for i in range(n + 1)]


def panel_door(o, m, x, z, w, h, y, rail=.055, t=.022, cross=None):
    """Frame and raised panel; y is the outer face."""
    for sx in (-1, 1): o.append(box(m, rail, t, h, x + sx * (w - rail) / 2, y + t / 2, z, bevel=.004, grain='z'))
    for zz in (z, z + h - rail): o.append(box(cross or m, w - 2 * rail, t, rail, x, y + t / 2, zz, bevel=.004, grain='x'))
    o.append(box(m, w - 2 * rail + .004, t * .4, h - 2 * rail + .004, x, y + t * .72, z + rail - .002, grain='z'))
    o.append(box(m, w - 2 * rail - .05, t * .55, h - 2 * rail - .05, x, y + t * .4, z + rail + .025, bevel=.009, grain='z'))
    iw, ih = w - 2 * rail, h - 2 * rail
    for sx in (-1, 1): o.append(box(m, .009, .008, ih, x + sx * (iw / 2 - .0045), y + .007, z + rail, bevel=.003, grain='z'))
    for zz in (z + rail, z + h - rail - .009): o.append(box(m, iw - .018, .008, .009, x, y + .007, zz, bevel=.003, grain='x'))


def china(key='china', color='#e4dfd0'):
    return mat(key, color, rough=.16, grime=.45, wear=.2, wear_color='#b9ac90', rough_var=.04, bevel=.001)


def latch(o, br, x, y, z, side=1):
    """An icebox lever latch: back plate, pivot, lever and the catch on the frame (side: which way the catch is)."""
    o.append(box(br, .04, .008, .085, x, y - .004, z - .042, bevel=.003))
    for dz in (-.03, .03): o.append(screw(br, x, y - .008, z + dz))
    o.append(front(br, [(.014, 0), (.014, .02), (.01, .026), (0, .028)], x, y - .006, z, 14))
    o.append(tube(br, [(x - side * .055, y - .036, z - .018), (x - side * .02, y - .03, z - .002), (x + side * .045, y - .027, z), (x + side * .06, y - .012, z)], .008, 8, smooth_path=4, radii=[.011, .007, .008, .006]))
    o.append(box(br, .022, .018, .05, x + side * .068, y - .009, z - .025, bevel=.004))


def strap_hinge(o, br, x, y, z, side=1):
    """A brass hinge: the knuckle at x, a tapered leaf across the door (towards -side)."""
    o.append(rod(br, .0075, .062, x, y - .006, z - .031, seg=10))
    for dz in (-.038, .032): o.append(rod(br, .0055, .008, x, y - .006, z + dz, seg=8))
    pts = [(0, -.028), (0, .028), (-side * .05, .016), (-side * .085, .022), (-side * .105, 0), (-side * .085, -.022), (-side * .05, -.016)]
    o.append(extrude(br, pts, .005, 'y', x, y - .002, z, bevel=.0015))
    o.append(extrude(br, [(0, -.028), (side * .028, -.022), (side * .028, .022), (0, .028)], .005, 'y', x, y - .002, z, bevel=.0015))
    for dx in (-.03, -.085): o.append(screw(br, x + side * dx, y - .005, z))


def icebox():
    ok, br, zn = wood('oak'), metal('brass'), metal('tin', key='zinc', color='#8e9493', rough=.5)
    W, D, H = .92, .56, 1.34; o = []; f = -D / 2; z0 = .14
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (W / 2 - .045), sy * (D / 2 - .045)
            o.append(lathe(ok, [(0, 0), (.028, 0), (.035, .012), (.03, .03), (.042, .06), (.04, .09), (.032, .1), (.045, .11), (.045, .14), (0, .14)], 24, x, y, 0))
    o.append(box(ok, W - .02, D - .03, H - z0 - .02, 0, .012, z0, bevel=.006, grain='z'))  # carcass
    o.append(box(ok, W + .03, D + .02, .035, 0, 0, z0 - .01, bevel=.012, seg=2, grain='x')); o.append(box(ok, W + .012, D, .025, 0, 0, z0 + .025, bevel=.008, grain='x'))
    # the face frame, standing proud of the carcass
    y = f + .012
    for x in (-W / 2 + .032, .03, W / 2 - .032): o.append(box(ok, .064, .026, H - z0 - .07, x, y, z0 + .05, bevel=.005, grain='z'))
    for z, h, x, w in ((z0 + .05, .06, 0, W - .128), (H - .09, .062, 0, W - .128), (.83, .05, .217, .31)):
        o.append(box(ok, w, .024, h, x, y + .001, z, bevel=.004, grain='x'))
    # three doors: the tall food door, the ice door above right and the small one below it
    for x, z, w, h, hinge, side in ((-.2055, .253, .398, .992, -1, 1), (.2165, .883, .306, .362, 1, -1), (.2165, .253, .306, .574, 1, -1)):
        panel_door(o, ok, x, z, w, h, f - .008)
        for hz in ((z + .1, z + h - .1) if h < .9 else (z + .12, z + h / 2, z + h - .12)): strap_hinge(o, br, x + hinge * (w / 2 + .004), f - .01, hz, side=hinge)
        latch(o, br, x - hinge * (w / 2 - .04), f - .01, z + h * (.55 if h < .9 else .58), side=-hinge)
    # top: overhang, moulding and a lifting lid line
    o.append(box(ok, W + .02, D + .015, .03, 0, 0, H - .03, bevel=.006, grain='x')); o.append(box(ok, W + .065, D + .05, .028, 0, -.003, H, bevel=.012, seg=2, grain='x'))
    o.append(box(ok, W - .02, D - .04, .014, 0, 0, H + .028, bevel=.004, grain='x'))
    # sides: frame and panel
    for sx in (-1, 1):
        x = sx * (W / 2 - .006)
        for yy in (-D / 2 + .065, D / 2 - .045): o.append(box(ok, .016, .075, H - z0 - .1, x, yy, z0 + .05, bevel=.004, grain='z'))
        for zz, h in ((z0 + .05, .08), (.72, .06), (H - .125, .08)): o.append(box(ok, .015, D - .18, h, x, .01, zz, bevel=.004, grain='y'))
    # maker's plate: blank brass with simple marks
    o.append(box(br, .15, .006, .05, -.2055, f - .014, 1.15, bevel=.002)); dk = metal('cast')
    for i, (dx, w) in enumerate(((-.045, .03), (-.008, .025), (.035, .04))): o.append(box(dk, w, .002, .007, -.2055 + dx, f - .0175, 1.172))
    o.append(box(dk, .09, .002, .004, -.2055, f - .0175, 1.16))
    for sx in (-1, 1): o.append(screw(br, -.2055 + sx * .064, f - .017, 1.175))
    # zinc-lined drip drawer below
    o.append(box(ok, W - .2, .02, .07, 0, f + .015, z0 - .085, bevel=.006, grain='x')); o.append(box(zn, W - .24, D - .12, .05, 0, .02, z0 - .075, bevel=.004))
    o.append(tube(br, [(-.06, f + .004, z0 - .05), (-.05, f - .022, z0 - .05), (.05, f - .022, z0 - .05), (.06, f + .004, z0 - .05)], .006, 8, smooth_path=3))
    return o


def plate(o, x, y, z, r, lean=.2, rim='#2f4a7a'):
    """A plate standing on its edge against the back, its face to the room."""
    w = china(); blue = china('blue_china', rim)
    p = lathe(w, [(0, -.004), (r * .55, -.004), (r * .66, .003), (r * .97, .014), (r, .019), (r * .95, .02), (r * .66, .01), (r * .55, .007), (0, .006)], 16)
    ps = [p, lathe(blue, [(r * .84, .0165), (r * .92, .0196), (r * .9, .0205), (r * .83, .0172)], 16), lathe(blue, [(r * .42, .0072), (r * .46, .008), (r * .41, .0084)], 14), lathe(blue, [(r * .16, .0078), (r * .12, .0088), (0, .009)], 8)]
    for k in range(6): a = k * PI / 3; ps.append(lathe(blue, [(r * .09, .0072), (r * .05, .0086), (0, .0088)], 5, r * .29 * math.cos(a), r * .29 * math.sin(a), 0))
    move(ps, rx=PI / 2 - lean); move(ps, x, y, z + r * math.cos(lean) + .004); o += ps


def jug(o, m, x, y, z, s=1.0, rz=0.0, band=None):
    g = [lathe(m, [(0, 0), (.05, 0), (.052, .008), (.07, .04), (.074, .08), (.058, .125), (.04, .155), (.042, .175), (.052, .2), (.047, .2), (.036, .178), (.034, .15), (0, .15)], 24)]
    g.append(tube(m, [(.04, 0, .172), (.082, 0, .175), (.096, 0, .13), (.088, 0, .08), (.066, 0, .062)], .011, 8, smooth_path=4))
    g.append(extrude(m, [(-.028, .178), (-.075, .2), (-.04, .202)], .026, 'y', bevel=.006))
    if band: g.append(lathe(band, [(.0745, .07), (.076, .08), (.0735, .092)], 24))
    move(g, s=s); move(g, x, y, z, rz=rz); o += g


def brush(axis):
    """Matt painted pine: brush strokes running along `axis`, chipped back to the wood at the edges."""
    m = paint('#8a9c83', over='#705438', chips=.85, rough=.72, noise_bump=.03, blotch=.07, key='dresser_paint_' + axis)
    w, h = 256, 256; a = value_noise(w, h, (64, 3), 4); b = value_noise(w, h, (23, 2), 9); k = .65 * a + .35 * b
    if axis == 'x': k = k.T
    rgba = np.zeros((h, w, 4), np.float32); paint_on(rgba, np.clip((k - .5) * .5, 0, 1), (.66, .72, .61)); paint_on(rgba, np.clip((.5 - k) * .5, 0, 1), (.40, .47, .38))
    overlay(m, 'brush_' + axis, rgba, box_=(0, 0, .5, .5), repeat=True, bump=.16)
    w, h = 768, 1024; u, v = grid(w, h); x, z = (u - .5) * 1.6, v * 2.1; c = value_noise(w, h, (46, 60), 12) * .6 + value_noise(w, h, (130, 170), 13) * .4
    edge = np.zeros((h, w), np.float32)
    for e in (-.75, -.71, -.697, -.232, -.222, 0, .012, .222, .232, .697, .71, .75): edge = np.maximum(edge, np.exp(-((x - e) / .016) ** 2))
    for e in (.01, .12, .15, .675, .825, .885, 1.19, 1.215, 1.52, 1.545, 2.0): edge = np.maximum(edge, np.exp(-((z - e) / .014) ** 2))
    chips = np.zeros((h, w, 4), np.float32); paint_on(chips, np.clip((c + edge * .28 - .79) * 12, 0, 1), (.43, .30, .19))
    overlay(m, 'chips_' + axis, chips, box_=(-.8, 0, 1.6, 2.1), bump=.5, facing=1)
    return m


def dresser():
    green, across = brush('z'), brush('x'); br = metal('brass'); w = china()
    W, D = 1.5, .52; o = []; f = -D / 2
    # base: plinth, carcass, drawers, doors
    o.append(box(green, W - .03, D - .05, .09, 0, .02, 0, bevel=.006, grain='x')); o.append(box(green, W, D, .03, 0, 0, .09, bevel=.008, seg=2, grain='x'))
    o.append(box(green, W - .04, D - .04, .72, 0, .01, .12, bevel=.004, grain='z'))
    for sx in (-1, 1): o.append(box(green, .05, .03, .72, sx * (W / 2 - .03), f + .02, .12, bevel=.006, grain='z'))
    for i in (-1, 0, 1):  # three drawers
        x = i * .465
        o.append(box(across, .445, .03, .15, x, f + .014, .675, bevel=.006, grain='x')); o.append(box(across, .39, .012, .1, x, f - .004, .7, bevel=.005, grain='x'))
        for sx in (-1, 1): o.append(knob(br, x + sx * .11, f - .008, .75, .019))
    for x, hinge in ((-.352, -1), (.352, 1)):
        panel_door(o, green, x, .14, .685, .515, f - .006, rail=.075, cross=across)
        o.append(knob(br, x - hinge * .3, f - .006, .43, .022)); o.append(front(br, [(.014, 0), (.014, .003), (0, .004)], x - hinge * .3, f - .006, .36, 12))
        for z in (.21, .57): o.append(rod(br, .007, .06, x + hinge * .345, f - .004, z, seg=10))
    o.append(box(wood('pine', key='top', color='#c59a64', rough=.55), W + .07, D + .05, .045, 0, -.005, .84, bevel=.012, seg=2, grain='x'))
    # upper: back boards, sides with a scalloped edge, shelves, cornice
    yb = D / 2 - .03; n = 11; bw = (W - .06) / n
    for i in range(n): o.append(box(green, bw - .006, .016, 1.15, -W / 2 + .03 + bw * (i + .5), yb, .885, bevel=.004, grain='z'))
    side = [(yb + .02, .885), (yb + .02, 2.03), (yb - .24, 2.03), (yb - .24, 1.93), (yb - .2, 1.86), (yb - .16, 1.78), (yb - .17, 1.6), (yb - .17, 1.3), (yb - .19, 1.18), (yb - .27, 1.08), (yb - .3, .98), (yb - .3, .885)]
    for sx in (-1, 1): o.append(extrude(green, side, .03, 'x', sx * (W / 2 - .03), 0, 0, bevel=.005, grain='z'))
    shelves = (1.215, 1.545)
    for z in shelves:
        o.append(box(green, W - .08, .19, .025, 0, yb - .095, z - .025, bevel=.004, grain='x')); o.append(box(green, W - .09, .014, .016, 0, yb - .183, z - .004, bevel=.005, grain='x'))
    o.append(box(green, W - .02, .27, .03, 0, yb - .115, 2.0, bevel=.004, grain='x'))
    o.append(box(green, W + .04, .3, .035, 0, yb - .125, 2.03, bevel=.014, seg=2, grain='x')); o.append(box(green, W + .085, .325, .025, 0, yb - .135, 2.063, bevel=.009, grain='x'))
    pts = [(-W / 2 + .045, 2.0)] + [(-W / 2 + .045 + (W - .09) * i / 56, 1.945 - .028 * abs(math.sin(PI * i / 8))) for i in range(57)] + [(W / 2 - .045, 2.0)]
    o.append(extrude(green, pts, .016, 'y', 0, yb - .235, 0, bevel=.003, grain='x'))
    # plates on the top shelf and the middle one
    for i in range(5): plate(o, -.54 + i * .27, yb - .065, shelves[1], .128 if i % 2 == 0 else .112, lean=.17)
    for x in (.12, .36, .58): plate(o, x, yb - .06, shelves[0], .12, lean=.17, rim='#7a3028' if x == .36 else '#2f4a7a')
    blue = china('blue_china', '#2f4a7a')
    jug(o, w, -.56, yb - .11, shelves[0], 1.15, rz=.2, band=blue); jug(o, china('ochre_china', '#b98a45'), -.33, yb - .1, shelves[0], .9, rz=-.5); jug(o, blue, -.14, yb - .11, shelves[0], .75, rz=PI)
    # tureen on the worktop
    z = .885; x, y = -.42, -.03
    t = [lathe(w, [(0, 0), (.08, 0), (.085, .02), (.07, .03), (.09, .045), (.15, .09), (.16, .14), (.165, .148), (.155, .155), (0, .155)], 32),
         lathe(w, [(.158, .153), (.15, .17), (.11, .2), (.05, .218), (.03, .222), (.018, .235), (.03, .25), (.022, .262), (0, .264)], 32), lathe(blue, [(.1615, .128), (.1645, .134), (.1625, .14)], 32)]
    for sx in (-1, 1): t.append(tube(w, [(sx * .15, 0, .135), (sx * .2, 0, .14), (sx * .2, 0, .11), (sx * .145, 0, .1)], .012, 8, smooth_path=4))
    move(t, s=1.0); move(t, x, y, z); o += t
    # a stack of bowls, two storage crocks and cups hanging under the lower shelf
    for k in range(4): o.append(lathe(w, [(0, 0), (.04, 0), (.075, .035), (.082, .05), (.076, .052), (.068, .036), (.035, .01), (0, .01)], 24, .12, -.02, z + k * .022))
    for x, s in ((.43, 1.0), (.6, .78)):
        c = [lathe(mat('stoneware', '#b7a07c', rough=.3, grime=.6, spots=.2, spot_color='#6a5236'), [(0, 0), (.072, 0), (.08, .02), (.08, .17), (.066, .19), (.064, .2), (0, .2)], 24),
             lathe(mat('crock_lid', '#5a3a24', rough=.25, grime=.5), [(.07, .198), (.07, .212), (.03, .222), (.02, .235), (.025, .245), (0, .248)], 24)]
        move(c, s=s); move(c, x, .04, z); o += c
    for i in range(6):
        x = -.6 + i * .15; y = yb - .15; zs = shelves[0] - .025
        o.append(tube(br, [(x, y, zs), (x, y, zs - .02), (x + .008, y - .008, zs - .03), (x + .014, y, zs - .022)], .0025, 6, smooth_path=3))
        c = [lathe(w, [(0, 0), (.022, 0), (.028, .006), (.038, .065), (.034, .065), (.025, .01), (0, .01)], 20), tube(w, [(.032, 0, .055), (.056, 0, .05), (.052, 0, .025), (.03, 0, .018)], .005, 8, smooth_path=3),
             lathe(blue, [(.0365, .052), (.0388, .058), (.0378, .061)], 20)]
        move(c, rz=PI / 2 if i % 2 else 1.3); move(c, x + .012, y, zs - .088 - .012 * (i % 2)); o += c
    return o


def brickwork():
    """Flat walling: courses and mortar drawn and bumped in the material (sides, back and chimney of the oven)."""
    m = mat('brickwork', '#8e432d', rough=.85, noise_bump=.6, noise_scale=45, grime=.7, spots=.2, spot_color='#4a2618', spot_scale=14, bevel=.004)
    N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    if not any(n.type == 'TEX_BRICK' for n in N):
        uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'src'; t = N.new('ShaderNodeTexBrick'); L.new(uv.outputs[0], t.inputs['Vector'])
        for k, v in (('Scale', 1), ('Mortar Size', .011), ('Brick Width', .18), ('Row Height', .075), ('Color1', srgb('#a45236')), ('Color2', srgb('#7a3826')), ('Mortar', srgb('#776c5c'))): t.inputs[k].default_value = v
        L.new(t.outputs['Color'], b.inputs['Base Color'])
        bp = N.new('ShaderNodeBump'); bp.invert = True; bp.inputs['Distance'].default_value = .012; L.new(t.outputs['Fac'], bp.inputs['Height']); L.new(b.inputs['Normal'].links[0].from_socket, bp.inputs['Normal']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m


def brick(o, mats, rnd, x, y, z, w, d, h, rz=0.0, ry=0.0):
    b = box(mats[rnd.randrange(len(mats))], w - .013, d, h - .014, grain='x')
    for v in b.data.vertices: v.co += Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * .0012
    move(b, z=-h / 2); move(b, ry=ry, rz=rz); o.append(move(b, x, y, z + h / 2))


OVEN = dict(D=1.06, floor=.9, door_w=.46, door_h=.36)


def voussoirs(o, mats, rnd, a, b, z0, y, d, long, n):
    """Bricks on edge round an elliptical arch (inner half-width a, rise b, springing at z0): equal steps along the
    curve, each turned to the curve's normal."""
    A, B = a + long / 2, b + long / 2
    pts = [(-A * math.cos(math.pi * i / 400), B * math.sin(math.pi * i / 400)) for i in range(401)]; run = [0]
    for p, q in zip(pts, pts[1:]): run.append(run[-1] + math.dist(p, q))
    w = run[-1] / n
    for k in range(n):
        i = next(i for i, l in enumerate(run) if l >= (k + .5) * w); x, z = pts[i]
        brick(o, mats, rnd, x, y, z0 + z - long / 2, w + .001, d, long, ry=math.atan2(x / A ** 2, z / B ** 2))


def oven_marks():
    """Over the oven's front, 1.3 m wide from the hearth up: plaster fallen away to the brick, and the smoke of
    years climbing from the mouth."""
    W, H = 640, 384; u, v = grid(W, H); x, z = (u - .5) * 1.3, v * .72
    chips = np.zeros((H, W, 4), np.float32); n = value_noise(W, H, (26, 16), 2) - .5; n2 = value_noise(W, H, (80, 48), 3) - .5
    mask = np.zeros((H, W), bool); lip = np.zeros((H, W), bool)
    for cx, cz, rx, rz in ((-.34, .13, .1, .075), (.37, .3, .085, .11), (-.27, .44, .075, .05), (.31, .05, .09, .045)):
        d = np.hypot((x - cx) / rx, (z - cz) / rz) + n * 1.0 + n2 * .5; mask |= d < 1; lip |= (d >= 1) & (d < 1.13)
    row = np.floor(z / .062); bx = x + .09 * (row % 2); joint = (np.abs(z / .062 - row - .5) > .4) | (np.abs(bx / .17 - np.floor(bx / .17) - .5) > .465)
    tone = value_noise(W, H, (40, 24), 5)[..., None]
    col = np.where(joint[..., None], np.float32((.46, .42, .36)), np.float32((.50, .25, .17)) + (tone - .5) * .28)
    paint_on(chips, lip * .9, (.93, .90, .82)); chips[mask, :3] = col[mask]; chips[mask, 3] = 1
    top = .35; rise = np.clip((z - top) / .3, 0, 1); half = .2 + .12 * rise
    s = np.clip(1 - (np.abs(x + .05 * n) / half) ** 2, 0, 1) * np.clip((z - top + .07) / .06, 0, 1) * (1 - rise * .8)
    s *= .75 + .9 * value_noise(W, H, (30, 6), 8)
    soot = np.zeros((H, W, 4), np.float32); paint_on(soot, s * 1.05, (.07, .055, .045))
    paint_on(chips, soot[..., 3] * .92, (.08, .065, .055))
    return chips, soot


def bread_oven():
    rnd = random.Random(11); o = []
    bricks = [mat(f'brick{i}', c, rough=.85, tex='rough_linen', scale=2, gray_tex=True, contrast=.6, noise_bump=.7, noise_scale=45, bevel=.004, wear=.45, wear_color='#c59a7a', grime=.75, spots=.2, spot_color='#4a2618', spot_scale=14) for i, c in enumerate(('#9a4a32', '#86402c', '#a85a3a', '#733626'))]
    mortar = mat('mortar', '#84786a', rough=.95, noise_bump=.8, noise_scale=90, grime=.8)
    plaster = mat('plaster', '#d8cdb4', rough=.92, noise_bump=.55, noise_scale=28, grime=.75, grime_color='#5a4a34', spots=.14, spot_color='#9c8462', spot_scale=6, bevel=.012)
    soot = mat('soot', '#120f0d', rough=.95, noise_bump=.5, noise_scale=60)
    stone = mat('hearthstone', '#85807a', rough=.7, noise_bump=.5, noise_scale=50, wear=.5, wear_color='#b5b0a6', grime=.7, spots=.2, spot_color='#3a352e', bevel=.008)
    W, D, F = 1.42, OVEN['D'], OVEN['floor']; f = -D / 2; bh = .078; base = F - .075
    # base: a brick block with an arched wood store in the front
    aw, ah = .78, .6
    o.append(extrude(mortar, [(-W / 2 + .01, 0), (-aw / 2, 0)] + [(-aw / 2 * math.cos(PI * i / 14), ah - .22 + .22 * math.sin(PI * i / 14)) for i in range(15)] + [(aw / 2, 0), (W / 2 - .01, 0), (W / 2 - .01, base), (-W / 2 + .01, base)], .2, 'y', 0, f + .128, 0))
    bw = brickwork()
    for sx in (-1, 1): o.append(box(bw, (W - aw) / 2, D - .07, base, sx * (W + aw) / 4, .035, 0, grain='z'))
    o.append(box(bw, aw, .05, base, 0, D / 2 - .025, 0, grain='z'))
    o.append(box(soot, aw + .02, .04, ah + .02, 0, D / 2 - .06, 0)); o.append(box(soot, aw, D - .22, .02, 0, .04, 0))
    o.append(box(soot, aw + .02, D - .3, .04, 0, .06, ah + .02))
    rows = int(base / bh); bh = base / rows; spring = ah - .22; Ao, Bo = aw / 2 + .098, .22 + .098
    for k in range(rows):
        z = k * bh; mz = z + bh / 2
        cut = Ao if mz <= spring else Ao * math.sqrt(max(0, 1 - ((mz - spring) / Bo) ** 2))  # how far the arch reaches in this course
        x = -W / 2; first = True
        while x < W / 2 - .02:
            w = min(.09 if first and k % 2 else .18, W / 2 - x); a, b = x, x + w; first = False; x += w
            for lo_, hi_ in ((a, min(b, -cut)), (max(a, cut), b)) if cut > 0 else ((a, b),):
                if hi_ - lo_ > .03: brick(o, bricks, rnd, (lo_ + hi_) / 2, f + .03, z, hi_ - lo_, .06, bh)
    voussoirs(o, bricks, rnd, aw / 2, .22, spring, f + .02, .06, .1, 15)
    for sx in (-1, 1):
        for k in range(5): brick(o, bricks, rnd, sx * (aw / 2 + .048), f + .026, k * spring / 5, .1, .068, spring / 5)
    # hearth slab and its brick edge
    o.append(box(mortar, W, D, .03, 0, 0, base)); o.append(box(stone, W + .09, D + .1, .055, 0, -.02, F - .055, bevel=.014, seg=2))
    # the dome: plaster over brick, a flat front wall with the mouth in it
    R = .6; yc = .07
    marks, smoke = oven_marks()
    overlay(plaster, 'oven_marks', marks, box_=(-.65, F, 1.3, .72), depth=(1, -1, -.05), bump=.6)
    dome = lathe(plaster, [(R * 1.02, 0), (R * 1.015, .1), (R * .98, .24), (R * .88, .39), (R * .7, .52), (R * .46, .61), (R * .2, .655), (0, .665)], 40)
    for v in dome.data.vertices:
        p = v.co; n = noise.noise(p * 5.0) * .016; v.co = Vector((p.x * (1 + n), p.y * .72 * (1 + n), p.z * (1 + n)))
    o.append(move(dome, 0, yc, F))
    yf = f + .09; dw, dh = OVEN['door_w'], OVEN['door_h']
    o.append(extrude(plaster, arch(.92, .62, .28, 20), .16, 'y', 0, yf + .08, F, bevel=.025, seg=2))
    o.append(extrude(soot, arch(dw - .02, dh - .015, .17, 16), .012, 'y', 0, yf - .002, F + .002))
    # brick arch round the mouth
    sooty = [mat(f'mouth_brick{i}', c, rough=.9, noise_bump=.7, noise_scale=45, bevel=.004, grime=.75, spots=.2, spot_color='#3a1e14', spot_scale=14) for i, c in enumerate(('#85402c', '#703524'))]
    for i, m in enumerate(sooty): overlay(m, f'mouth_soot{i}', smoke, box_=(-.65, F, 1.3, .72), depth=(1, -1, -.2))
    voussoirs(o, sooty, rnd, dw / 2, .17, F + dh - .17, yf - .015, .05, .075, 13)
    for sx in (-1, 1):
        for k in range(3): brick(o, bricks, rnd, sx * (dw / 2 + .036), yf - .015, F + k * (dh - .17) / 3, .074, .052, (dh - .17) / 3)
    iron = metal('cast')
    for z in (F + .07, F + .2): o.append(rod(iron, .012, .05, dw / 2 + .012, yf - .05, z - .025, seg=10)); o.append(box(iron, .05, .02, .03, dw / 2 + .04, yf - .045, z - .015, bevel=.003))
    o.append(box(iron, .035, .045, .02, -dw / 2 - .012, yf - .03, F + .15, bevel=.003))
    # flue
    o.append(box(bw, .27, .27, .43, 0, .2, F + .59, bevel=.006, grain='z'))
    o.append(box(stone, .34, .34, .045, 0, .2, F + 1.02, bevel=.01))
    # logs in the store: bark, split faces and ringed ends
    bark = mat('bark', '#4a372a', rough=.95, tex='rough_wood', scale=2.5, gray_tex=True, contrast=1.3, noise_bump=1.0, noise_scale=35, grime=.8)
    end = mat('endgrain', '#b58d5c', rough=.8, noise_bump=.4, noise_scale=80, grime=.6); ring = mat('ring', '#7a5533', rough=.8)
    k = 0
    for row, n in enumerate((5, 4, 3)):
        for i in range(n):
            x = (i - (n - 1) / 2) * .142 + rnd.uniform(-.008, .008); z = .085 + row * .12; r = rnd.uniform(.058, .072); y0 = f + .07 + rnd.uniform(-.02, .06)
            pts = [(x, y0, z), (x + rnd.uniform(-.008, .008), y0 + .25, z), (x + rnd.uniform(-.012, .012), y0 + .52, z)]
            o.append(tube(bark, pts, r, 10, radii=[r, r * .95, r * .9]))
            o.append(front(end, [(r * .86, 0), (r * .84, .003), (0, .004)], x, y0 - .001, z, 14))
            for q in (.5,): o.append(tube(ring, [(x + r * q * math.cos(a), y0 - .0048, z + r * q * math.sin(a)) for a in (2 * PI * j / 12 for j in range(12))], .0022, 4, closed=True))
    return o


def oven_door():
    """About its hinge: the pin on the z axis, the door reaching to -x, its face to -y."""
    iron, ni = metal('cast'), metal('iron', key='oven_iron2', color='#4a4642', rough=.4); o = []; dw, dh = OVEN['door_w'] + .02, OVEN['door_h'] + .012; cx = -dw / 2 - .012
    o.append(extrude(iron, arch(dw, dh, .18, 20), .022, 'y', cx, 0, 0, bevel=.006, seg=2))
    o.append(tube(iron, [(cx + u * .93, -.012, .006 + v * .955) for u, v in arch(dw, dh, .18, 20)], .007, 6, closed=True))
    for z in (.058, .188):
        o.append(extrude(ni, [(0, -.016), (0, .016), (-.2, .011), (-.3, .02), (-.34, 0), (-.3, -.02), (-.2, -.011)], .008, 'y', -.004, -.017, z, bevel=.002))
        o.append(rod(ni, .011, .045, 0, -.012, z - .022, seg=10))
        for x in (-.07, -.19, -.3): o.append(front(ni, [(.007, 0), (.005, .004), (0, .005)], x, -.021, z, 8))
    hx = cx - dw / 2 + .055
    o.append(box(ni, .032, .008, .1, hx, -.015, .09, bevel=.002))
    o.append(tube(ni, [(hx, -.018, .105), (hx, -.055, .11), (hx, -.058, .15), (hx, -.055, .175), (hx, -.018, .18)], .007, 8, smooth_path=4))
    o.append(front(ni, [(.05, 0), (.052, .004), (.044, .007), (0, .008)], cx, -.011, .265, 24))
    for k in range(3):
        a = k * PI * 2 / 3 + .5; o.append(front(metal('cast', key='voids', color='#050505', rough=.9), [(.011, 0), (0, .001)], cx + .026 * math.cos(a), -.0195, .265 + .026 * math.sin(a), 10))
    o.append(front(ni, [(.009, 0), (.007, .008), (0, .01)], cx, -.018, .265, 10))
    return o


def table_marks(W, D):
    """Years of use on the boards: a darker stained field scoured pale where the work is done, rings, spills,
    knife cuts and the plank joints."""
    w, h = 1024, 560; u, v = grid(w, h); x, y = (u - .5) * W, (v - .5) * D; rnd = random.Random(17)
    rgba = np.zeros((h, w, 4), np.float32)
    n = value_noise(w, h, (14, 9), 1); n2 = value_noise(w, h, (60, 34), 2); streak = value_noise(w, h, (8, 90), 6)
    paint_on(rgba, .42 + .5 * np.clip(n - .35, 0, 1) + .3 * np.clip(streak - .5, 0, 1), (.25, .14, .06))
    worn = np.clip(1.2 - np.hypot((x + .08) / .46, (y + .12) / .25) + (n2 - .5) * .7, 0, 1)
    paint_on(rgba, worn * .6, (.66, .50, .31))
    for cx, cy, r in ((.55, .18, .075), (.58, .12, .075), (-.6, -.2, .055), (.3, -.27, .048), (-.45, .24, .09)):
        d = np.hypot(x - cx, y - cy) + (n2 - .5) * .012
        paint_on(rgba, np.exp(-((d - r) / .006) ** 2) * np.clip(value_noise(w, h, (50, 28), 9) * 1.3 - .25, 0, 1) * .65 + (d < r) * .09, (.20, .11, .05))
    for cx, cy, r, a in ((.42, -.1, .13, .65), (-.66, .14, .1, .55), (.02, .3, .08, .5), (.68, -.28, .07, .6)):
        d = np.hypot(x - cx, (y - cy) * 1.5) / r + (n - .5) * 1.1 + (n2 - .5) * .5
        paint_on(rgba, np.clip((1 - d) * 3, 0, 1) * a, (.17, .09, .04))
    for k in range(150):
        busy = k < 115; cx, cy = (rnd.gauss(-.08, .2), rnd.gauss(-.12, .12)) if busy else (rnd.uniform(-.8, .8), rnd.uniform(-.42, .42))
        a = rnd.gauss(1.25, .28) if k % 3 else rnd.uniform(0, PI); ln = rnd.uniform(.025, .14); dx, dy = math.cos(a), math.sin(a)
        along = (x - cx) * dx + (y - cy) * dy; off = -(x - cx) * dy + (y - cy) * dx
        line = np.clip(1 - np.abs(off) / .0032, 0, 1) * np.clip(1 - (np.abs(along) / (ln / 2)) ** 2, 0, 1)
        paint_on(rgba, line * rnd.uniform(.75, 1.0), (.17, .09, .04) if k % 3 else (.93, .82, .62))
    for i in range(1, 5): paint_on(rgba, np.exp(-((y - (-D / 2 + D / 5 * i)) / .004) ** 2) * .85, (.14, .09, .05))
    return rgba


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


def kitchen_table():
    pine = wood('pine', key='scrubbed', color='#8e6437', rough=.6, wear=.65, wear_color='#e0c99c', grime=.7)
    base = wood('pine', key='table_base', color='#a97d4c', rough=.55); br = metal('brass'); o = []; rnd = random.Random(5)
    W, D, H = 1.7, .9, .78; f = -D / 2
    overlay(pine, 'table_marks', table_marks(W, D), axes=(0, 1), box_=(-W / 2, -D / 2, W, D), depth=(2, H - .005, H + .01), bump=.35)
    for i in range(5):
        y = -D / 2 + D / 5 * (i + .5); o.append(box(pine, W - rnd.uniform(0, .006), D / 5 - .0035, .042, rnd.uniform(-.002, .002), y, H - .042 + rnd.uniform(-.001, .001), bevel=.005, grain='x'))
        for sx in (-1, 1):
            m = mat(f'table_end{i % 3}', '#a77c4c', rough=.75, bevel=.002, grime=.4); overlay(m, f'table_rings{i % 3}', rings(40 + i % 3, 384, 96), uv='ring')
            cap = box(m, .005, D / 5 - .012, .033, sx * (W / 2 - .0005), y, H - .0375, bevel=.0012); face_uv(cap, y, H - .021, D / 5 - .012, .033, (1, 2)); o.append(cap)
    lx, ly = W / 2 - .11, D / 2 - .1
    prof = [(0, 0), (.028, 0), (.034, .02), (.028, .05), (.022, .065), (.032, .085), (.03, .1), (.038, .2), (.047, .42), (.04, .5), (.026, .525), (.046, .55), (.03, .565), (.044, .585), (0, .585)]
    for sx in (-1, 1):
        for sy in (-1, 1): o.append(lathe(base, prof, 28, sx * lx, sy * ly, 0)); o.append(box(base, .095, .095, .158, sx * lx, sy * ly, .582, bevel=.006, grain='z'))
    az, ah = .605, .132
    o.append(box(base, 2 * lx - .095, .028, ah, 0, ly + .02, az, bevel=.004, grain='x'))
    for sx in (-1, 1): o.append(box(base, .028, 2 * ly - .095, ah, sx * (lx + .02), 0, az, bevel=.004, grain='y'))
    dw = .62
    for sx in (-1, 1): o.append(box(base, lx - .048 - dw / 2 - .004, .028, ah, sx * (dw / 2 + (lx - .048 - dw / 2) / 2 + .002), -ly - .02, az, bevel=.004, grain='x'))
    o.append(box(base, dw, .022, .018, 0, -ly - .018, az, bevel=.004, grain='x'))
    o.append(box(mat('gap', '#1a120b', rough=.9), dw, .01, ah - .02, 0, -ly + .004, az + .018))
    o.append(box(base, dw - .012, .026, ah - .026, 0, -ly - .028, az + .022, bevel=.006, grain='x'))
    o.append(box(base, dw - .07, .008, ah - .075, 0, -ly - .043, az + .047, bevel=.004, grain='x'))
    for sx in (-1, 1): o.append(knob(br, sx * .16, -ly - .047, az + .074, .021))
    o.append(front(br, [(.012, 0), (.012, .003), (0, .004)], 0, -ly - .047, az + .074, 12)); o.append(box(mat('gap', '#1a120b'), .004, .002, .012, 0, -ly - .052, az + .068))
    for sx in (-1, 1): o.append(box(base, .03, 2 * ly - .095, .05, sx * lx, 0, .12, bevel=.008, grain='y'))
    o.append(box(base, 2 * lx, .06, .028, 0, 0, .131, bevel=.01, grain='x'))
    for sx in (-1, 1):
        for sy in (-1, 1): o.append(front(wood('dark', key='peg'), [(.008, 0), (.006, .003), (0, .004)], sx * lx, -ly - .0475, .665 + sy * .03, 8)) if True else None
    return o


def sack(m, h, r, seed, open_top=False, lean=(0, 0), seg=72):
    """A slumped sack: fat at the bottom, folded and creased, gathered and tied at the neck (or its mouth open)."""
    if open_top: prof = [(0, 0), (.8, .0), (1.02, .06), (1.08, .2), (1.02, .4), (.92, .6), (.86, .78), (.85, .9), (.97, .91), (1.0, .96), (.92, 1.0), (.8, .97), (.76, .88), (0, .86)]
    else: prof = [(0, 0), (.8, 0), (1.04, .06), (1.1, .18), (1.04, .36), (.94, .52), (.82, .66), (.62, .76), (.34, .83), (.2, .86), (.27, .9), (.4, .97), (.3, 1.0), (0, .95)]
    fine = [prof[0]]
    for (a0, b0), (a1, b1) in zip(prof, prof[1:]): fine += [(a0 + (a1 - a0) * k / 3, b0 + (b1 - b0) * k / 3) for k in (1, 2, 3)]
    o = lathe(m, [(a * r, b * h) for a, b in fine], seg, smooth=50)
    bm = bmesh.new(); bm.from_mesh(o.data); off = Vector((seed * 3.1, seed * 1.7, seed))
    def ridge(v, sharp): return max(0.0, 1 - abs(math.sin(v))) ** sharp
    for v in bm.verts:
        p = v.co; t = p.z / h; a = math.atan2(p.y, p.x); rr = math.hypot(p.x, p.y)
        if rr > 1e-5:
            sq = 1 + .13 * (abs(math.cos(a)) ** 4 + abs(math.sin(a)) ** 4 - .75) * (1 - t)
            wob = noise.noise(p * 5 + off)
            k = sq * (1 + .08 * noise.noise(p * 7 + off) + .025 * noise.noise(p * 19 + off))
            # long folds hanging from the mouth or neck, and slump wrinkles where the weight sits
            k -= .17 * ridge(a * 4.5 + wob * 2.6 + seed + t * 1.3, 3) * min(1, max(0, (t - .3) * 2.4))
            k -= .11 * ridge(t * 21 + wob * 3 + a * 1.3, 4) * math.exp(-((t - .24) / .13) ** 2)
            k -= .07 * ridge(a * 2.5 - t * 9 + seed, 5) * math.exp(-((t - .55) / .22) ** 2)
            if not open_top and t > .7: k *= 1 + .28 * math.sin(a * 7 + seed) * min(1, (t - .7) * 6)
            p.x *= k; p.y *= k * .84
        p.x += lean[0] * t * t; p.y += lean[1] * t * t
        p.z += .018 * noise.noise(p * 9 + off) * min(1, t * 4)
        p.z = max(p.z, 0)
    bm.to_mesh(o.data); bm.free(); return o


def weave(m, tag):
    """Coarse sacking: threads about 8 mm, over and under, uneven."""
    n = 256; u, v = grid(n, n); k = 16
    i, j = np.floor(u * k).astype(int), np.floor(v * k).astype(int); over = (i + j) % 2
    a, b = np.abs(np.sin(u * k * PI)), np.abs(np.sin(v * k * PI)); thread = np.where(over, a, b)
    slub = np.where(over, value_noise(n, n, (k, 3), 21), value_noise(n, n, (3, k), 22))
    rgba = np.zeros((n, n, 4), np.float32); paint_on(rgba, np.clip((.75 - thread) * 1.1 + (.5 - slub) * .45, 0, 1), (.36, .28, .17))
    paint_on(rgba, np.clip((thread - .85) * 2 + (slub - .6) * .6, 0, 1), (.93, .86, .70))
    overlay(m, 'weave_' + tag, rgba, uv='src', repeat=True, bump=.45)
    s = m.node_tree.nodes['weave_' + tag]; mp = m.node_tree.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (4.6,) * 3
    was = s.inputs[0].links[0].from_socket; m.node_tree.links.new(was, mp.inputs[0]); m.node_tree.links.new(mp.outputs[0], s.inputs[0])


_stencil = []


def stencil_image():
    """The mill's mark: a wheat ear inside a ring over two bars, thin worn paint."""
    N = 384; y, x = np.mgrid[0:N, 0:N] / (N / 2) - 1  # y up
    def oval(cx, cy, rx, ry, a=0.0):
        c, s = math.cos(a), math.sin(a); u, v = (x - cx) * c + (y - cy) * s, -(x - cx) * s + (y - cy) * c; return (u / rx) ** 2 + (v / ry) ** 2 < 1
    r = np.hypot(x, y - .17); ring = ((r < .76) & (r > .62)) | ((r < .565) & (r > .52))
    ink = (np.abs(x) < .04) & (y > -.3) & (y < .55)
    for k in range(4):
        zz = -.18 + k * .17
        for sx in (-1, 1): ink |= oval(sx * .15, zz + .09, .07, .155, -sx * .65)
    ink |= oval(0, .6, .05, .13)
    bars = ((np.abs(y + .72) < .075) & (np.abs(x) < .55)) | ((np.abs(y + .91) < .055) & (np.abs(x) < .36))
    rnd = np.random.default_rng(3); g = rnd.random((34, 34)); gi, gj = ((y + 1) * 16).astype(int), ((x + 1) * 16).astype(int); wear = .82 + .18 * g[gi, gj]
    rgba = np.zeros((N, N, 4), np.float32)
    for mask, c in ((ring | bars, (.42, .10, .07)), (ink, (.10, .10, .25))): rgba[mask, :3] = c; rgba[mask, 3] = 1
    rgba[..., 3] *= .97 * wear
    img = bpy.data.images.new('stencil_mark', N, N, alpha=True); img.pixels.foreach_set(rgba.ravel()); img.pack(); return img


def stencil(body, cx, cz, size):
    """Print the mark on a sack's front: its own UV layer, mixed into the cloth's colour."""
    me = body.data; L = me.uv_layers.get('stencil') or me.uv_layers.new(name='stencil')
    me.uv_layers.active = me.uv_layers['src']
    for p in me.polygons:
        front_ = p.normal.y < -.15
        for i in p.loop_indices:
            c = me.vertices[me.loops[i].vertex_index].co
            L.data[i].uv = ((c.x - cx) / (2 * size) + .5, (c.z - cz) / (2 * size) + .5) if front_ else (-1, -1)
    m = me.materials[0]
    N, Lk = m.node_tree.nodes, m.node_tree.links
    if 'stencil' in N: return
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); was = b.inputs['Base Color'].links[0].from_socket
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'stencil'; t = N.new('ShaderNodeTexImage'); t.name = 'stencil'; t.extension = 'CLIP'; t.image = stencil_image(); Lk.new(uv.outputs[0], t.inputs[0])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; Lk.new(t.outputs['Alpha'], mx.inputs[0]); Lk.new(was, mx.inputs[6]); Lk.new(t.outputs['Color'], mx.inputs[7]); Lk.new(mx.outputs[2], b.inputs['Base Color'])


def flour_sacks():
    lin = cloth('canvas', '#d6c295', contrast=.75, grime=.3, scale=3.2); lin2 = cloth('canvas', '#c4ad7e', contrast=.75, grime=.3, scale=3.2); lin3 = cloth('linen', '#d3c5a3', contrast=.8, grime=.3)
    for i, m in enumerate((lin, lin2, lin3)): weave(m, str(i))
    rope = cloth('canvas', '#8a6b40', key='rope', scale=12); fray = mat('thread', '#cdb98c', rough=.95, grime=.2)
    flour = mat('flour', '#efe9da', rough=.97, noise_bump=.9, noise_scale=40, grime=.15, grime_color='#a8966e'); o = []; rnd = random.Random(31)
    def placed(parts, x, y, rz): move(parts, rz=rz); move(parts, x, y, 0); return parts
    def tied(h, r, lean, seed, m):
        g = [sack(m, h, r, seed, lean=lean)]
        for dz in (0, .014): g.append(tube(rope, [(lean[0] * .74 + r * .235 * math.cos(a), lean[1] * .74 + r * .2 * math.sin(a), h * .855 + dz) for a in (2 * math.pi * j / 16 for j in range(16))], .008, 6, closed=True))
        x0, y0 = lean[0] * .74, lean[1] * .74 - r * .2
        for dx in (-.03, .035): g.append(tube(rope, [(x0, y0, h * .86), (x0 + dx, y0 - .05, h * .83), (x0 + dx * 1.6, y0 - .075, h * .73)], .006, 6, smooth_path=4))
        return g
    one = tied(.74, .23, (.035, .01), 2, lin); two = tied(.62, .21, (-.02, -.04), 5, lin2)
    o += placed(one, -.24, .08, .25) + placed(two, .24, .12, -.5)
    # the open one, smaller, in front: its mouth rolled down in an uneven cuff, frayed, with flour and a tin scoop
    op = [sack(lin3, .42, .2, 8, open_top=True, lean=(0, -.01))]
    def mouth(a, grow=1.0, lift=0.0):
        k = grow * (1 + .055 * math.sin(5 * a + 1) + .035 * math.sin(9 * a))
        return (.188 * k * math.cos(a), .16 * k * math.sin(a) - .009, .386 + lift + .014 * math.sin(3 * a) + .008 * math.sin(7 * a + 2))
    N = 48; ang = [2 * PI * j / N for j in range(N)]
    op.append(tube(lin3, [mouth(a) for a in ang], .022, 10, closed=True, radii=[.022 * (1 + .3 * math.sin(a * 6) * math.sin(a * 2.5)) for a in ang]))
    op.append(tube(lin3, [mouth(a, 1.07, -.038 - .008 * math.sin(4 * a)) for a in ang], .013, 6, closed=True))
    op.append(tube(fray, [mouth(a, 1.1, -.058 - .01 * math.sin(4 * a)) for a in ang], .004, 4, closed=True))
    for k in range(16):
        a = -PI / 2 + (k - 7.5) * .24 + rnd.uniform(-.07, .07); x, y, z = mouth(a, 1.11, -.055); c, sn = math.cos(a), math.sin(a); ln = rnd.uniform(.03, .075); j = rnd.uniform(-.022, .022)
        op.append(tube(fray, [(x, y, z), (x + c * .016 - sn * j * .4, y + sn * .016 + c * j * .4, z - ln * .45), (x + c * .012 - sn * j, y + sn * .012 + c * j, z - ln)], .0032, 3, smooth_path=2))
    heap = lathe(flour, [(.163, 0), (.14, .022), (.09, .048), (.04, .064), (0, .07)], 28)
    for v in heap.data.vertices: v.co.y *= .84; v.co.z += .012 * noise.noise(v.co * 22)
    op.append(move(heap, 0, -.009, .355))
    tin = metal('tin'); sc = [lathe(tin, [(0, 0), (.042, 0), (.046, .005), (.048, .09), (.044, .09), (.04, .008), (0, .008)], 18, axis='y'), tube(wood('pine', key='scoop_h'), [(0, -.002, .0), (0, -.095, .012)], .013, 8, radii=[.01, .016])]
    move(sc, rx=-.75); move(sc, .05, -.03, .43, rz=-.45); op += sc
    o += placed(op, .07, -.21, .1)
    for body, sx, z, size in ((one[0], -.27, .36, .14), (two[0], .31, .31, .12)): stencil(body, sx, z, size)
    for k in range(9):
        rnd = random.Random(k); o.append(lathe(flour, [(rnd.uniform(.012, .034), 0), (.008, .004), (0, .0055)], 9, rnd.uniform(-.14, .24), rnd.uniform(-.42, -.34), 0))
    return o


ITEMS = {
    'icebox': dict(build=icebox, tris=3200, density=1.4, label='Oak icebox', spots=[dict(verb='open', at=[0, 0, .7], face=180)]),
    'kitchen_dresser': dict(build=dresser, tris=7000, hero=True, density=1.1, label='Kitchen dresser', spots=[dict(verb='open', at=[0, 0, .65], face=180)]),
    'bread_oven': dict(build=bread_oven, tris=4500, density=.8, centre=False, label='Bread oven', spots=[dict(verb='cook', at=[0, 0, 1.0], face=180)],
                       parts={'door': dict(item='bread_oven_door', at=[OVEN['door_w'] / 2 + .012, OVEN['floor'], OVEN['D'] / 2 - .045], turn=dict(axis='y', deg=100))}),
    'bread_oven_door': dict(build=oven_door, tris=700, density=1.3, label='Bread oven door', partOf='bread_oven', ground=False, centre=False),
    'kitchen_table': dict(build=kitchen_table, tris=3000, density=1.45, label='Pine kitchen table', spots=[dict(verb='use', at=[0, 0, .75], face=180)]),
    'flour_sacks': dict(build=flour_sacks, tris=4900, density=2.1, label='Flour sacks', spots=[dict(verb='take', at=[0, 0, .75], face=180)]),
}
