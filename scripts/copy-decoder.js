// Keep the Draco decoder local so mobile rendering never requires a CDN.
import { copyFileSync, mkdirSync } from 'node:fs';
const destination = new URL('../public/assets/draco/', import.meta.url);
mkdirSync(destination, { recursive: true });
for (const file of ['draco_wasm_wrapper.js', 'draco_decoder.wasm']) {
  copyFileSync(new URL(`../node_modules/three/examples/jsm/libs/draco/gltf/${file}`, import.meta.url), new URL(file, destination));
}
