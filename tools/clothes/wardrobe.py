"""Every garment: which pattern, how it is cut, how its cloth behaves, and its details (pockets, stitches, bands, buttons)."""
import numpy as np
BELT_Y = 1.068
PART = dict(cloth=0, trim=1, lining=2, metal=3)

def hem(piece_edges, depth=.013, thick=.0024, part=0, stitch=True, **k):
    """A turned hem: round the edge and up inside."""
    k_ = max(1, thick / .0024); return dict(edges=piece_edges, profile=[(.0006, .0004 * k_), (-.0016 * k_, -.0002), (-.0022 * k_, -.0022 * k_), (-.0008 * k_, -.0046 * k_), (depth, -.0066 * k_)], part=part, shade=([0, .002, .005, .009, .03], [1, .8, .5, .35, .25]), **k)
def cuff(piece_edges, up=.055, thick=.003, part=0, drop=.0, **k):
    """A band sewn over the end of a sleeve or a leg: outside face, rounded edge, a little inside."""
    t = thick; return dict(edges=piece_edges, profile=[(.018, -.002), (-.004 - drop, -.0015), (-.0055 - drop, .0002), (-.0045 - drop, t), (.004, t + .0012), (up * .5, t + .0014), (up - .004, t + .0008), (up - .001, t * .4), (up + .001, -.0008)], part=part, level=True, shade=([0, .02, .024, .03, 1], [.3, .5, .9, 1, 1]), **k)
def roll(piece_edges, up=.05, **k):
    """A sleeve rolled up: three turns of cloth."""
    return dict(edges=piece_edges, profile=[(.02, -.002), (.0, -.001), (-.004, .003), (-.001, .0075), (.012, .0095), (.024, .0085), (.0275, .0062), (.031, .0082), (.041, .0088), (up - .003, .006), (up, .001), (up + .001, -.001)], part=0, level=True, crumple=.0022, wear=.6, shade=([0, .02, .026, .05, .056, .062, .07, 1], [.25, .4, .95, 1, .5, .55, 1, 1]), **k)

def TUNIC_THICK(G):
    """How far off the body a tunic's cloth lies: canvas at the chest, a light pad on the shoulders."""
    t = np.full(G.n, .0075); u, v = np.abs(G.uv[:, 0]), G.uv[:, 1]; b = np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'body']); s = np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'sleeve']); t[b] += .007 * np.exp(-((v[b] + .035) / .05) ** 2) * np.clip((u[b] - .10) / .08, 0, 1); t[s] += .006 * np.exp(-(v[s] / .05) ** 2); return t

NECK = [('frontL', 'neck'), ('back', 'neckL'), ('back', 'neckR'), ('frontR', 'neck')]
def collar(st=.03, lf=.058, part=2, **k):
    """A shaped collar on the neckline: st, the stand; lf, the leaf turned down over it (0: a standing collar or a neckband)."""
    return dict(edges=NECK, kind='collar', st=st, lf=lf, part=part, crumple=.0002, wear=.4, **k)

ARM_AVOID = {'body': {'Arm': .62, 'Hand': .1}, 'sleeve': {'Leg': .1, 'Hips': .1, 'Spine': .5}}
SHIRT_SEAM = {'arm': (.004,), 'armR': (.004,), 'side': (.004,), 'sideR': (.004,), 'sho': (.004,), 'shoR': (.004,)}
TORSO = [('torso', 1.0, 1.42)]
SHOULDERS = [('yoke', 1.40, 1.62)]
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
    if n < 8: D += [dict(piece='back', at=[(-.26, -.155), (0, -.168), (.26, -.155), (.26, .02), (-.26, .02)], stitch=(.004,), shadow=.5, **{'raise': .0016})] # the field tunic's back: a yoke
    y0, y1 = -.125, -.60 if n < 8 else -.655; cut = dict(cut); C = collar(cut.pop('st'), cut.pop('lf'), flare=.012, point=.12, lean=-.05)
    return dict(calm={'back': (.92 if n < 8 else .55, 1.06), 'frontL': (.55 if n < 8 else .3, 1.10), 'frontR': (.55 if n < 8 else .3, 1.10)}, pattern='shirt', cut=dict(chest=.298, waist=.268, waisty=-.44, hem=-.765, hemw=.29, sh=.226, drop=.047, bic=.192, slen=.652, cuff=.150, open=.004, neck=.074, neckd=.078, scye=-.255, collar=False) | cut, h=.0225, bend=9., mass=.42, thick=TUNIC_THICK, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.45), belt=dict(blouse=.006, off=.018, tuck=False, w=.016),
        hide=[('torso', .95, 1.45)], avoid=ARM_AVOID, part={'collar': 2}, parts=['cloth', 'button', 'collar', 'cuff'], crumple=.0005 * crumple, pucker=.0004, topstitch={}, noseam={'frontL': ('cf',), 'frontR': ('cf',)}, details=D,
        trims=B + buttons('frontL', .001, np.linspace(y0, y1, n), r=.0088, h=.0065, z=.002), sleeve=.57, bands=[C, hem([('frontL', 'hem'), ('back', 'hem'), ('frontR', 'hem')], thick=.0052), cuff([('sleeveL', 'hem')], up=.066, thick=.0014, part=3), cuff([('sleeveR', 'hem')], up=.066, thick=.0014, part=3)],
        hang=lambda b, G: np.where(np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'body']), np.clip((1.02 - b.S['stand'][:, 1]) / .2, 0, 1) ** 1.3 * .5, 0.))

WARDROBE = {
    'work_boots': dict(hard='boot', opts=dict(height=.165), hides=('Foot', 'Toe'), hide=[('leg', 0, .13)]),
    # the hero's: a worn cotton work shirt, sleeves rolled to the elbow, open at the neck, tucked in
    'work_shirt': dict(calm={'back': (.75, 1.10)}, 
        pattern='shirt', cut=dict(collar=False, slen=.375, cuff=.165, open=.115, hem=-.66, chest=.266, hemw=.252), h=.021, bend=1.4, mass=.19, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.45), belt=dict(blouse=.03, off=.005),
        avoid=ARM_AVOID, part={'collar': 2}, parts=['cloth', 'button', 'collar'], crumple=.0008, pucker=.0005, topstitch=SHIRT_SEAM, noseam={'frontL': ('cf',), 'frontR': ('cf',)},
        details=[dict(piece='frontL', at=[(-.016, -.05), (.0165, -.05), (.0165, -.7), (-.016, -.7)], stitch=(.0045,), **{'raise': .0014}), dict(piece='frontR', at=[(-.0165, -.05), (.016, -.05), (.016, -.7), (-.0165, -.7)], stitch=(.0045,), **{'raise': .0014}),
                 dict(piece='frontL', at=pocket(.125, -.215, .105, .125), stitch=(.0035, .0085)), dict(piece='frontR', at=pocket(-.125, -.215, .105, .125), stitch=(.0035, .0085))],
        trims=buttons('frontL', .001, (-.215, -.305, -.395, -.485)), sleeve=.33, bands=[collar(.034, .062, flare=.014), roll([('sleeveL', 'hem', 0)]), roll([('sleeveR', 'hem', 0)])], cut_y=BELT_Y - .035, hang=shirt_hang, hide=TORSO),
    # his canvas trousers: straight, high in the waist, a break over the boot
    'work_trousers': dict(over=['work_boots'],
        pattern='trousers', cut=dict(waist=1.08, yb=.012, len=-1.0, hf=.225, hb=.25, kf=.232, kb=.258), h=.026, bend=2.2, mass=.32, thick=.0065, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.35), waist=.012, avoid={'front': {'Arm': .1, 'Hand': .1}, 'back': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'button'], crumple=.0008, pucker=.0004,
        topstitch={'outU': (.0035,), 'outL': (.0035,), 'in': (.0035,), 'cro': (.0035,), 'cf': (.0035,), 'hem': (.022,)}, bands=[hem([('tfL', 'hem', 0), ('tbL', 'hem', 1)]), hem([('tfR', 'hem', 0), ('tbR', 'hem', 1)])], hang=leg_hang, hide=[('leg', .42, 1.2), ('torso', .8, 1.0)],
        details=[dict(piece='tbL', at=pocket(.155, -.085, .125, .14), stitch=(.0035, .0085)), dict(piece='tbR', at=pocket(-.155, -.085, .125, .14), stitch=(.0035, .0085)), dict(piece='tfL', at=[(.150, .02), (.158, .02), (.232, -.155), (.224, -.158)], stitch=(), **{'raise': .0018}), dict(piece='tfR', at=[(-.150, .02), (-.158, .02), (-.232, -.155), (-.224, -.158)], stitch=(), **{'raise': .0018})],
        worn={'front': [(.12, -.55, .07, .5), (-.12, -.55, .07, .5)], 'back': [(.13, -.24, .09, .4), (-.13, -.24, .09, .4)]}),
    # the prisoner's: a coarse pullover smock and drawstring trousers, cut for a bigger man
    'prison_shoes': dict(hard='boot', opts=dict(height=.088, lace=False, crease=1.7), hides=('Foot', 'Toe')),
    'prison_trousers': dict(over=['prison_shoes'],
        pattern='trousers', cut=dict(waist=1.07, yb=.01, w=.245, hip=.305, rise=-.29, kf=.275, kb=.295, hf=.245, hb=.265, len=-.945, knee=-.55), h=.027, bend=1.8, mass=.3, thick=.0055, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.4), waist=.010, avoid={'front': {'Arm': .1, 'Hand': .1}, 'back': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'button'], crumple=.0013, pucker=.0007,
        topstitch={'hem': (.026,)}, bands=[hem([('tfL', 'hem'), ('tbL', 'hem')]), hem([('tfR', 'hem'), ('tbR', 'hem')])], hang=leg_hang, hide=[('leg', .42, 1.2), ('torso', .8, 1.0)], worn={'front': [(.13, -.55, .08, .9), (-.13, -.55, .08, .9)], 'back': [(.13, -.24, .09, .5), (-.13, -.24, .09, .5)]},
        details=[dict(piece='tfL', at=[(.075, -.49), (.19, -.50), (.186, -.625), (.082, -.618)], stitch=(.005,), **{'raise': .0018})]),
    'prison_smock': dict(over=['prison_trousers'],
        pattern='shirt', cut=dict(chest=.305, hem=-.725, hemw=.305, sh=.245, drop=.058, cap=.115, bic=.235, slen=.515, cuff=.17, open=.15, collar=False, neck=.088, neckd=.095, scye=-.265), h=.024, bend=2., mass=.3, thick=.005, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.45),
        hide=TORSO, avoid=ARM_AVOID, part={}, parts=['cloth', 'button'], crumple=.0014, pucker=.0008, topstitch={'arm': (.005,), 'armR': (.005,), 'cfo': (.006,)}, noseam={'frontL': ('cf',), 'frontR': ('cf',)},
        bands=[hem([('frontL', 'hem'), ('back', 'hem'), ('frontR', 'hem')]), hem([('sleeveL', 'hem')]), hem([('sleeveR', 'hem')]), collar(.016, 0, part=0, lean=-.25)], sleeve=.46,
        details=[dict(piece='sleeveR', at=[(-.15, -.27), (-.05, -.265), (-.055, -.38), (-.155, -.375)], stitch=(.005,), **{'raise': .0018}), dict(piece='frontL', at=[(.09, -.44), (.19, -.445), (.185, -.55), (.088, -.54)], stitch=(.005,), **{'raise': .0018})],
        hang=lambda b, G: np.where(np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'body']), np.clip((1.05 - b.S['stand'][:, 1]) / .16, 0, 1) ** 1.3 * .7, 0.)),
    # ---- the hero's fatigues: a knitted undershirt tucked into full trousers, their ends drawn in over the boot tops ----
    'field_boots': dict(hard='boot', opts=dict(height=.235, crease=.8), hides=('Foot', 'Toe'), hide=[('leg', 0, .205)]),
    'fatigue_trousers': dict(over=['field_boots'], tie=('hem',), tie_up=.075,
        pattern='trousers', cut=dict(waist=1.08, yb=.012, hip=.285, len=-.925, hf=.235, hb=.255, kf=.25, kb=.272), h=.026, bend=2.4, mass=.34, thick=.006, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.38), waist=.012, avoid={'front': {'Arm': .1, 'Hand': .1}, 'back': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'button'], crumple=.0007, pucker=.0004,
        topstitch={'outU': (.0035, .0085), 'outL': (.0035, .0085), 'in': (.0035,), 'cro': (.0035,), 'cf': (.0035,)}, hang=None, hide=[('leg', .24, 1.2), ('torso', .8, 1.0)],
        details=[d for x, s in ((1, 'L'), (-1, 'R')) for d in (
            dict(piece='tb' + s, at=pocket(.155 * x, -.085, .125, .14), stitch=(.0035, .0085)),
            dict(piece='tf' + s, at=[(.150 * x, .02), (.158 * x, .02), (.232 * x, -.155), (.224 * x, -.158)], stitch=(), **{'raise': .0018}),
            dict(piece='tf' + s, at=[(.095 * x, -.345), (.225 * x, -.345), (.225 * x, -.515), (.095 * x, -.515)], stitch=(.0035, .0085), shadow=.7, **{'raise': .0032}), # the thigh pocket
            dict(piece='tf' + s, at=[(.154 * x, -.385), (.166 * x, -.385), (.166 * x, -.512), (.154 * x, -.512)], stitch=(), shadow=.4, **{'raise': .0012}), # its pleat
            dict(piece='tf' + s, at=[(.091 * x, -.335), (.229 * x, -.335), (.229 * x, -.392), (.160 * x, -.400), (.091 * x, -.392)], stitch=(.0035,), shadow=.7, **{'raise': .0036}), # and its flap
            dict(piece='tf' + s, at=[(.075 * x, -.545), (.195 * x, -.545), (.190 * x, -.690), (.080 * x, -.690)], stitch=(.0035, .0085), **{'raise': .0018}))], # a second layer at the knee
        trims=[b for x, s in ((1, 'L'), (-1, 'R')) for b in buttons('tf' + s, .160 * x, (-.386,), r=.0075, h=.005)],
        worn={'front': [(.13, -.62, .06, .25), (-.13, -.62, .06, .25)], 'back': [(.13, -.24, .09, .4), (-.13, -.24, .09, .4)]}),
    'fatigue_tee': dict(calm={'back': (.75, 1.10), 'frontL': (.5, 1.12), 'frontR': (.5, 1.12)}, over=['fatigue_trousers'],
        pattern='shirt', cut=dict(collar=False, slen=.225, cuff=.178, bic=.192, open=.004, hem=-.66, chest=.258, hemw=.250, sh=.214, neck=.084, neckd=.098), h=.021, bend=.9, mass=.2, thick=.0035, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.45), belt=dict(blouse=.022, off=.005),
        avoid=ARM_AVOID, part={}, parts=['cloth', 'button', 'collar'], crumple=.0005, pucker=.0003, topstitch={'sho': (.004,), 'shoR': (.004,)}, noseam={'frontL': ('cf', 'cfo'), 'frontR': ('cf', 'cfo')},
        details=[], sleeve=.2, bands=[collar(.019, 0, lean=-.30, closed=True), hem([('sleeveL', 'hem')], depth=.022), hem([('sleeveR', 'hem')], depth=.022)], cut_y=BELT_Y - .035, hang=shirt_hang, hide=[('torso', 1.0, 1.44)] + SHOULDERS),
    'work_belt': dict(hard='belt', on=['work_trousers', 'work_shirt'], cover=False),
    'fatigue_belt': dict(hard='belt', on=['fatigue_trousers', 'fatigue_tee'], cover=False),

    # ---- the military ----
    'service_shoes': dict(hard='boot', opts=dict(height=.092, dress=True, crease=.5), hides=('Foot', 'Toe')),
    'service_boots': dict(hard='boot', opts=dict(height=.165, crease=.8), hides=('Foot', 'Toe'), hide=[('leg', 0, .13)]),
    'riding_boots': dict(hard='boot', opts=dict(height=.43, dress=True, lace=False, crease=.7), hides=('Foot', 'Toe'), hide=[('leg', 0, .39)]),
    'socks': dict(hard='sock', hide=[('leg', .085, .24)]),
    'puttees': dict(hard='puttee', opts=dict(lo=.115, hi=.46), hide=[('leg', .12, .44)]),
    'breeches': dict(
        pattern='breeches', tie=('hem',), h=.026, bend=3., mass=.36, thick=.0045, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.4), waist=.012, avoid={'front': {'Arm': .1, 'Hand': .1}, 'back': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'button'], crumple=.0004, pucker=.0003, cut_leg=.425, hide=[('leg', .42, 1.2), ('torso', .8, 1.0)],
        topstitch={'outU': (.004,), 'outL': (.004,), 'cf': (.004,)}, hang=None, worn={'front': [(.13, -.5, .07, .35), (-.13, -.5, .07, .35)], 'back': [(.13, -.24, .09, .3), (-.13, -.24, .09, .3)]}),
    'dress_trousers': dict(over=['service_shoes'],
        pattern='trousers', cut=dict(waist=1.08, yb=.012, len=-1.03, kf=.215, kb=.235, hf=.20, hb=.22), h=.027, bend=4., mass=.36, thick=.006, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.35), waist=.012, avoid={'front': {'Arm': .1, 'Hand': .1}, 'back': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'button'], crumple=.0002, pucker=.0002, crease=True,
        bands=[hem([('tfL', 'hem'), ('tbL', 'hem')]), hem([('tfR', 'hem'), ('tbR', 'hem')])], hang=leg_hang, hide=[('leg', .42, 1.2), ('torso', .8, 1.0)]),
    # the enlisted field tunic: a stand-and-fall collar, two pleated breast pockets, belted
    'field_tunic': dict(over=['breeches'], **tunic(dict(st=.036, lf=.048), [('chest', .118, -.205, .125, .145)], 5, .72)),
    # the officer's: four pockets
    'service_tunic': dict(over=['breeches'], **tunic(dict(st=.038, lf=.050), [('chest', .118, -.205, .125, .145), ('skirt', .15, -.525, .165, .175)], 5, .5)),
    # full dress: a standing collar, no pockets, the front closed to the throat
    'dress_tunic': dict(over=['dress_trousers'], **(tunic(dict(st=.044, lf=0, waist=.262, hemw=.282), [], 8, .3) | dict(belt=dict(blouse=0, off=.022, tuck=False, w=.0005)))),
    'boards': dict(hard='boards', on=['field_tunic'], cover=False),
    'field_belt': dict(hard='sam_browne', on=['field_tunic'], opts=dict(cross=False, holster=False, pouches=True, plate=True), cover=False),
    'officer_belt': dict(hard='sam_browne', on=['field_tunic'], opts=dict(cross=True, holster=True), cover=False),
    'apron_tie': dict(hard='belt', on=['dress_trousers', 'dress_shirt', 'apron'], opts=dict(y=1.066, width=.030, off=.003, tail=False, plain=True), cover=False),
    'dress_sash': dict(hard='belt', on=['day_dress'], opts=dict(y=1.075, width=.042, off=-.001, tail=False, plain=True), cover=False),
    'fascia': dict(hard='belt', on=['cassock'], opts=dict(y=1.075, width=.085, off=.002, tail=False, plain=True), cover=False),
    'clasp': dict(hard='clasp', on=['cape'], cover=False),
    'bow_tie': dict(hard='necktie', on=['dress_shirt'], opts=dict(kind='bow', y=1.538), cover=False),
    'necktie': dict(hard='necktie', on=['dress_shirt'], opts=dict(kind='tie', y=1.530, len=.40), cover=False),
    'kerchief': dict(hard='necktie', on=['chef_jacket'], opts=dict(kind='scarf', y=1.545), cover=False),
    'armband': dict(hard='armband', on=['field_tunic'], cover=False),
    'sash': dict(hard='sash', on=['dress_tunic'], cover=False),
    'peaked_cap': dict(hard='peaked_cap', cap=True), 'field_cap': dict(hard='field_cap', cap=True), 'toque': dict(hard='toque', cap=True),

    # ---- kitchen and dining room, and other shirts ----
    'dress_shirt': dict(snug=(.0355, .062), calm={'back': (.75, 1.10), 'frontL': (.4, 1.15), 'frontR': (.4, 1.15)}, 
        pattern='shirt', cut=dict(collar=False, slen=0.640, cuff=.128, open=.004, hem=-.66, chest=.266, hemw=.252), h=.0225, bend=1.8, mass=.17, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.45), belt=dict(blouse=.022, off=.005), hide=TORSO + SHOULDERS, avoid=ARM_AVOID, part={'collar': 2}, parts=['cloth', 'button', 'collar', 'cuff'], crumple=.0004, pucker=.0003,
        topstitch={'arm': (.004,), 'armR': (.004,), }, noseam={'frontL': ('cf',), 'frontR': ('cf',)}, details=[dict(piece='frontL', at=[(-.015, -.05), (.0155, -.05), (.0155, -.7), (-.015, -.7)], stitch=(.0045,), **{'raise': .0012}), dict(piece='frontR', at=[(-.0155, -.05), (.015, -.05), (.015, -.7), (-.0155, -.7)], stitch=(.0045,), **{'raise': .0012})],
        trims=buttons('frontL', .001, (-.105, -.195, -.285, -.375, -.465), r=.005, h=.0022), sleeve=.55, bands=[collar(.034, .052, flare=-.012, point=.10), cuff([('sleeveL', 'hem')], up=.062, thick=.0022, part=3), cuff([('sleeveR', 'hem')], up=.062, thick=.0022, part=3)], cut_y=BELT_Y - .035),
    'waistcoat': dict(calm={'back': (.7, 1.0)}, armless=True, lift=(.003, .008, .015), over=['dress_shirt', 'dress_trousers'],
        pattern='shirt', cut=dict(sleeves=False, collar=False, vee=True, neckd=.30, open=.004, neck=.085, sh=.172, drop=.036, scye=-.228, chest=.284, waist=.254, waisty=-.44, hem=-.615, hemw=.276), h=.023, bend=5., mass=.32, thick=.007, keys=['arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.5), hide=[], avoid=ARM_AVOID, part={}, parts=['cloth', 'button'], crumple=.0003, pucker=.0003, topstitch={'neck': (.005,), 'arm': (.005,), 'hem': (.005,)}, noseam={'frontL': ('cf',), 'frontR': ('cf',)},
        details=[dict(piece='frontL', at=[(-.012, -.28), (.02, -.28), (.02, -.6), (-.012, -.6)], stitch=(.005,), **{'raise': .0014}), dict(piece='frontR', at=[(-.02, -.28), (.012, -.28), (.012, -.6), (-.02, -.6)], stitch=(.005,), **{'raise': .0014})] + [dict(piece=p, at=[(s * a, y) for a, y in ((.075, -.40), (.175, -.385), (.175, -.408), (.075, -.423))], stitch=(.003,), **{'raise': .0016}) for p, s in (('frontL', 1), ('frontR', -1))],
        trims=buttons('frontL', .003, (-.325, -.385, -.445, -.505), r=.0068, h=.003), bands=[hem([('frontL', 'hem'), ('back', 'hem'), ('frontR', 'hem')]), hem([('frontL', 'arm'), ('back', 'arm')]), hem([('frontR', 'arm'), ('back', 'armR')])]),
    'chef_jacket': dict(snug=(.039, .075), calm={'back': (.8, 1.0), 'frontL': (.5, 1.05), 'frontR': (.5, 1.05)}, over=['dress_trousers'],
        pattern='shirt', cut=dict(collar=False, chest=.292, sh=.232, hem=-.755, hemw=.30, slen=0.625, cuff=.148, open=.004, bic=.21, waist=.285, waisty=-.44), h=.023, bend=3., mass=.26, thick=.006, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.45), hide=TORSO + SHOULDERS, avoid=ARM_AVOID, part={'collar': 2}, parts=['cloth', 'button', 'collar', 'cuff'], crumple=.0005, pucker=.0004,
        topstitch={'arm': (.005,), 'armR': (.005,), }, noseam={'frontL': ('cf',), 'frontR': ('cf',)}, details=[dict(piece='frontR', at=[(-.105, -.06), (.02, -.06), (.02, -.8), (-.085, -.8)], stitch=(.005,), **{'raise': .0018}), dict(piece='frontL', at=[(-.02, -.06), (.03, -.06), (.03, -.8), (-.02, -.8)], stitch=(), **{'raise': .0018})],
        trims=[t for p, x in (('frontL', .062), ('frontR', -.062)) for t in buttons(p, x, (-.15, -.255, -.36, -.465), r=.0085, h=.004)], sleeve=.54, bands=[collar(.040, 0), hem([('frontL', 'hem'), ('back', 'hem'), ('frontR', 'hem')]), cuff([('sleeveL', 'hem')], up=.075, thick=.0032, part=3), cuff([('sleeveR', 'hem')], up=.075, thick=.0032, part=3)],
        hang=lambda b, G: np.where(np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'body']), np.clip((1.05 - b.S['stand'][:, 1]) / .2, 0, 1) ** 1.3 * .6, 0.)),
    'apron': dict(calm={'apron': (.9, .2)}, range=.6, skirt_legs=.6, skirt=0.92, armless=True, lift=(.010, .016, .022), over=['dress_trousers', 'dress_shirt'], pattern='apron', cut=dict(w=.30, hem=.34), h=.022, bend=14., mass=.22, thick=.006, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.12), waist=.016, avoid={'body': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'tie'], crumple=.0002, pucker=.0002, cover=False, topstitch={'hem': (.02,), 'left': (.01,), 'right': (.01,)}, bands=[hem([('apron', 'left')], thick=.003), hem([('apron', 'right')], thick=.003), hem([('apron', 'hem')], thick=.003)], hang=lambda b, G: np.clip((.95 - b.S['stand'][:, 1]) / .5, 0, 1) ** 1.2),
    'chef_apron': dict(skirt=0.92, armless=True, lift=(.010, .016, .022), over=['dress_trousers', 'chef_jacket'], pattern='apron', cut=dict(w=.36, len=-.66, hem=.385), h=.034, bend=14., mass=.22, thick=.006, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.12), waist=.030, avoid={'body': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'tie'], crumple=.0002, pucker=.0002, cover=False, topstitch={'hem': (.02,), 'left': (.01,), 'right': (.01,)}, bands=[], hang=lambda b, G: np.clip((.95 - b.S['stand'][:, 1]) / .5, 0, 1) ** 1.2),
    # ---- the town ----
    'suit_jacket': dict(over=['dress_trousers', 'dress_shirt'],
        pattern='shirt', cut=dict(collar=False, vee=True, chest=.308, waist=.278, waisty=-.44, hem=-.775, hemw=.300, sh=.232, drop=.044, bic=.205, slen=.640, cuff=.150, open=.004, neck=.088, neckd=.37, scye=-.262), h=.0262, bend=11., mass=.44, thick=.0085, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.4), hide=[('torso', .95, 1.36)], avoid=ARM_AVOID, part={'collar': 2}, parts=['cloth', 'button', 'collar'], crumple=.0002, pucker=.0002, noseam={'frontL': ('cf',), 'frontR': ('cf',)}, lift=(.001, .004, .007),
        details=[dict(piece='frontL', at=[(-.014, -.36), (.014, -.36), (.014, -.80), (-.014, -.80)], stitch=(), shadow=.5, **{'raise': .0022})] + [dict(piece=p, at=[(s * .085, -.545), (s * .225, -.535), (s * .225, -.585), (s * .085, -.595)], stitch=(.003,), shadow=.7, **{'raise': .0032}) for s, p in ((1, 'frontL'), (-1, 'frontR'))] + [dict(piece='frontL', at=[(.085, -.225), (.175, -.212), (.175, -.236), (.085, -.249)], stitch=(.002,), shadow=.5, **{'raise': .0022}), dict(piece='back', at=[(-.0012, -.02), (.0012, -.02), (.0012, -.80), (-.0012, -.80)], stitch=(), shadow=.5, **{'raise': .0008})],
        trims=buttons('frontL', .002, [-.42, -.52], r=.0098, h=.0045, z=.002), sleeve=.57, bands=[collar(.026, .066, flare=.004, point=.05, lean=-.02), hem([('frontL', 'hem'), ('back', 'hem'), ('frontR', 'hem')], thick=.0045), hem([('sleeveL', 'hem')], thick=.004), hem([('sleeveR', 'hem')], thick=.004)],
        hang=lambda b, G: np.where(np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'body']), np.clip((1.02 - b.S['stand'][:, 1]) / .2, 0, 1) ** 1.3 * .5, 0.)),
    'day_dress': dict(far_sleeve=.65, cover_reach=.05, calm={'back': (.7, .55), 'frontL': (.45, .55), 'frontR': (.45, .55)}, robe=3, range=.6, skirt=.88, skirt_legs=.32, armless=True,
        pattern='shirt', cut=dict(collar=False, chest=.272, waist=.262, waisty=-.52, hem=-1.24, hemw=.50, sh=.205, drop=.045, bic=.185, slen=.30, cuff=.165, open=.12, neck=.092, neckd=.075, scye=-.24), h=.030, bend=3., mass=.18, thick=.0045, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'knee', 'hip'], sim=dict(kb=3e-3, mu=.35), belt=dict(blouse=.012, off=.008, tuck=False, w=.02), hide=[('torso', .8, 1.44), ('leg', .74, 1.2)], avoid=ARM_AVOID, part={'collar': 2}, parts=['cloth', 'button', 'collar', 'cuff'], crumple=.0004, pucker=.0003,
        noseam={'frontL': ('cf',), 'frontR': ('cf',)}, trims=buttons('frontL', .001, [-.21, -.27, -.33, -.39], r=.006, h=.003), sleeve=.24, bands=[collar(.006, .062, flare=.0, point=.0, lean=-.02), hem([('frontL', 'hem'), ('back', 'hem'), ('frontR', 'hem')]), cuff([('sleeveL', 'hem')], up=.028, thick=.0012, part=3), cuff([('sleeveR', 'hem')], up=.028, thick=.0012, part=3)],
        hang=lambda b, G: np.where(np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'body']), np.clip((.95 - b.S['stand'][:, 1]) / .6, 0, 1) ** 1.2, 0.)),
    'poncho': dict(calm={'front': (.6, .70), 'back': (.7, .70)}, range=.6, skirt=1.36, skirt_legs=0, lift=(.008, .012, .016), over=['work_shirt'], pattern='poncho', h=.036, bend=12., mass=.42, thick=.010, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out'], sim=dict(kb=3e-3, mu=.5), avoid={'body': {'Leg': .1, 'Foot': .1, 'ForeArm': .1, 'Hand': .1}}, part={}, parts=['cloth'], crumple=.0004, pucker=.0002, cover=False, bands=[hem([('front', 'hem')], thick=.005), hem([('back', 'hem')], thick=.005), hem([('front', 'endL')], thick=.005), hem([('front', 'endR')], thick=.005), hem([('back', 'endL')], thick=.005), hem([('back', 'endR')], thick=.005)], hang=lambda b, G: np.clip((1.35 - b.S['stand'][:, 1]) / .5, 0, 1) ** 1.2),
    # ---- robes and capes ----
    'cassock': dict(far_sleeve=.5, calm={'back': (.85, 1.06), 'frontL': (.6, 1.08), 'frontR': (.6, 1.08)}, lift=(.002, .005, .008), armless=True, robe=3, range=.6, skirt_legs=.6, skirt=0.9, over=['service_shoes'],
        pattern='shirt', cut=dict(collar=False, chest=.285, waist=.262, waisty=-.44, hem=-1.47, hemw=.46, sh=.226, bic=.20, slen=0.655, cuff=.14, open=.004), h=.037, bend=4., mass=.34, thick=.0065, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'knee', 'hip'], sim=dict(kb=3e-3, mu=.4), belt=dict(blouse=.004, off=.010, tuck=False, w=.03), hide=[('torso', .8, 1.50), ('yoke', 1.3, 1.62), ('leg', .22, 1.2)], avoid=ARM_AVOID, part={'collar': 2}, parts=['cloth', 'button', 'collar', 'cuff'], crumple=.0003, pucker=.0003,
        noseam={'frontL': ('cf',), 'frontR': ('cf',)}, details=[dict(piece='frontL', at=[(-.012, -.06), (.014, -.06), (.014, -1.5), (-.012, -1.5)], stitch=(), **{'raise': .0014}), dict(piece='frontR', at=[(-.014, -.06), (.012, -.06), (.012, -1.5), (-.014, -1.5)], stitch=(), **{'raise': .0014})],
        trims=buttons('frontL', .001, np.linspace(-.11, -1.30, 24), r=.0055, h=.0042), sleeve=.57, bands=[collar(.038, 0), hem([('frontL', 'hem'), ('back', 'hem'), ('frontR', 'hem')]), cuff([('sleeveL', 'hem')], up=.06, thick=.0012, part=3), cuff([('sleeveR', 'hem')], up=.06, thick=.0012, part=3)], hang=lambda b, G: np.where(np.isin(G.pid, [i for i, p in enumerate(G.pieces) if p.part == 'body']), np.clip((.95 - b.S['stand'][:, 1]) / .75, 0, 1) ** 1.2, 0.)),
    'cape': dict(range=.6, lift=(.004, .008, .012), skirt=1.42, skirt_legs=0, over=['dress_tunic', 'boards', 'sash'], pattern='cape', h=.048, bend=5., mass=.36, thick=.012, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out'], sim=dict(kb=3e-3, mu=.45), neckhold=.02, avoid={'cape': {'Leg': .1, 'Foot': .1, 'ForeArm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'button', 'collar'], crumple=.0002, cover=False, bands=[hem([('cape', 'hem')], thick=.003), hem([('cape', 'frontL')], thick=.003), hem([('cape', 'frontR')], thick=.003)], hang=lambda b, G: np.clip((1.45 - b.S['stand'][:, 1]) / .9, 0, 1) ** 1.2),
}
WARDROBE['jacket_shirt'] = {k: v for k, v in WARDROBE['dress_shirt'].items() if k not in ('hides', 'sleeve')} | dict(drape_as='dress_shirt', cut_arms=True, cover=False, hide=[], bands=WARDROBE['dress_shirt']['bands'][:1]) # its front, in a jacket's opening
WARDROBE['vest_shirt'] = WARDROBE['dress_shirt'] | dict(drape_as='dress_shirt', cut_band=(.98, 1.27)) # the same shirt under a waistcoat
for s in WARDROBE.values():
    if 'cut_y' in s: y = s.pop('cut_y'); s['cut_low'] = y
