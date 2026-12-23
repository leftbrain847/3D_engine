"""The dining room's small things: a place setting, the candelabra, decanters on their tray, the mantel clock, a gilt
mirror, a marble bust on its column, the coat stand, the rug, the tea service and the goblets."""
import math, random
import bmesh
import numpy as np
from mathutils import Vector
from parts import *
from bake import ph_model, by_material

PI = math.pi
BUST_TRIS = 1500  # the scanned bust's share of its item: its normal map carries the detail


def front(m, prof, x, y, z, seg=10):
    o = lathe(m, prof, seg); move(o, rx=PI / 2); return move(o, x, y, z)


# --- painted surfaces ------------------------------------------------------------------------------------------------
# A set cannot be see-through and has no live reflections, so glass, silvering, glaze and chasing are painted: a picture
# made here, laid by a second UV map ('paint': u round the part from its front, v up it, or out from its middle).
def hexc(c): return np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) / 255


def over(img, mask, c):
    """Lay colour c over the picture where mask (0..1) says."""
    a = np.clip(mask, 0, 1)[..., None]; img += (hexc(c) - img) * a


def soft(d, edge=.004):
    """1 inside (d < 0), 0 outside, fading over `edge`."""
    return np.clip(.5 - d / edge, 0, 1)


def canvas(w, h, c):
    v, u = np.mgrid[0:h, 0:w].astype(float); img = np.zeros((h, w, 3)); img[:] = hexc(c)
    return img, (u + .5) / w, (v + .5) / h


def painted(key, a, rough, metallic, height=None, depth=.0015):
    """A material showing picture a (rows run up v); height: a relief picture, baked into the normal map."""
    if key in painted.made and painted.made[key].name in bpy.data.materials: return painted.made[key]
    def pic(arr, data):
        H, W = arr.shape[:2]; im = bpy.data.images.new(key + ('_h' if data else ''), W, H)
        if data: im.colorspace_settings.name = 'Non-Color'
        rgba = np.ones((H, W, 4), np.float32); rgba[..., :3] = np.clip(arr if arr.ndim == 3 else arr[..., None], 0, 1); im.pixels.foreach_set(rgba.ravel()); im.pack(); return im
    m = bpy.data.materials.new(key); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'paint'
    def tex(im):
        t = N.new('ShaderNodeTexImage'); t.image = im; L.new(uv.outputs[0], t.inputs[0]); return t.outputs[0]
    L.new(tex(pic(a, False)), b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metallic
    if height is not None:
        bp = N.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = depth; bp.inputs['Strength'].default_value = 1; L.new(tex(pic(height, True)), bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    painted.made[key] = m
    return m


painted.made = {}


def wrap(o, v, cx=0, cy=0, u=None):
    """Give a part its 'paint' UVs: u turns about (cx, cy) with 0 at the front, v(x, y, z) is 0..1."""
    me = o.data; L = me.uv_layers.get('paint') or me.uv_layers.new(name='paint')
    for p in me.polygons:
        co = [me.vertices[me.loops[i].vertex_index].co for i in p.loop_indices]
        if u: us = [u(*c) for c in co]
        else:
            us = [None if math.hypot(c.x - cx, c.y - cy) < 1e-5 else (math.atan2(c.y - cy, c.x - cx) / (2 * PI) + .25) % 1 for c in co]
            real = [q for q in us if q is not None]
            if real and max(real) - min(real) > .5: us = [q if q is None or q > .5 else q + 1 for q in us]; real = [q for q in us if q is not None]
            us = [q if q is not None else sum(real) / max(len(real), 1) for q in us]
        for i, q, c in zip(p.loop_indices, us, co): L.data[i].uv = (q, min(.998, max(.002, v(c.x, c.y, c.z))))
    return o


def up(z0, z1): return lambda x, y, z: (z - z0) / (z1 - z0)


def out(cx, cy, R): return lambda x, y, z: math.hypot(x - cx, y - cy) / R


def outward(o, at=(0, 0, 0), mask=(1, 1, 0)):
    """An open skin's normals turned away from `at` (along the axes in mask): the baker's shade is black on an inside-out face."""
    s = sum(p.area * sum(m * (p.center[i] - at[i]) * p.normal[i] for i, m in enumerate(mask)) for p in o.data.polygons)
    if s < 0: o.data.flip_normals()
    return o


def turn_dist(u, at):
    """How far round (in turns) u is from `at`."""
    return np.abs((u - at + .5) % 1 - .5)


def glass_picture(liquor=None, level=0, cut=None):
    """Glass as a painter draws it: dark at the turning edges, a bright core, hard window highlights front and back, and
    for a filled vessel the liquor's dark body, a light meniscus and a coloured glow above the foot."""
    img, u, v = canvas(512, 512, '#3f5052'); face = np.abs(np.cos(2 * PI * u))  # 1 to the front and back, 0 at the sides
    over(img, face ** 1.8, '#94abab'); over(img, face ** 7 * .8, '#e2ecea')
    if liquor:
        dark, mid, glow = liquor; wet = soft(v - level, .008)
        body = np.empty_like(img); body[:] = hexc(dark); over(body, face ** 3 * .85, mid)
        over(body, np.exp(-((v - .13) / .085) ** 2) * face ** 2, glow); over(body, soft(.045 - v, .02) * .7, dark)
        img += (body - img) * wet[..., None]
        over(img, soft(np.abs(v - level - .006) - .008, .006) * (.55 + .45 * face), '#f6d9b0'); over(img, soft(np.abs(v - level + .024) - .012, .014) * .6, mid)
    if not liquor:
        foot = soft(v - .24, .02); flute = np.cos(2 * PI * u * 12)
        over(img, foot * np.clip(flute, 0, 1) * .65, '#f2faf8'); over(img, foot * np.clip(-flute, 0, 1) * .55, '#26383a')
        over(img, soft(np.abs(v - .25) - .012, .01) * .75, '#f4fbfa'); over(img, soft(np.abs(v - .11) - .012, .01) * .65, '#1f3032')
        over(img, soft(np.abs(v - .9 + .035 * np.cos(2 * PI * u)) - .008, .008) * .6, '#eef7f6')
    if cut:
        n, m = cut; q = u * n; r = v * m; d = np.abs((q + r) % 1 - .5); e = np.abs((q - r) % 1 - .5); ridge = np.maximum(soft(.445 - d, .05), soft(.445 - e, .05))
        over(img, ridge * .42, '#dce8e6'); over(img, soft(d + e - .34, .1) * .22, '#1c2426')
    for at, half, lo, hi, k in ((-.085, .022, .2, .86, .95), (.135, .007, .26, .8, .8), (.415, .018, .24, .84, .85), (.63, .006, .3, .74, .7)):
        bar = soft(turn_dist(u, at % 1) - half, .006) * soft(lo - v, .03) * soft(v - hi, .03) * (1 - .85 * soft(np.abs(v - (lo + (hi - lo) * .62)) - .012, .008))
        over(img, bar * k, '#ffffff')
    over(img, soft(turn_dist(u, .25) - .012, .01) * .55, '#c5d8d6'); over(img, soft(turn_dist(u, .75) - .012, .01) * .55, '#c5d8d6')
    return img


def glass(key, **k): return painted(key, glass_picture(**k), .04, .15)


def china_picture(kind):
    """Cream porcelain with a cobalt band, gilt lines and painted flowers. 'plate': v runs out from the middle. 'pot': v up."""
    img, u, v = canvas(1024, 256, '#ece6d6')
    def flowers(n, at, size, aspect, phase=0):  # size in v; aspect: turns of u covering the same distance as 1 of v
        for k in range(n):
            du = ((u - (k + phase) / n + .5) % 1 - .5) / aspect; dv = v - at; r = np.hypot(du, dv) / size; t = np.arctan2(dv, du)
            for side in (-1, 1):
                lu = du - side * size * 1.45; over(img, soft(np.hypot(lu / 1.9, (dv - side * lu * .45)) - size * .42, .012), '#4d6b4a')
            over(img, soft(r - (.82 + .26 * np.cos(5 * t)), .14), '#8c2f3c' if k % 2 else '#2d4a88')
            over(img, soft(r - .5, .14), '#c9677a' if k % 2 else '#7d97c4'); over(img, soft(r - .2, .1), '#d9a93f')
    def band(a, b, c): over(img, soft(a - v, .01) * soft(v - b, .01), c)
    if kind == 'plate':
        over(img, soft(.93 - v, .3) * .25, '#cfc5ac')
        band(.79, .955, '#22356e'); w = np.abs((u * 36) % 1 - .5); over(img, soft(np.abs(v - .872 - .045 * np.cos(u * 36 * 2 * PI)) - .008, .008), '#d8b45c'); over(img, soft(np.hypot(w - .5, (v - .872) * 9) - .16, .08), '#d8b45c')
        for a, b in ((.755, .77), (.79, .8), (.945, 1.0)): band(a, b, '#c79a3c')
        flowers(10, .7, .032, .16, .5); band(.06, .075, '#c79a3c')
    else:
        over(img, soft(v - .22, .3) * .3, '#c9bea4')
        band(.72, .9, '#22356e'); over(img, soft(np.abs(v - .81 - .05 * np.sin(u * 16 * 2 * PI)) - .012, .01), '#d8b45c')
        for a, b in ((.69, .715), (.9, .925), (.06, .09)): band(a, b, '#c79a3c')
        flowers(6, .46, .095, .3)
        for at, k in ((-.11, .75), (.4, .6)): over(img, soft(turn_dist(u, at % 1) - .012, .014) * soft(.18 - v, .1) * soft(v - .66, .1) * k, '#ffffff')
    return img


def glaze(kind): return painted('china_' + kind, china_picture(kind), .12, 0)


def silver_picture(kind):
    """Polished silver: broad dark and light reflections; on a tray an engraved rosette, on its gallery pierced slots."""
    img, u, v = canvas(512, 256, '#b9b6ac')
    over(img, np.clip(np.cos(2 * PI * (u * 3 + .1)), 0, 1) ** 2 * .7, '#f4f1e8'); over(img, np.clip(np.cos(2 * PI * (u * 2 + .6)), 0, 1) ** 4 * .65, '#6c6a66')
    h = None
    if kind == 'tray':
        petals = .46 + .1 * np.abs(np.cos(u * 8 * PI)); lines = np.maximum(soft(np.abs(v - petals) - .012, .01), soft(np.abs(v - .2 - .05 * np.abs(np.sin(u * 12 * PI))) - .01, .01))
        lines = np.maximum(lines, np.maximum(soft(np.abs(v - .74) - .008, .008), soft(np.abs(v - .82) - .008, .008))); lines = np.maximum(lines, soft(np.abs(v - .78 - .022 * np.sin(u * 40 * 2 * PI)) - .008, .008))
        over(img, lines * .8, '#57534c'); h = .6 - .5 * lines
    if kind == 'gallery':
        q = (u * 44) % 1 - .5; hole = soft(np.hypot(q / .24, (v - .5) / .27) - 1, .25); over(img, hole * .85, '#3d372e'); over(img, soft(.86 - v, .06), '#f8f5ec'); h = 1 - hole
    return img, h


def plate_silver(kind):
    img, h = silver_picture(kind)
    return painted('silver_' + kind, img, .2, .75, h)


def gilt_picture():
    """Chased gilt brass: reflections round the bowl, a band of repousse arches and leaves, gadroons on the foot."""
    img, u, v = canvas(1024, 512, '#a87a2c'); face = np.cos(2 * PI * u * 2)
    over(img, np.clip(face, 0, 1) ** 2 * .75, '#e8c36a'); over(img, np.clip(-face, 0, 1) ** 1.5 * .7, '#5a3b12')
    q = (u * 8) % 1 - .5; h = np.full(u.shape, .5)
    arch = soft(np.abs(np.hypot(q * 1.0, (v - .66) * 4.6) - .38) - .05, .04) * soft(.64 - v, .02)
    leaf = soft(np.hypot(q / .13, (v - .665) / .075) - 1, .2); stem = soft(np.abs(q) - .035, .02) * soft(.57 - v, .02) * soft(v - .67, .02)
    bead = soft(np.hypot((np.abs(q) - .5) / .09, (v - .665) / .022) - 1, .3)
    rails = np.maximum(soft(np.abs(v - .565) - .008, .006), soft(np.abs(v - .79) - .008, .006))
    raised = np.clip(arch + leaf + stem + bead + rails, 0, 1); ground = soft(.575 - v, .01) * soft(v - .78, .01) * (1 - raised)
    over(img, ground * .55, '#4a2e0c'); over(img, raised * .7, '#f2d488')
    gad = np.abs(np.sin(u * 16 * PI)); foot = soft(v - .1, .02); over(img, foot * (1 - gad) * .7, '#4a2e0c'); over(img, foot * gad ** 4 * .7, '#f6dc96')
    over(img, soft(.95 - v, .02) * .6, '#f8e2a0')
    for at, half in ((-.09, .016), (.41, .012)): over(img, soft(turn_dist(u, at % 1) - half, .012) * soft(.14 - v, .05) * soft(v - .93, .05) * .7, '#fff4cc')
    return img, h + .45 * raised - .25 * ground + .3 * gad * foot


def place_setting():
    plate, pot = glaze('plate'), glaze('pot'); gold = metal('gold', key='rim_gold', wear=.15, spots=0); sil = plate_silver('plain'); o = []
    def part(q, v=None, cx=0, cy=0, u=None): o.append(wrap(q, v or up(0, .2), cx, cy, u)); return q
    part(lathe(plate, [(0, .003), (.08, .001), (.09, .002), (.14, .018), (.142, .022), (.136, .023), (.092, .011), (.08, .009), (0, .01)], 30), out(0, 0, .142))
    part(lathe(pot, [(0, .011), (.045, .011), (.05, .015), (.082, .035), (.098, .048), (.1, .053)], 30), up(.011, .058))
    part(lathe(plate, [(.1, .053), (.094, .052), (.078, .04), (.05, .021), (0, .019)], 30), out(0, 0, .1))
    nap = cloth('linen', '#e4dcc8', bump=.6, grime=.2, scale=8)
    for k, (w, rz, z) in enumerate(((1.0, 0, 0), (.9, .04, .006), (.78, -.03, .012))):  # folded to a fan of points
        p = extrude(nap, [(-.062 * w, -.085), (.062 * w, -.085), (.045 * w, .02), (0, .095 * w), (-.045 * w, .02)], .007, 'z', bevel=.0025); move(p, rz=rz); o.append(move(p, -.235, 0, .0035 + z))
    band = lathe(gold, [(.0135, -.011), (.0165, -.008), (.0152, 0), (.0165, .008), (.0135, .011)], 14); band.data.transform(Matrix.Rotation(PI / 2, 4, 'Y')); band.data.transform(Matrix.Diagonal((1, 2.0, .75, 1))); o.append(move(band, -.235, -.036, .019))
    def handle(x, y0, y1): part(tube(sil, [(x, y0, .004), (x, y0 + .012, .0055), (x, y0 + .06, .004), (x, y1, .0045)], .006, 6, flat=.5, radii=[.007, .01, .0058, .0034], smooth_path=2), u=lambda X, Y, Z: (Y + .11) * 1.7 + x)
    # fork to the left of the plate, knife and spoon to the right
    handle(-.168, -.11, .018)
    part(extrude(sil, [(-.003, .015), (.003, .015), (.013, .045), (.013, .056), (-.013, .056), (-.013, .045)], .0024, 'z', -.168, 0, .005), u=lambda X, Y, Z: Y * 3)
    for k in range(4): x = -.168 - .0105 + k * .007; part(tube(sil, [(x, .053, .005), (x, .085, .007), (x, .106, .01)], .0022, 4, radii=[.0024, .0022, .0007]), u=lambda X, Y, Z: Y * 3)
    handle(.172, -.11, -.01)
    part(extrude(sil, [(-.004, -.012), (.008, -.012), (.012, .02), (.011, .085), (.003, .11), (-.005, .095), (-.004, .02)], .0024, 'z', .172, 0, .0048), u=lambda X, Y, Z: Y * 4 + .1)
    handle(.212, -.11, .05)
    b = lathe(sil, [(0, -.006), (.012, -.004), (.017, .003), (.0145, .003), (.01, -.001), (0, -.0025)], 14); b.data.transform(Matrix.Scale(1.6, 4, (0, 1, 0))); part(move(b, .212, .075, .009), cx=.212, cy=.075)
    # the wine glass, a little red left in it
    x, y = .175, .185
    g = glass('glass_claret', liquor=('#2a0309', '#8c1220', '#e0303a'), level=.76); e = glass('glass_clear')
    part(lathe(e, [(0, 0), (.036, 0), (.034, .003), (.008, .008), (.0045, .016), (.004, .08), (.008, .09)], 18, x, y, 0), up(0, .1), x, y)
    part(lathe(g, [(.008, .09), (.026, .1), (.034, .113), (.0385, .128), (.038, .14), (.0355, .16), (.033, .178), (.0318, .181)], 18, x, y, 0), up(.09, .181), x, y)
    part(lathe(e, [(.0318, .181), (.0302, .178), (.0345, .14), (0, .137)], 18, x, y, 0), up(.1, .19), x, y)
    return o


def candelabra():
    o = ph_model('brass_candleholders', pick=lambda n: n.startswith('brass_candleholder_03')); by_material(o, lambda m: 'flame' not in m)
    return o


def tray(o, a, b):
    """An oval silver tray, engraved, with a pierced gallery, a rolled rim and two handles."""
    plain = plate_silver('plain')
    def oval(q, x, y): q.data.transform(Matrix.Diagonal((x, y, 1, 1))); return q
    o.append(wrap(oval(lathe(plate_silver('tray'), [(.985, .01), (.82, .01), (0, .01)], 32), a, b), lambda x, y, z: math.hypot(x / a, y / b)))
    o.append(wrap(oval(lathe(plain, [(0, .002), (.95, .001), (1.0, .007), (.985, .01)], 32), a, b), up(0, .05)))
    g = plate_silver('gallery')
    for k, prof in enumerate(([(1.0, .008), (1.012, .027)], [(.998, .027), (.986, .008)])): o.append(wrap(oval(lathe(g, prof, 32), a, b), up(.008, .027)))
    o.append(wrap(tube(plain, [(a * 1.006 * math.cos(t), b * 1.008 * math.sin(t), .028) for t in (2 * PI * i / 32 for i in range(32))], .0048, 5, closed=True), up(0, .05)))
    for sx in (-1, 1):
        o.append(wrap(tube(plain, [(sx * a * .99, -.05, .028), (sx * (a + .03), -.038, .042), (sx * (a + .038), 0, .046), (sx * (a + .03), .038, .042), (sx * a * .99, .05, .028)], .006, 5, smooth_path=2), up(0, .05)))


def crystal_drop(m, x, y, z, prof, n, z0, z1, smooth=12):
    """A turned glass part cut into flat facets."""
    return wrap(lathe(m, prof, n, x, y, z, smooth=smooth), up(z0, z1), x, y)


def diamond_cut(m, x, y, z, rows, n, z0, z1):
    """A body cut in diamonds: each ring stands half a step round from the one below. rows: (radius, height)."""
    R = [[(x + r * math.cos(2 * PI * (i + .5 * (k % 2)) / n), y + r * math.sin(2 * PI * (i + .5 * (k % 2)) / n), z + h) for i in range(n)] for k, (r, h) in enumerate(rows)]
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in ring] for ring in R]
    for k in range(len(V) - 1):
        A, B = V[k], V[k + 1]
        for i in range(n):
            j = (i + 1) % n
            if k % 2 == 0: bm.faces.new((A[i], A[j], B[i])); bm.faces.new((A[j], B[j], B[i]))
            else: bm.faces.new((A[i], B[j], B[i])); bm.faces.new((A[i], A[j], B[j]))
    bm.faces.new(V[0][::-1]); bm.faces.new(V[-1])
    me = bpy.data.meshes.new('cut'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('cut', me); bpy.context.collection.objects.link(o); me.materials.append(m); me.uv_layers.new(name='src')
    return wrap(o, up(z0, z1), x, y)


def decanter_set():
    sil = plate_silver('plain'); o = []; tray(o, .25, .17)
    port = ('#22030a', '#7a0f22', '#e8313e'); amber = ('#3f1602', '#a4500c', '#ffa62b'); clear = glass('glass_clear')
    def collar(x, y, z, r): o.append(wrap(tube(sil, [(x + r * math.cos(a), y + r * math.sin(a), z) for a in (2 * PI * i / 12 for i in range(12))], .0026, 4, closed=True), up(z - .02, z + .02), x, y))
    def label(x, y, z, r):
        o.append(box(metal('nickel', key='label_silver', rough=.25), .04, .004, .019, x, y - r, z, bevel=.0012))
        for k in range(3): o.append(box(mat('label_ink', '#2a2620', rough=.5, grime=0), .006, .001, .007, x - .01 + k * .01, y - r - .0026, z + .006))
        for sx in (-1, 1): o.append(tube(metal('nickel', key='label_silver'), [(x + sx * .017, y - r, z + .018), (x + sx * .006, y - r * .45, z + .075)], .001, 3))
    # the port: a tall flat-cut bell; the brandy: a squat body cut in diamonds
    x, y, z = -.135, .03, .01
    o.append(crystal_drop(glass('glass_port', liquor=port, level=.46), x, y, z, [(0, 0), (.044, 0), (.057, .012), (.058, .05), (.048, .095), (.022, .135), (.0145, .155), (.014, .2), (.021, .208), (.018, .214), (0, .214)], 10, z, z + .214))
    o.append(crystal_drop(clear, x, y, z, [(.01, .212), (.011, .224), (.027, .244), (.019, .266), (0, .272)], 8, z + .19, z + .28))
    collar(x, y, z + .154, .019); label(x, y, z + .06, .061)
    x, y = -.01, .06
    g = glass('glass_brandy', liquor=amber, level=.45, cut=(16, 8))
    o.append(diamond_cut(g, x, y, z, [(.044, 0), (.057, .016), (.06, .04), (.06, .064), (.054, .088), (.036, .112)], 8, z, z + .214))
    o.append(crystal_drop(g, x, y, z, [(.036, .112), (.0165, .13), (.0135, .2), (.021, .208), (.018, .214), (0, .214)], 8, z, z + .214))
    o.append(diamond_cut(clear, x, y, z, [(.01, .213), (.013, .226), (.029, .241), (.028, .258), (.012, .272)], 7, z + .19, z + .285))
    collar(x, y, z + .134, .019); label(x, y, z + .052, .063)
    for x, y, full in ((.1, .055, None), (.17, -.005, amber), (.075, -.075, None), (-.085, -.095, port)):
        g = glass('tumbler_' + full[0][1:], liquor=full, level=.46) if full else clear
        o.append(crystal_drop(g, x, y, 0, [(0, .01), (.0225, .01), (.0255, .019), (.0272, .034), (.031, .084), (.0285, .086), (.0265, .081)], 12, .01, .086, smooth=20))
        o.append(wrap(lathe(clear, [(.0265, .081), (.023, .036), (0, .034)], 12, x, y, 0), up(0, .1), x, y))
    return o


def arch_pts(w, h, n=14):
    """A round-headed outline: straight sides, a half-circle top, standing on z = 0."""
    r = w / 2
    return [(-r, 0), (r, 0)] + [(r * math.cos(PI * i / n), h - r + r * math.sin(PI * i / n)) for i in range(n + 1)]


def mantel_clock():
    """A tambour mantel clock: humped walnut case on a stepped plinth, brass bezel, enamel dial, black hands."""
    wd = wood('walnut', key='clock_case', color='#5a2e18', rough=.3, wear=.15, contrast=1.2); br = metal('brass'); o = []
    W = .36
    o.append(box(wd, W, .13, .016, 0, 0, 0, bevel=.005)); o.append(box(wd, W - .022, .116, .014, 0, 0, .016, bevel=.004))
    def hump(x): return .03 + .112 * math.exp(-(x / .078) ** 4) + .012 * max(0, 1 - (x / .16) ** 2)
    out = [(-.16, .03), (.16, .03)] + [(.16 - .32 * i / 36, .03 + hump(.16 - .32 * i / 36)) for i in range(37)]
    o.append(extrude(wd, out, .09, 'y', 0, 0, 0, bevel=.004))
    o.append(tube(br, [(x, -.046, z - .006) for x, z in out[2:]], .0022, 4))
    cz = .104; f = -.045
    o.append(front(br, [(.058, 0), (.062, .006), (.058, .012), (.052, .012), (.05, .007)], 0, f, cz, 32))
    o.append(front(mat('clock_dial', '#e9e2cc', rough=.25, grime=.2, blotch=.08), [(.051, 0), (.051, .006), (0, .006)], 0, f, cz, 32))
    ink = mat('clock_ink', '#15120f', rough=.4, grime=0)
    for k in range(12):
        a = k * PI / 6; q = box(ink, .0028, .001, .011 if k % 3 == 0 else .007, 0, 0, .033 if k % 3 == 0 else .037); move(q, ry=a); o.append(move(q, 0, f - .0066, cz))
    for a, ln, wdt in ((-PI / 3, .026, .0052), (PI / 3, .04, .0034)):
        q = extrude(ink, [(-wdt / 2, -.006), (wdt / 2, -.006), (.0006, ln), (-.0006, ln)], .0012, 'y'); move(q, ry=a); o.append(move(q, 0, f - .0078, cz))
    o.append(front(br, [(.0055, 0), (.004, .004), (0, .005)], 0, f - .0075, cz, 12))
    for sx in (-1, 1):
        o.append(front(br, [(.011, 0), (.009, .004), (.004, .006), (0, .007)], sx * .115, -.045, .048, 12))
        o.append(lathe(br, [(0, 0), (.012, 0), (.008, .008), (0, .01)], 12, sx * .15, -.04, -.008))
    return o


def silvering(W, H):
    """What an old mirror in a dim dining room shows: a plaster wall and ceiling light, a tall shuttered window, a dado, a lamp's
    warm glow, two sheens across the glass, and the silver gone brown and speckled in the corners."""
    img, u, v = canvas(512, 768, '#596a66'); X = (u - .5) * W; Z = v * H
    def blur_box(x0, x1, z0, z1, c, e=.025, k=1): over(img, soft(x0 - X, e) * soft(X - x1, e) * soft(z0 - Z, e) * soft(Z - z1, e) * k, c)
    over(img, np.clip((v - .45) / .55, 0, 1), '#b9c6c0'); over(img, np.clip((.4 - v) / .4, 0, 1) * .8, '#2b3433')
    blur_box(-.24, -.015, .34, .72, '#eef2e6', .02); blur_box(-.132, -.122, .34, .72, '#6d7c76', .006)
    for z in (.47, .6): blur_box(-.24, -.015, z, z + .012, '#76857e', .006)
    blur_box(-.262, -.24, .32, .74, '#3f4a42', .012); blur_box(-.015, .008, .32, .74, '#3f4a42', .012); blur_box(-.27, .02, .72, .75, '#4a564c', .012)
    blur_box(-.4, .4, .0, .25, '#3a2a1e', .02, .92); blur_box(-.4, .4, .245, .262, '#8a7358', .008, .8)
    for x in (-.19, -.05, .09, .23): blur_box(x - .04, x + .04, .07, .215, '#56402c', .014, .7)
    over(img, np.exp(-(((X - .15) / .075) ** 2 + ((Z - .4) / .085) ** 2)) * .95, '#f2b45c'); over(img, soft(np.hypot((X - .15) / .045, (Z - .41) / .03) - 1, .5), '#ffe3a8')
    blur_box(.146, .154, .27, .39, '#2c211a', .008, .85); blur_box(.11, .19, .262, .28, '#2c211a', .01, .85)
    blur_box(.07, .24, .52, .68, '#5d5138', .012, .8); blur_box(.085, .225, .535, .665, '#38443a', .012, .9)  # a picture on the far wall
    for at, half, k in ((.0, .03, .38), (.075, .009, .45), (-.2, .012, .22)): over(img, soft(np.abs((X - at) - (Z - .5) * .42) - half, .018) * k, '#f3f8f4')
    rnd = np.random.default_rng(3); n = rnd.random((97, 65)); yi = np.linspace(0, 95.9, 768); xi = np.linspace(0, 63.9, 512)
    y0, x0 = yi.astype(int), xi.astype(int); fy, fx = (yi - y0)[:, None], (xi - x0)[None, :]
    cloud = (n[y0][:, x0] * (1 - fx) + n[y0][:, x0 + 1] * fx) * (1 - fy) + (n[y0 + 1][:, x0] * (1 - fx) + n[y0 + 1][:, x0 + 1] * fx) * fy
    corner = np.zeros_like(u)
    for cx, cz, r in ((-.255, .06, .15), (.255, .06, .12), (-.22, .78, .07), (.23, .77, .09), (0, .02, .09)):
        corner = np.maximum(corner, np.clip(1.25 - np.hypot(X - cx, Z - cz) / r, 0, 1))
    over(img, np.clip((cloud + corner - 1.05) * 2.2, 0, 1) * .85, '#7d6a47')
    for _ in range(420):
        k = rnd.integers(5); cx, cz = ((-.25, .08), (.25, .07), (-.23, .76), (.23, .76), (0, .07))[k]; px, pz = cx + rnd.normal(0, .045), cz + rnd.normal(0, .045)
        over(img, soft(np.hypot(X - px, Z - pz) - rnd.uniform(.0012, .0048), .002) * .85, '#2e2416' if rnd.random() < .65 else '#b59c66')
    return img


def wall_mirror():
    """A round-headed gilt mirror: a deep moulded frame with a row of pearls and a carved crest, over bevelled silvered glass."""
    gold = metal('gold', key='mirror_gilt', rough=.3, wear=.4, spots=.1); o = []; W, H, t = .62, .92, .055; N = 24
    def ring(d, y): return [(x, y, z + d) for x, z in arch_pts(W - 2 * d, H - 2 * d, N)]
    # the moulding's section, from the wall at the outer edge round to the glass
    o.append(loft(gold, [ring(d, y) for d, y in ((0, .015), (0, -.01), (.005, -.018), (.012, -.02), (.017, -.011), (.024, -.009), (.033, -.015), (.041, -.022), (.047, -.016), (.05, -.008), (.055, -.006), (.055, .006))], cap=(False, False), smooth=50))
    q = o[-1]
    if sum(p.area * p.normal.y for p in q.data.polygons) > 0: q.data.flip_normals()
    o.append(extrude(wood('dark', key='mirror_back'), arch_pts(W - .012, H - .012, 14), .004, 'y', 0, .014, .006))
    bev = .02; pic = silvering(W, H)
    edge, u, v = canvas(512, 64, '#8fa6a4'); lit = np.clip(np.cos(2 * PI * (u - .83)), -1, 1)
    over(edge, np.clip(lit, 0, 1) ** 1.5, '#f4fbf8'); over(edge, np.clip(-lit, 0, 1) ** 1.2 * .85, '#2e3b3b'); over(edge, soft(v - .14, .08) * .7, '#23302e'); over(edge, soft(.84 - v, .08) * .9, '#eef8f4')
    bm_edge = painted('mirror_bevel', edge, .06, .3); face = painted('silvering', pic, .1, .25)
    planar = dict(u=lambda x, y, z: x / W + .5)
    q = loft(bm_edge, [ring(t - .001, .005), ring(t + bev, -.001)], cap=(False, False), smooth=20)
    if sum(p.area * p.normal.y for p in q.data.polygons) > 0: q.data.flip_normals()
    o.append(wrap(q, lambda x, y, z: (.005 - y) / .006, 0, H / 2))
    me = q.data; L = me.uv_layers['paint']
    for p in me.polygons:  # u round the outline, seen from the front
        us = [(math.atan2(me.vertices[me.loops[i].vertex_index].co.z - H / 2, me.vertices[me.loops[i].vertex_index].co.x * H / W) / (2 * PI)) % 1 for i in p.loop_indices]
        if max(us) - min(us) > .5: us = [a if a > .5 else a + 1 for a in us]
        for i, a in zip(p.loop_indices, us): L.data[i].uv = (a, L.data[i].uv[1])
    o.append(wrap(extrude(face, [(x, z + t + bev) for x, z in arch_pts(W - 2 * (t + bev), H - 2 * (t + bev), N)], .002, 'y', 0, 0, 0), up(0, H), **planar))
    # pearls along the inner moulding
    path = ring(.041, -.022); seg = [math.dist(a, b) for a, b in zip(path, path[1:] + path[:1])]; total = sum(seg); count = 58
    for k in range(count):
        s = total * k / count; i = 0
        while s > seg[i]: s -= seg[i]; i += 1
        a, b = Vector(path[i]), Vector(path[(i + 1) % len(path)]); p = a.lerp(b, s / seg[i])
        o.append(lathe(gold, [(0, -.0062), (.0062, 0), (0, .0062)], 5, p.x, p.y, p.z, smooth=80))
    o.append(front(gold, [(.042, 0), (.036, .012), (.018, .018), (.012, .028), (0, .03)], 0, -.014, H - .012, 14))
    for sx in (-1, 1):
        o.append(tube(gold, [(sx * .02, -.02, H + .012), (sx * .07, -.022, H + .03), (sx * .12, -.022, H + .006), (sx * .115, -.022, H - .02), (sx * .09, -.022, H - .012)], .009, 5, smooth_path=3, radii=[.012, .011, .009, .006, .004]))
        for k in range(3): o.append(front(gold, [(.011 - k * .002, 0), (.007, .006), (0, .008)], sx * (.045 + .03 * k), -.016, H - .004 - .011 * k, 8))
    return o


def veined(key, dark, light, vein, scale=4.0, rough=.1):
    """Polished figured marble: clouds of a second stone and thin wandering veins."""
    m = bpy.data.materials.new(key); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); co = N.new('ShaderNodeTexCoord').outputs['Object']
    def noise(sc, detail, warp):
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = sc; n.inputs['Detail'].default_value = detail; n.inputs['Distortion'].default_value = warp
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, .45); mp.inputs['Rotation'].default_value = (.5, .35, 0); L.new(co, mp.inputs[0]); L.new(mp.outputs[0], n.inputs['Vector']); return n.outputs[0]
    def ramp(v, a, c, x=0.0, y=1.0):
        n = N.new('ShaderNodeMapRange'); n.inputs[1].default_value = a; n.inputs[2].default_value = c; n.inputs[3].default_value = x; n.inputs[4].default_value = y; L.new(v, n.inputs[0]); return n.outputs[0]
    def mix(f, a, c):
        n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'; L.new(f, n.inputs[0])
        for i, q in ((6, a), (7, c)):
            if hasattr(q, 'links'): L.new(q, n.inputs[i])
            else: n.inputs[i].default_value = q
        return n.outputs[2]
    col = mix(ramp(noise(scale * 2.2, 6, .6), .47, .62), srgb(dark), srgb(light))
    for sc, w, k in ((scale, .02, .9), (scale * 2.7, .012, .55)):
        d = N.new('ShaderNodeMath'); d.operation = 'SUBTRACT'; d.inputs[1].default_value = .5; L.new(noise(sc, 5, 1.6), d.inputs[0]); e = N.new('ShaderNodeMath'); e.operation = 'ABSOLUTE'; L.new(d.outputs[0], e.inputs[0])
        col = mix(ramp(e.outputs[0], w * .3, w, k, 0), col, srgb(vein))
    L.new(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0
    bv = N.new('ShaderNodeBevel'); bv.samples = 4; bv.inputs['Radius'].default_value = .004; L.new(bv.outputs[0], b.inputs['Normal'])
    return m


def marble_bust():
    stone = veined('verde', '#14261d', '#35543f', '#cfd8c6', 5.0); black = veined('nero', '#121212', '#242322', '#b9b2a4', 6.0)
    br = metal('brass'); o = [box(black, .36, .36, .06, 0, 0, 0, bevel=.008)]
    o.append(lathe(stone, [(0, .06), (.16, .06), (.165, .082), (.15, .1), (.132, .108), (.134, .125), (.15, .14), (.14, .158), (.114, .166), (.108, .185)], 24))
    n, flutes = 40, 10  # the shaft, its flutes hollowed into it and tapering toward the neck
    def shaft(r, z, d): return [((r - d * abs(math.sin(PI * flutes * i / n))) * math.cos(2 * PI * i / n), (r - d * abs(math.sin(PI * flutes * i / n))) * math.sin(2 * PI * i / n), z) for i in range(n)]
    o.append(outward(loft(stone, [shaft(r, z, d) for r, z, d in ((.108, .18, 0), (.107, .215, .016), (.104, .45, .016), (.093, .72, .014), (.087, .835, .013), (.086, .87, 0))], cap=(False, False), smooth=50)))
    o.append(lathe(stone, [(.086, .87), (.1, .882), (.095, .9), (.104, .908), (.128, .93), (.132, .948), (0, .95)], 24))
    o.append(box(black, .31, .31, .05, 0, 0, .95, bevel=.008))
    for r, z, q in ((.11, .182, .007), (.089, .866, .0065), (.136, .134, .005)): o.append(tube(br, [(r * math.cos(a), r * math.sin(a), z) for a in (2 * PI * i / 24 for i in range(24))], q, 4, closed=True))
    b = ph_model('marble_bust_01')
    b.data.calc_loop_triangles(); md = b.modifiers.new('d', 'DECIMATE'); md.ratio = BUST_TRIS / len(b.data.loop_triangles); md.use_collapse_triangulate = True; apply(b)
    for slot in b.material_slots:  # the scan's own shading, warmed and lifted to clean white marble
        m = slot.material; N, L = m.node_tree.nodes, m.node_tree.links; p = next(q for q in N if q.type == 'BSDF_PRINCIPLED'); was = p.inputs['Base Color'].links[0].from_socket
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[0].default_value = .55; L.new(was, mx.inputs[6]); mx.inputs[7].default_value = srgb('#efe7d6'); L.new(mx.outputs[2], p.inputs['Base Color'])
        for l in list(p.inputs['Roughness'].links): L.remove(l)
        p.inputs['Roughness'].default_value = .22
    o.append(move(b, z=.999))
    return o


def coat_stand():
    wd = wood('mahogany', key='bentwood', color='#4a2416', rough=.28, wear=.25, contrast=.9); br = metal('brass'); o = []
    o.append(lathe(wd, [(0, .16), (.026, .16), (.032, .2), (.022, .24), (.027, .28), (.024, 1.0), (.03, 1.03), (.022, 1.06), (.02, 1.68), (.028, 1.71), (.018, 1.74), (.03, 1.77), (.038, 1.81), (.022, 1.85), (0, 1.86)], 20))
    for k in range(4):  # steam-bent feet
        a = k * PI / 2 + PI / 4; c, s = math.cos(a), math.sin(a)
        o.append(tube(wd, [(r * c, r * s, z) for r, z in ((.015, .52), (.05, .4), (.14, .22), (.22, .08), (.28, .025), (.32, .032), (.335, .06))], .018, 8, smooth_path=4, radii=[.012, .018, .02, .019, .018, .016, .014]))
    o.append(tube(wd, [(.17 * math.cos(a), .17 * math.sin(a), .66) for a in (2 * PI * i / 32 for i in range(32))], .012, 6, closed=True))  # umbrella ring
    for k in range(4):
        a = k * PI / 2 + PI / 4; o.append(rod(wd, .009, .15, 0, 0, .66, axis='x')); o[-1].data.transform(Matrix.Translation((0, 0, .66)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((.018, 0, -.66)))
    for k in range(6):  # hooks: an upper arm that curls, a lower peg
        a = k * PI / 3; c, s = math.cos(a), math.sin(a)
        o.append(tube(wd, [(r * c, r * s, z) for r, z in ((.015, 1.55), (.1, 1.57), (.17, 1.64), (.19, 1.73), (.165, 1.77), (.14, 1.745))], .011, 6, smooth_path=4))
        o.append(lathe(br, [(0, -.016), (.012, -.011), (.016, 0), (.012, .011), (0, .016)], 10, .143 * c, .143 * s, 1.742))
        o.append(tube(wd, [(r * c, r * s, z) for r, z in ((.018, 1.56), (.09, 1.5), (.14, 1.5), (.155, 1.535))], .008, 6, smooth_path=4))
    for z in (.27, 1.55): o.append(lathe(br, [(.03, z - .02), (.034, z - .012), (.034, z + .012), (.03, z + .02)], 20))
    # an officer's peaked cap on a front hook
    olive = cloth('wool', '#4d5236', grime=.25, scale=9); band = cloth('velvet', '#6e1a1c', grime=.25); black = mat('patent', '#0e0d0d', rough=.12, grime=.3, rough_var=.03); gold = metal('gold', key='cap_gold', wear=.2)
    cap = [lathe(black, [(.096, 0), (.099, .005), (.096, .012)], 30), lathe(band, [(.096, .012), (.097, .045)], 30),
           lathe(olive, [(.097, .045), (.112, .062), (.135, .086), (.138, .097), (.128, .105), (.07, .11), (0, .108)], 30),
           tube(gold, [(.137 * math.cos(a), .137 * math.sin(a), .092) for a in (2 * PI * i / 30 for i in range(30))], .0028, 4, closed=True),
           tube(gold, [(.102 * math.cos(a), .102 * math.sin(a), .024) for a in (PI * 1.2 + .6 * PI * i / 12 for i in range(13))], .0035, 5),
           grid(black, 1, 1, 14, 4, lambda u, v: ((.096 + .058 * v * math.sin(PI * (.08 + .84 * u)) ** .6) * math.cos(PI * 1.22 + .56 * PI * u), (.096 + .058 * v * math.sin(PI * (.08 + .84 * u)) ** .6) * math.sin(PI * 1.22 + .56 * PI * u), .012 - .026 * v), thick=.004),
           front(gold, [(.017, 0), (.014, .005), (.006, .008), (0, .009)], 0, -.102, .048, 12)]
    for k in range(7): a = 2 * PI * k / 7; cap.append(front(gold, [(.005, 0), (0, .004)], .019 * math.cos(a), -.101, .048 + .019 * math.sin(a), 6))
    move(cap, rx=.55); move(cap, 0, -.165, 1.7); o += cap
    # a cane hooked over the umbrella ring
    cane = wood('dark', key='cane', color='#2c160c', rough=.22, wear=.2)
    o.append(tube(cane, [(.19, -.09, .03), (.165, -.075, .45), (.14, -.06, .9), (.138, -.058, .945), (.165, -.045, .975), (.195, -.035, .955), (.2, -.033, .91)], .011, 8, smooth_path=4, radii=[.009, .011, .013, .013, .014, .014, .013]))
    o.append(rod(br, .012, .04, .19, -.09, .004, seg=10))
    return o


def rug_image():
    """A knotted rug: madder field with a medallion, indigo main border of rosettes, ivory guard stripes."""
    W, H = 768, 512; y, x = np.mgrid[0:H, 0:W].astype(float); X = x / W * 3.0 - 1.5; Y = y / H * 2.0 - 1.0  # metres
    col = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    red, deep, blue, ivory, gold, green = col('#7c2220'), col('#4e1214'), col('#1f2a4a'), col('#cdbd96'), col('#b0843a'), col('#3f5a44')
    img = np.zeros((H, W, 3)); img[:] = red
    def put(mask, c): img[mask] = c
    edge = np.minimum(1.5 - np.abs(X), 1.0 - np.abs(Y))  # distance in from the rug's edge
    # field: a lattice of small flowers
    s = .14; u = (X / s + .5) % 1 - .5; v = (Y / s + .5) % 1 - .5; odd = (np.floor(X / s + .5) + np.floor(Y / s + .5)) % 2
    put((np.abs(u) + np.abs(v) < .22) & (odd == 0), deep); put((np.abs(u) + np.abs(v) < .12) & (odd == 0), gold)
    put((np.hypot(np.abs(u) - .16, v) < .06) | (np.hypot(u, np.abs(v) - .16) < .06), np.array(green) * (1) if False else green)
    put((np.hypot(u, v) < .08) & (odd == 1), ivory)
    # central medallion with pendants, and quarter medallions in the corners
    def star(cx, cy, a, b, lobes):
        r = np.hypot((X - cx) / a, (Y - cy) / b); t = np.arctan2((Y - cy) / b, (X - cx) / a); return r / (1 + .09 * np.cos(lobes * t) + .03 * np.sign(np.cos(lobes * 3 * t)))
    d = star(0, 0, .62, .43, 8)
    for lim, c in ((1.0, ivory), (.93, blue), (.74, gold), (.69, red), (.5, ivory), (.45, deep), (.3, gold), (.24, blue), (.11, ivory), (.06, red)): put(d < lim, c)
    for k in range(8):
        a = k * PI / 4; put(np.hypot((X - .37 * math.cos(a)) / 1.3, Y - .25 * math.sin(a)) < .035, gold if k % 2 else green)
    for sx in (-1, 1):
        d = star(sx * .74, 0, .12, .1, 6); put(d < 1, ivory); put(d < .78, blue); put(d < .35, gold)
    inner = edge < .36
    for sx in (-1, 1):
        for sy in (-1, 1):
            d = star(sx * 1.14, sy * .64, .36, .28, 8)
            for lim, c in ((1.0, ivory), (.9, blue), (.6, gold), (.52, deep), (.25, ivory)): put((d < lim) & ~inner, c)
    # borders: guards, the wide one with rosettes and diamonds, a saw-tooth edge
    along = np.where(1.5 - np.abs(X) < 1.0 - np.abs(Y), Y, X); across = edge
    saw = np.abs((along / .05) % 1 - .5) * 2
    put((edge < .36) & (edge >= .29), ivory); put((edge < .345) & (edge >= .305) & (saw < .5), red)
    put((edge < .29) & (edge >= .11), blue)
    q = (along / .2 + .5) % 1 - .5; r = np.hypot(q * .2, across - .2); t = np.arctan2(across - .2, q * .2)
    band = (edge < .29) & (edge >= .11)
    for lim, c in ((.066, ivory), (.052, red), (.032, gold), (.014, deep)): put(band & (r < lim * (1 + .14 * np.cos(8 * t))), c)
    q2 = (along / .2) % 1 - .5; put(band & (np.abs(q2 * .2) / .03 + np.abs(across - .2) / .055 < 1), green); put(band & (np.abs(q2 * .2) / .014 + np.abs(across - .2) / .025 < 1), gold)
    put((edge < .11) & (edge >= .045), ivory); put((edge < .095) & (edge >= .06) & (saw < .55), blue)
    put(edge < .045, deep); put((edge < .03) & (saw < .6), gold)
    for lim in (.36, .29, .11, .045): put(np.abs(edge - lim) < .005, deep)
    # knots, abrash (dye lots) and wear down the middle
    rnd = np.random.default_rng(8)
    knot = rnd.random((H // 3 + 1, W // 3 + 1)).repeat(3, 0).repeat(3, 1)[:H, :W]; lots = np.interp(np.arange(H), np.linspace(0, H, 40), rnd.random(40))
    img *= (.82 + .36 * knot + .14 * (lots[:, None] - .5))[..., None]
    worn = np.exp(-((X / .9) ** 2 + (Y / .35) ** 2)) * .22
    img += (col('#a08a6a') - img) * worn[..., None]
    return np.clip(img, 0, 1)


def rug():
    a = rug_image(); H, W = a.shape[:2]
    img = bpy.data.images.new('rug_weave', W, H); rgba = np.ones((H, W, 4), np.float32); rgba[..., :3] = a; img.pixels.foreach_set(rgba.ravel()); img.pack()
    m = bpy.data.materials.new('rug'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'src'; t = N.new('ShaderNodeTexImage'); t.image = img; t.extension = 'EXTEND'; L.new(uv.outputs[0], t.inputs[0]); L.new(t.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .95
    bp = N.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = .004; bp.inputs['Strength'].default_value = .8; L.new(t.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    Wm, Hm = 3.0, 2.0
    def wave(px, py):
        ex, ey = abs(px) / (Wm / 2), abs(py) / (Hm / 2)
        x = px + .009 * math.sin(py * 7.3 + px) * ex ** 6; y = py + .009 * math.sin(px * 6.1 + 1) * ey ** 6
        z = .012 + .006 * max(ex, ey) ** 8 * math.sin(px * 9 + py * 11) + .0025 * math.sin(px * 3.7) * math.sin(py * 4.9)
        return x, y, z
    q = grid(m, 1, 1, 30, 20, lambda u, v: wave((u - .5) * Wm, (v - .5) * Hm))
    D = q.data.uv_layers['src']
    for p in q.data.polygons:
        for i in p.loop_indices:
            j = q.data.loops[i].vertex_index; D.data[i].uv = ((j % 31) / 30, (j // 31) / 20)
    o = [q]; bind = cloth('wool', '#4e1214', scale=20)
    loop = [wave(-Wm / 2 + Wm * i / 30, -Hm / 2) for i in range(31)] + [wave(Wm / 2, -Hm / 2 + Hm * i / 20) for i in range(1, 21)] + [wave(Wm / 2 - Wm * i / 30, Hm / 2) for i in range(1, 31)] + [wave(-Wm / 2, Hm / 2 - Hm * i / 20) for i in range(1, 20)]
    o.append(tube(bind, [(x, y, z - .005) for x, y, z in loop], .008, 5, closed=True, flat=.75))
    fr = cloth('linen', '#cbbd98', key='fringe', scale=20); rnd = random.Random(4)
    for sx in (-1, 1):
        for i in range(84):
            y = -Hm / 2 + .015 + i * (Hm - .03) / 83; x0 = sx * (Wm / 2 - .002); dy = rnd.uniform(-.012, .012); ln = rnd.uniform(.07, .095)
            o.append(grid(fr, 1, 1, 1, 2, lambda u, v: (x0 + sx * ln * v, y + dy * v * v + (u - .5) * .011 * (1 - .45 * v), .011 - .009 * min(1, v * 1.6)), smooth=False))
            if sx < 0: o[-1].data.flip_normals()
    return o


def tea_service():
    pg, plate = glaze('pot'), glaze('plate'); gold = metal('gold', key='rim_gold', wear=.15, spots=0); o = []
    tray(o, .3, .22)
    def ring(r, x, y, z, t=.0024, seg=18): o.append(tube(gold, [(x + r * math.cos(a), y + r * math.sin(a), z) for a in (2 * PI * i / seg for i in range(seg))], t, 4, closed=True))
    def part(q, v, x, y): o.append(wrap(q, v, x, y)); return q
    def white(q, x, y, z0): return part(q, lambda X, Y, Z: .2 + (Z - z0) * 1.5, x, y)  # handles and spouts: the plain cream of the glaze
    def pot(x, y, s, spout):
        z = .01; top = z + .114 * s
        part(lathe(pg, [(0, 0), (.04 * s, 0), (.046 * s, .01 * s), (.066 * s, .028 * s), (.078 * s, .054 * s), (.075 * s, .075 * s), (.062 * s, .096 * s), (.044 * s, .108 * s), (.046 * s, .114 * s)], 20, x, y, z, smooth=60), up(z, top), x, y)
        part(lathe(pg, [(.046 * s, .114 * s), (.038 * s, .126 * s), (.016 * s, .137 * s), (.008 * s, .141 * s), (.014 * s, .152 * s), (0, .163 * s)], 16, x, y, z, smooth=50), lambda X, Y, Z: .66 + (Z - top) / (.049 * s) * .3, x, y)
        ring(.046 * s, x, y, top); ring(.042 * s, x, y, z + .003); ring(.0095 * s, x, y, z + .156 * s, .0022, 10)
        white(tube(pg, [(x - .068 * s, y, z + .088 * s), (x - .108 * s, y, z + .092 * s), (x - .12 * s, y, z + .06 * s), (x - .1 * s, y, z + .032 * s), (x - .068 * s, y, z + .03 * s)], .008 * s, 7, smooth_path=3), x - .09, y, z)
        if spout: white(tube(pg, [(x + .064 * s, y, z + .038 * s), (x + .1 * s, y, z + .053 * s), (x + .112 * s, y, z + .09 * s), (x + .136 * s, y, z + .113 * s)], .011 * s, 8, smooth_path=3, radii=[.021 * s, .013 * s, .009 * s, .0065 * s]), x + .1, y, z)
        else: white(tube(pg, [(x + .068 * s, y, z + .088 * s), (x + .108 * s, y, z + .082 * s), (x + .104 * s, y, z + .044 * s), (x + .068 * s, y, z + .032 * s)], .008 * s, 7, smooth_path=3), x + .09, y, z)
    pot(-.105, .045, 1.0, True); pot(.105, .075, .68, False)
    for x, y, a in ((.135, -.07, .5), (-.07, -.115, 2.7)):
        part(lathe(plate, [(0, .012), (.036, .012), (.068, .021), (.07, .025), (.064, .025), (.036, .017), (0, .016)], 20, x, y, 0), out(x, y, .07), x, y)
        part(lathe(pg, [(0, .017), (.022, .017), (.027, .023), (.037, .046), (.044, .069)], 18, x, y, 0, smooth=60), up(.017, .069), x, y)
        part(lathe(pg, [(.044, .069), (.04, .069), (.032, .046), (.022, .028), (0, .027)], 18, x, y, 0, smooth=60), lambda X, Y, Z: .3, x, y)
        o.append(wrap(lathe(mat('tea', '#7a3d10', rough=.05, grime=0, rough_var=.02, blotch=.1), [(.0375, .058), (0, .058)], 18, x, y, 0), up(0, 1), x, y))
        ring(.0428, x, y, .0692, .0016)
        h = tube(pg, [(.035, 0, .06), (.058, 0, .058), (.056, 0, .037), (.031, 0, .033)], .0048, 6, smooth_path=3); wrap(h, lambda X, Y, Z: .2); move(h, rz=a); o.append(move(h, x, y, 0))
    return o


def goblets():
    """Three chased gilt-brass goblets, set with cabochon stones."""
    img, h = gilt_picture(); br = painted('chased', img, .24, .85, h, .003); inner = metal('gold', key='goblet_gilt', color='#c8953f', rough=.25, wear=.1, spots=0); o = []
    stones = [mat('garnet', '#7a0a14', rough=.04, metal=.3, grime=0, rough_var=0, blotch=0), mat('jade', '#14583a', rough=.06, metal=.3, grime=0, rough_var=0, blotch=0)]
    prof = [(0, 0), (.042, 0), (.044, .006), (.031, .012), (.012, .022), (.008, .045), (.017, .056), (.008, .067), (.01, .085), (.023, .093), (.037, .11), (.043, .14), (.044, .165), (.0475, .179), (.044, .184)]
    for g, (x, y) in enumerate(((-.085, .02), (.085, .035), (.005, -.065))):
        # v is measured along the profile, so the chasing sits on the bowl, the gadroons on the foot
        o.append(wrap(lathe(br, prof, 18, x, y, 0, smooth=45), up(0, .184), x, y))
        o.append(lathe(inner, [(.044, .184), (.0405, .175), (.039, .14), (.03, .112), (0, .1)], 14, x, y, 0, smooth=60))
        for k in range(5):
            a = 2 * PI * k / 5 - PI / 2 + g * .3; o.append(front(stones[(k + g) % 2], [(.0058, 0), (.0042, .0032), (0, .0045)], 0, 0, 0, 7)); move(o[-1], rz=a + PI / 2); move(o[-1], x + .0432 * math.cos(a), y + .0432 * math.sin(a), .143)
    return o


def small(build, tris, label, density=1.8, **o):
    return dict(build=build, tris=tris, density=density, label=label, solid=False, **o)


ITEMS = {
    'place_setting': small(place_setting, 2600, 'Place setting', density=2.0),
    'candelabra': small(candelabra, 2400, 'Brass candelabra', density=1.4),
    'decanter_set': small(decanter_set, 3200, 'Decanters on a silver tray', density=2.0, spots=[dict(verb='drink', at=[0, 0, .55], face=180)]),
    'mantel_clock': small(mantel_clock, 1500, 'Mantel clock'),
    'wall_mirror': small(wall_mirror, 2600, 'Gilt wall mirror', density=1.3),
    'marble_bust': dict(build=marble_bust, tris=3400, density=1.3, label='Marble bust on a column'),
    'coat_stand': dict(build=coat_stand, tris=2700, density=1.3, label='Bentwood coat stand', spots=[dict(verb='take', at=[0, 0, .6], face=180)]),
    'rug': dict(build=rug, tris=2900, density=2.0, rays=False, label='Persian rug', solid=False),
    'tea_service': small(tea_service, 4700, 'Tea service', density=2.6, spots=[dict(verb='drink', at=[0, 0, .55], face=180)]),
    'goblets': small(goblets, 2800, 'Brass goblets', density=3.0),
}
