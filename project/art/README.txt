Pictures for the game.

icons/skills/   one picture per skill, named after it: fireball.svg, slam.svg, ... (a full square; round corners are added by the game)
icons/set/      loose symbols (transparent background) used by the passives, towers, buttons ...: flame.svg, crown.svg, clock.svg, ...
icons/steel/    the same names again for the Cold Steel menu style (v57); one that is missing shows the picture from set/ or skills/
textures/       wrapped on 3D model parts.     In a model part:  "texture": "art/textures/bricks.svg", "texScale": 1, "texStrength": 1
faces/          the heroes' faces (v34).    In a head part:   "shape": "head", "texture": "art/faces/warrior.svg", "wrap": "face"

YOUR OWN ICONS (v40)
  Any SVG works: from Inkscape, Illustrator, Figma, a website such as game-icons.net (mind its licence), or the little editor in editor/svg-editor.html.
  PNG, JPG and WebP work too. You do not have to use the editor.
  Quickest: save your picture over the one that is there, with the same name (art/icons/skills/fireball.svg), then run  node tools/build.js .
  Or give it a name of its own and put the path in the data file:   "icon": "art/icons/skills/my-fireball.svg"
  For the best look: a square picture (viewBox "0 0 64 64" or any other square), text turned into paths, no pictures linked from elsewhere, no scripts.
  A skill's picture fills its button, which is a circle in battle: keep what matters out of the corners.
  tools/gen_icons.py drew the ones that came with the game. It leaves your own files alone.

Faces: 1024 x 512. The left half is the face with open eyes, the right half with closed eyes (blinking). Edit them in any drawing
program (Inkscape, Illustrator, ...) or replace them with a PNG of the same size. Keep the background in the skin colour of the head.
Note: tools/paint_faces.py draws them all again and replaces edits.

Textures multiply the part's colour, so draw them in light greys and let the part's colour tint them.
Run  node tools/build.js  after adding or changing pictures: every picture used in the data is packed into the game,
so nothing extra has to be deployed.
