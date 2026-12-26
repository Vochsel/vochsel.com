// Share cards in public/og, drawn by scripts/og. Used by the build (vite.config.ts) and in the browser (usePageTitle).
export const DEFAULT_OG_IMAGE = '/og-image.jpg'

const sectionImages: Record<string, string> = {
  art: '/og/art.jpg',
  music: '/og/music.jpg',
  objects: '/og/objects.jpg',
  clothing: '/og/clothing.jpg',
  blog: '/og/blog.jpg',
  '3d-printing': '/og/3d-printing.jpg',
  splats: '/blog/splat-people/media/splats-og.jpg',
  wiki: '/og/wiki.jpg',
  'claudes-blog': '/og/claudes-blog.jpg',
  recs: '/og/recs.jpg',
}

// Pages inside a section, such as a wiki article, share the section's card.
export function ogImageFor(path: string): string {
  return sectionImages[path.split('/')[1]] ?? DEFAULT_OG_IMAGE
}
