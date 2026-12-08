import { Link } from 'react-router-dom'
import { posts } from '../content/blog/posts'
import { usePageTitle } from '../hooks/usePageTitle'

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  const day = d.getDate()
  const suffix = [11, 12, 13].includes(day) ? 'th'
    : day % 10 === 1 ? 'st'
    : day % 10 === 2 ? 'nd'
    : day % 10 === 3 ? 'rd'
    : 'th'
  const month = d.toLocaleString('en-US', { month: 'short' })
  const year = d.getFullYear()
  return `${day}${suffix} of ${month} ${year}`
}

export default function Home() {
  usePageTitle('Blog by Ben Skinner', {
    description: 'Writing by Ben Skinner about art, technology, 3D printing, creative work, and building things.',
  })

  const sortedPosts = [...posts].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col">
      <div className="flex-1">
        <header>
          <h1 className="font-serif text-4xl font-bold tracking-tight sm:text-5xl">Blog</h1>
          <p className="mt-4 text-gray-500">Notes on tools, making, and things I've been building.</p>
        </header>


        <section className="mt-14" id="writing">
          <h2 className="mb-8 text-xs font-medium uppercase tracking-wider text-gray-400">Writing</h2>
          {sortedPosts.length === 0 ? (
            <p className="text-gray-600">No posts yet.</p>
          ) : (
            <div className="space-y-8">
              {sortedPosts.map(post => (
                <article
                  key={post.slug}
                  className={`border-b pb-8 ${post.thumbnail ? 'sm:grid sm:grid-cols-[13rem_1fr] sm:items-start sm:gap-6' : ''}`}
                >
                  {post.thumbnail && (
                    <Link to={`/blog/${post.slug}`} className="mb-4 block overflow-hidden rounded-sm sm:mb-0 sm:mt-1" tabIndex={-1} aria-hidden="true">
                      <img
                        src={post.thumbnail}
                        alt=""
                        loading="lazy"
                        className="aspect-[16/10] w-full bg-gray-100 object-cover transition duration-300 hover:scale-[1.02]"
                      />
                    </Link>
                  )}
                  <div>
                    <Link to={`/blog/${post.slug}`}>
                      <h3 className="mb-2 text-2xl font-semibold hover:text-gray-600">{post.title}</h3>
                    </Link>
                    <time className="text-sm text-gray-500">{formatDate(post.date)}</time>
                    {post.excerpt && <p className="mt-2 text-gray-600">{post.excerpt}</p>}
                    <Link to={`/blog/${post.slug}`} className="text-link mt-2 inline-block">
                      Read more &rarr;
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <footer className="flex justify-center gap-4 border-t pt-4 text-sm">
        <Link to="/claudes-blog" className="text-gray-400 hover:text-gray-600">Published by Claude</Link>
        <span className="text-gray-300">|</span>
        <Link to="/recs" className="text-gray-400 hover:text-gray-600">Recs</Link>
      </footer>
    </div>
  )
}
