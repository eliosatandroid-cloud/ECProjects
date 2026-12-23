Pictures for the game (v18). Both kinds are drawn in the Icon & Texture editor (editor/svg-editor.html).

icons/     skill, tower, item... icons.   In a data file:   "icon": "art/icons/sample-orb.svg"
textures/  wrapped on 3D model parts.     In a model part:  "texture": "art/textures/bricks.svg", "texScale": 1, "texStrength": 1

faces/     the heroes' faces (v34).    In a head part:   "shape": "head", "texture": "art/faces/warrior.svg", "wrap": "face"

Faces: 1024 x 512. The left half is the face with open eyes, the right half with closed eyes (blinking). Edit them in any drawing
program (Inkscape, Illustrator, ...) or replace them with a PNG of the same size. Keep the background in the skin colour of the head.
Note: tools/paint_faces.py draws them all again and replaces edits.

SVG is recommended (tiny, sharp at any size, transparent). PNG / JPG / WebP also work.
Textures multiply the part's colour, so draw them in light greys and let the part's colour tint them.
Run  node tools/build.js  after adding or changing pictures: every picture used in the data is packed into the game,
so nothing extra has to be deployed.
