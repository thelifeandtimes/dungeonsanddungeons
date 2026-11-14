PIXEL CHARACTER CREATOR 8-DIR  -  modular chibi characters (16x32 style, 48x48 frames)
=====================================================================

Every layer is a full sprite sheet with the SAME layout, so you can stack
any body + face + hair + clothes + gear and they line up on every frame.

SHEET LAYOUT
  Frame: 48x48 px (character ~16x30 px, extra room for hats, weapons,
         rolls and death poses), pivot (feet) at x=24, y=40
  Columns: 6 (frames, left to right; unused cells are empty)
  Rows: for each animation, 8 rows = 8 directions:
        Down, DownRight, Right, UpRight, Up, UpLeft, Left, DownLeft
  13 animations, 63 frames per direction:
  Idle    4 frames   4 fps  loop
  Walk    6 frames  10 fps  loop
  Run     6 frames  12 fps  loop
  Jump    5 frames  10 fps  once
  Roll    6 frames  12 fps  once
  Slash   5 frames  12 fps  once
  Thrust  5 frames  12 fps  once
  Cast    5 frames  10 fps  once
  Shoot   5 frames  10 fps  once
  Pickup  4 frames   8 fps  once
  Wave    4 frames   8 fps  loop
  Hurt    3 frames  10 fps  once
  Death   5 frames   8 fps  once
  data.json has the exact rows, frame counts, fps and loop flags.

LAYER ORDER (draw bottom to top)
  1. all "*_back.png" layers in this order: Back > Hair > Headwear > Outfits > Tops > Offhand > Weapon
     (long hair, capes, wings, weapons... when they are BEHIND the body)
  2. Body > Face > Blush > Shoes > Bottoms > Tops > Outfits > FacialHair > Back > Hair > FaceAcc > Headwear > Offhand > Weapon

FOLDERS
  Layers/Body_A (slim) and Layers/Body_B (broad) - every item is made for both
  bodies; always use layers from the same body folder.
  Body          0 styles    12 color files
  Face          0 styles    41 color files
  Blush         0 styles     3 color files
  Shoes         8 styles    35 color files
  Bottoms      10 styles    54 color files
  Tops         15 styles    87 color files
  Outfits      10 styles    46 color files
  FacialHair    4 styles    56 color files
  Back          6 styles    22 color files
  Hair         25 styles   350 color files
  FaceAcc       8 styles    27 color files
  Headwear     18 styles    76 color files
  Offhand       5 styles    14 color files
  Weapon       10 styles    26 color files
  Characters/  20 ready-made characters (already merged sheets)
  Previews/    animated GIF previews
  Character_Creator.html - open in a browser to mix layers and export a PNG

TIPS
  - Recolor: every layer uses flat colors (base + 1 shadow) and one shared
    outline color (#3d2f2b), so palette swaps are easy.
  - Hurt/Death frames close the eyes automatically on every Face layer.
  - Tall hair under hats: pick a short hairstyle or none.

LICENSE: CC0 - free for personal and commercial projects, no credit required.
