# What comes from other people

| What | Where | Licence |
|---|---|---|
| [three.js](https://threejs.org), with OrbitControls, GLTFLoader, BufferGeometryUtils and SkeletonUtils | `app/three.*.js` and the files with those names | MIT, `app/three-LICENSE.txt` |
| [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) 3.1.9, reads barcodes and makes QR codes. It holds [zxing-cpp](https://github.com/zxing-cpp/zxing-cpp) and [zint](https://sourceforge.net/projects/zint/) | `app/zxing/` | MIT, Apache 2.0 for zxing-cpp and BSD 3-Clause for zint: see the `LICENSE` files in that folder |
| [Inter](https://rsms.me/inter/) | `app/family/inter-*.woff2` | SIL Open Font License 1.1, `app/family/inter-OFL.txt` |
| [IBM Plex Sans Arabic](https://github.com/IBM/plex) | `app/family/ibm-plex-*.woff2` | SIL Open Font License 1.1, `app/family/ibm-plex-sans-arabic-OFL.txt` |
| [Lucide](https://lucide.dev) icons | inside `app/app.html` and `app/index.html` | ISC, and MIT for the icons from Feather, `app/family/lucide-LICENSE.txt` |

Everything else was made for this project and has the MIT licence in `LICENSE`: the code, the logo, the shared styles in `app/family/`, the pictures of boats, and the 3D models. The 3D models come from the scripts in `app/blender/`. They use no outside models, textures, maps or height data.

The yard, the boats, the people, the companies and the prices are made up. If one of them has the name of something real, that is by chance.

Tools that are used but not included: [Blender](https://www.blender.org) (GPL) builds the 3D model, and [agent-browser](https://www.npmjs.com/package/agent-browser) (Apache 2.0) runs the browser tests.
