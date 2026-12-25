import Waitlist from '../components/Waitlist'
import { usePageTitle } from '../hooks/usePageTitle'

const objectStudies = [
  {
    src: '/objects/smart-drink-coaster.webp',
    alt: 'Green stone-like smart drink coaster with a subtle display',
  },
  {
    src: '/objects/ambient-wall-display.webp',
    alt: 'Circular stone-like smart home display mounted on a wall',
  },
  {
    src: '/objects/bedside-smart-display.webp',
    alt: 'Pink stone-like circular smart display on a bedside table',
  },
  {
    src: '/objects/smart-speaker-display.webp',
    alt: 'Pink stone-like smart speaker with an integrated display',
  },
]

const lampStudies = [
  {
    src: '/objects/lamp-weather.webp',
    alt: 'Rounded stone-like table lamp with a circular display showing the weather',
    width: 1254,
    height: 1254,
  },
  {
    src: '/objects/lamp-calendar.webp',
    alt: 'Glossy rounded table lamp with a circular display showing an upcoming event',
    width: 1254,
    height: 1254,
  },
  {
    src: '/objects/lamp-ribbed-glass.webp',
    alt: 'Ribbed glass table lamp with a glowing circular display showing a moonlit landscape',
    width: 1122,
    height: 1402,
  },
  {
    src: '/objects/lamp-tall-ceramic.webp',
    alt: 'Tall cream table lamp with a circular display showing misty hills',
    width: 1122,
    height: 1402,
  },
]

export default function Objects() {
  usePageTitle('Smart Home Object Concepts by Ben Skinner', {
    description: 'Smart-home objects and product concepts by Ben Skinner, exploring ambient displays, speakers, and everyday interfaces.',
  })

  return (
    <article className="pb-6 sm:pb-12">
      <header className="max-w-2xl">
        <h1 className="font-serif text-4xl font-bold tracking-tight sm:text-5xl">Objects for the home</h1>
        <p className="mt-5 text-lg leading-8 text-gray-600">
          I'm working on a small collection of beautifully designed smart-home pieces. Useful, connected objects that feel like part of the room rather than another gadget asking for attention.
        </p>
        <p className="mt-4 text-sm leading-6 text-gray-500">
          These are early studies. Materials, shapes, and exactly what they do are still being worked out.
        </p>
      </header>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {objectStudies.map((image, index) => (
          <img
            key={image.src}
            className="site-media aspect-square w-full object-cover"
            src={image.src}
            alt={image.alt}
            width="1254"
            height="1254"
            loading={index === 0 ? 'eager' : 'lazy'}
          />
        ))}
      </div>

      <section className="mt-16" aria-labelledby="lamps-heading">
        <h2 id="lamps-heading" className="font-serif text-3xl font-bold tracking-tight">Lamps</h2>
        <p className="mt-3 max-w-2xl leading-7 text-gray-600">
          Table lamps with a small round display set into the base, for the weather, what's next in the day, or just a quiet landscape.
        </p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {lampStudies.map((image) => (
            <img
              key={image.src}
              className="site-media h-auto w-full"
              src={image.src}
              alt={image.alt}
              width={image.width}
              height={image.height}
              loading="lazy"
            />
          ))}
        </div>
      </section>

      <Waitlist variant="object" source="objects-page" />
    </article>
  )
}
