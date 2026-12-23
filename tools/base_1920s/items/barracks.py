"""The barracks room: a soldier's footlocker (hinged lid), a double rifle rack, a potbelly stove with its scuttle, the
notice board and a shaving stand. The mess pieces made here (table, bench, counter, urn) are baked as mess_hall."""
import math, random
from mathutils import Matrix, Vector
from parts import *
import bpy, bmesh, numpy as np
import parts as P
from bake import ph_model


# The near mesh is this geometry itself (collapsing fine detail tears it), so it is kept lean: square-cut boxes (the
# materials' bevel rounds the edges in the baked normals), modest rounds, and writing painted into the material.
def box(m, w, d, h, x=0, y=0, z=0, bevel=0, seg=1, **o): return P.box(m, w, d, h, x, y, z, **o)
def lathe(m, prof, seg=24, *a, **o): return P.lathe(m, prof, max(8, int(seg * .6)), *a, **o)
def tube(m, pts, r, seg=8, closed=False, cap=True, smooth_path=0, radii=None, flat=1.0): return P.tube(m, pts, r, 6 if seg > 6 else 5, closed, cap, min(smooth_path, 2), radii, flat)
def rod(m, r, length, x=0, y=0, z=0, axis='z', seg=12, r1=None, chamfer=0): return P.rod(m, r, length, x, y, z, axis, max(8, int(seg * .6)), r1, 0)
def cushion(m, w, d, h, x=0, y=0, z=0, puff=.35, n=10, sag=0, square=6): return P.cushion(m, w, d, h, x, y, z, puff, 3, sag, square)


def screw(m, x, y, z, axis='y', r=.006, out=-1):
    """A domed head standing proud along the axis; out: which way the dome points."""
    o = P.lathe(m, [(r, 0), (0, r * .6)], 5)
    if axis == 'y': o.data.transform(Matrix.Rotation(-out * math.pi / 2, 4, 'X'))
    elif axis == 'x': o.data.transform(Matrix.Rotation(out * math.pi / 2, 4, 'Y'))
    elif out < 0: o.data.transform(Matrix.Rotation(math.pi, 4, 'X'))
    return move(o, x, y, z)


def strokes(a, x, y, w, h, seed, stroke=.17):
    """Paint a line of stencil-like letters into mask a (pixels, row 0 at the bottom): strokes on a grid, never words."""
    rnd = random.Random(seed); cw = h * .62; t = max(2, int(h * stroke)); cx = x
    segs = [(0, 0, 1, 0), (0, .5, 1, .5), (0, 1, 1, 1), (0, 0, 0, .5), (0, .5, 0, 1), (1, 0, 1, .5), (1, .5, 1, 1)]
    while cx + cw <= x + w:
        if rnd.random() > .14:
            for p, q, r, s in rnd.sample(segs, rnd.randint(3, 5)):
                x0, y0 = int(cx + p * (cw - t)), int(y + q * (h - t)); x1, y1 = int(cx + r * (cw - t)) + t, int(y + s * (h - t)) + t
                a[y0:y1, x0:x1] = 1
        cx += cw * 1.35


def words(pw, ph, lines):
    """A mask (row 0 at the bottom) of printed lines: [(text, centre from the left 0..1, centre from the top 0..1, size 0..1 of the height)]."""
    from PIL import Image, ImageDraw, ImageFont
    im = Image.new('L', (pw, ph), 0); d = ImageDraw.Draw(im)
    for text, x, y, size in lines:
        face = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'; f = ImageFont.truetype(face, max(1, round(size * ph)))  # a system face with Spanish accents, only ever pixels in the sheet
        while d.textlength(text, font=f) > pw * .9 and size > .02: size *= .93; f = ImageFont.truetype(face, max(1, round(size * ph)))
        d.text((x * pw, y * ph), text, font=f, fill=255, anchor='mm')
    return np.asarray(im, np.float32)[::-1] / 255


def picture(name, rgb, rough=.8):
    """A material that is a painted picture (numpy rows from the bottom, sRGB 0..1), laid by the part's 'src' UVs."""
    h, w = rgb.shape[:2]; im = bpy.data.images.new(name, w, h, alpha=True)
    im.pixels.foreach_set(np.dstack([np.clip(rgb, 0, 1), np.ones((h, w))]).astype(np.float32).ravel()); im.pack()
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'src'
    t = N.new('ShaderNodeTexImage'); t.image = im; t.extension = 'EXTEND'; L.new(uv.outputs[0], t.inputs[0]); L.new(t.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    return m


def lay_uv(o, f):
    d = o.data.uv_layers['src']
    for i, l in enumerate(o.data.loops): d.data[i].uv = f(o.data.vertices[l.vertex_index].co)
    return o


def hexrgb(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


OLIVE = lambda: paint('#59603f', over='#7a5a3a', chips=.75, rough=.55)
FL = (.80, .42, .34)  # footlocker width, depth, body height


def footlocker():
    W, D, H = FL; o = []; pm = OLIVE(); ir = metal('iron'); br = metal('brass'); raw = wood('pine'); t = .018
    cream = paint('#c6bb95', over='#59603f', chips=.55, rough=.6, key='band_cream')
    for sy in (-1, 1):  # front and back: three boards each, a hair's gap between
        for i in range(3):
            o.append(box(pm, W, t, (H - .02) / 3 - .0035, 0, sy * (D / 2 - t / 2), .02 + i * (H - .02) / 3, bevel=.003, grain='x'))
        o.append(box(raw, W - .02, .006, H - .04, 0, sy * (D / 2 - t), .03))
    for sx in (-1, 1):
        o.append(box(pm, t, D - 2 * t, H - .02, sx * (W / 2 - t / 2), 0, .02, bevel=.003, grain='y'))
        o.append(box(pm, .055, D + .012, .022, sx * (W / 2 - .09), 0, 0, bevel=.005))  # battens it stands on
    o.append(box(raw, W - 2 * t, D - 2 * t, .012, 0, 0, .03, grain='x'))
    # a lift-out tray with compartments, a folded shirt and small things in it
    o.append(box(raw, W - 2 * t - .006, D - 2 * t - .006, .008, 0, 0, H - .085))
    for sy in (-1, 1): o.append(box(raw, W - 2 * t - .006, .01, .055, 0, sy * (D / 2 - t - .008), H - .08, bevel=.002))
    for x in (-W / 2 + t + .008, -.12, .12, W / 2 - t - .008): o.append(box(raw, .01, D - 2 * t - .02, .05, x, 0, H - .08, bevel=.002))
    o.append(cushion(cloth('cotton', '#8e8560'), .2, .3, .042, -.245, 0, H - .077, puff=.3, n=6))
    o.append(cushion(cloth('linen', '#cfc6ae'), .16, .12, .03, .25, -.08, H - .077, puff=.5, n=5))
    o.append(rod(metal('tin'), .045, .04, .24, .08, H - .077, seg=18)); o.append(box(wood('dark'), .15, .05, .03, 0, -.07, H - .077, bevel=.008, seg=2))
    o.append(box(leather('#4a2614'), .12, .09, .022, .01, .07, H - .077, bevel=.006, seg=2))
    # rim of the box
    for sy in (-1, 1): o.append(box(pm, W + .008, t + .008, .022, 0, sy * (D / 2 - t / 2), H - .022, bevel=.004))
    for sx in (-1, 1): o.append(box(pm, t + .008, D - 2 * t - .004, .022, sx * (W / 2 - t / 2), 0, H - .022, bevel=.004))
    # iron corner angles with rivets
    for sx in (-1, 1):
        for sy in (-1, 1):
            o.append(box(ir, .052, .004, H - .025, sx * (W / 2 - .022), sy * (D / 2 + .002), .022, bevel=.001))
            o.append(box(ir, .004, .052, H - .025, sx * (W / 2 + .002), sy * (D / 2 - .022), .022, bevel=.001))
            for z in (.05, .13, .21, .29): o.append(screw(ir, sx * (W / 2 - .025), sy * (D / 2 + .004), z, out=sy)); o.append(screw(ir, sx * (W / 2 + .004), sy * (D / 2 - .025), z, 'x', out=sx))
    # leather strap handles at the ends, in iron keepers
    lt = leather('#5a3019')
    for sx in (-1, 1):
        x = sx * (W / 2 + .006)
        o.append(tube(lt, [(x, -.1, .25), (x + sx * .016, -.075, .235), (x + sx * .03, -.035, .195), (x + sx * .032, 0, .185), (x + sx * .03, .035, .195), (x + sx * .016, .075, .235), (x, .1, .25)], .014, 8, smooth_path=3, flat=.42))
        for y in (-.1, .1):
            o.append(box(ir, .012, .048, .056, x, y, .222, bevel=.004)); o.append(screw(br, x + sx * .006, y, .262, 'x', out=sx)); o.append(screw(br, x + sx * .006, y, .238, 'x', out=sx))
    # the hasp's staple plate and padlock staple, and the stencilled marks
    f = -D / 2
    o.append(box(br, .07, .005, .075, 0, f - .003, H - .1, bevel=.002)); o.append(tube(br, [(-.012, f - .004, H - .08), (-.012, f - .022, H - .08), (.012, f - .022, H - .08), (.012, f - .004, H - .08)], .004, 8))
    for x in (-.025, .025): o.append(screw(br, x, f - .006, H - .04)); o.append(screw(br, x, f - .006, H - .092))
    o.append(box(cream, W - .11, .002, .042, 0, f - .001, .156))  # one painted band, proud of the board
    for sx in (-1, 1): o.append(box(cream, .002, D - .11, .042, sx * (W / 2 + .001), 0, .156))
    o.append(box(br, .13, .004, .056, 0, f - .002, .048, bevel=.001))  # the number plate
    num = np.ones((128, 320, 3)) * hexrgb('#b8934a'); num[:6] = num[-6:] = hexrgb('#6e5422'); num[:, :6] = num[:, -6:] = hexrgb('#6e5422')
    mk = words(320, 128, [('No 274', .5, .5, .66)]); num = num * (1 - .9 * mk[..., None]) + hexrgb('#1e1608') * .9 * mk[..., None]
    pl = grid(picture('number_plate', num, .35), 1, 1, 1, 1, lambda u, v: ((u - .5) * .112, 0, (v - .5) * .042), smooth=False, y=f - .0046, z=.076)
    lay_uv(pl, lambda c: (c.x / .112 + .5, (c.z - .076) / .042 + .5)); o.append(pl)
    for x in (-.06, .06): o.append(screw(br, x, f - .004, .076, r=.004))
    return o


def footlocker_lid():
    """About its hinge: the hinge line is the origin, the lid runs forward (-y) from it."""
    W, D, H = FL; pm = OLIVE(); ir = metal('iron'); br = metal('brass'); raw = wood('pine'); o = []; cy = -D / 2
    for i in range(3): o.append(box(pm, W + .012, (D + .012) / 3 - .0035, .022, 0, -D / 6 - i * D / 3, .042, bevel=.004, grain='x'))
    for sy in (0, -D): o.append(box(pm, W + .012, .02, .046, 0, sy + (.008 if sy < -.1 else -.008), 0, bevel=.004))
    for sx in (-1, 1): o.append(box(pm, .02, D - .02, .046, sx * (W / 2 - .004), cy, 0, bevel=.004))
    o.append(box(raw, W - .03, D - .03, .006, 0, cy, .037, grain='x'))
    for x in (-.2, .2): o.append(box(leather('#4a2614'), .03, D - .06, .006, x, cy, .03, bevel=.002))  # straps inside the lid
    for sx in (-1, 1):
        o.append(box(ir, .045, D + .02, .004, sx * .25, cy, .064, bevel=.001))  # strap irons over the top
        o.append(box(ir, .045, .004, .05, sx * .25, -D - .008, .016, bevel=.001))
        for k in range(5): o.append(screw(ir, sx * .25, -.04 - k * (D - .08) / 4, .068, 'z', out=1))
        o.append(rod(br, .008, .09, sx * .25 - .045, .002, .006, axis='x')); o.append(box(br, .085, .004, .032, sx * .25, .004, .012, bevel=.001))
        for sy in (0, -D):  # corner caps
            o.append(box(ir, .056, .056, .004, sx * (W / 2 - .016), sy + (.022 if sy < -.1 else -.022), .063, bevel=.001))
    o.append(box(br, .048, .005, .06, 0, -D - .007, .004, bevel=.002)); o.append(box(br, .036, .006, .075, 0, -D - .014, -.055, bevel=.003))  # hasp flap over the staple
    o.append(rod(br, .006, .05, -.025, -D - .012, .006, axis='x')); o.append(screw(br, -.012, -D - .01, .045)); o.append(screw(br, .012, -D - .01, .045))
    return o


def _unclip(o):
    """Take the box magazine off the rifle (the loose shells wholly under the action), and its pins and screws."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); seen = set(); gone = []
    for v in bm.verts:
        if v in seen: continue
        stack = [v]; seen.add(v); part = []
        while stack:
            q = stack.pop(); part.append(q)
            for e in q.link_edges:
                w = e.other_vert(q)
                if w not in seen: seen.add(w); stack.append(w)
        small = max(max(p.co[i] for p in part) - min(p.co[i] for p in part) for i in range(3)) < .092  # pins and screws: each would cost the far mesh triangles of its own
        keep = any(min(p.co.x for p in part) < x < max(p.co.x for p in part) for x in (.079, -.262))  # the band closing the stock, the trigger guard
        if (small and not keep) or all(-.226 < p.co.x < -.137 and p.co.z < .125 for p in part): gone += part
    bmesh.ops.delete(bm, geom=gone, context='VERTS'); bm.to_mesh(o.data); bm.free()


def rifle_rack():
    """Freestanding, three rifles a side: trestle ends on flat feet, a welled base, a notched top rail."""
    oak = wood('dark'); br = metal('brass'); ir = metal('iron'); o = []; W = 1.04
    for sx in (-1, 1):
        x = sx * (W / 2 - .025)
        o.append(extrude(oak, [(-.28, 0), (-.19, 0), (-.165, .022), (.165, .022), (.19, 0), (.28, 0), (.28, .045), (.21, .075), (-.21, .075), (-.28, .045)], .06, 'x', x, 0, 0, bevel=.006))
        o.append(box(oak, .045, .09, .9, x, 0, .065, bevel=.006, seg=2))
        for sy in (-1, 1):  # braces
            o.append(tube(oak, [(x, sy * .2, .075), (x, sy * .045, .34)], .02, 8, flat=.7))
        o.append(box(oak, .06, .13, .03, x, 0, .955, bevel=.008, seg=2)); o.append(lathe(oak, [(0, 0), (.02, 0), (.032, .02), (.028, .04), (0, .05)], 16, x, 0, .985))
    # base board with butt wells each side, divided by cleats
    o.append(box(oak, W - .09, .44, .028, 0, 0, .085, bevel=.004, grain='x'))
    for sy in (-1, 1):
        o.append(box(oak, W - .09, .024, .05, 0, sy * .232, .085, bevel=.007, seg=2))
        for k in range(4): o.append(box(oak, .022, .17, .032, -.39 + k * .26, sy * .14, .112, bevel=.005))
    o.append(box(oak, W - .09, .05, .09, 0, 0, .11, bevel=.008))
    # top rail: a centre beam with a notched board each side holding the barrels
    Z = .86
    o.append(box(oak, W - .09, .046, .075, 0, 0, Z - .02, bevel=.008, seg=2))
    for sy in (-1, 1):
        u = [(-(W - .09) / 2, 0.0)]; u.append(((W - .09) / 2, 0))
        d = .085; pts = [((W - .09) / 2, d)]
        for cx in (.26, 0, -.26):
            pts += [(cx + .022, d)] + [(cx + .022 * math.cos(a), d - .035 - .022 * math.sin(a)) for a in (i * math.pi / 6 for i in range(7))] + [(cx - .022, d)]
        outline = u + pts + [(-(W - .09) / 2, d)]
        o.append(extrude(oak, [(a, sy * (b + .02)) for a, b in outline][::(1 if sy > 0 else -1)], .028, 'z', 0, 0, Z, bevel=.004, grain='x'))
    # the rifles, butts in the wells, muzzles leaning into the notches
    r = ph_model('bolt_action_rifle_7_62', pick=lambda n: not any(k in n for k in ('scope', 'wrap', 'bullet')))
    _unclip(r)
    bpy.context.view_layer.objects.active = r; md = r.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, 1100 / sum(len(p.vertices) - 2 for p in r.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')  # thinned once here, so the rack's own joinery is not
    r.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Y')); zs = [v.co.z for v in r.data.vertices]; lo = min(zs); L = max(zs) - lo
    xs = [v.co.x for v in r.data.vertices if v.co.z > lo + .7 * L]; bx = (min(xs) + max(xs)) / 2  # the barrel's line
    r.data.transform(Matrix.Translation((-bx, 0, -lo)))
    for sy in (-1, 1):
        for k, x in enumerate((-.26, 0, .26)):
            lean = math.atan2(.17 - .062, Z + .02 - .115)
            c = copy(r); c.data.transform(Matrix.Rotation(sy * lean, 4, 'X')); move(c, x, sy * .17, .114); o.append(c)
    bpy.data.objects.remove(r)
    return o


def pot_stove():
    """Cast iron potbelly: four bowed legs, ash door, banded belly, fire door with mica lights, pipe with a damper; the
    coal scuttle and poker beside it."""
    ci = metal('cast', color='#3a3836', wear=.9, wear_color='#9a958e', key='stove_iron'); ni = metal('nickel'); ir = metal('iron'); tin = metal('tin'); o = []
    def lathe(m, prof, seg=28, *a, **k): return P.lathe(m, prof, 28 if max(r for r, _ in prof) > .05 else 10, *a, **k)
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2; c, s = math.cos(a), math.sin(a)
        o.append(tube(ci, [(c * r, s * r, z) for r, z in ((.27, .012), (.245, .03), (.205, .075), (.215, .13), (.175, .17))], .025, 10, smooth_path=4, radii=[.03, .018, .022, .032, .04]))
    o.append(lathe(ci, [(0, .13), (.17, .13), (.21, .15), (.215, .165), (.19, .175), (.185, .29), (.205, .3), (.21, .315), (.175, .325), (.17, .34), (.215, .37), (.255, .43), (.268, .5), (.262, .555), (.272, .565), (.272, .59), (.258, .6), (.235, .68), (.185, .755), (.165, .775), (.185, .785), (.19, .805), (.17, .815), (.165, .85), (.195, .862), (.2, .88), (.18, .89), (0, .895)], 40))
    for z, r in ((.318, .212), (.578, .276), (.8, .192)): o.append(lathe(ni, [(r - .012, -.008), (r, -.006), (r + .006, 0), (r, .006), (r - .012, .008)], 40, z=z))
    for i in range(12):  # cast ribs up the belly's back and sides
        a = math.radians(20 + i * 20) - 0
        if abs(a - 3 * math.pi / 2) < .75: continue
        c, s = math.cos(a), math.sin(a)
        o.append(tube(ci, [(c * r, s * r, z) for r, z in ((.214, .375), (.254, .435), (.266, .5), (.262, .545))], .008, 6, smooth_path=3))
    # lid with lifting knob and a cook plate ring
    o.append(lathe(ci, [(.13, 0), (.13, .012), (.115, .02), (.07, .026), (.028, .028), (.018, .04), (.03, .052), (.022, .066), (0, .068)], 32, y=-.035, z=.888))
    for a in range(6): t = a * math.pi / 3; o.append(screw(ir, .09 * math.cos(t), -.035 + .09 * math.sin(t), .913, 'z', out=1, r=.008))

    mica = mat('mica', '#f08a22', rough=.15, grime=.15, spots=.35, spot_color='#8a2e08', spot_scale=40, blotch=.5)

    def door(z, w, h, y, rows):
        o.append(box(ci, w, .05, h, 0, y + .012, z, bevel=.022, seg=3))
        o.append(box(ci, w - .012, .02, h - .012, 0, y - .02, z + .006))
        for sx in (-1, 1): o.append(box(ni, .012, .012, h - .012, sx * (w / 2 - .012), y - .033, z + .006))  # bright frame
        for k in (0, 1): o.append(box(ni, w - .036, .012, .012, 0, y - .033, z + .006 + k * (h - .024)))
        for i in range(rows):
            x = (i - (rows - 1) / 2) * .046
            o.append(box(ni, .04, .006, h * .58, x, y - .032, z + h * .22)); o.append(box(mica, .03, .006, h * .5, x, y - .036, z + h * .26))
        for dz in (.2, .68):
            o.append(rod(ni, .011, h * .14, -w / 2 - .006, y - .028, z + h * dz, seg=10)); o.append(box(ni, .05, .008, .016, -w / 2 + .02, y - .036, z + h * dz + h * .02))
        o.append(rod(ni, .009, .045, w / 2 - .012, y - .075, z + h / 2, axis='y'))
        o.append(tube(ni, [(w / 2 - .012, y - .078, z + h / 2), (w / 2 + .025, y - .082, z + h / 2), (w / 2 + .05, y - .082, z + h / 2 - .014)], .009, 8, smooth_path=3))
        o.append(lathe(ir, [(0, -.018), (.015, -.011), (.017, 0), (.015, .016), (0, .022)], 12, w / 2 + .056, y - .082, z + h / 2 - .016, axis='x'))
    door(.4, .22, .18, -.262, 3)
    door(.19, .19, .095, -.195, 0)
    o.append(lathe(ni, [(0, 0), (.032, 0), (.034, .005), (.028, .008), (.006, .012), (0, .016)], 20, z=0)); v = o[-1]; v.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X')); move(v, -.02, -.218, .238)
    for i in range(6): a = i * math.pi / 3; o.append(rod(mat('hole', '#070605', rough=.9, grime=0), .006, .004, -.02 + .018 * math.cos(a), -.233, .238 + .018 * math.sin(a), axis='y', seg=8))
    o.append(box(ci, .25, .09, .014, 0, -.235, .172, bevel=.005))  # ash lip
    # the pipe
    py = .075
    o.append(lathe(ci, [(.095, 0), (.095, .018), (.078, .03), (.072, .06)], 28, y=py, z=.878))
    o.append(lathe(metal('iron', key='pipe', color='#262422', spots=.3), [(.066, 0), (.066, .62), (.069, .625), (.066, .63), (.066, 1.24)], 28, y=py, z=.93))
    for z in (1.0, 1.55, 2.14): o.append(lathe(tin, [(.067, 0), (.071, .006), (.071, .022), (.067, .028)], 28, y=py, z=z))
    o.append(rod(ir, .006, .2, 0, py - .1, 1.22, axis='y')); o.append(tube(ir, [(0, py - .1, 1.22), (.0, py - .11, 1.22), (.045, py - .11, 1.2)], .006, 8)); o.append(lathe(wood('dark'), [(0, 0), (.012, .004), (.014, .02), (.01, .045), (0, .048)], 12, .045, py - .11, 1.197, axis='x'))
    # coal scuttle with a flared mouth, standing to the right
    sc = metal('iron', key='scuttle', color='#2a2d2c', rough=.45, spots=.25)
    s = [lathe(sc, [(0, .004), (.085, 0), (.09, .012), (.078, .025), (.08, .04), (.13, .12), (.14, .2), (.132, .26), (.137, .266), (.128, .272), (.122, .25), (.128, .19), (.118, .12), (.07, .045), (0, .04)], 28)]
    for v in s[0].data.vertices:  # the mouth dips to the front and rises at the back
        if v.co.z > .17: v.co.z += (v.co.y / .14) * .06 * ((v.co.z - .17) / .1); v.co.y *= 1.12 if v.co.y < 0 else 1
    s.append(tube(ir, [(-.135, 0, .22), (-.11, .02, .34), (0, .03, .39), (.11, .02, .34), (.135, 0, .22)], .006, 8, smooth_path=4))
    s.append(rod(wood('dark'), .016, .08, -.04, .03, .39, axis='x'))
    rnd = random.Random(5); coal = mat('coal', '#141416', rough=.32, grime=.2, noise_bump=.8, noise_scale=60, spots=.2, spot_color='#2c2c30')
    for i in range(26):
        rr = .02 + rnd.random() * .018; a, d = rnd.random() * 6.3, rnd.random() ** .5 * .095
        c = box(coal, rr * 2, rr * 1.7, rr * 1.4, bevel=rr * .55, rot=Matrix.Rotation(rnd.random() * 3, 3, 'X') @ Matrix.Rotation(rnd.random() * 3, 3, 'Z'))
        move(c, d * math.cos(a), d * math.sin(a), .16 + .05 * (1 - d / .1) + rnd.random() * .02); s.append(c)
    move(s, .44, -.02, 0); o += s
    # poker leaning on the stove
    o.append(tube(ir, [(-.38, -.14, .008), (-.245, -.06, .62)], .008, 8)); o.append(tube(ir, [(-.38, -.14, .012), (-.355, -.19, .012), (-.345, -.2, .03)], .007, 8, smooth_path=3))
    o.append(tube(ni, [(-.245, -.06, .62), (-.236, -.055, .66), (-.222, -.048, .7), (-.252, -.064, .725), (-.262, -.07, .67), (-.245, -.06, .63)], .007, 8, smooth_path=4))
    o.append(box(tin, .7, .64, .008, .06, -.02, 0, bevel=.003))  # hearth plate
    for x in (-.27, .06, .39):
        for y in (-.32, .28): o.append(screw(ir, x, y, .008, 'z', out=1, r=.008))
    return o


TL = 2.4  # table and bench length


def _trestle(o, x, top, width, wm, ir):
    """One T-ended trestle: a shaped foot, a waisted slab leg and a cleat under the top."""
    w = width / 2
    o.append(extrude(wm, [(-w * .92, 0), (-w * .62, 0), (-w * .5, .025), (w * .5, .025), (w * .62, 0), (w * .92, 0), (w * .92, .045), (w * .7, .07), (-w * .7, .07), (-w * .92, .045)], .085, 'x', x, 0, 0, bevel=.007))
    k = w * .55
    o.append(extrude(wm, [(-k, .065), (k, .065), (k * .9, .1), (k * .45, top * .36), (k * .45, top * .62), (k * .85, top - .09), (w * .84, top - .035), (-w * .84, top - .035), (-k * .85, top - .09), (-k * .45, top * .62), (-k * .45, top * .36), (-k * .9, .1)], .05, 'x', x, 0, 0, bevel=.006, grain='z'))
    o.append(box(wm, .09, width * .9, .035, x, 0, top - .035, bevel=.006))
    for y in (-w * .3, w * .3):
        for s in (-1, 1): o.append(screw(ir, x + s * .045, y, top - .018, 'x', out=s, r=.008))


def _top(o, W, D, z, t, n, seed):
    """A plank top with breadboard ends, pegged."""
    rnd = random.Random(seed); b = (D - (n - 1) * .004) / n; ir = metal('iron')
    tones = [wood('pine', key=f'plank{i}', color=c, tex='rough_wood', rough=.72, scale=.9, wear=.7, spots=.22, spot_color='#4a3420', spot_scale=9, grime=.7) for i, c in enumerate(('#a47c52', '#94704a', '#b08a5e'))]
    for i in range(n):
        y = -D / 2 + b / 2 + i * (b + .004)
        o.append(box(tones[(i + seed) % 3], W - .15, b, t - rnd.random() * .003, 0, y, z, bevel=.005, seg=2, grain='x'))
        for sx in (-1, 1):
            for dx in (.11, .3): o.append(screw(ir, sx * (W / 2 - dx), y + rnd.uniform(-.02, .02), z + t - .004, 'z', out=1, r=.006))
    for sx in (-1, 1):
        o.append(box(tones[1], .072, D, t + .002, sx * (W / 2 - .036), 0, z - .001, bevel=.006, seg=2, grain='y'))
        for y in (-D * .3, 0, D * .3): o.append(rod(wood('dark'), .009, .006, sx * (W / 2 - .036), y, z + t - .002, seg=10))


def mess_table():
    o = []; wm = wood('oak', key='leg_oak', color='#7a5635'); ir = metal('iron'); W, D, H = TL, .76, .77; t = .042
    _top(o, W, D, H - t, t, 5, 1)
    for sx in (-1, 1): _trestle(o, sx * (W / 2 - .26), H - t, D * .9, wm, ir)
    o.append(box(wm, W - .42, .035, .1, 0, 0, .27, bevel=.008, seg=2))  # through stretcher, wedged outside each trestle
    for sx in (-1, 1):
        o.append(box(wm, .1, .035, .08, sx * (W / 2 - .18), 0, .28, bevel=.012, seg=2))
        o.append(box(wood('dark'), .022, .026, .17, sx * (W / 2 - .2), 0, .235, bevel=.004, taper=(1.35, 1)))
        o.append(tube(wm, [(sx * (W / 2 - .29), 0, .36), (sx * (W / 2 - .66), 0, H - t - .01)], .028, 8, flat=.6))
        o.append(box(ir, .004, D - .1, .025, sx * (W / 2 - .15), 0, H - t - .02))
    o.append(box(wm, W - .5, .09, .025, 0, 0, H - t - .025, bevel=.006))
    return o


def mess_bench():
    o = []; wm = wood('oak', key='leg_oak', color='#7a5635'); ir = metal('iron'); W, D, H = TL, .3, .46; t = .038
    _top(o, W, D, H - t, t, 2, 2)
    for sx in (-1, 1): _trestle(o, sx * (W / 2 - .24), H - t, D * .95, wm, ir)
    o.append(box(wm, W - .4, .03, .075, 0, 0, .16, bevel=.008, seg=2))
    for sx in (-1, 1):
        o.append(box(wm, .085, .03, .06, sx * (W / 2 - .175), 0, .168, bevel=.01, seg=2))
        o.append(box(wood('dark'), .018, .022, .12, sx * (W / 2 - .19), 0, .135, bevel=.004, taper=(1.35, 1)))
        o.append(tube(wm, [(sx * (W / 2 - .27), 0, .22), (sx * (W / 2 - .52), 0, H - t - .008)], .022, 8, flat=.6))
    return o


def serving_counter():
    """Plank front between framed posts, zinc top with a rolled edge, two sunk pans with lids, a brass tray rail; open
    shelves on the server's side."""
    wm = wood('oak', key='counter_oak', color='#855a34'); dk = wood('dark'); br = metal('brass'); tin = metal('tin'); ir = metal('iron'); o = []
    zinc = mat('zinc', '#8b9092', rough=.42, metal=.85, spots=.28, spot_color='#5e625f', spot_scale=9, noise_bump=.1, noise_scale=25, wear=.5, wear_color='#c4c8c8', grime=.55, bevel=.004)
    W, D, H = 2.0, .66, .92; f = -D / 2
    o.append(box(dk, W - .06, D - .14, .09, 0, .03, 0, bevel=.004))  # toe kick
    rnd = random.Random(8); n = 13; bw = (W - .14) / n
    for i in range(n):  # tongue and groove
        x = -W / 2 + .07 + bw * (i + .5)
        o.append(box(wm, bw - .005, .022, H - .26 - rnd.random() * .004, x, f + .03, .15, bevel=.007, seg=2, grain='z'))
        o.append(box(dk, .012, .008, H - .26, x + bw / 2, f + .036, .15))
    for x in (-W / 2 + .045, W / 2 - .045):
        for y in (f + .035, D / 2 - .035):
            o.append(box(wm, .075, .07, H - .05, x, y, .02, bevel=.008, seg=2)); o.append(box(dk, .09, .085, .09, x, y, 0, bevel=.008, seg=2))
    o.append(box(wm, W - .12, .04, .08, 0, f + .025, .085, bevel=.008, seg=2)); o.append(box(wm, W - .12, .044, .085, 0, f + .022, H - .14, bevel=.008, seg=2))
    o.append(box(dk, W - .1, .016, .016, 0, f - .002, H - .14, bevel=.006, seg=2)); o.append(box(dk, W - .1, .016, .016, 0, f - .001, .15, bevel=.006, seg=2))
    for x in (-W / 2 + .045, -.335, .335, W / 2 - .045): o.append(box(dk, .05, .014, H - .25, x, f + .014, .16, bevel=.005))
    for sx in (-1, 1):  # framed ends
        x = sx * (W / 2 - .045)
        o.append(box(wm, .02, D - .14, H - .26, x, 0, .14, grain='z'))
        for z in (.09, H - .14): o.append(box(wm, .045, D - .13, .08, x, 0, z, bevel=.008))
        o.append(box(wm, .045, .06, H - .26, x, 0, .15, bevel=.006))
    # server's side: a floor and a shelf with stacked plates and a crock
    for z in (.1, .5): o.append(box(wm, W - .12, D - .09, .024, 0, .015, z, bevel=.004, grain='x'))
    o.append(box(wm, .025, D - .1, H - .16, 0, .02, .1, bevel=.004))
    o.append(box(wm, W - .12, .03, .075, 0, D / 2 - .03, H - .12, bevel=.006))
    for x, k in ((-.7, 9), (-.42, 6), (.55, 7)):
        o.append(lathe(tin, [(0, 0), (.075, 0), *[p for i in range(k) for p in ((.11, .016 + i * .012), (.085, .016 + i * .012))], (0, .012 + k * .012)], 18, x, .14, .524))
    o.append(lathe(paint('#c9bfa2', over='#6a5a44', chips=.3, rough=.25), [(0, 0), (.1, 0), (.13, .05), (.135, .18), (.11, .24), (.12, .26), (.09, .262), (0, .262)], 24, .5, .08, .124))
    o.append(cushion(cloth('canvas', '#a89877'), .34, .3, .2, -.5, .08, .124, puff=.55, n=8))
    # zinc top, in strips so the two pan wells are real holes
    T = H - .06; px = (-.47, .17); pw, pd = .42, .34; yc = -.005
    top = box(zinc, W + .06, D + .06, .045, 0, 0, T + .015, bevel=.012, seg=3)
    for x in px: boolean(top, box(zinc, pw, pd, .2, x, yc, T - .06))
    o.append(top)
    deck = box(wm, W, D, .03, 0, 0, T - .012)
    for x in px: boolean(deck, box(wm, pw + .01, pd + .01, .2, x, yc, T - .09))
    o.append(deck)
    o.append(tube(zinc, [(-W / 2 - .03, -D / 2 - .03, T + .037), (W / 2 + .03, -D / 2 - .03, T + .037), (W / 2 + .03, D / 2 + .03, T + .037), (-W / 2 - .03, D / 2 + .03, T + .037)], .016, 10, closed=True))
    for k in range(17): o.append(screw(tin, -W / 2 + .02 + k * (W - .04) / 16, -D / 2 - .031, T + .024, r=.007))
    for i, x in enumerate(px):
        for sx in (-1, 1): o.append(box(tin, .006, pd, .13, x + sx * (pw / 2 - .006), yc, T - .08))
        for sy in (-1, 1): o.append(box(tin, pw, .006, .13, x, yc + sy * (pd / 2 - .006), T - .08))
        o.append(box(tin, pw, pd, .006, x, yc, T - .085))
        for sx in (-1, 1): o.append(box(tin, .035, pd + .05, .008, x + sx * (pw / 2 + .006), yc, T + .058, bevel=.003))
        for sy in (-1, 1): o.append(box(tin, pw - .02, .035, .008, x, yc + sy * (pd / 2 + .006), T + .058, bevel=.003))
        lid = [cushion(tin, pw - .03, pd - .03, .05, 0, 0, 0, puff=.55, n=8, square=8), box(tin, pw - .01, pd - .01, .007, 0, 0, .012, bevel=.003)]
        lid.append(tube(br, [(-.06, 0, .045), (-.05, 0, .085), (.05, 0, .085), (.06, 0, .045)], .008, 8, smooth_path=3))
        for sx in (-1, 1): lid.append(lathe(br, [(0, 0), (.016, 0), (.012, .008), (0, .009)], 10, sx * .06, 0, .045))
        if i: move(lid, 0, 0, 0, rx=math.radians(-7)); move(lid, x + .015, yc + .012, T + .071)
        else: move(lid, x, yc, T + .058)
        o += lid
    # ladle and a stack of bread trays at the free end
    o.append(lathe(tin, [(0, 0), (.028, .004), (.048, .024), (.052, .045), (.046, .046), (.042, .028), (.022, .01), (0, .008)], 20, .52, -.08, T + .06))
    o.append(tube(tin, [(.56, -.07, T + .1), (.66, -.02, T + .115), (.8, .08, T + .07), (.83, .1, T + .075), (.84, .085, T + .085)], .007, 8, smooth_path=4))
    for i in range(3):
        y, x, z = .14, .74, T + .06 + i * .022
        o.append(box(dk, .34, .24, .008, x, y, z, bevel=.003))
        for sy in (-1, 1): o.append(box(dk, .34, .012, .022, x, y + sy * .118, z, bevel=.004))
        for sx in (-1, 1): o.append(box(dk, .012, .23, .022, x + sx * .166, y, z, bevel=.004))
    # tray rail
    ry, rz = f - .1, T - .03
    o.append(tube(br, [(-W / 2 + .02, ry, rz), (W / 2 - .02, ry, rz)], .017, 12))
    for x in (-W / 2 + .02, W / 2 - .02): o.append(lathe(br, [(0, -.022), (.018, -.016), (.023, 0), (.018, .016), (0, .022)], 14, x, ry, rz, axis='x'))
    for x in (-W / 2 + .08, -.33, .33, W / 2 - .08):
        o.append(tube(br, [(x, f + .01, rz - .09), (x, f - .05, rz - .075), (x, ry, rz)], .009, 8, smooth_path=4)); o.append(lathe(br, [(0, 0), (.026, 0), (.022, .008), (0, .012)], 14, x, f + .012, rz - .09, axis='y'))
    return o


def tea_urn():
    """A tall nickel urn on a three-footed stand with its spirit lamp, turned-wood handles, a tap and a gauge glass."""
    ni = metal('nickel', key='urn_nickel', color='#c4c0b6', rough=.22, spots=0, wear=.1, grime=.3, blotch=.06, rough_var=.03); br = metal('brass', spots=0, wear=.2, grime=.4, key='urn_brass'); bk = wood('ebony'); o = []
    def lathe(m, prof, seg=40, *a, **k): return P.lathe(m, prof, 40 if max(r for r, _ in prof) > .08 else 16, *a, **k)
    for k in range(3):
        a = -math.pi / 2 + math.pi / 3 + k * 2 * math.pi / 3; c, s = math.cos(a), math.sin(a)
        o.append(tube(ni, [(c * r, s * r, z) for r, z in ((.165, .01), (.142, .022), (.125, .06), (.14, .1), (.112, .135))], .011, 10, smooth_path=4, radii=[.016, .009, .009, .012, .01]))
        o.append(lathe(ni, [(0, 0), (.019, 0), (.016, .012), (0, .016)], 12, c * .168, s * .168, 0))
    o.append(lathe(ni, [(.1, 0), (.122, .002), (.128, .012), (.118, .02), (.1, .02)], 36, z=.125))
    o.append(lathe(br, [(0, 0), (.05, 0), (.058, .012), (.056, .032), (.03, .045), (.016, .048), (.016, .062), (.008, .066), (0, .066)], 24, z=.045))
    o.append(tube(br, [(0, .05, .07), (0, .132, .07), (0, .14, .12)], .006, 8))
    o.append(lathe(ni, [(0, .145), (.09, .145), (.11, .155), (.114, .17), (.098, .182), (.096, .19), (.118, .2), (.128, .215), (.13, .23), (.131, .452), (.137, .46), (.137, .488), (.122, .505), (.092, .528), (.05, .545), (.022, .55), (.016, .565), (.026, .578), (.028, .59), (.012, .602), (0, .604)], 40))
    for z in (.245, .43): o.append(lathe(br, [(.129, -.005), (.135, 0), (.129, .005)], 40, z=z))
    o.append(lathe(bk, [(0, 0), (.014, .002), (.022, .016), (.018, .032), (.006, .04), (0, .042)], 18, z=.598))
    for sx in (-1, 1):
        o.append(tube(ni, [(sx * .128, 0, .435), (sx * .175, 0, .44), (sx * .188, 0, .415)], .008, 8, smooth_path=4)); o.append(tube(ni, [(sx * .128, 0, .325), (sx * .175, 0, .32), (sx * .188, 0, .345)], .008, 8, smooth_path=4))
        o.append(lathe(bk, [(0, 0), (.01, 0), (.014, .012), (.017, .035), (.014, .058), (.01, .07), (0, .07)], 16, sx * .188, 0, .345))
        for z in (.435, .325): o.append(lathe(br, [(0, 0), (.022, 0), (.016, .007), (0, .009)], 14, sx * .128, 0, z, axis='x') if sx > 0 else copy(lathe(br, [(0, 0), (.022, 0), (.016, .007), (0, .009)], 14, 0, 0, z, axis='x'), x=-.133))
    # tap
    o.append(lathe(br, [(0, 0), (.03, 0), (.028, .008), (.016, .016), (0, .016)], 18, 0, 0, 0)); v = o[-1]; v.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X')); move(v, 0, -.128, .245)
    o.append(tube(br, [(0, -.13, .245), (0, -.185, .245), (0, -.205, .232), (0, -.208, .208)], .012, 10, smooth_path=4))
    o.append(rod(br, .014, .034, 0, -.178, .242)); o.append(tube(bk, [(-.032, -.178, .282), (0, -.178, .278), (.032, -.178, .282)], .008, 8, smooth_path=3, radii=[.009, .006, .009]))
    # gauge glass
    gx, gy = .075, -.112
    o.append(rod(mat('gauge', '#6e3a18', rough=.06, grime=.2), .006, .15, gx, gy - .012, .26, seg=10))
    for z in (.255, .41): o.append(tube(br, [(gx * .96, gy * .96, z), (gx, gy - .012, z)], .008, 8)); o.append(rod(br, .009, .016, gx, gy - .012, z - .008))
    # badge and drip cup
    b = lathe(br, [(0, 0), (.032, 0), (.03, .004), (.022, .006), (0, .006)], 24); b.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X')); move(b, 0, -.129, .36); o.append(b)
    
    o.append(lathe(ni, [(0, 0), (.04, 0), (.048, .018), (.052, .022), (.044, .022), (.036, .006), (0, .006)], 24, 0, -.205, 0))
    return o


def notice_board():
    """A framed baize board: orders and lists pinned over it, tape ribbons, a rosette, a key on a nail."""
    fr = wood('dark', key='board_frame', color='#54331f', rough=.38); br = metal('brass'); o = []; W, H = 1.04, .74; rnd = random.Random(6)
    o.append(box(wood('pine'), W - .04, .014, H - .04, 0, .012, .02))
    o.append(box(cloth('wool', '#3f5a44', bump=.6), W - .12, .008, H - .12, 0, .003, .06))

    def rail(length, x, z, ang):  # a mitred moulding
        prof = [(0, .014), (-.012, .014), (-.026, .006), (-.03, -.006), (-.022, -.014), (-.01, -.012), (-.004, -.02), (0, -.02)]
        outer, inner = .075, .0
        for k, (dy, dz0, w0, w1) in enumerate(((-.006, 0, 0, .07), (-.018, 0, 0, .022), (-.02, 0, .048, .062))):
            d = (.032, .022, .012)[k]; y = (.004, -.012, -.02)[k]
            o.append(extrude(fr, [(-length / 2 + w0, -w0), (length / 2 - w0, -w0), (length / 2 - w1, -w1), (-length / 2 + w1, -w1)], d, 'y', 0, y, 0, bevel=.006, seg=2, grain='x'))
            o[-1].data.transform(Matrix.Translation((x, 0, z)) @ Matrix.Rotation(ang, 4, 'Y'))
    rail(W, 0, H, 0); rail(W, 0, 0, math.pi); rail(H, -W / 2, H / 2, -math.pi / 2); rail(H, W / 2, H / 2, math.pi / 2)
    red = mat('red_ink', '#8a2a1e', rough=.7, grime=.2)

    def paper(x, z, w, h, tilt, col, text, seed, photo=False, seal=False):
        r = random.Random(seed); y = -.006 - r.random() * .003
        pw, ph = 256, int(256 * h / w); rs = np.random.default_rng(seed)
        a = rs.random((ph // 24 + 2, pw // 24 + 2)); blot = a[(np.arange(ph) // 24)][:, np.arange(pw) // 24]
        for _ in range(12): blot = (blot + np.roll(blot, 3, 0) + np.roll(blot, -3, 0) + np.roll(blot, 3, 1) + np.roll(blot, -3, 1)) / 5
        yy, xx = np.mgrid[0:ph, 0:pw]; edge = np.minimum(np.minimum(xx, pw - 1 - xx), np.minimum(yy, ph - 1 - yy))
        c = hexrgb(col) * (.9 + .16 * blot[..., None]) * (.68 + .32 * np.clip(edge / 22, 0, 1))[..., None]
        fox = np.clip((blot - .68) * 4, 0, 1) * (rs.random((ph, pw)) > .35); c = c * (1 - .5 * fox[..., None]) + hexrgb('#8a6436') * .5 * fox[..., None]
        mask = np.zeros((ph, pw))
        if text:
            n = len(text) - 1
            mask = words(pw, ph, [(text[0], .5, .14 if n > 1 else .3, .17 if n > 1 else .34)] + [(t, .5, (.36 + i * .46 / (n - 1)) if n > 1 else .72, .11 if n > 1 else .24) for i, t in enumerate(text[1:])])
            y0 = int(ph * (.75 if n > 1 else .48)); mask[y0 - 2:y0 + 2, int(pw * .12):int(pw * .88)] = 1
        c = c * (1 - .92 * mask[..., None]) + hexrgb('#1d1915') * .92 * mask[..., None]
        if seal:
            d = np.hypot(xx - pw * .8, yy - ph * .1); c[d < pw * .08] = hexrgb('#8a2a1e'); c[(d > pw * .05) & (d < pw * .062)] = hexrgb('#b8503e')
        if photo:  # a sepia print: a soldier in a peaked cap before a wall and sky
            X, Y = xx / pw, yy / ph  # Y from the bottom
            p = np.ones((ph, pw, 3)) * hexrgb('#cdb58a'); p[Y < .42] = hexrgb('#9a7f58')
            p[((np.abs(X - .5) < .27 - np.clip(Y - .2, 0, 1) * .55) & (Y < .43) & (Y > .12))] = hexrgb('#3a2c1a')
            p[np.hypot((X - .5) / .115, (Y - .52) / .105) < 1] = hexrgb('#b9986c')
            p[(np.abs(X - .5) < .15) & (Y > .585) & (Y < .66)] = hexrgb('#33261a'); p[(np.abs(X - .5) < .17) & (Y > .575) & (Y < .595)] = hexrgb('#1d150e')
            p[(np.abs(X - .5) < .012) & (Y > .16) & (Y < .4)] = hexrgb('#c9b084')
            frame = (X > .09) & (X < .91) & (Y > .12) & (Y < .9); c[frame] = (p * (.9 + .2 * blot[..., None]))[frame]
        g = grid(picture(f'paper{seed}', c, .85), 1, 1, 3, 3, lambda u, v: ((u - .5) * w, -.014 * max(0, (u - .6) / .4) * max(0, (.4 - v) / .4), (v - .5) * h), smooth=False)
        lay_uv(g, lambda co: (co.x / w + .5, co.z / h + .5))
        move(g, 0, 0, 0, ry=tilt); move(g, x, y, z); o.append(g)
        pz = z + h / 2 - .018
        p = lathe(br if r.random() < .6 else red, [(.009, 0), (.007, .007), (0, .01)], 10); p.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X')); move(p, x + math.sin(tilt) * (h / 2 - .018), y - .002, pz); o.append(p)
    paper(-.3, .46, .24, .34, .05, '#e2d8bd', ['ORDEN', 'DEL DÍA', 'DIANA 5:00', 'RANCHO 12', 'RETRETA 6'], 1, seal=True)
    paper(-.02, .5, .2, .24, -.06, '#d9cfae', ['AVISO', 'SIN PASE', 'NO SALIR'], 2)
    paper(.27, .47, .27, .36, .02, '#e8dfc6', ['GUARDIA', 'LUNES  A', 'MARTES  B', 'JUEVES  C', 'SÁBADO  D'], 3, seal=True)
    paper(-.27, .2, .26, .15, -.04, '#cbb98e', ['RANCHO', 'ARROZ Y CAFÉ'], 4)
    paper(.03, .23, .16, .2, .09, '#ddd4bb', [], 5, photo=True)
    paper(.27, .18, .22, .14, -.08, '#c9d0c2', ['BARBERO', 'VIERNES'], 7)
    tape = cloth('cotton', '#5a2018', key='tape')
    o.append(tube(tape, [(-.45, -.012, .085), (0, -.016, .078), (.45, -.012, .085)], .011, 6, smooth_path=2, flat=.2))  # a ribbon tacked along the foot
    for x in (-.45, 0, .45): o.append(screw(br, x, -.018, .085 if x else .078, r=.008))
    o.append(rod(mat('rosette', '#b9942f', rough=.6), .032, .006, .43, -.008, .62, axis='y', seg=14)); o.append(rod(red, .018, .006, .43, -.013, .62, axis='y', seg=14))
    for dx in (-.018, .018): o.append(tube(red, [(.43, -.006, .61), (.43 + dx * 1.4, -.008, .53)], .012, 6, flat=.2))
    o.append(tube(br, [(.44, -.002, .34), (.44, -.02, .345)], .004, 6)); o.append(tube(metal('iron'), [(.44 + .016 * math.sin(t), -.014, .318 + .018 * math.cos(t)) for t in (i * math.pi / 5 for i in range(10))], .004, 6, closed=True)); o.append(tube(metal('iron'), [(.44, -.014, .3), (.44, -.014, .22), (.462, -.014, .22), (.462, -.014, .235)], .004, 6))
    return o


def shaving_stand():
    """A turned pillar on three feet, a dished top with basin and jug, a tilting mirror on two arms, brush, razor, soap
    and a towel over its rail."""
    mh = wood('mahogany'); br = metal('brass'); ni = metal('nickel'); o = []
    def lathe(m, prof, seg=28, *a, **k): return P.lathe(m, prof, 28 if max(r for r, _ in prof) > .03 else 12, *a, **k)
    enamel = paint('#dcd8cb', over='#3a3a40', chips=.28, rough=.18, key='enamel'); blue = paint('#2c3f63', over='#222228', chips=.2, rough=.2, key='enamel_blue')
    for k in range(3):
        a = -math.pi / 2 + k * 2 * math.pi / 3 + math.pi / 3; c, s = math.cos(a), math.sin(a)
        o.append(tube(mh, [(c * r, s * r, z) for r, z in ((.27, .014), (.21, .03), (.12, .09), (.035, .2))], .022, 10, smooth_path=4, radii=[.017, .018, .025, .03]))
        o.append(lathe(mh, [(0, 0), (.024, 0), (.026, .01), (.018, .024), (0, .026)], 14, c * .272, s * .272, 0))
    o.append(lathe(mh, [(0, .16), (.03, .165), (.045, .19), (.048, .23), (.03, .25), (.036, .262), (.022, .275), (.028, .33), (.036, .4), (.026, .5), (.019, .6), (.022, .66), (.034, .67), (.026, .682), (.022, .7), (.04, .74), (.06, .77), (.06, .78), (0, .78)], 24))
    Z = .78
    o.append(lathe(mh, [(0, 0), (.2, 0), (.224, .01), (.228, .026), (.222, .038), (.21, .042), (.202, .032), (.19, .028), (0, .028)], 40, z=Z))
    bz = Z + .028
    o.append(lathe(enamel, [(0, 0), (.085, 0), (.095, .012), (.135, .055), (.158, .08), (.166, .083), (.158, .088), (.148, .082), (.125, .055), (.085, .02), (0, .016)], 40, y=-.025, z=bz))
    o.append(lathe(blue, [(.162, -.004), (.17, 0), (.162, .005)], 40, y=-.025, z=bz + .084))
    # mirror arms rising from the back of the top, and the framed glass tilted on its pins
    for sx in (-1, 1):
        o.append(tube(mh, [(sx * .1, .175, Z + .02), (sx * .17, .185, Z + .14), (sx * .166, .18, Z + .42), (sx * .166, .18, Z + .62)], .015, 10, smooth_path=5, radii=[.018, .015, .014, .014]))
        o.append(lathe(br, [(0, 0), (.015, .004), (.01, .016), (.016, .028), (0, .04)], 12, sx * .166, .18, Z + .625))
        o.append(rod(br, .008, .05, sx * .166 - .025, .18, Z + .46, axis='x')); o.append(lathe(br, [(0, -.012), (.017, -.008), (.017, .008), (0, .012)], 12, sx * .19, .18, Z + .46, axis='x'))
    o.append(tube(mh, [(-.17, .185, Z + .16), (.17, .185, Z + .16)], .01, 8))

    def oval(rx, rz, n=40): return [(rx * math.cos(t), rz * math.sin(t)) for t in (2 * math.pi * i / n for i in range(n))]
    g = [tube(mh, [(u, 0, v) for u, v in oval(.132, .168)], .019, 10, closed=True), tube(br, [(u, -.012, v) for u, v in oval(.116, .152)], .0045, 6, closed=True),
         extrude(mat('mirror', '#c3ccce', rough=.04, metal=1, grime=.35, grime_color='#4a4438', spots=.1, spot_color='#6a665a', rough_var=.02), oval(.118, .154), .006, 'y', 0, -.002, 0, smooth=30),
         extrude(mh, oval(.128, .164), .012, 'y', 0, .012, 0, bevel=.003)]
    move(g, 0, 0, 0, rx=math.radians(-9)); move(g, 0, .18, Z + .46); o += g
    # soap dish, brush standing on its handle, open razor
    o.append(lathe(enamel, [(0, 0), (.028, 0), (.036, .022), (.033, .024), (.027, .01), (0, .01)], 20, -.165, .06, bz)); o.append(cushion(mat('soap', '#d8c493', rough=.55), .04, .04, .018, -.165, .06, bz + .01, puff=.6, n=4))
    o.append(lathe(wood('ebony'), [(0, 0), (.022, 0), (.025, .008), (.018, .025), (.014, .045), (.021, .062), (.022, .07), (0, .07)], 20, .165, .06, bz))
    o.append(lathe(cloth('velvet', '#c9b89a', key='bristle'), [(.018, 0), (.024, .018), (.028, .038), (.02, .05), (0, .054)], 20, .165, .06, bz + .07))
    r = [box(wood('ebony'), .15, .018, .008, 0, 0, 0, bevel=.003), extrude(metal('steel', key='blade', rough=.18, spots=.05), [(0, 0), (.11, 0), (.118, .012), (.108, .024), (.02, .018)], .004, 'z', .06, 0, .008, bevel=.001)]
    for x in (-.06, .06): r.append(screw(br, x, 0, .008, 'z', out=1, r=.004))
    move(r, 0, 0, 0, rz=.35); move(r, .06, -.19, bz); o += r
    # towel rail on the right and the towel hanging over it
    o.append(tube(br, [(.19, -.09, Z + .012), (.285, -.1, Z + .006), (.285, .11, Z + .006), (.19, .1, Z + .012)], .008, 8))
    towel = cloth('towel', '#d6d0c0', bump=.9); stripe = cloth('towel', '#7b3328', bump=.9)

    def drape(u, v, lift=0.0):
        y = -.085 + u * .19
        hang = min(1, abs(v - .46) * 3.2)  # flat over the rail, the folds opening lower down
        fold = hang * (.017 * math.sin(u * 3 * math.pi * 2 - .6) + .005 * math.sin(u * 13 + v * 4))
        y += hang * .008 * math.sin(v * 9 + u * 5)
        if v < .42: k = v / .42; return (.262 - .012 * (1 - k) + fold * .7 - lift, y, Z - .25 + .255 * k + .012 * math.sin(u * 7) * (1 - k))
        if v < .5: t = (v - .42) / .08 * math.pi; return (.285 - (.022 + lift) * math.cos(t), y, Z + .006 + (.017 + lift) * math.sin(t))
        k = (v - .5) / .5; return (.309 + .016 * k + fold + lift, y, Z + .004 - .34 * k + .016 * math.sin(u * 8 + 1) * k)
    o.append(grid(towel, 1, 1, 18, 28, drape, thick=.007))
    for a in (.8, .86): o.append(grid(stripe, 1, 1, 18, 2, lambda u, v, a=a: drape(u, a + .03 * v, .0025), thick=.002))
    return o


ITEMS = {
    'footlocker': dict(build=footlocker, tris=2400, density=1.6, label="Soldier's footlocker", centre=False, spots=[dict(verb='open', at=[0, 0, .6], face=180)], parts={'lid': dict(item='footlocker_lid', at=[0, FL[2], -FL[1] / 2], turn=dict(axis='x', deg=-105))}),
    'footlocker_lid': dict(build=footlocker_lid, tris=700, density=1.2, label='Footlocker lid', partOf='footlocker', ground=False, centre=False),
    'rifle_rack': dict(build=rifle_rack, tris=7000, hero=True, density=1.6, label='Rifle rack'),
    'pot_stove': dict(build=pot_stove, rays=True, tris=7200, hero=True, density=1.2, label='Potbelly stove'),
    'notice_board': dict(build=notice_board, tris=2000, density=2.0, label='Notice board', solid=False),
    'shaving_stand': dict(build=shaving_stand, tris=7400, hero=True, density=1.2, label='Shaving stand', spots=[dict(verb='wash', at=[0, 0, .55], face=180)]),
}
