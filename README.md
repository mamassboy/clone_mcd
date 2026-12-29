# MCD — independent 3D food concept by DC Technologies

A browser-ready **first burger prototype**, based on the supplied Figma concept (node 20:121 / 20:123). It is not an official McDonald's ordering site.

## Run

```sh
npm ci
npm run dev
npm run build
npm run preview
```

The repository started with only a README; this prototype uses Vite, TypeScript, Three.js, GSAP ScrollTrigger, and locally installed DM Sans / Fraunces variable fonts. No remote model or Figma asset URLs are needed at runtime.

### Interaction

- Scroll across the pinned hero: assembled → separated ingredients → reassembled.
- Click/tap the burger, use Enter/Space, or use the scroll control to advance. Arrow keys seek on focus; desktop drag also seeks.
- The GLB animation is driven by normalized scroll position, with smoothing and a modest camera move. The seven ingredient groups are retained.
- At reduced-motion preference, the model uses stable snapshots with no continuous float or camera motion.
- WebGL2 failure, context loss, or detected ≤2 GB device memory falls back to two transparent Blender renders, identified as lightweight mode.
- Menu, locale and tray are local prototype controls (no checkout or live ordering). Fries, ayam gulai and apple pie are deliberately not modeled yet.

### Figma differences

The original Figma frame shows a Big Mac with two patties and a middle bun and opens exploded. This prototype follows the explicit brief instead: a single beef patty, seven independently transformable ingredient groups, assembled on entry; an independent BURGER label rather than misrepresenting the model as a precise Big Mac. Figma's paper, red packaging, typography, navigation, visual hierarchy and spark assets are preserved. Other menu/tray screens are prototype dialogs, not full Figma implementations.

## Asset pipeline

- Editable Blender source is delivered separately (Burger_Prototype.blend), with seven ingredient parent empties, 19 mesh objects, packed PBR textures, studio lights and camera (Blender 4.3.2). A fresh source scene can also be rebuilt locally using the scripts below.
- `public/models/burger.glb` — optimized runtime GLB, `Burger_Explode_Reassemble` clip (~6.04s).
- `artist/asset-report.json` — exported/decoded metadata.
- `artist/collision-report.json` — evaluated BVH checks for all 151 timeline frames.
- `public/assets/burger-assembled.webp`, `public/assets/burger-exploded.webp` — transparent lightweight Blender render fallbacks.
- `artist/make_textures.py`, `artist/build_burger.py`, `artist/verify_blender.py`, `tools/optimize.mjs` — reproducible source generators and verifier. Texture generation uses Python NumPy, SciPy and Pillow; optimizer requires @gltf-transform/core, @gltf-transform/extensions, @gltf-transform/functions, meshoptimizer and sharp.

Texture maps are procedural originals, not cut-out food photos. Figma-supplied vector decoration is retained as local SVG. The model is an art-directed prototype, not photogrammetry or a commercial product scan.

To rebuild the source (Blender command in PATH):

```sh
python artist/make_textures.py
blender -b --python artist/build_burger.py
blender -b --python artist/verify_blender.py
npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp
node tools/optimize.mjs artist/burger.glb public/models/burger.glb
```

The prototype is delivered on a feature branch so the original main branch stays unchanged. Runtime assets use 108,226 triangles, 21 optimized texture maps, and approximately 2.97 MB GLB transfer.
