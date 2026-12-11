# Vesper Parfums

A three-bottle fragrance showroom built with Three.js. Open `index.html` in a modern browser or serve this folder as a static site. All runtime assets are included locally.

## Explore the collection

Tap either side bottle or use the arrows to bring it to the front. Tap the centre bottle for a full turn, or drag horizontally to spin it by hand. Tap a cap, drag it vertically or press **Lift cap** to reveal the atomiser.

Each fragrance remembers its selected size during the visit. The basket groups units by fragrance and size and saves quantities in local storage. Prices in euros and fragrance notes are demonstration content. There is no checkout or order submission.

| Control | Action |
| --- | --- |
| Left and right arrows | Change fragrance |
| C | Lift or replace the cap |
| R | Turn the selected bottle |
| Escape | Close the basket |

The motion control pauses the ambient animation. Visitors with reduced motion enabled start with a still scene and can still manipulate the bottles. Sound effects are optional and start muted.

## Develop

Use `npm install` and `npm run build` after editing the JavaScript. The entry point is `src/main.js` and the browser bundle is `vesper.js`. Run `npm start` with Python 3 installed for a local preview on port 8800.

- `src/flacons.js` generates the three meshes, collars, sprayers, removable caps, bevelled lettering and emblems.
- `src/materials.js` shades the glass, liquid, reflections, onyx and polished metal.
- `src/air.js` renders animated smoke, contact shadows and falling petals.
- `src/stage.js` places the camera and handles touch, rotation and selection.
- `src/main.js` contains the catalogue, sample prices, basket and audio.

For GitHub Pages, the publishing source is the root of `main`. The two floral backgrounds were created for this project. Three.js and Cormorant Garamond licence notices are in `assets`.
