import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { prime, primeJobs, primeList } from '../src/prime.js';

/** Enough of a renderer to write down what it was asked to do. */
function fake() {
  const log = []; return { log, shadowMap: { autoUpdate: true, needsUpdate: true }, target: 'screen', getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; },
    compileAsync(o, c, s) { let seen = 0; o.traverseVisible(() => seen++); log.push(['compile', seen, s.name]); return Promise.resolve(o); }, initTexture(t) { log.push(['texture', t.name]); }, render(s) { log.push(['geometry', s.children.length, this.shadowMap.needsUpdate]); } };
}
function room() {
  const g = new THREE.Group(), t = new THREE.Texture({ width: 1, height: 1 }); t.name = 'wall'; g.visible = false; const box = new THREE.BoxGeometry(); const m = new THREE.MeshStandardMaterial({ map: t });
  const a = new THREE.Mesh(box, m), b = new THREE.Mesh(box, m), c = new THREE.Mesh(new THREE.SphereGeometry(), new THREE.MeshStandardMaterial()); b.visible = false; g.add(a, b, c); return g;
}

test('prime: a hidden room has its shaders compiled, each texture and geometry sent once, and is left exactly as it was', async () => {
  const r = fake(), g = room(), scene = new THREE.Scene(); scene.name = 'town'; await prime(r, g, scene, new THREE.PerspectiveCamera());
  assert.deepEqual(r.log, [['compile', 4, 'town'], ['texture', 'wall'], ['geometry', 2, false]]);
  assert.equal(g.visible, false); assert.equal(g.children[1].visible, false); assert.equal(g.children[0].parent, g); assert.equal(r.target, 'screen'); assert.deepEqual(r.shadowMap, { autoUpdate: true, needsUpdate: true });
  assert.equal(primeList(g).meshes.length, 3);
});

test('prime: in play it takes one step a frame', async () => {
  const r = fake(), g = room(), jobs = primeJobs(r, () => g, new THREE.Scene(), null, { vertsPerJob: 1 }); let v; for (const j of jobs) v = await j(v);
  assert.equal(v, g); assert.equal(r.log.filter((l) => l[0] === 'geometry').length, 2, 'two geometries, two steps');
});
