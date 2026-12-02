"""The football player body and motion set: fetch sources, build in headless Blender, pack for the web.

  python3 tools/football/players.py fetch            # MPFB2 data + the CMU clips below, into $FOOTBALL_WORK (default ./.football_work)
  python3 tools/football/players.py body             # build/body.glb -> kits/football/assets/players/body.gltf + .bin + body.morphs.*
  python3 tools/football/players.py motions          # build/motions.glb -> kits/football/assets/players/motions.gltf + .bin (PR 2)
  python3 tools/football/players.py skins <dir>      # skin textures from world_builder's packed people (CC0 MakeHuman skins)

Needs: a venv with bpy, numpy, scipy, pillow ($BLENDER_PY, default $FOOTBALL_WORK/blv/bin/python) and node (npx
@gltf-transform/cli for quantizing). Nothing here runs in CI; commit the packed folder. Sources and licences: kits/football/CREDITS.md.
"""
import json, os, subprocess, sys, shutil, urllib.request
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
WORK = os.path.abspath(os.environ.get('FOOTBALL_WORK', os.path.join(REPO, '.football_work')))
OUT = os.path.join(REPO, 'kits', 'football', 'assets', 'players')
MPFB = os.path.join(WORK, 'mpfb2', 'src', 'mpfb', 'data'); MOCAP = os.path.join(WORK, 'cmu')
MPFB_REV = 'd9648f3257a0b9712281d466245f30d656250154'   # github.com/makehumancommunity/mpfb2 (assets CC0)
CMU_REV = '09a07f54f3bbb58797325f009282d0b2048a2871'    # github.com/una-dinosauria/cmu-mocap (CMU mocap as BVH, cgspeed conversion)
GLTF_TRANSFORM = os.environ.get('GLTF_TRANSFORM', 'npx -y @gltf-transform/cli@4.1.1')
PY = os.environ.get('BLENDER_PY', os.path.join(WORK, 'blv', 'bin', 'python'))

M = 'macrodetails/'
# the base body: a young, athletic man of no one ethnicity (MakeHuman's three ethnic targets in equal parts), muscular
# and a little heavier than average, about 1.85 m. Body types (kits/football/players.js) shape it with the morph set.
BASE = [[M + 'universal-male-young-maxmuscle-averageweight.target.gz', 0.55], [M + 'universal-male-young-averagemuscle-averageweight.target.gz', 0.25],
        [M + 'universal-male-young-maxmuscle-maxweight.target.gz', 0.2],
        [M + 'african-male-young.target.gz', 1 / 3], [M + 'caucasian-male-young.target.gz', 1 / 3], [M + 'asian-male-young.target.gz', 1 / 3],
        [M + 'height/male-young-averagemuscle-averageweight-maxheight.target.gz', 0.18],
        ['torso/measure-bust-circ-decr.target.gz', 0.6], ['breast/breast-point-decr.target.gz', 0.5]]

# the morph set: the character controls a football body type moves (src/character_controls.js names), as MakeHuman targets.
# Macro composites are the male macro blends as plain deltas (world_builder cast.py COMPOSITE, male side only).
def U(age='young', mus='averagemuscle', wt='averageweight'): return f'{M}universal-male-{age}-{mus}-{wt}'
COMPOSITE = {
    'macro/height-incr': [[0.35, f'{M}height/male-young-averagemuscle-averageweight-maxheight']],
    'macro/height-decr': [[0.35, f'{M}height/male-young-averagemuscle-averageweight-minheight']],
    'macro/weight-incr': [[1, U(wt='maxweight')], [-1, U()]],
    'macro/weight-decr': [[1, U(wt='minweight')], [-1, U()]],
    'macro/muscle-incr': [[1, U(mus='maxmuscle')], [-1, U()]],
    'macro/muscle-decr': [[1, U(mus='minmuscle')], [-1, U()]],
}
PAIRS = ['macro/weight', 'macro/muscle', 'macro/height', 'stomach/stomach-pregnant', 'torso/measure-shoulder-dist', 'neck/measure-neck-circ',
         'arms/measure-upperarm-circ', 'legs/measure-thigh-circ', 'torso/measure-waist-circ']
TARGETS = [f'{p}-{s}' for p in PAIRS for s in ('incr', 'decr')]

# CMU clips (subject/trial.bvh) the motion set uses; `players.py fetch` downloads exactly these. Ranges are BVH frames
# (120 fps). Kinds: 'idle' (a loop in place), 'walk' / 'run' (a loop that travels: foot-locked, a ground speed), 'once'
# (played once; the controller holds its last frame). `turn` faces the body away from its travel (a backpedal: 180).
F = lambda s: int(round(s * 120))
# pose layers (seconds of the clip; build_player.py _apply_layer): what turns a stand-in capture into football
STANCE3 = [{'kind': 'lean', 'at': [0.0, 0.4], 'deg': 50, 'bone': 'LowerBack'},
           {'kind': 'lower', 'at': [0.1, 0.4], 'down': 0.06, 'forward': 0.02, 'spread': 0.06},
           {'kind': 'bend', 'bone': 'Neck', 'axis': [1, 0, 0], 'deg': -50, 'at': [0.1, 0.4]}]
STANCE2 = [{'kind': 'lean', 'at': [0.0, 0.25], 'deg': 12, 'bone': 'LowerBack'},
           {'kind': 'lower', 'at': [0.0, 0.25], 'forward': -0.03, 'spread': 0.04},
           {'kind': 'bend', 'bone': 'Neck', 'axis': [1, 0, 0], 'deg': -22, 'at': [0.05, 0.25]}]
# the throw: a stride with the front (left) foot, the trunk over it at release instead of the capture's lean back
THROW = [{'kind': 'step', 'foot': 'Left', 'at': [0.5, 1.0], 'forward': 0.32, 'out': 0.02, 'lift': 0.07, 'hips': [0.55, 1.35, 0.17, 0.03]},
         {'kind': 'lean', 'at': [0.55, 1.1, 1.7, 2.1], 'deg': 22, 'bone': 'LowerBack'},
         {'kind': 'bend', 'bone': 'Neck', 'axis': [1, 0, 0], 'deg': 12, 'at': [0.6, 1.1, 1.6, 2.0]}]
# blocks (from pushing a heavy box): a lineman's trunk is far more upright, head up; the hands come up by IK (motions.js)
BLOCK = [{'kind': 'lean', 'at': [0, 0], 'deg': -30, 'bone': 'LowerBack'}, {'kind': 'bend', 'bone': 'Neck', 'axis': [1, 0, 0], 'deg': -18, 'at': [0, 0]}]
DRIVE = [{'kind': 'lean', 'at': [0, 0], 'deg': -22, 'bone': 'LowerBack'}, {'kind': 'bend', 'bone': 'Neck', 'axis': [1, 0, 0], 'deg': -25, 'at': [0, 0]}]
CLIPS = {
    'idle': {'file': '111/111_28.bvh', 'kind': 'idle', 'period': [3.0, 7.0], 'blend': 0.6},
    'walk': {'file': '035/35_03.bvh', 'kind': 'walk', 'period': [0.9, 1.4], 'blend': 0.2},
    'jog': {'file': '016/16_35.bvh', 'kind': 'run', 'period': [0.55, 0.85], 'blend': 0.12, 'min_pace': 1.2, 'lock_ramp': 1.5, 'contact': 0.08},
    'sprint': {'file': '143/143_03.bvh', 'kind': 'run', 'range': [F(0.9), F(2.0)], 'period': [0.45, 0.8], 'blend': 0.1, 'min_pace': 1.5, 'lock_ramp': 1.5, 'contact': 0.08, 'straight': 0.12},
    'backpedal': {'file': '136/136_03.bvh', 'kind': 'walk', 'range': [F(2.0), F(9.5)], 'period': [0.8, 1.6], 'blend': 0.2, 'turn': 180, 'min_pace': 0.3, 'straight': 0.15},
    'shuffle_right': {'file': '078/78_30.bvh', 'kind': 'walk', 'range': [F(2.4), F(3.9)], 'period': [0.35, 0.8], 'blend': 0.1, 'turn': -90, 'min_pace': 0.5, 'straight': 0.2},
    'shuffle_left': {'file': '078/78_30.bvh', 'kind': 'walk', 'range': [F(4.0), F(5.5)], 'period': [0.35, 0.8], 'blend': 0.1, 'turn': 90, 'min_pace': 0.5, 'straight': 0.2},
    # stances: a squat with pose layers (build_player.py `layers`): hips lowered and set back, a flat back, the head up
    'stance2': {'file': '069/69_70.bvh', 'kind': 'once', 'range': [F(2.2), F(2.45)], 'layers': STANCE2},
    'stance3': {'file': '069/69_70.bvh', 'kind': 'once', 'range': [F(2.2), F(2.62)], 'layers': STANCE3},
    'cut': {'file': '078/78_15.bvh', 'kind': 'once'},
    'juke': {'file': '078/78_20.bvh', 'kind': 'once'},
    'spin': {'file': '078/78_13.bvh', 'kind': 'once'},
    # a real overhand football throw (ball at the chest, cocked by the ear, off hand at the target, release, follow-
    # through), with a stride into it the capture doesn't have
    'throw': {'file': '079/79_91.bvh', 'kind': 'once', 'range': [F(0.85), F(3.0)], 'layers': THROW},
    'catch': {'file': '143/143_22.bvh', 'kind': 'once', 'range': [F(3.9), F(5.1)]},
    'catch_low': {'file': '143/143_20.bvh', 'kind': 'once', 'range': [F(0.4), F(1.6)]},
    'block': {'file': '081/81_06.bvh', 'kind': 'walk', 'range': [F(3.8), F(9.6)], 'period': [1.0, 3.0], 'blend': 0.4, 'min_pace': 0.05, 'straight': 0.4, 'layers': BLOCK},
    'drive': {'file': '082/82_06.bvh', 'kind': 'walk', 'range': [F(1.8), F(8.0)], 'period': [0.8, 2.0], 'blend': 0.3, 'min_pace': 0.15, 'straight': 0.3, 'layers': DRIVE},
    # the dive starts as the body tips forward (the capture's stand before it falls is cut)
    'dive': {'file': '090/90_16.bvh', 'kind': 'once', 'range': [F(2.85), F(4.6)], 'ground': 'any'},
    'fall': {'file': '085/85_15.bvh', 'kind': 'once', 'range': [F(1.9), F(3.6)], 'ground': 'lowest'},
    'getup': {'file': '140/140_01.bvh', 'kind': 'once', 'range': [F(1.8), F(4.6)], 'ground': 'lowest'},
    'getup_back': {'file': '140/140_08.bvh', 'kind': 'once', 'range': [F(2.3), F(5.7)], 'ground': 'lowest'},
    'celebrate': {'file': '143/143_06.bvh', 'kind': 'once', 'range': [F(0.8), F(2.8)], 'ground': 'lowest'},
}
def clip_files(): return sorted({c['file'] for c in CLIPS.values()})

def body_spec():
    return {'mpfb_data': MPFB, 'mocap': MOCAP, 'out': os.path.join(WORK, 'build', 'body.glb'), 'targets': BASE,
            'rest_arms': 70, 'rest_clav': 4, 'relax_sign': -1,
            'relax_hands': {'index': [14, 24, 14], 'middle': [16, 26, 16], 'ring': [20, 30, 16], 'pinky': [24, 32, 16], 'thumb': [0, 0, 0]},
            'relax_spread': {'index': 4, 'ring': 4, 'pinky': 8, 'thumb': 18},
            'lods': [[0.4, 0.6], [0.06, 0]],
            'morphs': {'targets': TARGETS, 'composite': COMPOSITE}}

def motions_spec():
    sp = body_spec(); sp.update(out=os.path.join(WORK, 'build', 'motions.glb'), clips=CLIPS, skeleton_only=True, lods=[], morphs=None, eyes=False,
                               curl={'LeftHandFinger1': [[0, 0, 1], 12], 'RightHandFinger1': [[0, 0, 1], -12]}, splay=1.2, knee_relax=14.0, knee_plane=1.0,
                               damp={'LHipJoint': 0.0, 'RHipJoint': 0.0, 'LeftShoulder': 0.0, 'RightShoulder': 0.0, 'LThumb': 0.3, 'RThumb': 0.3},
                               follow={'LeftHand': 'LeftForeArm', 'RightHand': 'RightForeArm', 'LeftFingerBase': 'LeftForeArm', 'RightFingerBase': 'RightForeArm',
                                       'LeftHandFinger1': 'LeftForeArm', 'RightHandFinger1': 'RightForeArm'})
    return sp

def sh(cmd, **k):
    print('$', cmd if isinstance(cmd, str) else ' '.join(cmd)); return subprocess.run(cmd, shell=isinstance(cmd, str), check=True, **k)

def fetch():
    os.makedirs(WORK, exist_ok=True)
    d = os.path.join(WORK, 'mpfb2')
    if not os.path.isdir(d):
        sh(['git', 'clone', '-q', '--filter=blob:none', '--sparse', 'https://github.com/makehumancommunity/mpfb2', d])
        sh(['git', '-C', d, 'sparse-checkout', 'set', 'src/mpfb/data']); sh(['git', '-C', d, 'checkout', '-q', MPFB_REV])
    for f in clip_files():
        dst = os.path.join(MOCAP, f)
        if os.path.exists(dst): continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        url = f'https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/{CMU_REV}/data/{f}'
        with urllib.request.urlopen(url, timeout=120) as r, open(dst + '.part', 'wb') as fh: fh.write(r.read())
        os.replace(dst + '.part', dst); print('fetched', f)

def blender(spec, name):
    p = os.path.join(WORK, 'build', f'spec_{name}.json'); os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(spec, open(p, 'w'), indent=1)
    r = subprocess.run([PY, '-I', os.path.join(HERE, 'build_player.py'), '--', p], capture_output=True, text=True)
    keep = [l for l in (r.stdout + r.stderr).splitlines() if l.startswith(('clip', 'wrote', 'lod', 'morphs', 'Traceback', '  File', 'Error')) or 'Error' in l]
    print(*keep, sep='\n')
    if r.returncode: sys.exit(r.returncode)

def read_gltf(path):
    """(json, accessor reader) for a .gltf with one external buffer, or a .glb."""
    raw = open(path, 'rb').read()
    if raw[:4] == b'glTF':
        n = int.from_bytes(raw[12:16], 'little'); g = json.loads(raw[20:20 + n]); o = 20 + n; bin_ = raw[o + 8:o + 8 + int.from_bytes(raw[o:o + 4], 'little')]
    else:
        g = json.loads(raw); bin_ = open(os.path.join(os.path.dirname(path), g['buffers'][0]['uri']), 'rb').read()
    CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); n = N[a['type']]
        stride = v.get('byteStride', dt.itemsize * n); off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        rows = [np.frombuffer(bin_, dtype=dt, count=n, offset=off + k * stride) for k in range(a['count'])]
        out = np.array(rows, dtype=np.float64)
        if a.get('normalized'):
            out = out / {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}[a['componentType']]
            if a['componentType'] in (5120, 5122): out = np.maximum(out, -1)
        return out
    return g, acc

def positions(g, acc):
    return {n['name']: acc(g['meshes'][n['mesh']]['primitives'][0]['attributes']['POSITION']) for n in g['nodes'] if 'mesh' in n}

def pack_morphs(stem):
    """Sparse morphs against the shipped vertices: for each mesh (body and its LODs), each target's moved vertices
    (uint16) and their deltas (int8, scale per target and mesh) in the mesh's own (quantized) units, so
    geometry.userData.sparseMorphs bakes them directly. Joint moves go with them (metres in model space, and in units)."""
    z = np.load(os.path.join(WORK, 'build', 'body.morphs.npz')); joints = json.load(open(os.path.join(WORK, 'build', 'body.joints.json')))
    names = [str(n) for n in z['names']]; D = z['deltas']; base = z['base']; body = z['body']
    packed = positions(*read_gltf(os.path.join(OUT, stem + '.gltf'))); orig = positions(*read_gltf(os.path.join(WORK, 'build', stem + '.glb')))
    tree = __import__('scipy.spatial', fromlist=['cKDTree']).cKDTree(base[body])
    buf = bytearray(); meta = {'version': 1, 'targets': names, 'meshes': {}, 'joints': joints, 'min_delta': 0.0015}
    def put(b):
        while len(buf) % 4: buf.append(0)
        o = len(buf); buf.extend(b); return o
    for name, P in orig.items():
        if not name.startswith('body'): continue
        Q = packed[name]  # quantize keeps the vertex order: metres = Q * s + t, per axis (the scale went into the bind matrices)
        s = np.array([np.polyfit(Q[:, k], P[:, k], 1)[0] for k in range(3)]); t = (P - Q * s).mean(0)
        d, nb = tree.query(P); src = body[nb]
        ent = {'count': len(P), 'unit': s.tolist(), 'offset': t.tolist(), 'fit': round(float(d.max()), 4), 'targets': []}
        for k, n in enumerate(names):
            Dk = D[k][src] / s  # mesh units
            moved = np.flatnonzero(np.linalg.norm(D[k][src], axis=1) > meta['min_delta'])
            if not len(moved): ent['targets'].append(None); continue
            sc = float(np.abs(Dk[moved]).max())
            vals = np.clip(np.round(Dk[moved] / sc * 127), -127, 127).astype(np.int8)
            ent['targets'].append({'n': len(moved), 'idx': put(moved.astype('<u2').tobytes()), 'd': put(vals.tobytes()), 'scale': sc})
        meta['meshes'][name] = ent
        print('morphs for', name, len(P), 'verts, fit', ent['fit'], 'm')
    open(os.path.join(OUT, stem + '.morphs.bin'), 'wb').write(bytes(buf))
    json.dump(meta, open(os.path.join(OUT, stem + '.morphs.json'), 'w'), separators=(',', ':'))
    print('morph set', len(buf) // 1024, 'KB')

def pack(stem, morphs=False):
    os.makedirs(OUT, exist_ok=True)
    src = os.path.join(WORK, 'build', stem + '.glb'); dst = os.path.join(OUT, stem + '.gltf')
    # quantize (KHR_mesh_quantization: three's GLTFLoader reads it), one volume for the whole scene so every mesh
    # shares one unit; never meshopt or draco (their decoders need WebAssembly, which a 'self'-only CSP blocks)
    sh(f'{GLTF_TRANSFORM} quantize {src} {dst} --quantization-volume scene --quantize-position 14 --quantize-normal 10 --quantize-texcoord 12 --quantize-weight 8')
    shutil.copyfile(os.path.join(WORK, 'build', stem + '.json'), os.path.join(OUT, stem + '.json'))
    if morphs: pack_morphs(stem)

def quantize_rotations(path):
    """Rotation keys as normalized int16 quaternions (KHR_mesh_quantization allows it for animation outputs; three's
    GLTFLoader reads them), everything else as it was; the buffer rewritten without the float copies."""
    g, acc = read_gltf(path); old = open(os.path.join(os.path.dirname(path), g['buffers'][0]['uri']), 'rb').read()
    rot = {s['output'] for a in g.get('animations', []) for c in a['channels'] if c['target']['path'] == 'rotation' for s in [a['samplers'][c['sampler']]]}
    # one buffer view for everything (accessors at 4-byte aligned offsets), identical time inputs shared
    buf = bytearray(); seen = {}; remap = {}
    def put(raw):
        if raw in seen: return seen[raw]
        while len(buf) % 4: buf.append(0)
        seen[raw] = len(buf); buf.extend(raw); return seen[raw]
    keep = []
    for i, a in enumerate(g['accessors']):
        if i in rot and a['componentType'] == 5126:
            q = acc(i); q /= np.linalg.norm(q, axis=1, keepdims=True)
            a.update(componentType=5122, normalized=True); a.pop('min', None); a.pop('max', None)
            raw = np.clip(np.round(q * 32767), -32767, 32767).astype('<i2').tobytes()
        else:
            v = g['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
            n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']] * {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}[a['componentType']]
            stride = v.get('byteStride', n)
            raw = b''.join(old[o + k * stride:o + k * stride + n] for k in range(a['count']))
        key = (json.dumps({k: v for k, v in a.items() if k not in ('bufferView', 'byteOffset', 'name')}, sort_keys=True), raw)
        if key in remap: remap[i] = remap[key]; continue
        a.pop('name', None); a['bufferView'] = 0; a['byteOffset'] = put(raw); remap[key] = len(keep); remap[i] = len(keep); keep.append(a)
    g['accessors'] = keep
    for an in g.get('animations', []):
        for sm in an['samplers']: sm['input'] = remap[sm['input']]; sm['output'] = remap[sm['output']]
    for m in g.get('meshes', []):
        for pr in m['primitives']:
            pr['attributes'] = {k: remap[v] for k, v in pr['attributes'].items()}
            if 'indices' in pr: pr['indices'] = remap[pr['indices']]
    for sk in g.get('skins', []):
        if 'inverseBindMatrices' in sk: sk['inverseBindMatrices'] = remap[sk['inverseBindMatrices']]
    views = [{'buffer': 0, 'byteOffset': 0, 'byteLength': len(buf)}]
    g['bufferViews'] = views; g['buffers'][0]['byteLength'] = len(buf)
    g.setdefault('extensionsUsed', []); g.setdefault('extensionsRequired', [])
    for k in ('extensionsUsed', 'extensionsRequired'):
        if 'KHR_mesh_quantization' not in g[k]: g[k].append('KHR_mesh_quantization')
    open(os.path.join(os.path.dirname(path), g['buffers'][0]['uri']), 'wb').write(bytes(buf)); json.dump(g, open(path, 'w'), separators=(',', ':'))
    print('motions', len(buf) // 1024, 'KB')

def pack_motions():
    # rotations at 30 fps, quantized; the stub skin is pruned (the clips drive bones by name)
    os.makedirs(OUT, exist_ok=True); src = os.path.join(WORK, 'build', 'motions.glb'); dst = os.path.join(OUT, 'motions.gltf')
    sh(f'{GLTF_TRANSFORM} resample {src} {dst}')
    quantize_rotations(dst)
    shutil.copyfile(os.path.join(WORK, 'build', 'motions.json'), os.path.join(OUT, 'motions.json'))

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'fetch': fetch()
    elif cmd == 'body': blender(body_spec(), 'body'); pack('body', morphs=True)
    elif cmd == 'pack-body': pack('body', morphs=True)
    elif cmd == 'motions': blender(motions_spec(), 'motions'); pack_motions()
    elif cmd == 'pack-motions': pack_motions()
    elif cmd == 'skins':
        src = sys.argv[2]; os.makedirs(OUT, exist_ok=True)
        for tone, who in (('light', 'walter'), ('medium', 'dandy'), ('dark', 'amos')):
            shutil.copyfile(os.path.join(src, who, 'baseColor_1.webp'), os.path.join(OUT, f'skin_{tone}.webp'))
            if tone == 'medium': shutil.copyfile(os.path.join(src, who, 'normal_1.webp'), os.path.join(OUT, 'skin_normal.webp'))
            print('skin', tone, 'from', who)
    else: print(__doc__)
