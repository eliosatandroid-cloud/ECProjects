Pictures for the game (v18). Both kinds are drawn in the Icon & Texture editor (editor/svg-editor.html).

icons/     skill, tower, item... icons.   In a data file:   "icon": "art/icons/sample-orb.svg"
textures/  wrapped on 3D model parts.     In a model part:  "texture": "art/textures/bricks.svg", "texScale": 1, "texStrength": 1

SVG is recommended (tiny, sharp at any size, transparent). PNG / JPG / WebP also work.
Textures multiply the part's colour, so draw them in light greys and let the part's colour tint them.
Run  node tools/build.js  after adding or changing pictures: every picture used in the data is packed into the game,
so nothing extra has to be deployed.
