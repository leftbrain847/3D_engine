"""Every garment: which pattern, how it is cut, how its cloth behaves, and its details (pockets, stitches, bands, buttons)."""
import numpy as np
BELT_Y = 1.068
PART = dict(cloth=0, trim=1, lining=2, metal=3)

def hem(piece_edges, depth=.013, thick=.0024, part=0, stitch=True, **k):
    """A turned hem: round the edge and up inside."""
    return dict(edges=piece_edges, profile=[(.0006, .0004), (-.0016, -.0002), (-.0022, -.0022), (-.0008, -.0046), (depth, -.0066)], part=part, shade=([0, .002, .005, .009, .03], [1, .8, .5, .35, .25]), **k)
def cuff(piece_edges, up=.055, thick=.003, part=0, drop=.0, **k):
    """A band sewn over the end of a sleeve or a leg: outside face, rounded edge, a little inside."""
    t = thick; return dict(edges=piece_edges, profile=[(.018, -.002), (-.004 - drop, -.0015), (-.0055 - drop, .0002), (-.0045 - drop, t), (.004, t + .0012), (up * .5, t + .0014), (up - .004, t + .0008), (up - .001, t * .4), (up + .001, -.0008)], part=part, shade=([0, .02, .024, .03, 1], [.3, .5, .9, 1, 1]), **k)
def roll(piece_edges, up=.05, **k):
    """A sleeve rolled up: three turns of cloth."""
    return dict(edges=piece_edges, profile=[(.02, -.002), (.0, -.001), (-.004, .003), (-.001, .0075), (.012, .0095), (.024, .0085), (.0275, .0062), (.031, .0082), (.041, .0088), (up - .003, .006), (up, .001), (up + .001, -.001)], part=0, crumple=.0022, wear=.6, shade=([0, .02, .026, .05, .056, .062, .07, 1], [.25, .4, .95, 1, .5, .55, 1, 1]), **k)

def TUNIC_THICK(G):
    """How far off the body a tunic's cloth lies: canvas at the chest, a light pad on the shoulders."""
    t = np.full(G.n, .0075); u, v = np.abs(G.uv[:, 0]), G.uv[:, 1]; b = np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'body']); s = np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'sleeve']); t[b] += .007 * np.exp(-((v[b] + .035) / .05) ** 2) * np.clip((u[b] - .10) / .08, 0, 1); t[s] += .006 * np.exp(-(v[s] / .05) ** 2); return t

ARM_AVOID = {'body': {'Arm': .62, 'Hand': .1}, 'sleeve': {'Leg': .1, 'Hips': .1, 'Spine': .5}}
SHIRT_SEAM = {'arm': (.004,), 'armR': (.004,), 'side': (.004,), 'sideR': (.004,), 'sho': (.004,), 'shoR': (.004,)}
def shirt_hang(b, G): return np.zeros(G.n)
def leg_hang(b, G):
    y = b.S['stand'][:, 1]; return np.clip((.5 - y) / .4, 0, 1) ** 1.5 * .6
def pocket(x, y, w, h, point=.012): return [(x - w / 2, y), (x + w / 2, y), (x + w / 2, y - h + point), (x, y - h), (x - w / 2, y - h + point)]

def buttons(piece, x, ys, part=1, **k): return [dict(piece=piece, at=(x, y), part=part, **k) for y in ys]

def tunic(cut, pockets, n, crumple):
    """A wool tunic: shaped at the waist, a skirt over the seat, box-pleated pockets under buttoned flaps, brass down the front."""
    D = [dict(piece='frontL', at=[(-.018, -.05), (.018, -.05), (.018, -.8), (-.018, -.8)], stitch=(.005,), shadow=.35, **{'raise': .0016}), dict(piece='frontR', at=[(-.018, -.05), (.018, -.05), (.018, -.8), (-.018, -.8)], stitch=(.005,), shadow=.35, **{'raise': .0016})]; B = []
    for kind, x, y, w, h in pockets:
        for sg, p in ((1, 'frontL'), (-1, 'frontR')):
            X = x * sg; D += [dict(piece=p, at=[(X - w / 2, y), (X + w / 2, y), (X + w / 2, y - h + .008), (X + w / 2 - .008, y - h), (X - w / 2 + .008, y - h), (X - w / 2, y - h + .008)], stitch=(.004,), **{'raise': .0022})]
            if kind == 'chest': D.append(dict(piece=p, at=[(X - .016, y - .03), (X + .016, y - .03), (X + .016, y - h + .003), (X - .016, y - h + .003)], stitch=(), shadow=.35, **{'raise': .0012})) # the box pleat
            f = .046 if kind == 'chest' else .05; pt = .016 if kind == 'chest' else .004; D.append(dict(piece=p, at=[(X - w / 2 - .003, y + .006), (X + w / 2 + .003, y + .006), (X + w / 2 + .003, y - f + pt), (X + w * .2, y - f + pt * .7), (X, y - f), (X - w * .2, y - f + pt * .7), (X - w / 2 - .003, y - f + pt)], stitch=(.004,), shadow=.6, **{'raise': .0028})); B += [dict(piece=p, at=(X, y - f + .013), part=1, r=.0072, h=.0055, z=.0045)]
    y0, y1 = -.125, -.60 if n < 8 else -.655
    return dict(pattern='shirt', cut=dict(chest=.288, waist=.262, waisty=-.44, hem=-.765, hemw=.29, sh=.226, drop=.047, bic=.192, slen=.625, cuff=.142, open=.004, neck=.074, neckd=.078, scye=-.255) | cut, h=.0225, bend=9., mass=.42, thick=TUNIC_THICK, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.45), belt=dict(blouse=.006, off=.018, tuck=False, w=.016),
        stiff_parts={'collar': .03}, avoid=ARM_AVOID, part={'collar': 2}, parts=['cloth', 'button', 'collar', 'cuff'], crumple=.0005 * crumple, pucker=.0004, topstitch={('collar', 'top'): (.005,), ('collar', 'eL'): (.005,), ('collar', 'eR'): (.005,)}, noseam={'frontL': ('cf',), 'frontR': ('cf',)}, details=D,
        trims=B + buttons('frontL', .001, np.linspace(y0, y1, n), r=.0088, h=.0065, z=.002), bands=[hem([('frontL', 'hem'), ('back', 'hem'), ('frontR', 'hem')], thick=.004), cuff([('sleeveL', 'hem')], up=.085, thick=.003, part=3), cuff([('sleeveR', 'hem')], up=.085, thick=.003, part=3)],
        hang=lambda b, G: np.where(np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'body']), np.clip((1.02 - b.S['stand'][:, 1]) / .2, 0, 1) ** 1.3 * .5, 0.))

WARDROBE = {
    'work_boots': dict(hard='boot', opts=dict(height=.165), hides=('Foot', 'Toe')),
    # the hero's: a worn cotton work shirt, sleeves rolled to the elbow, open at the neck, tucked in
    'work_shirt': dict(
        pattern='shirt', cut=dict(slen=.375, cuff=.165, open=.115, hem=-.66), h=.021, bend=1.4, mass=.19, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.45), belt=dict(blouse=.03, off=.005),
        stiff_parts={'collar': .15}, avoid=ARM_AVOID, part={'collar': 2}, parts=['cloth', 'button', 'collar'], crumple=.0008, pucker=.0005, topstitch=SHIRT_SEAM | {('collar', 'top'): (.005,), ('collar', 'eL'): (.005,), ('collar', 'eR'): (.005,)}, noseam={'frontL': ('cf',), 'frontR': ('cf',)},
        details=[dict(piece='frontL', at=[(-.016, -.05), (.0165, -.05), (.0165, -.7), (-.016, -.7)], stitch=(.0045,), **{'raise': .0014}), dict(piece='frontR', at=[(-.0165, -.05), (.016, -.05), (.016, -.7), (-.0165, -.7)], stitch=(.0045,), **{'raise': .0014}),
                 dict(piece='frontL', at=pocket(.125, -.215, .105, .125), stitch=(.0035, .0085)), dict(piece='frontR', at=pocket(-.125, -.215, .105, .125), stitch=(.0035, .0085))],
        trims=buttons('frontL', .001, (-.215, -.305, -.395, -.485)), bands=[roll([('sleeveL', 'hem', 0)]), roll([('sleeveR', 'hem', 0)])], cut_y=BELT_Y - .035, hang=shirt_hang),
    # his canvas trousers: straight, high in the waist, a break over the boot
    'work_trousers': dict(over=['work_boots'],
        pattern='trousers', cut=dict(waist=1.08, yb=.012, len=-1.0, hf=.225, hb=.25, kf=.232, kb=.258), h=.026, bend=2.2, mass=.32, thick=.0065, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.35), waist=.012, avoid={'front': {'Arm': .1, 'Hand': .1}, 'back': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'button'], crumple=.0008, pucker=.0004,
        topstitch={'outU': (.0035,), 'outL': (.0035,), 'in': (.0035,), 'cro': (.0035,), 'cf': (.0035,), 'hem': (.022,)}, bands=[hem([('tfL', 'hem', 0), ('tbL', 'hem', 1)]), hem([('tfR', 'hem', 0), ('tbR', 'hem', 1)])], hang=leg_hang,
        details=[dict(piece='tbL', at=pocket(.155, -.085, .125, .14), stitch=(.0035, .0085)), dict(piece='tbR', at=pocket(-.155, -.085, .125, .14), stitch=(.0035, .0085)), dict(piece='tfL', at=[(.150, .02), (.158, .02), (.232, -.155), (.224, -.158)], stitch=(), **{'raise': .0018}), dict(piece='tfR', at=[(-.150, .02), (-.158, .02), (-.232, -.155), (-.224, -.158)], stitch=(), **{'raise': .0018})],
        worn={'front': [(.12, -.55, .07, .5), (-.12, -.55, .07, .5)], 'back': [(.13, -.24, .09, .4), (-.13, -.24, .09, .4)]}),
    # the prisoner's: a coarse pullover smock and drawstring trousers, cut for a bigger man
    'prison_shoes': dict(hard='boot', opts=dict(height=.088, lace=False, crease=1.7), hides=('Foot', 'Toe')),
    'prison_trousers': dict(over=['prison_shoes'],
        pattern='trousers', cut=dict(waist=1.07, yb=.01, w=.245, hip=.305, rise=-.29, kf=.275, kb=.295, hf=.245, hb=.265, len=-.945, knee=-.55), h=.027, bend=1.8, mass=.3, thick=.0055, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.4), waist=.010, avoid={'front': {'Arm': .1, 'Hand': .1}, 'back': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'button'], crumple=.0013, pucker=.0007,
        topstitch={'hem': (.026,)}, bands=[hem([('tfL', 'hem'), ('tbL', 'hem')]), hem([('tfR', 'hem'), ('tbR', 'hem')])], hang=leg_hang, worn={'front': [(.13, -.55, .08, .9), (-.13, -.55, .08, .9)], 'back': [(.13, -.24, .09, .5), (-.13, -.24, .09, .5)]},
        details=[dict(piece='tfL', at=[(.075, -.49), (.19, -.50), (.186, -.625), (.082, -.618)], stitch=(.005,), **{'raise': .0018})]),
    'prison_smock': dict(over=['prison_trousers'],
        pattern='shirt', cut=dict(chest=.305, hem=-.725, hemw=.305, sh=.245, drop=.058, cap=.115, bic=.235, slen=.515, cuff=.17, open=.15, collar=False, neck=.088, neckd=.095, scye=-.265), h=.024, bend=2., mass=.3, thick=.005, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.45),
        avoid=ARM_AVOID, part={}, parts=['cloth', 'button'], crumple=.0014, pucker=.0008, topstitch={'arm': (.005,), 'armR': (.005,), 'cfo': (.006,)}, noseam={'frontL': ('cf',), 'frontR': ('cf',)},
        bands=[hem([('frontL', 'hem'), ('back', 'hem'), ('frontR', 'hem')]), hem([('sleeveL', 'hem')]), hem([('sleeveR', 'hem')]), cuff([('frontL', 'neck'), ('back', 'neckL'), ('back', 'neckR'), ('frontR', 'neck')], up=.017, thick=.0018)],
        details=[dict(piece='sleeveR', at=[(-.15, -.27), (-.05, -.265), (-.055, -.38), (-.155, -.375)], stitch=(.005,), **{'raise': .0018}), dict(piece='frontL', at=[(.09, -.44), (.19, -.445), (.185, -.55), (.088, -.54)], stitch=(.005,), **{'raise': .0018})],
        hang=lambda b, G: np.where(np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'body']), np.clip((1.05 - b.S['stand'][:, 1]) / .16, 0, 1) ** 1.3 * .7, 0.)),
    'work_belt': dict(hard='belt', on=['work_trousers', 'work_shirt'], cover=False),

    # ---- the military ----
    'service_shoes': dict(hard='boot', opts=dict(height=.092, dress=True, crease=.5), hides=('Foot', 'Toe')),
    'service_boots': dict(hard='boot', opts=dict(height=.165, crease=.8), hides=('Foot', 'Toe')),
    'riding_boots': dict(hard='boot', opts=dict(height=.43, dress=True, lace=False, crease=.7), hides=('Foot', 'Toe')),
    'puttees': dict(hard='puttee', opts=dict(lo=.115, hi=.455)),
    'breeches': dict(over=['riding_boots'],
        pattern='breeches', h=.026, bend=3., mass=.36, thick=.0055, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.4), waist=.012, avoid={'front': {'Arm': .1, 'Hand': .1}, 'back': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'button'], crumple=.0004, pucker=.0003, cut_leg=.40,
        topstitch={'outU': (.004,), 'outL': (.004,), 'cf': (.004,)}, hang=None, worn={'front': [(.13, -.5, .07, .35), (-.13, -.5, .07, .35)], 'back': [(.13, -.24, .09, .3), (-.13, -.24, .09, .3)]}),
    'dress_trousers': dict(over=['service_shoes'],
        pattern='trousers', cut=dict(waist=1.08, yb=.012, len=-1.03, kf=.215, kb=.235, hf=.20, hb=.22), h=.027, bend=4., mass=.36, thick=.006, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.35), waist=.012, avoid={'front': {'Arm': .1, 'Hand': .1}, 'back': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'button'], crumple=.0002, pucker=.0002, crease=True,
        bands=[hem([('tfL', 'hem'), ('tbL', 'hem')]), hem([('tfR', 'hem'), ('tbR', 'hem')])], hang=leg_hang),
    # the enlisted field tunic: a stand-and-fall collar, two pleated breast pockets, belted
    'field_tunic': dict(over=['breeches'], **tunic(dict(collar=True, st=.034, lf=.05, flare=.012), [('chest', .118, -.205, .125, .145)], 5, .72)),
    # the officer's: four pockets
    'service_tunic': dict(over=['breeches'], **tunic(dict(collar=True, st=.036, lf=.05, flare=.012), [('chest', .118, -.205, .125, .145), ('skirt', .15, -.525, .165, .175)], 5, .5)),
    # full dress: a standing collar, no pockets, the front closed to the throat
    'dress_tunic': dict(over=['dress_trousers'], **tunic(dict(collar='standing', st=.042), [], 8, .3)),
}
for s in WARDROBE.values():
    if 'cut_y' in s: y = s.pop('cut_y'); s['cut_low'] = y
