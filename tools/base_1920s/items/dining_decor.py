"""The dining room's furnishings: the gramophone, a painted landscape in a gilt frame, a potted palm and a carved
console table."""
import math, random
import bmesh
import numpy as np
from mathutils import Vector, noise
from parts import *
from bake import ph_model

PI = math.pi


def obj_of(bm, m, name='part', smooth=60):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces) if name != 'leaves' else None
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(smooth))
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); lay(o); return o


def horn(o, br, inner, spine, radii, seg=54, petals=9):
    """A fluted brass horn along a spine: an outer and an inner skin and a rolled rim, the flutes opening with the bell."""
    P = [Vector(p) for p in spine]; R = radii
    Q, S = [], []
    for i in range(len(P) - 1):
        g = lambda k: P[max(0, min(len(P) - 1, k))]; a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(3):
            t = k / 3; Q.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)); S.append(R[i] * (1 - t) + R[i + 1] * t)
    Q.append(P[-1]); S.append(R[-1]); n = len(Q); frames = []; up = Vector((1, 0, 0))
    for i in range(n):
        t = (Q[min(i + 1, n - 1)] - Q[max(i - 1, 0)]).normalized(); s = t.cross(up).normalized(); u = s.cross(t).normalized(); frames.append((s, u, t))
    def ring(i, k, shrink=0.0):
        a = 2 * PI * k / seg; fl = min(1, max(0, (S[i] - .02) / .12)); r = S[i] * (1 + .12 * fl * (abs(math.sin(a * petals / 2)) - .5)) - shrink
        s, u, t = frames[i]; lip = 0
        return Q[i] + (s * math.cos(a) + u * math.sin(a)) * r + t * (lip if i == n - 1 else 0)
    for m, shrink, flip in ((br, 0, False), (inner, .0035, True)):
        bm = bmesh.new(); V = [[bm.verts.new(ring(i, k, shrink)) for k in range(seg)] for i in range(n)]
        for i in range(n - 1):
            for k in range(seg):
                f = (V[i][k], V[i][(k + 1) % seg], V[i + 1][(k + 1) % seg], V[i + 1][k]); bm.faces.new(f if flip else f[::-1])  # outer skin faces out, inner skin faces in
        me = bpy.data.meshes.new('horn'); bm.to_mesh(me); bm.free(); me.materials.append(m)
        for p in me.polygons: p.use_smooth = True
        if flip:  # the valleys of the flutes are a deeper gold, so they read from across the room
            me.materials.append(metal('brass', key='horn_valley', color='#b98a3c', metal=.55, rough=.35, spots=.04, grime=.12))
            for j, p in enumerate(me.polygons): p.material_index = 1 if abs(math.sin(2 * PI * (j % seg + .5) / seg * petals / 2)) < .5 else 0
        q = bpy.data.objects.new('horn', me); bpy.context.collection.objects.link(q); lay(q); o.append(q)
    o.append(tube(br, [ring(n - 1, k, .0015) for k in range(seg)], .0055, 5, closed=True))
    for i in (0, n // 3): o.append(tube(br, [ring(i, k, -.001) for k in range(seg)], .0045, 4, closed=True))


def gramophone():
    oak = wood('oak', key='gramo_oak', color='#83502a', rough=.34, wear=.28); br = metal('brass'); ni = metal('nickel'); iron = metal('cast')
    o = []; W = .42; h = .17; f = -W / 2
    for sx in (-1, 1):
        for sy in (-1, 1): o.append(lathe(oak, [(0, 0), (.022, 0), (.028, .01), (.018, .022), (0, .024)], 12, sx * (W / 2 - .02), sy * (W / 2 - .02), 0))
    o.append(box(oak, W + .03, W + .03, .022, 0, 0, .022, bevel=.008, seg=2, grain='x')); o.append(box(oak, W + .012, W + .012, .012, 0, 0, .044, bevel=.005, grain='x'))
    o.append(box(oak, W - .025, W - .025, h - .06, 0, 0, .056, bevel=.004, grain='x'))
    for sx in (-1, 1):
        for sy in (-1, 1): o.append(lathe(oak, [(0, 0), (.02, 0), (.015, .012), (.017, .055), (.013, .085), (.02, .105), (0, .11)], 10, sx * (W / 2 - .012), sy * (W / 2 - .012), .056))
    for z, x in ((.072, 0), (h - .03, 0)):  # applied panel mouldings on the front and sides
        o.append(box(oak, W - .09, .01, .012, x, f + .011, z, bevel=.004, grain='x'))
        for sx in (-1, 1): o.append(box(oak, .01, W - .09, .012, sx * (W / 2 - .011), 0, z, bevel=.004, grain='y'))
    for sx in (-1, 1): o.append(box(oak, .012, .01, h - .102, sx * (W / 2 - .05), f + .011, .072, bevel=.004, grain='z'))
    o.append(box(br, .1, .004, .032, 0, f + .011, .098, bevel=.0015))
    for k, w in enumerate((.06, .045)): o.append(box(iron, w, .0015, .004, 0, f + .0085, .118 - k * .011))
    o.append(box(oak, W + .005, W + .005, .014, 0, 0, h - .006, bevel=.005, grain='x')); o.append(box(oak, W + .028, W + .028, .016, 0, 0, h + .008, bevel=.006, seg=2, grain='x'))
    top = h + .024; cx, cy = -.015, -.015
    felt = cloth('velvet', '#2f4a34', key='felt', bump=.6)
    vinyl = mat('shellac', '#0d0c0c', rough=.22, grime=.2, rough_var=.05, bevel=.0004); label = mat('record_label', '#7a2a1e', rough=.6, grime=.3)
    o.append(lathe(ni, [(0, 0), (.166, 0), (.17, .006), (.166, .012), (0, .012)], 40, cx, cy, top))
    o.append(lathe(felt, [(.162, .012), (.161, .0145), (0, .0145)], 36, cx, cy, top))
    o.append(lathe(vinyl, [(.152, .0145), (.152, .018), (0, .018)], 44, cx, cy, top))
    for r in (.14, .122, .104, .086, .068): o.append(lathe(vinyl, [(r + .0025, .018), (r, .0194), (r - .0025, .018)], 36, cx, cy, top))
    o.append(lathe(label, [(.048, .018), (.047, .0192), (0, .0192)], 28, cx, cy, top))
    o.append(lathe(br, [(.03, .0193), (.028, .0198), (.026, .0193)], 24, cx, cy, top))
    for k in range(2): o.append(box(br, .034 - k * .012, .004, .0008, cx, cy + .018 - k * .009, top + .019))
    o.append(lathe(ni, [(0, .018), (.006, .02), (.0045, .034), (0, .037)], 10, cx, cy, top))
    # tone arm and sound box
    px, py = .16, .15
    o.append(lathe(ni, [(0, 0), (.028, 0), (.03, .008), (.014, .016), (.012, .05), (.018, .058), (0, .064)], 16, px, py, top))
    o.append(tube(ni, [(px, py, top + .06), (px - .012, py - .05, top + .074), (.125, .0, top + .066), (.095, -.055, top + .052)], .009, 10, smooth_path=5, radii=[.012, .01, .0085, .0075]))
    sb = [lathe(ni, [(0, -.011), (.03, -.01), (.034, -.004), (.034, .004), (.03, .01), (0, .011)], 24, axis='x'), lathe(iron, [(.022, .0108), (.02, .0125), (0, .013)], 20, axis='x')]
    move(sb, rz=-.25); move(sb, .093, -.062, top + .052); o += sb
    o.append(tube(iron, [(.09, -.066, top + .022), (.087, -.07, top + .018)], .0022, 5))
    o.append(lathe(br, [(0, 0), (.014, 0), (.016, .006), (0, .008)], 14, .165, -.165, top))
    # the crank out of the right side
    z = .105
    o.append(rod(br, .022, .008, W / 2 - .012, -.02, z, axis='x', seg=16))
    o.append(tube(ni, [(W / 2 - .01, -.02, z), (W / 2 + .05, -.02, z), (W / 2 + .065, -.02, z - .012), (W / 2 + .066, -.075, z - .065), (W / 2 + .075, -.08, z - .075), (W / 2 + .09, -.08, z - .075)], .0065, 8, smooth_path=3))
    o.append(lathe(wood('dark', key='crank_knob'), [(0, 0), (.011, .002), (.016, .02), (.012, .045), (.016, .055), (0, .06)], 14, W / 2 + .08, -.08, z - .075, axis='x'))
    # elbow and horn
    hb = metal('brass', key='horn_brass', color='#c29246', rough=.24, spots=.14); hi = metal('brass', key='horn_in', color='#f0c670', metal=.55, rough=.3, spots=.04, grime=.12)
    o.append(lathe(iron, [(0, 0), (.04, 0), (.042, .01), (.026, .018), (0, .02)], 18, -.13, .15, top))
    o.append(tube(iron, [(-.13, .15, top + .015), (-.13, .165, top + .09), (-.13, .19, top + .13)], .016, 8, smooth_path=4))
    spine = [(-.13, .19, top + .125), (-.13, .235, top + .2), (-.13, .23, top + .3), (-.125, .17, top + .385), (-.115, .06, top + .44), (-.1, -.045, top + .47), (-.09, -.12, top + .485), (-.085, -.16, top + .492)]
    horn(o, hb, hi, spine, [.018, .024, .034, .048, .072, .125, .2, .27])
    o.append(tube(iron, [(.02, .2, top), (-.05, .24, top + .14), (-.122, .236, top + .26)], .006, 6, smooth_path=4))
    # a spare needle tin
    o.append(lathe(metal('tin'), [(0, 0), (.02, 0), (.021, .012), (.019, .014), (0, .015)], 16, -.175, -.165, top))
    return o


def painting(w, h):
    """An oil landscape made here: a snow-capped volcano over blue ranges, a river valley, dark trees."""
    W, H = 420, 540; rnd = np.random.default_rng(12)
    def fbm(scale, oct=5):
        out = np.zeros((H, W)); amp = 1.0
        for k in range(oct):
            s = max(2, int(scale / 2 ** k)); g = rnd.random((H // s + 3, W // s + 3)); y, x = np.mgrid[0:H, 0:W] / s; yi, xi = y.astype(int), x.astype(int); fy, fx = y - yi, x - xi; fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
            out += amp * ((g[yi, xi] * (1 - fx) + g[yi, xi + 1] * fx) * (1 - fy) + (g[yi + 1, xi] * (1 - fx) + g[yi + 1, xi + 1] * fx) * fy - .5); amp *= .55
        return out
    Y, X = np.mgrid[0:H, 0:W]; t = Y / H; u = X / W  # t runs down the picture
    col = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    img = np.zeros((H, W, 3))
    def paint(mask, c, mottle=.1, scale=24):
        m = fbm(scale); img[mask] = (col(c) * (1 + mottle * m[..., None]))[mask]
    sky = col('#4f6f8c') * (1 - np.clip(t / .55, 0, 1))[..., None] + col('#e3bd8a') * np.clip(t / .55, 0, 1)[..., None]; img[:] = sky
    cl = np.clip(fbm(90) * 2.2 + fbm(30) * .6 - .1, 0, 1) * np.clip((.42 - t) * 4, 0, 1); img += (col('#f0dcc0') - img) * cl[..., None] * .8
    ridge = fbm(40)[0]
    peak = .25 + np.abs(u - .62) * .95 + ridge * .025; peak = np.maximum(peak, .275)
    paint(t > peak, '#6a6680', .12); paint((t > peak) & (t < .335 + fbm(14) * .07 - (u - .62) * .03), '#e8e2da', .08, 10)
    paint((t > peak) & (u > .64 + (t - .28) * .25) & (t > .335), '#575470', .1)
    for base, amp, c in ((.5, .06, '#5f6f7e'), (.56, .09, '#566450'), (.63, .1, '#6f6c3c')):
        r = base + fbm(110)[0] * amp + fbm(25)[3] * .025; paint(t > r, c, .22, 18)
    bank = .66 + fbm(60)[5] * .05; paint(t > bank, '#8a7a3e', .28, 14)
    river = (t > .64) & (np.abs(u - .52 - .17 * np.sin((t - .64) * 11)) < (t - .62) * .42); paint(river, '#8fa6ac', .1, 40); paint(river & (np.sin(Y * 1.1 + fbm(20) * 8) > .7), '#d9cfb4', .05)
    fg = .84 - .1 * np.abs(u - .5) + fbm(45)[9] * .06; paint(t > fg, '#3f3a1c', .45, 10)
    def blob(cx, cy, rx, ry, c):
        d = ((u - cx) / rx) ** 2 + ((t - cy) / ry) ** 2 + fbm(12, 3) * 1.3; paint(d < 1, c, .4, 7)
    for cx, cy, s in ((.08, .6, 1.3), (.17, .7, 1.0), (.9, .68, 1.1), (.81, .76, .7), (.3, .8, .5)):
        paint((np.abs(u - cx - (t - cy) * .04) < .008 * s) & (t > cy) & (t < cy + .2 * s), '#2a1e12', .2)
        for k in range(9): a, b = rnd.random(2) - .5; blob(cx + a * .13 * s, cy + b * .12 * s, .06 * s, .045 * s, ['#26301a', '#31401f', '#4a5426'][k % 3])
    for k in range(260):
        cx, cy = rnd.random(), .86 + rnd.random() * .13; d = ((u - cx) / .006) ** 2 + ((t - cy) / .012) ** 2; img[d < 1] = col(['#b0622c', '#c9a046', '#7a7f34'][k % 3])
    stroke = fbm(5, 2); img *= (1 + .16 * stroke)[..., None]
    img *= (1 - .45 * (((u - .5) * 1.5) ** 4 + ((t - .5) * 1.5) ** 4))[..., None]
    img *= col('#fff0d0')  # old varnish
    return np.clip(img, 0, 1)


def portrait():
    s = 1.5; frame = ph_model('fancy_picture_frame_02', pick=lambda n: 'canvas' not in n, s=s)
    w, h = .41 * s, .52 * s
    q = grid(None, 1, 1, 2, 2, lambda u, v: ((u - .5) * w, 0, v * h), smooth=False)
    L = q.data.uv_layers['src']
    for p in q.data.polygons:
        for i in p.loop_indices: c = q.data.vertices[q.data.loops[i].vertex_index].co; L.data[i].uv = (c.x / w + .5, c.z / h)
    a = painting(w, h)[::-1]; H, W = a.shape[:2]
    img = bpy.data.images.new('landscape', W, H); rgba = np.ones((H, W, 4), np.float32); rgba[..., :3] = a; img.pixels.foreach_set(rgba.ravel()); img.pack()
    m = bpy.data.materials.new('oil'); m.use_nodes = True; N, Lk = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'src'; tx = N.new('ShaderNodeTexImage'); tx.image = img; tx.extension = 'EXTEND'; Lk.new(uv.outputs[0], tx.inputs[0]); Lk.new(tx.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .38
    q.data.materials.append(m); move(q, .002 * s, .035 * s, .3875 * s - h / 2)
    return [frame, q]


def potted_palm():
    glaze = mat('palm_glaze', '#1f4a48', rough=.12, grime=.6, spots=.15, spot_color='#10201c', wear=.4, wear_color='#8a7450', bevel=.003)
    gold = metal('gold'); soil = mat('soil', '#2a1d12', rough=1, noise_bump=1.0, noise_scale=70)
    stem = mat('palm_stem', '#6b7a34', rough=.6, noise_bump=.4, noise_scale=60); fibre = mat('palm_fibre', '#6a4a2a', rough=1, noise_bump=1.0, noise_scale=90, tex='hessian_230', scale=6, gray_tex=True)
    leaves = [mat(f'leaf{i}', c, rough=.42, grime=0, spots=.12 if i < 2 else .4, spot_color='#8a7a2c', spot_scale=16, noise_bump=.2, noise_scale=40, bevel=0) for i, c in enumerate(('#3f6a2a', '#557f33', '#31561f'))]
    o = []
    o.append(lathe(glaze, [(0, .035), (.15, .035), (.165, .05), (.2, .13), (.235, .26), (.23, .34), (.2, .39), (.225, .41), (.235, .432), (.218, .445), (.2, .43), (.19, .39), (0, .39)], 32))
    for r, z in ((.237, .27), (.202, .388), (.172, .06)): o.append(tube(gold, [(r * math.cos(a), r * math.sin(a), z) for a in (2 * PI * i / 32 for i in range(32))], .006, 4, closed=True))
    o.append(lathe(glaze, [(0, 0), (.16, 0), (.2, .02), (.195, .036), (.17, .03), (0, .03)], 32))
    o.append(lathe(soil, [(.196, .395), (.14, .408), (.06, .418), (0, .42)], 24))
    o.append(lathe(fibre, [(.07, .4), (.062, .47), (.05, .56), (.058, .57), (.04, .63), (0, .66)], 14))
    rnd = random.Random(21)
    for k in range(14):  # old leaf bases round the trunk
        a = k * 2.4; z = .43 + k * .012
        o.append(tube(fibre, [(.05 * math.cos(a), .05 * math.sin(a), z), (.085 * math.cos(a), .085 * math.sin(a), z + .06)], .016, 5, radii=[.018, .006], flat=.5))
    bms = [bmesh.new() for _ in leaves]
    def blade(bm, pts):
        """base, left, mid, right, tip: a folded leaflet with both faces."""
        for off, flip in ((.0009, False), (-.0009, True)):
            V = [bm.verts.new(p + Vector((0, 0, off))) for p in pts]
            for f in ((0, 2, 1), (0, 3, 2), (1, 2, 4), (2, 3, 4)): bm.faces.new([V[i] for i in (f[::-1] if flip else f)])
    for k in range(13):
        az = k * 2.399 + .3; tier = k / 12; reach = .72 - .34 * tier + rnd.uniform(-.05, .05); rise = .45 + .7 * tier + rnd.uniform(-.05, .05); droop = .5 - .3 * tier
        d = Vector((math.cos(az), math.sin(az), 0)); side = Vector((-d.y, d.x, 0))
        def rachis(t): return Vector((0, 0, .56)) + d * (.02 + reach * t ** 1.15) + Vector((0, 0, rise * math.sin(t * PI * .62) - droop * t ** 2.4))
        pts = [rachis(i / 10) for i in range(11)]
        o.append(tube(stem, pts, .009, 5, radii=[.015 - .0012 * i for i in range(11)]))
        n = 24
        for i in range(n):
            t = .2 + .8 * i / (n - 1); p = rachis(t); tan = (rachis(min(1, t + .03)) - rachis(t - .03)).normalized()
            ln = (.1 + .2 * math.sin(PI * min(1, t * .9)) ** .8) * (1 - .15 * tier)
            for sgn in (-1, 1):
                dirn = (side * sgn * .82 + tan * .62 + Vector((0, 0, .1 - .55 * t * rnd.uniform(.6, 1.2)))).normalized()
                w = tan * (.0165 * (1 - .3 * t))
                mid = p + dirn * ln * .5; tip = p + dirn * ln + Vector((0, 0, -ln * .28 * rnd.uniform(.5, 1.4)))
                blade(bms[(k + (i % 7 == 0)) % 3], [p, mid + w + Vector((0, 0, .006)), mid - Vector((0, 0, .004)), mid - w + Vector((0, 0, .006)), tip])
        blade(bms[k % 3], [pts[-1], rachis(1) + d * .06 + side * .012, rachis(1) + d * .06, rachis(1) + d * .06 - side * .012, rachis(1) + d * .14 - Vector((0, 0, .05))])
    for bm, m in zip(bms, leaves): o.append(obj_of(bm, m, 'leaves', 80))
    return o


def console_table():
    """The carved console, its photographed wood retinted a clear dark walnut."""
    o = ph_model('ClassicConsole_01')
    for m in {q.material for q in o.material_slots}:
        N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
        was = b.inputs['Base Color'].links[0].from_socket; im = was.node.image
        bw = N.new('ShaderNodeRGBToBW'); L.new(was, bw.inputs[0])
        px = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(-1, 4)[::11, :3]; mean = float((np.where(px <= .04045, px / 12.92, ((px + .055) / 1.055) ** 2.4) @ [.2126, .7152, .0722]).mean())
        k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 1 / max(mean, .01); L.new(bw.outputs[0], k.inputs[0])
        g = N.new('ShaderNodeCombineColor')
        for i in range(3): L.new(k.outputs[0], g.inputs[i])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[6].default_value = srgb('#5c3720'); L.new(g.outputs[0], mx.inputs[7]); L.new(mx.outputs[2], b.inputs['Base Color'])
    return o


ITEMS = {
    'gramophone': dict(build=gramophone, tris=5000, density=1.3, label='Gramophone', solid=False, spots=[dict(verb='play', at=[0, 0, .55], face=180)]),
    'portrait': dict(build=portrait, tris=3200, density=1.3, label='Landscape in a gilt frame', solid=False),
    'potted_palm': dict(build=potted_palm, tris=8800, hero=True, rays=False, label='Potted palm'),
    'console_table': dict(build=console_table, tris=8000, hero=True, label='Carved console table'),
}
