"""CC0 surfaces and models from Poly Haven (polyhaven.com/license) into the scratch folder, md5-checked.
  python3 fetch.py surfaces            the surfaces parts.py names -> phtex/<name>/
  python3 fetch.py models a b c [2k]   models -> ph/<name>/<name>.gltf"""
import sys, json, os, hashlib, subprocess
SURFACES = 'dark_wood oak_veneer_01 walnut_veneer rosewood_veneer1 weathered_planks rough_wood white_oak_veneer brown_leather rough_linen hessian_230 poly_wool_herringbone velour_velvet cotton_jersey terry_cloth'.split()


def curl(u): return subprocess.run(['curl', '-sf', '-m', '120', '--retry', '3', u], capture_output=True, check=True).stdout


def save(u, p, md5):
    if os.path.relpath(p).startswith('..'): raise SystemExit(f'refusing {p}')
    if os.path.exists(p) and hashlib.md5(open(p, 'rb').read()).hexdigest() == md5: return
    b = curl(u)
    if hashlib.md5(b).hexdigest() != md5: raise SystemExit(f'md5 mismatch: {p}')
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(b)


def surface(n):
    a = json.loads(curl(f'https://api.polyhaven.com/files/{n}'))
    for key, short in (('Diffuse', 'diff'), ('Rough', 'rough'), ('Displacement', 'disp')):
        e = a[key]['1k'].get('jpg') or a[key]['1k']['png']; save(e['url'], f'phtex/{n}/{short}{os.path.splitext(e["url"])[1]}', e['md5'])


def model(n, res='2k'):
    a = json.loads(curl(f'https://api.polyhaven.com/files/{n}'))['gltf']; g = a.get(res, a['1k'])['gltf']; save(g['url'], f'ph/{n}/{n}.gltf', g['md5'])
    for k, v in g['include'].items(): save(v['url'], f'ph/{n}/{k}', v['md5'])


if __name__ == '__main__':
    if sys.argv[1] == 'surfaces': [surface(n) for n in SURFACES]
    else: res = next((a for a in sys.argv[2:] if a in ('1k', '2k', '4k')), '2k'); [model(n, res) for n in sys.argv[2:] if n != res]
