// Dynamically pull blog post metadata from MDX frontmatter
const modules = import.meta.glob('./*.mdx', { eager: true }) as Record<
  string,
  { frontmatter?: { title?: string; date?: string; excerpt?: string; visible?: boolean; image?: string; thumbnail?: string } }
>

export interface Post {
  slug: string
  title: string
  date: string
  excerpt?: string
  // optional picture for the blog list: `thumbnail:` in the frontmatter, else the share `image:`
  thumbnail?: string
  // the share picture, when the post sets its own
  image?: string
}

const today = new Date().toISOString().slice(0, 10)

export const posts: Post[] = Object.entries(modules)
  .filter(([, mod]) => mod.frontmatter?.visible !== false)
  .map(([path, mod]) => {
    const slug = path.replace('./', '').replace('.mdx', '')
    const fm = mod.frontmatter ?? {}
    return {
      slug,
      title: fm.title ?? slug,
      date: fm.date ?? slug,
      excerpt: fm.excerpt,
      thumbnail: fm.thumbnail ?? fm.image,
      image: fm.image,
    }
  })
  .filter(p => p.date <= today)
