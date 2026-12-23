// Loaders for a kit whose files are packed small: a glTF whose mesh data is meshopt-compressed, and a texture decoded
// off the main thread. All of it is what three.js ships. Like asset_urls.js this is request code: a game that bundles
// its files passes its own { gltf, texture } instead and never imports this.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = () => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** A meshopt-compressed glTF from a URL. */
export const gltfMeshopt = (url) => loader().loadAsync(url);
/** The same from bytes already in hand (a GLB as an ArrayBuffer). */
export const gltfMeshoptBytes = (bytes) => loader().parseAsync(bytes, '');
/** A texture whose picture is decoded off the main thread, right way up for glTF UVs. */
export async function textureBitmap(url) {
  const im = await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).loadAsync(url);
  const t = new THREE.Texture(im); t.flipY = false; return t;
}
