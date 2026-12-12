# Vesper Parfums

A Three.js fragrance collection with three custom bottles and matching rooms. Open `index.html` in a browser with WebGL 2 or serve this folder as a static site. All runtime assets are included locally.

## Explore

The opening carousel shows the complete collection. Tap a side bottle, swipe horizontally, or use the arrows to select a fragrance and turn it once. Tap the centre bottle to replay the turn. Drag slowly to inspect the glass. Tap any cap or its lift arrow to spin it off and reveal the atomiser. Tap again to replace it.

Scroll past the ingredient photographs or use **Explore** to enter a room. Tap the Vesper wordmark to return. The four views can also be opened directly by adding a fragment to the site URL.

| Fragment | View |
| --- | --- |
| `#collection` | Floral carousel |
| `#iris` | Asymmetric violet glass, an amethyst suspended in platinum orbits and a moonlit colonnade |
| `#rose` | Scalloped ruby glass, a step-cut crown and a rose-covered arcade |
| `#ambre` | Reeded amber crystal, a black and gold sun seal and a domed rotunda |

The room architecture and flowers are photographic backdrops with separate desktop and portrait compositions. The glass, lettering, emblems, atomisers, caps, drifting petals, reflections, mist and responsive light layers render in the browser. Still renders take over if WebGL is unavailable.

| Control | Action |
| --- | --- |
| Left and right arrows | Change fragrance or room |
| C | Lift or replace the cap |
| R | Turn the current bottle |
| Escape | Close the basket or lighting panel |

Sound starts muted. With reduced motion or pause enabled, the scenes hold still, selection is instant and manual turns advance by 45 degrees.

Sizes are shared between the carousel and individual fragrance rooms. Basket quantities persist locally by fragrance and size. Euro prices and scent notes are examples. The basket does not process orders or payments.

## Lighting

Open the sun icon in the lower right. Drag the top of the panel to move it. The first tab is the carousel. Each of the three named tabs opens the corresponding room and edits its own settings. Scroll within the panel to reach all four groups of controls.

- **Studio lights** adjusts the key angle, height, warmth and strength, plus fill, rim and glass highlights.
- **Liquid & details** adjusts the liquid, transmission, dip tube, metal, lettering and cap.
- **Architecture & glow** changes backdrop exposure and warmth, glow hue, bloom, illuminated names, beam position, shadows and floor reflections. The live controls sit over the light already in the backdrop artwork.
- **Atmosphere** controls the smoke, its drift and lighting, the response to touch, and falling petals.

**Save** stores the current scene in this browser on this device. **Revert** restores the last saved settings. **Default** previews the original settings. Press **Save** to keep a reset.

**Copy JSON** copies the current scene. **Export all** downloads `Vesper-Lighting.json` with the four current profiles, including unsaved edits. Either can be shared to set new site-wide defaults. Saving in a browser does not change anyone else's settings.

## Develop

Use `npm ci` and `npm run build` after editing JavaScript. The entry point is `src/main.js` and the checked-in browser bundle is `vesper.js`. Run `npm start` with Python 3 installed for a local preview on port 8800.

- `src/flacons.js` builds the custom vessels, collars, sprayers, removable caps, bevelled lettering and emblems.
- `src/materials.js` shades the glass, liquid, gemstones and metal.
- `src/air.js` renders animated smoke, contact shadows and petals.
- `src/stage.js` shares a WebGL renderer across the four views and handles touch, camera placement, rotation and selection.
- `src/lights.js` defines the lighting defaults, editor, persistence and export.
- `src/main.js` manages the catalogue, basket and audio.

For GitHub Pages, the publishing source is the root of `main`. Three.js and Cormorant Garamond licence notices are in `assets`.
