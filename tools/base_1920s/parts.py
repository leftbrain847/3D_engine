"""Shapes and materials for the 1920s base kit, as Blender (bpy) objects. Author-time only: nothing here ships or runs
in CI. Units are metres, +z up, and an item's FRONT faces -y (so glTF export turns it to three's +z).

A material is a node graph over CC0 Poly Haven surfaces laid by box projection, with rounded edges (Cycles bevel
normal), worn edges and grime in the corners. bake.py flattens it into the set's shared sheet."""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix

TEX = os.environ.get('PH_TEX', 'phtex')
_mats = {}
ACROSS = {'dark_wood', 'american_walnut_veneer', 'lacquered_cherry_wood', 'wood_table_worn'}  # surfaces whose grain runs along u


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


# --- materials -----------------------------------------------------------------------------------------------------
def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)


def _img(name, kind):
    for ext in ('.jpg', '.png'):
        p = os.path.join(TEX, name, kind + ext)
        if os.path.exists(p):
            im = bpy.data.images.load(p, check_existing=True)
            im.colorspace_settings.name = 'sRGB' if kind == 'diff' else 'Non-Color'
            return im
    return None


def mat(key, color='#808080', rough=.6, metal=0, tex=None, tex_amount=1.0, scale=1.0, bump=.4, bevel=.002,
        wear=0.0, wear_color='#b0a08a', wear_metal=None, wear_rough=None, grime=.5, grime_color='#1c150e', grime_dist=.05, blotch=.35,
        spots=0.0, spot_color='#5a3a22', spot_scale=18, rough_var=.12, gray_tex=False, contrast=1.0, noise_bump=0.0, noise_scale=60,
        emission=0.0):
    """One surface. tex: a Poly Haven surface whose brightness (gray_tex) or colour tints `color`; scale: tiles per metre."""
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()
    out = N.new('ShaderNodeOutputMaterial')
    b = N.new('ShaderNodeBsdfPrincipled')
    L.new(b.outputs[0], out.inputs[0])

    def math_(op, a, c, clamp=False):
        n = N.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, c)):
            if hasattr(v, 'links'): L.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]

    def mix(f, a, c, mode='MIX'):
        n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode
        for i, v in ((0, f), (6, a), (7, c)):
            if hasattr(v, 'links'): L.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[2]
    co = N.new('ShaderNodeTexCoord').outputs['Object']
    # every part carries a 'src' UV map in metres with the grain running along v
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'src'
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3; mp.inputs['Rotation'].default_value = (0, 0, math.pi / 2 if tex in ACROSS else 0)
    L.new(uv.outputs[0], mp.inputs[0])

    def img(kind):
        im = _img(tex, kind) if tex else None
        if not im: return None
        n = N.new('ShaderNodeTexImage'); n.image = im
        L.new(mp.outputs[0], n.inputs[0]); return n.outputs[0]
    col, r, h = srgb(color), rough, None
    d = img('diff')
    if d is not None:
        if gray_tex:
            bw = N.new('ShaderNodeRGBToBW'); L.new(d, bw.inputs[0])
            im = _img(tex, 'diff'); px = _mean(im)
            f = math_('MULTIPLY', math_('SUBTRACT', math_('DIVIDE', bw.outputs[0], px), 1), tex_amount * contrast)
            f = math_('ADD', f, 1)
            g = N.new('ShaderNodeCombineColor')
            for i in range(3): L.new(f, g.inputs[i])
            col = mix(1.0, col, g.outputs[0], 'MULTIPLY')
        else:
            col = mix(tex_amount, col, mix(1.0, d, col, 'MULTIPLY') if color != '#808080' else d)
        rr = img('rough')
        if rr is not None:
            bw = N.new('ShaderNodeRGBToBW'); L.new(rr, bw.inputs[0])
            r = math_('ADD', math_('MULTIPLY', math_('SUBTRACT', bw.outputs[0], .5), .5), rough, True)
        h = img('disp')
        if h is None: h = d
    # large soft variation, so nothing is one flat value
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 7; nz.inputs['Detail'].default_value = 6
    L.new(co, nz.inputs['Vector']); nf = nz.outputs[0]
    r = math_('ADD', r, math_('MULTIPLY', math_('SUBTRACT', nf, .5), rough_var * 2), True)
    dark = math_('ADD', math_('MULTIPLY', math_('SUBTRACT', nf, .5), blotch), 1)
    g = N.new('ShaderNodeCombineColor')
    for i in range(3): L.new(dark, g.inputs[i])
    col = mix(1.0, col, g.outputs[0], 'MULTIPLY')
    me = metal
    fine = N.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 45; fine.inputs['Detail'].default_value = 8; L.new(co, fine.inputs['Vector'])

    def ramp(v, a, c):
        n = N.new('ShaderNodeMapRange'); n.inputs[1].default_value = a; n.inputs[2].default_value = c; L.new(v, n.inputs[0]); return n.outputs[0]
    if spots:
        s = N.new('ShaderNodeTexNoise'); s.inputs['Scale'].default_value = spot_scale; s.inputs['Detail'].default_value = 9; s.inputs['Roughness'].default_value = .65; L.new(co, s.inputs['Vector'])
        f = ramp(s.outputs[0], .62 - spots * .25, .70 - spots * .22)
        col = mix(f, col, srgb(spot_color)); r = math_('ADD', r, math_('MULTIPLY', f, .3), True)
        if metal: me = math_('SUBTRACT', me, math_('MULTIPLY', f, metal), True)
    # grime in corners
    if grime:
        ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 4; ao.inputs['Distance'].default_value = grime_dist
        f = math_('MULTIPLY', math_('MULTIPLY', ramp(ao.outputs['AO'], .85, .25), ramp(fine.outputs[0], .2, .75)), grime, True)
        col = mix(f, col, srgb(grime_color)); r = math_('ADD', r, math_('MULTIPLY', f, .25), True)
    bv = N.new('ShaderNodeBevel'); bv.samples = 4; bv.inputs['Radius'].default_value = max(bevel, 1e-5)
    if wear:
        bw = N.new('ShaderNodeBevel'); bw.samples = 4; bw.inputs['Radius'].default_value = max(bevel * 2.5, .003)
        geo = N.new('ShaderNodeNewGeometry'); dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'
        L.new(bw.outputs[0], dot.inputs[0]); L.new(geo.outputs['Normal'], dot.inputs[1])
        ed = ramp(dot.outputs['Value'], .995, .86)
        f = math_('MULTIPLY', ramp(math_('ADD', ed, math_('MULTIPLY', math_('SUBTRACT', fine.outputs[0], .5), 1.3)), .55, .75), wear, True)
        f = math_('MULTIPLY', f, ramp(ed, .05, .3))
        col = mix(f, col, srgb(wear_color))
        if wear_metal is not None: me = math_('ADD', math_('MULTIPLY', me, math_('SUBTRACT', 1, f)), math_('MULTIPLY', f, wear_metal), True)
        if wear_rough is not None: r = math_('ADD', math_('MULTIPLY', r, math_('SUBTRACT', 1, f)), math_('MULTIPLY', f, wear_rough), True)
    nrm = bv.outputs[0]
    if h is not None and bump:
        bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .004 / max(scale, .3)
        L.new(h, bp.inputs['Height']); L.new(nrm, bp.inputs['Normal']); nrm = bp.outputs[0]
    if noise_bump:
        n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = noise_scale; n2.inputs['Detail'].default_value = 5; L.new(co, n2.inputs['Vector'])
        bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = noise_bump; bp.inputs['Distance'].default_value = .003
        L.new(n2.outputs[0], bp.inputs['Height']); L.new(nrm, bp.inputs['Normal']); nrm = bp.outputs[0]
    for k, v in (('Base Color', col), ('Roughness', r), ('Metallic', me), ('Normal', nrm)):
        if hasattr(v, 'links'): L.new(v, b.inputs[k])
        else: b.inputs[k].default_value = v
    _mats[key] = m
    return m


_means = {}


def _mean(im):
    if im.name not in _means:
        import numpy as np
        a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a)
        a = a.reshape(-1, 4)[::7, :3]; a = np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
        _means[im.name] = float((a @ [.2126, .7152, .0722]).mean())
    return _means[im.name]


# named surfaces the recipes share
def wood(kind='walnut', **o):
    W = {'walnut': ('walnut_veneer', '#6b4128', .42, 1.0), 'mahogany': ('walnut_veneer', '#5a3020', .36, 1.0), 'oak': ('oak_veneer_01', '#a5713d', .5, 1.0),
         'dark': ('dark_wood', '#4a2f1f', .48, 1.2), 'pine': ('white_oak_veneer', '#b98f5d', .65, .9), 'raw': ('rough_wood', '#8b6a48', .82, 1.0),
         'grey': ('weathered_planks', '#857a6b', .88, .7), 'ebony': ('dark_wood', '#1d1714', .28, 1.2)}[kind]
    d = dict(color=W[1], rough=W[2], tex=W[0], scale=W[3], gray_tex=True, contrast={'walnut': 1.9, 'mahogany': 1.5, 'oak': 2.0, 'dark': 1.0, 'pine': 1.9, 'raw': 1.2, 'grey': 1.1, 'ebony': 1.0}[kind], blotch=.14, rough_var=.05, bump=.35, bevel=.0025, wear=.38, wear_color='#a98458' if kind not in ('grey', 'raw', 'pine') else '#cbb28c', wear_rough=.65, grime=.6)
    key = o.pop('key', None) or 'wood_' + kind + '_'.join(f'{k}{v}' for k, v in sorted(o.items()))
    d.update(o); return mat(key, **d)


def metal(kind='iron', **o):
    M = {'iron': dict(color='#2b2a29', metal=.75, rough=.55, noise_bump=.35, noise_scale=140, spots=.2, spot_color='#4a2c1a', wear=.5, wear_color='#77736d', wear_metal=1, wear_rough=.35),
         'cast': dict(color='#1d1c1c', metal=.55, rough=.5, noise_bump=.5, noise_scale=220, spots=.06, spot_color='#3d2416', wear=.65, wear_color='#6f6b66', wear_metal=1, wear_rough=.3),
         'steel': dict(color='#8f8f8c', metal=1, rough=.34, spots=.15, spot_color='#5b4636', wear=.4, wear_color='#c9c7c0', grime=.6),
         'nickel': dict(color='#c7c2b6', metal=1, rough=.2, wear=.3, wear_color='#a58a55', grime=.7),
         'brass': dict(color='#b98a3e', metal=1, rough=.28, spots=.22, spot_color='#5c4320', wear=.6, wear_color='#e2bd6e', wear_rough=.18, grime=.8, grime_color='#2a1d0c'),
         'copper': dict(color='#b8623a', metal=1, rough=.3, spots=.25, spot_color='#5a2c1a', noise_bump=.12, noise_scale=30, wear=.6, wear_color='#e9a27c', wear_rough=.18, grime=.8),
         'gold': dict(color='#c79a45', metal=.9, rough=.38, spots=.2, spot_color='#6a4a1c', wear=.6, wear_color='#7a2f1c', wear_metal=.1, grime=.9, grime_color='#2c1c0a'),
         'tin': dict(color='#9a9a96', metal=.9, rough=.45, noise_bump=.15, noise_scale=20, spots=.3, spot_color='#6b5846', wear=.4, wear_color='#c8c6be')}[kind]
    d = dict(bevel=.0015, blotch=.2, rough_var=.07); d.update(M)
    key = o.pop('key', None) or 'metal_' + kind + '_'.join(f'{k}{v}' for k, v in sorted(o.items()))
    d.update(o); return mat(key, **d)


def paint(color, over='#5e5148', chips=.6, **o):
    d = dict(color=color, rough=.5, blotch=.12, rough_var=.05, bevel=.002, wear=chips, wear_color=over, wear_rough=.7, spots=.12 * chips, spot_color=over, spot_scale=30, noise_bump=.12, noise_scale=80, grime=.6)
    key = o.pop('key', None) or 'paint_' + color + over + str(chips) + '_'.join(f'{k}{v}' for k, v in sorted(o.items()))
    d.update(o); return mat(key, **d)


def cloth(kind='linen', color='#d8ccb0', **o):
    T = {'linen': ('rough_linen', 2.2), 'canvas': ('hessian_230', 1.6), 'wool': ('poly_wool_herringbone', 2.4), 'velvet': ('velour_velvet', 2), 'cotton': ('cotton_jersey', 3), 'towel': ('terry_cloth', 1.6)}[kind]
    d = dict(color=color, rough=.9, tex=T[0], scale=T[1], gray_tex=True, contrast=1.6, blotch=.12, bump=.8, bevel=.001, grime=.35, grime_color='#3a2c1c', grime_dist=.08, rough_var=.05)
    key = o.pop('key', None) or 'cloth_' + kind + color + '_'.join(f'{k}{v}' for k, v in sorted(o.items()))
    d.update(o); return mat(key, **d)


def enamel():
    """White enamelled tinware with a blue rim: (body, rim)."""
    return (paint('#d8d6ca', over='#2b2a2c', chips=.45, rough=.22, noise_bump=.04, key='enamel'), paint('#27365a', over='#1c1a1a', chips=.5, rough=.25, key='enamel_rim'))


def ticking(color='#d3ccb8', stripe='#3f4c66', every=.06):
    """Mattress ticking: a woven stripe down the cloth."""
    m = cloth('cotton', color, key='ticking' + color + stripe)
    if '_striped' not in m:
        m['_striped'] = 1; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); was = b.inputs[0].links[0].from_socket
        t = N.new('ShaderNodeTexCoord'); x = N.new('ShaderNodeSeparateXYZ'); L.new(t.outputs['Object'], x.inputs[0]); fr = N.new('ShaderNodeMath'); fr.operation = 'PINGPONG'; fr.inputs[1].default_value = every / 2; L.new(x.outputs[0], fr.inputs[0])
        r = N.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; e = r.color_ramp.elements; e[0].color = (1, 1, 1, 1); e[1].position = .5; e[1].color = (0, 0, 0, 1)
        for q, v in ((.72, 1), (.8, 0), (.86, 1)): k = e.new(q); k.color = (v, v, v, 1)
        dv = N.new('ShaderNodeMath'); dv.operation = 'DIVIDE'; dv.inputs[1].default_value = every / 2; L.new(fr.outputs[0], dv.inputs[0]); L.new(dv.outputs[0], r.inputs[0])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(r.outputs[0], mx.inputs[0]); L.new(was, mx.inputs[7]); mx.inputs[6].default_value = srgb(stripe); L.new(mx.outputs[2], b.inputs[0])
    return m


def leather(color='#5a2f1c', **o):
    d = dict(color=color, rough=.45, tex='brown_leather', scale=1.5, gray_tex=True, contrast=1.8, blotch=.2, rough_var=.07, bump=.8, bevel=.004, wear=.45, wear_color='#a5744a', wear_rough=.6, grime=.7)
    key = o.pop('key', None) or 'leather' + color + '_'.join(f'{k}{v}' for k, v in sorted(o.items()))
    d.update(o); return mat(key, **d)


# --- shapes --------------------------------------------------------------------------------------------------------
def _obj(bm, m, name='part', smooth=False, grain=None, uv=None):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(smooth if smooth is not True else 40))
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if m: me.materials.append(m)
    lay(o, grain, uv); return o


_seed = [0]


def lay(o, grain=None, uv=None):
    """The part's 'src' UVs, in metres. grain 'x' | 'y' | 'z': the axis the wood runs along (default: the longest), box
    projected face by face; uv: { vertex index: (u, v) } with u wrapping every uv['wrap'] metres (turned and swept parts).
    Each part starts somewhere of its own, so no two boards match."""
    me = o.data; L = me.uv_layers.get('src') or me.uv_layers.new(name='src')
    _seed[0] += 1; ou, ov = _seed[0] * .377 % 1, _seed[0] * .619 % 1
    if uv:
        w = uv['wrap']
        for p in me.polygons:
            q = [uv[me.loops[i].vertex_index] for i in p.loop_indices]; hi = max(a for a, _ in q)
            for i, (a, b) in zip(p.loop_indices, q): L.data[i].uv = (a + (w if w and hi - a > w / 2 else 0) + ou, b + ov)
        return
    if grain is None:
        c = [Vector(b) for b in o.bound_box]; e = [max(p[i] for p in c) - min(p[i] for p in c) for i in range(3)]; grain = 'xyz'[e.index(max(e))]
    g = 'xyz'.index(grain)
    for p in me.polygons:
        n = max(range(3), key=lambda i: abs(p.normal[i])); axes = [i for i in range(3) if i != n]
        v = g if g in axes else axes[1]; u = [i for i in axes if i != v][0]
        for i in p.loop_indices: c = me.vertices[me.loops[i].vertex_index].co; L.data[i].uv = (c[u] + ou + n * .31, c[v] + ov)


def box(m, w, d, h, x=0, y=0, z=0, bevel=0, grain=None, seg=1, rot=None, taper=None):
    """w along x, d along y, h along z, standing with its base at z. taper: (kx, ky) scales the top."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if taper and v.co.z > 0 else (1, 1)
        v.co = Vector((v.co.x * w * k[0], v.co.y * d * k[1], (v.co.z + .5) * h))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, .45 * min(w, d, h)), segments=seg, affect='EDGES', profile=.5)
    o = _obj(bm, m, smooth=35 if bevel else False, grain=grain)
    if rot: o.data.transform(Matrix.Translation((0, 0, h / 2)) @ rot.to_4x4() @ Matrix.Translation((0, 0, -h / 2)))
    o.data.transform(Matrix.Translation((x, y, z))); return o


def lathe(m, prof, seg=24, x=0, y=0, z=0, axis='z', smooth=40, a0=0, a1=2 * math.pi):
    """Turn a profile [(r, h), ...] about an axis. Profile runs bottom to top on the outside."""
    bm = bmesh.new(); full = abs(a1 - a0 - 2 * math.pi) < 1e-6; n = seg if full else seg + 1; rings = []
    for r, h in prof:
        if r < 1e-6: rings.append([bm.verts.new((0, 0, h))])
        else: rings.append([bm.verts.new((r * math.cos(a0 + (a1 - a0) * i / seg), r * math.sin(a0 + (a1 - a0) * i / seg), h)) for i in range(n)])
    bm.verts.index_update(); rm = max(r for r, _ in prof); uv = {'wrap': 2 * math.pi * rm if full else 0}; d = 0
    for k, R in enumerate(rings):
        if k: d += math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1])
        for i, v in enumerate(R): uv[v.index] = ((a1 - a0) * i / seg * rm, d)
    for A, B in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % n if full else i + 1
            q = [A[i % len(A)], A[j % len(A)], B[j % len(B)], B[i % len(B)]]; u = []
            for v in q:
                if v not in u: u.append(v)
            if len(u) > 2:
                try: bm.faces.new(u)
                except ValueError: pass
    o = _obj(bm, m, smooth=smooth, uv=uv)
    if axis == 'x': o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))
    if axis == 'y': o.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    o.data.transform(Matrix.Translation((x, y, z))); return o


def rod(m, r, length, x=0, y=0, z=0, axis='z', seg=12, r1=None, chamfer=None):
    c = chamfer if chamfer is not None else min(r * .25, .004); r1 = r if r1 is None else r1
    return lathe(m, [(0, 0), (r - c, 0), (r, c), (r1, length - c), (r1 - c, length), (0, length)], seg, x, y, z, axis)


def tube(m, pts, r, seg=8, closed=False, cap=True, smooth_path=0, radii=None, flat=1.0):
    """A pipe along points. radii: one per point. flat < 1 squashes it into a strap. smooth_path: Catmull-Rom steps per span."""
    P = [Vector(p) for p in pts]; R = list(radii) if radii else [r] * len(P)
    if smooth_path:
        Q, S, n = [], [], len(P)
        for i in range(n if closed else n - 1):
            g = lambda k: P[k % n] if closed else P[max(0, min(n - 1, k))]
            a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
            for s in range(smooth_path):
                t = s / smooth_path; Q.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)); S.append(R[i] * (1 - t) + R[(i + 1) % n] * t)
        if not closed: Q.append(P[-1]); S.append(R[-1])
        P, R = Q, S
    bm = bmesh.new(); n = len(P); up = None; rings = []
    for i, p in enumerate(P):
        t = (P[(i + 1) % n] - P[i - 1]) if closed or 0 < i < n - 1 else (P[1] - P[0] if i == 0 else P[-1] - P[-2]); t.normalize()
        if up is None: up = Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((0, 1, 0))
        s = t.cross(up).normalized(); up = s.cross(t).normalized()
        rings.append([bm.verts.new(p + (s * math.cos(a) + up * math.sin(a) * flat) * R[i]) for a in (2 * math.pi * k / seg for k in range(seg))])
    for i in range(n if closed else n - 1):
        A, B = rings[i], rings[(i + 1) % n]
        for k in range(seg): bm.faces.new((A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]))
    bm.verts.index_update(); uv = {'wrap': 2 * math.pi * max(R)}; d = 0
    for i, g in enumerate(rings):
        if i: d += (P[i] - P[i - 1]).length
        for k, v in enumerate(g): uv[v.index] = (2 * math.pi * k / seg * max(R), d)
    if cap and not closed: bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _obj(bm, m, smooth=50, uv=uv if not closed else None)


def extrude(m, outline, depth, axis='y', x=0, y=0, z=0, bevel=0, seg=1, smooth=30, grain=None, holes=()):
    """A flat outline [(u, v), ...] given thickness, centred on the axis. axis y: u = x, v = z; axis x: u = y, v = z; axis z: u = x, v = y."""
    from mathutils.geometry import tessellate_polygon
    bm = bmesh.new(); loops = [list(outline)] + [list(h) for h in holes]
    V = [[Vector((u, v, 0)) for u, v in l] for l in loops]; flat = [p for l in V for p in l]
    lo, hi = [bm.verts.new((p.x, p.y, -depth / 2)) for p in flat], [bm.verts.new((p.x, p.y, depth / 2)) for p in flat]
    for t in tessellate_polygon(V):
        bm.faces.new([hi[i] for i in t]); bm.faces.new([lo[i] for i in reversed(t)])
    k = 0
    for l in V:
        for i in range(len(l)): a, b = k + i, k + (i + 1) % len(l); bm.faces.new((lo[a], lo[b], hi[b], hi[a]))
        k += len(l)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        bmesh.ops.dissolve_limit(bm, angle_limit=.01, verts=bm.verts, edges=bm.edges)
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > .7], offset=bevel, segments=seg, affect='EDGES')
    M = {'y': Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))), 'x': Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))), 'z': Matrix.Identity(3)}[axis]
    bm.transform(Matrix.Translation((x, y, z)) @ M.to_4x4())
    return _obj(bm, m, smooth=smooth, grain=grain)


def grid(m, w, d, nx, ny, f, thick=0, smooth=True, x=0, y=0, z=0):
    """A sheet: f(u, v) in 0..1 -> (x, y, z), for cloth, cushions and curved panels."""
    bm = bmesh.new(); V = [[bm.verts.new(Vector(f(i / nx, j / ny)) + Vector((x, y, z))) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx): bm.faces.new((V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]))
    o = _obj(bm, m, smooth=180 if smooth else False)
    if thick:
        md = o.modifiers.new('s', 'SOLIDIFY'); md.thickness = thick; md.offset = -1; apply(o)
    return o


def cushion(m, w, d, h, x=0, y=0, z=0, puff=.35, n=10, sag=0, square=6):
    """A stuffed block (seat, mattress, pillow): square-ish outline, puffed top and bottom."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=n, use_grid_fill=True)
    for v in bm.verts:
        p = v.co
        ex, ey = 1 - abs(p.x) ** square, 1 - abs(p.y) ** square
        k = (1 - puff) + puff * (max(ex, 0) * max(ey, 0)) ** .5
        rx = 1 - .06 * abs(p.z) ** 4; v.co = Vector((p.x * w / 2 * rx * (1 - .03 * abs(p.y) ** 6), p.y * d / 2 * rx * (1 - .03 * abs(p.x) ** 6), p.z * h / 2 * k - (sag * ex * ey if p.z > 0 else 0) + h / 2))
    o = _obj(bm, m, smooth=180); o.data.transform(Matrix.Translation((x, y, z))); return o


def loft(m, rings, cap=(True, True), smooth=60):
    """Skin closed rings of points (all the same length, going the same way round), capped or left open."""
    bm = bmesh.new(); V = [[bm.verts.new(Vector(p)) for p in r] for r in rings]; n = len(V[0])
    for A, B in zip(V, V[1:]):
        for k in range(n): bm.faces.new((A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]))
    ends = [bm.faces.new(r) for r, on in ((V[0][::-1], cap[0]), (V[-1], cap[1])) if on]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=ends, ngon_method='EAR_CLIP')  # an end may be hollow-sided: cut it here, not at export
    return _obj(bm, m, smooth=smooth)


def nail(m, x, y, z, r=.006, axis='z'):
    return lathe(m, [(0, 0), (r, 0), (r * .85, r * .4), (r * .45, r * .65), (0, r * .7)], 8, x, y, z, axis)


def apply(o):
    bpy.context.view_layer.objects.active = o
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
    return o


def boolean(a, b, op='DIFFERENCE'):
    md = a.modifiers.new('b', 'BOOLEAN'); md.object = b; md.operation = op; md.solver = 'EXACT'; apply(a)
    bpy.data.objects.remove(b); return a


def move(o, x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1):
    M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Scale(s, 4)
    for q in (o if isinstance(o, (list, tuple)) else [o]): q.data.transform(M)
    return o


def copy(o, x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1, mirror=None):
    outs = []
    for q in (o if isinstance(o, (list, tuple)) else [o]):
        c = q.copy(); c.data = q.data.copy(); bpy.context.collection.objects.link(c)
        if mirror:
            c.data.transform(Matrix.Scale(-1, 4, {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[mirror])); c.data.flip_normals()
        outs.append(move(c, x, y, z, rx, ry, rz, s))
    return outs if isinstance(o, (list, tuple)) else outs[0]


def join(parts, name):
    parts = [p for p in _flat(parts) if p]
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o


def _flat(x):
    for i in x:
        if isinstance(i, (list, tuple)): yield from _flat(i)
        else: yield i
