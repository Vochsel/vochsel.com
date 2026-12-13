# Animated splats

These five source files mirror [the optional viewer](https://github.com/Vochsel/splat-people/tree/3ac1aa0/viewer/motion).
Update the renderer, shader and decoder together. Keep them identical to the viewer
used to capture the preview movie. The React controls live in
`src/components/MotionSplat.tsx` and load only on a motion entry.

The R2 folder `splats/curls-4d-v1` contains the cover, portrait MP4, manifest
and three compressed 4D streams. The gallery uses a single media clock so switching
from the preview to WebGL preserves playback position, sound and play state.
The player uses `scene.v2.json` to fade the six-camera face detail in profile.
It reuses the original binary files. Keep `scene.json` available for older clients.
Use a new folder for new assets since the files have immutable cache headers.

The [research notes](https://github.com/Vochsel/splat-people/blob/main/experiments/anim4d/RESULTS.md)
cover 4DAnyone, the six-camera refinement and the component licences.
