# Open HD-2D asset study

Proposed visual experiment, 2026-11-13. Three existing CC0 Duelyst characters in three rooms assembled from CC0 KayKit meshes and Poly Haven textures. The study is independent of the web gameplay client and has no Urbit connection.

Open `gallery.html` in a modern browser. No development server is needed. Art is embedded, but pinned Three.js 0.180.0 modules require network access to jsDelivr. WebGL2 is required. See [the research report](../../../docs/open-hd2d-assets.md) and [credits](CREDITS.md).

## Controls

- Choose Ember foundry, Candlelit hall or Sunken cloister.
- Choose any character, then inspect idle, run or attack.
- Cross the room using a presentation path. Leftward movement mirrors the sprite; there are no additional directional drawings.
- Compare weathered pixel textures with original KayKit colors.
- Pause motion. Reduced-motion preferences start the study paused.

## Rebuild

Python 3 and Pillow are required. On the current development machine:

```sh
/usr/bin/python3 design/experiments/open-hd2d/build.py
```

Elsewhere, use a Python environment with Pillow installed. The builder verifies SHA-256 and byte counts against `sources.json`, reads local PNG/plist/GLB/JPEG files, writes `export/`, and embeds the compiled art into `gallery.html`. It makes no network requests. The source URLs and pinned commits in `sources.json` allow individual originals to be reacquired and checked.

`gallery.template.html` is the editable renderer and scene composition. `gallery.html` is generated. `export/characters.json` describes cell sizes, ground anchors and clip ranges; the `fps` values are presentation choices. The builder requires the selected untrimmed, unrotated character frames and fails if replacements violate that assumption.

## What is implemented

Three.js scene assembly using 17 imported meshes, character atlas playback, a fixed orthographic camera, nearest-filtered sprite textures, material-detail sampling, lit sprite planes, geometry shadows, contact-shadow decals and restrained bloom. The room material switch retains the kit's underlying colors and compares an added, reduced-resolution surface texture treatment. It is not a fully hand-painted material replacement.

## Limits

No combat, movement validation, hit detection, networking, save data, equipment layering, depth of field or production performance target. The source characters lack a full exploration direction set. The rooms use original kit props that still read as stylized low-poly objects; further painting and silhouette work are needed to approach the supplied Octopath references. Character role labels are study labels, not new art authorship.

## Verification

The builder validates 27 imported files and the atlas frame assumptions. The three scenes and character selection were inspected in rendered browser previews, including a narrow layout. UI checks cover scene and character selection, canvas sizing, material switching, animation selection, pause and the start of movement. These checks do not establish sustained frame rate or compatibility across devices.
