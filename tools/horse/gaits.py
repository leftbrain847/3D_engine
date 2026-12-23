"""The horse's clips: stand, walk (four beats), trot (diagonal pairs) and canter, solved so each planted hoof stays on its spot
of ground. Works in the body frame (y forward, z up), side view a leg at a time: a hoof path, then the joints that reach it.
clips(B) -> { name: { fps, frames: [ { bone: (rotation 3x3 in body axes, offset) } ], speed, stride } }"""
import numpy as np
from sculpt import J

FPS = 60  # the timeline's rate (keys must land on whole frames); RATE is how often each clip is keyed: a canter's toe-off lasts under one frame at 30
RATE = dict(stand=15, walk=60, trot=60, canter=60)
#        cycle s, stride m, share of the cycle on the ground, hoof lift m, when each hoof lands (LH, LF, RH, RF), bob m, pitch deg
GAITS = {'walk': dict(T=1.1, S=1.76, duty=.62, lift=(.075, .055), land=dict(HL=0, FL=.25, HR=.5, FR=.75), bob=.012, nod=5.0, sway=.022, roll=2.2, yaw=2.6),
         'trot': dict(T=.70, S=2.45, duty=.40, lift=(.15, .12), land=dict(HL=.5, FL=0, HR=0, FR=.5), bob=.034, nod=1.2, sway=.008, roll=1.0, yaw=1.6),
         'canter': dict(T=.60, S=3.15, duty=.34, lift=(.17, .14), land=dict(HR=0, HL=.24, FR=.28, FL=.50), bob=.05, nod=7.0, sway=.006, roll=1.0, yaw=1.0, pitch=5.5)}


def rot(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])  # about x: + turns forward (+y) up toward +z
def roty(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rotz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def ang(v): return np.arctan2(v[1], v[0])   # of (y, z)
def P(n): return np.array(J[n][1:], float)
def ease(t): t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)
def keys(t, K):
    """A smooth curve through (time, value) keys over 0..1."""
    from scipy.interpolate import PchipInterpolator
    K = np.array(K, float); return PchipInterpolator(K[:, 0], K[:, 1])(t)


def hoof_path(ph, g, lift):
    """ph 0..1 from landing. -> (offset fore/aft from the standing spot, height, hoof pitch: + toe up) of the hoof's sole centre."""
    D, S = g['duty'], g['S'] * g['duty']; a, b = S * .5, -S * .5
    if ph < D: t = ph / D; return a + (b - a) * t, 0., -np.radians(38) * ease((t - .86) / .14)
    t = (ph - D) / (1 - D); w = ease(t) * .35 + .65 * (.5 - .5 * np.cos(np.pi * t)); return b + (a - b) * w, lift * keys(t, [(0, 0), (.22, .82), (.42, 1), (.75, .42), (1, 0)]), np.radians(keys(t, [(0, -38), (.2, -78), (.5, -48), (.82, 12), (.94, 6), (1, 0)]))


def two_bone(a, c, l1, l2, bend):
    """Middle joint between a and c; bend +1 puts it forward, -1 behind."""
    d = c - a; L = min(np.hypot(*d), (l1 + l2) * .9995); h = (l1 * l1 - l2 * l2 + L * L) / (2 * L); k = np.sqrt(max(0, l1 * l1 - h * h)); u = d / np.hypot(*d); n = np.array([-u[1], u[0]]); n = n if n[0] * bend > 0 else -n; return a + u * h + n * k


R0 = {}


def fore(ph, g, top, swing_scale=1.):
    """A foreleg. top: the shoulder blade's offset (y, z) from standing. -> bone angles (absolute, side view) relative to standing."""
    dy, h, pitch = hoof_path(ph, g, g['lift'][0]); D = g['duty']; sc, sh, el, kn, fe, cor, toe = (P(n) for n in ('scapula', 'shoulder', 'elbow', 'knee', 'f_fetlock', 'f_coronet', 'f_toe')); sc = sc + top
    amp = g['S'] * g['duty'] / 1.1; s = keys(ph, [(0, 1), (D, -1), (D + (1 - D) * .55, .35), (.97, 1.04), (1, 1)]); ts, th = np.radians(-9.5 * s * amp), np.radians(15 * s * amp + 4)  # the blade swings, the arm opens as the leg goes forward
    heel = cor - np.array([0, 0]); rp = rot(pitch)[1:, 1:]; pivot = np.array([toe[0], 0]) if pitch < 0 else np.array([toe[0] - .11, 0])
    c2 = pivot + rp @ (cor - pivot) + np.array([dy, h]); load = np.radians(keys(ph, [(0, 4), (D * .45, -15), (D * .9, 6), (D + .06, 30), (D + (1 - D) * .45, 52), (D + (1 - D) * .85, 6), (1, 4)])); past = rot(load + pitch * .35)[1:, 1:] @ (fe - cor); f2 = c2 + past
    S2 = sc + rot(ts)[1:, 1:] @ (sh - sc + top); l1, l2 = np.hypot(*(kn - el)), np.hypot(*(fe - kn)); want = np.hypot(*(kn - el)) + np.hypot(*(fe - kn))
    # on the ground the knee is locked: open or close the arm until the straight leg just reaches; in the air let it fold
    def elbow(a): return S2 + rot(a)[1:, 1:] @ (el - sh)
    A = np.linspace(th - .7, th + .7, 141); gap = np.array([np.hypot(*(elbow(a) - f2)) for a in A]); ok = np.abs(gap - want * .9985) + .02 * np.abs(A - th); lock = A[ok.argmin()]
    m = 1 - ease((ph - D * .93) / (D * .12)) if ph < D * 1.05 else ease((ph - .93) / .07); a = th + (lock - th) * m; e2 = elbow(a); k2 = two_bone(e2, f2, l1, l2, 1)
    return dict(scapula=ts, humerus=a, radius=ang(k2 - e2) - ang(kn - el), fcannon=ang(f2 - k2) - ang(fe - kn), fpastern=ang(c2 - f2) - ang(cor - fe), fhoof=pitch), dict(shoulder=S2, elbow=e2, knee=k2, fetlock=f2, coronet=c2)


def hind(ph, g, top, tilt=0.):
    """A hind leg: stifle and hock open and close together, as the horse's own tendons make them."""
    dy, h, pitch = hoof_path(ph, g, g['lift'][1]); D = g['duty']; hp, st, hk, fe, cor, toe = (P(n) for n in ('hip', 'stifle', 'hock', 'h_fetlock', 'h_coronet', 'h_toe')); hp2 = hp + top
    rp = rot(pitch)[1:, 1:]; pivot = np.array([toe[0], 0]) if pitch < 0 else np.array([toe[0] - .11, 0]); c2 = pivot + rp @ (cor - pivot) + np.array([dy, h])
    load = np.radians(keys(ph, [(0, 4), (D * .45, -13), (D * .9, 6), (D + .06, 26), (D + (1 - D) * .45, 44), (D + (1 - D) * .85, 4), (1, 4)])); f2 = c2 + rot(load + pitch * .35)[1:, 1:] @ (fe - cor)
    a, b, c = st - hp, hk - st, fe - hk
    def chain(q): return rot(q * .9)[1:, 1:] @ a + b * 0 + rot(-q)[1:, 1:] @ b + rot(q * .85)[1:, 1:] @ c  # q > 0: stifle up and forward, hock folds
    Q = np.linspace(-.35, 1.1, 291); r = np.array([np.hypot(*chain(q)) for q in Q]); q = Q[np.abs(r - np.hypot(*(f2 - hp2))).argmin()]
    aim = ang(f2 - hp2) - ang(chain(q)); s2 = hp2 + rot(aim + q * .9)[1:, 1:] @ a; k2 = s2 + rot(aim - q)[1:, 1:] @ b; f3 = k2 + rot(aim + q * .85)[1:, 1:] @ c
    return dict(femur=aim + q * .9, tibia=aim - q, hcannon=ang(f2 - k2) - ang(fe - hk), hpastern=ang(c2 - f2) - ang(cor - fe), hhoof=pitch), dict(hip=hp2, stifle=s2, hock=k2, fetlock=f2, coronet=c2, miss=np.hypot(*(f3 - f2)))


def pose_gait(name, u):
    """The whole horse at u (0..1) of a gait -> absolute rotations by bone (body axes) and the pelvis and chest offsets."""
    g = GAITS[name]; w = 2 * np.pi; out = {}; land = g['land']; two = 2 if name != 'canter' else 1
    zc = -g['bob'] * np.cos(w * two * (u - land['FL']) - w * g['duty'] * two * .5 * (1 if name != 'walk' else .8)); zp = -g['bob'] * np.cos(w * two * (u - land['HL']) - w * g['duty'] * two * .5); base = -.022 if name != 'walk' else -.012
    if name == 'canter': ph = w * (u - .30); zc, zp = g['bob'] * np.cos(ph + .9), g['bob'] * np.cos(ph - .9)
    zc += base; zp += base; pitch = np.arctan2(zc - zp, J['chest'][1] - J['pelvis'][1]); roll = np.radians(g['roll']) * np.sin(w * (u - land['HL']) - w * .30); yaw = np.radians(g['yaw']) * np.cos(w * (u - land['HL'])); sway = g['sway'] * np.sin(w * (u - land['HL']) - .4)
    spine = rot(pitch); out['pelvis'] = rotz(yaw) @ roty(roll) @ spine; out['loin'] = rotz(yaw * .4) @ roty(roll * .7) @ spine; out['back'] = roty(roll * .3) @ spine; out['chest'] = rotz(-yaw * .35) @ roty(-roll * .3) @ spine
    nod = np.radians(g['nod']); c = np.cos(w * two * (u - land['FL']) - w * .18 * two) if name != 'canter' else np.cos(w * (u - .55)); n = -nod * c - np.radians(4 if name == 'walk' else 0) + (np.radians(3) if name == 'trot' else 0)
    for i, k in enumerate(('neck1', 'neck2', 'neck3', 'neck4')): out[k] = rotz(-yaw * .2) @ rot(n * (.55 + .2 * i))
    out['head'] = rot(n * .55 - pitch * .3); out['jaw'] = out['head']; out['ear_L'] = out['ear_R'] = out['head']
    for i in range(5): t = w * two * (u - .08 * i); out[f'tail{i + 1}'] = out['pelvis'] @ rotz(np.radians((5 if name == 'walk' else 3) * (i + 1) * .5) * np.sin(w * (u - .07 * i))) @ rot(np.radians({'walk': 0, 'trot': -10, 'canter': -20}[name] * min(1, .5 + i * .25) + (2 if name == 'walk' else 5) * np.sin(t)))
    marks = {}
    for s in 'LR':
        R, m = fore((u - land['F' + s]) % 1, g, np.array([0, zc])); marks['F' + s] = m
        for k, a in R.items(): out[f'{k}_{s}'] = rot(a)
        R, m = hind((u - land['H' + s]) % 1, g, np.array([0, zp + .10 * np.sin(-pitch)])); marks['H' + s] = m
        for k, a in R.items(): out[f'{k}_{s}'] = rot(a)
    return out, np.array([sway, 0, (zc + zp) / 2]), marks, (zc, zp)


def pose_stand(u):
    """An eight second loop: weight on three legs with one hind resting, slow breath, a look round, a tail switch."""
    w = 2 * np.pi; out = {}; br = np.sin(w * 2 * u); look = keys(u, [(0, 0), (.2, 0), (.34, 1), (.52, 1), (.66, -.3), (.8, 0), (1, 0)]); low = keys(u, [(0, 0), (.15, .2), (.4, 1), (.6, .8), (.85, .1), (1, 0)]); I = np.eye(3)
    for k in ('pelvis', 'loin'): out[k] = roty(np.radians(1.6)) @ rot(0)
    out['back'] = rot(np.radians(.25) * br); out['chest'] = rot(np.radians(.35) * br)
    for i, k in enumerate(('neck1', 'neck2', 'neck3', 'neck4')): out[k] = rotz(np.radians(4.5) * look * (i + 1)) @ rot(np.radians(-6 - 5 * low + .6 * br) * (.7 + .15 * i))
    out['head'] = rotz(np.radians(24) * look) @ rot(np.radians(-9 - 5 * low)); out['jaw'] = out['head']
    ear = lambda t0: np.exp(-((u - t0) / .018) ** 2); out['ear_L'] = out['head'] @ rotz(np.radians(35) * (ear(.12) + ear(.71)) + np.radians(14) * look); out['ear_R'] = out['head'] @ rotz(np.radians(-35) * (ear(.44) + ear(.90)) + np.radians(14) * look)
    sw = keys(u, [(0, 0), (.22, 0), (.27, 1), (.33, -1), (.39, .5), (.45, 0), (.7, 0), (.75, -1), (.81, .8), (.87, -.2), (.92, 0), (1, 0)])
    for i in range(5): out[f'tail{i + 1}'] = out['pelvis'] @ rotz(np.radians(7.5 * (i + 1)) * keys((u - .012 * i) % 1, [(0, 0), (.22, 0), (.27, 1), (.33, -1), (.39, .5), (.45, 0), (.7, 0), (.75, -1), (.81, .8), (.87, -.2), (.92, 0), (1, 0)]))
    marks = {}
    for s in 'LR':
        for k in ('scapula', 'humerus', 'radius', 'fcannon', 'fpastern', 'fhoof'): out[f'{k}_{s}'] = I
        for k in ('femur', 'tibia', 'hcannon', 'hpastern', 'hhoof'): out[f'{k}_{s}'] = I
    # the resting hind: toe on the ground, hock let down
    g = dict(duty=.5, S=0, lift=(0, 0)); hp, st, hk, fe, cor, toe = (P(n) for n in ('hip', 'stifle', 'hock', 'h_fetlock', 'h_coronet', 'h_toe')); pv = np.array([toe[0], 0]); pt = np.radians(-34); c2 = pv + rot(pt)[1:, 1:] @ (cor - pv) + np.array([.07, 0]); f2 = c2 + rot(np.radians(4))[1:, 1:] @ (fe - cor); a, b, c = st - hp, hk - st, fe - hk
    chain = lambda q: rot(q * .9)[1:, 1:] @ a + rot(-q)[1:, 1:] @ b + rot(q * .85)[1:, 1:] @ c; Q = np.linspace(-.35, 1.1, 291); q = Q[np.abs(np.array([np.hypot(*chain(x)) for x in Q]) - np.hypot(*(f2 - hp + np.array([0, .012])))).argmin()]; aim = ang(f2 - hp + np.array([0, .012])) - ang(chain(q))
    out['femur_R'], out['tibia_R'], out['hcannon_R'], out['hpastern_R'], out['hhoof_R'] = rot(aim + q * .9), rot(aim - q), rot(aim + q * .85), rot(np.radians(4)), rot(pt)
    return out, np.zeros(3), marks, (0, 0)


def clips():
    C = {'stand': dict(T=8.0, speed=0, stride=0, f=pose_stand)}
    for k, g in GAITS.items(): C[k] = dict(T=g['T'], speed=g['S'] / g['T'], stride=g['S'], f=(lambda u, k=k: pose_gait(k, u)))
    return C


if __name__ == '__main__':  # a stick figure strip, and how far planted hooves slide
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, sys
    fig, ax = plt.subplots(3, 8, figsize=(24, 9))
    for r, k in enumerate(GAITS):
        for i in range(8):
            _, off, M, (zc, zp) = pose_gait(k, i / 8); x = ax[r, i]
            for n, m in M.items(): L = [m[q] for q in (('shoulder', 'elbow', 'knee', 'fetlock', 'coronet') if n[0] == 'F' else ('hip', 'stifle', 'hock', 'fetlock', 'coronet'))]; L = [P('scapula') + [0, zc]] + L if n[0] == 'F' else L; x.plot([p[0] for p in L], [p[1] for p in L], '-o', ms=3, c={'FL': 'C0', 'FR': 'C9', 'HL': 'C3', 'HR': 'C1'}[n])
            x.set_xlim(-1.6, 1.4); x.set_ylim(-.05, 1.7); x.set_aspect('equal'); x.set_title(f'{k} {i / 8:.2f}')
        g = GAITS[k]; miss = max(m['miss'] for i in range(60) for n, m in pose_gait(k, i / 60)[2].items() if n[0] == 'H'); print(k, f'{g["S"] / g["T"]:.2f} m/s, hind chain misses by {miss * 1000:.0f} mm')
    plt.tight_layout(); plt.savefig(sys.argv[1], dpi=55)
