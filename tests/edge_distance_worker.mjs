// Runs one case of tests/edge_distance.test.mjs off the test's thread, so a build that never ends fails on the
// test's clock instead of hanging the run. Posts back what the test checks.
import { parentPort, workerData } from 'node:worker_threads';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { edgeDistance } from '../src/gear.js';
import { loadFigureAssets, gearFor } from '../src/figures.js';
import { footballKit, footballOutfit, DEFAULT_UNIFORM, bodyOf } from '../kits/football/index.js';

if (workerData.case === 'zero_edge') {
  // two vertices at the same point, 0.1 m from the seeded hem: 0.1 rounds up in float32, so 0.1 + 0 looked shorter forever
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, 0, 0), new THREE.Vector3(0.1, 0, 0)];
  parentPort.postMessage({ dist: [...edgeDistance(pts, [[0, 1, 2]], (k) => k === 0)] });
} else {
  const read = async (u) => { const b = await readFile(new URL(u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
  const assets = await loadFigureAssets({ body: footballKit.figures.body, read, textures: false });
  const { spec } = bodyOf(workerData.body);
  const g = gearFor(assets, spec, footballOutfit(DEFAULT_UNIFORM, { number: 70 }));
  const levels = Object.keys(g).filter((k) => g[k]?.gear);
  let count = 0, finite = true;
  for (const k of levels) { const a = g[k].gear.attributes.position.array; count += a.length / 3; for (const v of a) if (!Number.isFinite(v)) finite = false; }
  parentPort.postMessage({ levels, count, finite });
}
