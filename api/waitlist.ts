import { createHash, timingSafeEqual } from 'node:crypto'
import { neon } from '@neondatabase/serverless'

const variants = ['art', 'object', 'music']

function database() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set')
  return neon(url)
}

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function passwordMatches(given: string, expected: string) {
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(given), digest(expected))
}

// Join the waitlist.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as Record<string, unknown> | null
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const country = typeof body?.country === 'string' ? body.country.trim().toUpperCase() : ''
  const variant = typeof body?.variant === 'string' ? body.variant : ''
  const source = typeof body?.source === 'string' ? body.source.slice(0, 200) : null

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: 'Please enter a valid email address.' }, 400)
  }
  if (!/^[A-Z]{2}$/.test(country)) {
    return json({ error: 'Please choose a country.' }, 400)
  }
  if (!variants.includes(variant)) {
    return json({ error: 'Unknown waitlist.' }, 400)
  }

  try {
    // Early signups have no variant, so the first list that person joins claims that row.
    const [row] = await database()`
      with legacy as (
        update waitlist_signups
        set country = ${country}, variant = ${variant}
        where email = ${email}
          and variant is null
          and not exists (
            select 1 from waitlist_signups where email = ${email} and variant = ${variant}
          )
        returning id
      ), signup as (
        insert into waitlist_signups (email, country, variant, source)
        select ${email}, ${country}, ${variant}, ${source}
        where not exists (select 1 from legacy)
        on conflict (email, variant) do update set country = excluded.country
        returning xmax = 0 as inserted
      )
      select coalesce((select inserted from signup), false) as joined
    `
    return json({ status: row.joined ? 'joined' : 'already_joined' })
  } catch (error) {
    console.error('Waitlist signup failed', error)
    return json({ error: 'Something went wrong. Please try again.' }, 500)
  }
}

// List signups for the admin page.
export async function GET(request: Request) {
  const expected = process.env.ADMIN_PASSWORD
  const given = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
  if (!expected) {
    console.error('ADMIN_PASSWORD is not set')
    return json({ error: 'Admin is not set up.' }, 500)
  }
  // The admin page URI-encodes the password because headers can't carry every character.
  if (!passwordMatches(given, encodeURIComponent(expected))) {
    return json({ error: 'Unauthorized' }, 401)
  }

  try {
    const signups = await database()`
      select
        id::text as id,
        email,
        country,
        variant,
        source,
        (extract(epoch from created_at) * 1000)::float8 as "createdAt"
      from waitlist_signups
      order by created_at desc, id desc
    `
    return json(signups)
  } catch (error) {
    console.error('Waitlist listing failed', error)
    return json({ error: 'Could not load signups.' }, 500)
  }
}
