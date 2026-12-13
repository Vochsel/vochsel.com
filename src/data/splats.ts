// The splat gallery at /splats. Files live in the vochsel-site R2 bucket under splats/:
// <id>.spz (the splat), <id>.json (how to stand it up, see components/Splat.tsx) and <id>.webp (a still
// from the starting camera, shown while it loads).
export const SPLAT_BASE = 'https://pub-70227b4b6ec941678ce6c123dfa917a6.r2.dev/splats'

// A motion entry has a versioned folder with the 4D streams, cover and MP4.
export type GallerySplat = { id: string; name: string; note: string; motion?: string }

export const gallerySplats: GallerySplat[] = [
  { id: 'mohawk', name: 'mohawk', note: 'One portrait. Try following a tuft of fur around the collar.' },
  { id: 'curls-4d', name: 'curls', note: 'Pause mid-blink and drag to see the same moment from another angle.', motion: 'curls-4d-v1' },
  { id: 'curls', name: 'curls', note: 'Watch the light in her eyes as you turn the camera.' },
  { id: 'hug', name: 'hug', note: 'Two people, one photo.' },
  { id: 'toon', name: 'toon', note: 'Stylized works too. Knit cardigan and all.' },
  { id: 'yeti', name: 'yeti', note: 'Fur, more or less.' },
  { id: 'jelly', name: 'jelly', note: 'See-through jelly. The splat keeps the glow.' },
  { id: 'dancer', name: 'dancer', note: 'Mid-kick, braids out.' },
  { id: 'suit', name: 'suit', note: 'Mid-stride, briefcase included.' },
  { id: 'sitting', name: 'sitting', note: 'Sitting, legs crossed.' },
  { id: 'maya-n', name: 'maya', note: 'Full-body orbit plus a head close-up, stitched at the collar.' },
  { id: 'nora-n', name: 'nora', note: 'The hand on the hip survives.' },
  { id: 'theo-n', name: 'theo', note: 'Full body plus a head close-up.' },
  { id: 'walt-n', name: 'walt', note: 'Hit face. The freckles are the close-up.' },
]
