# The face skin texture's own light and shade at each measured skin site (FACE_RENDER.siteShade): the mean of the face
# shader's shadeK (src/face_skin.js: mix(1, clamp(L / fMeanL, shade), detailMix), L the texel's linear luma) over each
# site's mask, weighted by the mask, sampled at the body's vertices. The shader multiplies the tone by this, so the
# site's rendered albedo is tone x this x the site's tint.
#   node tools/skin_site_shade.mjs > /tmp/body.json   (the body's rest positions, uvs and skin regions)
#   python3 -I tools/skin_site_shade.py kits/football/assets/players/skin_medium.webp /tmp/body.json
# Needs numpy and Pillow. Prints JSON for FACE_RENDER.siteShade.
import json, sys
import numpy as np
from PIL import Image

tex, body = sys.argv[1], sys.argv[2]
J = json.load(open(body))
P = np.array(J['p']).reshape(-1, 3); U = np.array(J['uv']).reshape(-1, 2)
A = np.array(J['A']).reshape(-1, 4); B = np.array(J['B']).reshape(-1, 4)
img = np.asarray(Image.open(tex).convert('RGB')).astype(float) / 255
lin = np.where(img <= 0.04045, img / 12.92, ((img + 0.055) / 1.055) ** 2.4)
Lm = lin @ np.array([0.299, 0.587, 0.114])
meanL, lo, hi, mix = J['meanL'], J['shade'][0], J['shade'][1], J['detailMix']
h, w = Lm.shape
x = np.clip((U[:, 0] * w).astype(int), 0, w - 1); y = np.clip((U[:, 1] * h).astype(int), 0, h - 1)
k = 1 + (np.clip(Lm[y, x] / meanL, lo, hi) - 1) * mix

def ss(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

X = np.abs(P[:, 0]); Y = P[:, 1]; Z = P[:, 2]
S = J['sites']
head = ss(1.56, 1.6, Y)
masks = {}
for name in ('cheek', 'nose', 'chin'):
    m = S[name]
    d = np.hypot((X - m['at'][0]) * m['scale'][0], (Y - m['at'][1]) * m['scale'][1])
    masks[name] = (1 - ss(m['r'][0], m['r'][1], d)) * (Z > m['z']) * head
m = S['forehead']
masks['forehead'] = ss(m['y'][0], m['y'][1], Y) * (1 - ss(m['x'][0], m['x'][1], X)) * (Z > m['z']) * head
tw = np.maximum(A.sum(1) + B[:, :3].sum(1), 0.01)
m = S['neck']
masks['neck'] = ss(m['y'][0], m['y'][1], Y) * (1 - ss(m['y'][2], m['y'][3], Y)) * (1 - ss(m['x'][0], m['x'][1], X))
masks['hand'] = ss(S['hand']['share'][0], S['hand']['share'][1], B[:, 0] / tw)
out = {}
for name, m in masks.items():
    core = m > 0.5  # the site's core: where its tint is mostly applied
    out[name] = round(float((k[core] * m[core]).sum() / m[core].sum()), 3)
    print(name, int(core.sum()), out[name], file=sys.stderr)
print(json.dumps(out))
