// Only the creative brief, steering and edit decisions. The bracketed
// labels stand in for the original image attachments.
const prompts = [
  {
    title: 'The brief and the first renders',
    lines: [
      'ok - you\'re struggling to achieve photorealism - i think focus on threejs renderer and ts for now... unless rust can improve dramatically\n[Original photograph]\nI want to recreate this 1:1 - saving snapshots at every check to show a timelapse over time of getting closer and closer to realism',
      'entire recreation should be 3d at end of day',
      'examine and continue - there is still not enough detail in background or foreground',
      'like mid trees are not realistic enough, cant see grass on hill, etc\nnow add ambient animation to every element and do a slow camer amove forward through the scene',
    ],
  },
  {
    title: 'The first cut and the two choices',
    lines: [
      'final should be 4k, but forward into the first frame, and then showing quick timelaps back to first frame, then typing out the prompt, then timelaps back to the final results with a swipe back and fourth to show before and after',
      'Photograph ↔ finished 3D scene only',
      '“Recreate this photograph 1:1, entirely in 3D.”',
    ],
  },
  {
    title: 'Trees, light, the lens and the shed',
    lines: [
      'also - the trees in the bg still look like cards - they should be actual trees',
      'not the mountain ones',
      'still needs to be more realistic',
      'better - maybe its t he materail? more pbr transluceny? better hdri?',
      'still missing detail in the bg compared to original photo',
      '[Crops of the firs, the crag and the tree line]\nthese bits are just so much better in the photo - keep going, use the best lighting ,rendering, path treacing realtime translucency, gi approaches',
      'maybe theres also some lens distortion aberration going on and anti aliasying',
      'and subtle dof - it all just looks too sharp',
      'the shed needs more grunge too',
      'continue',
    ],
  },
  {
    title: 'A blank screen, a walk and the final edit',
    lines: [
      'ok - [Screenshot of the viewer failing to start WebGL 2]',
      'how much longer to render',
      'lets stop that',
      'Starting WebGL 2 — Chrome could not create a WebGL 2 context.\n\ncan you also add a camera move up and around to see the mountains in the bg to show its all 3d - maybe a 3d gradient of the wireframe too - but in a shorter 30s video for linkedin - minimal one line titles on bottom left, and also just 1080p for now',
      'and also change flying camera to a walking handheld phone kinda move',
      'ok almost there - instead of going back to step 1 - go back to the original photograph and write the prompt on that',
    ],
  },
]

export default function MeadowPrompts() {
  let first = 1
  return (
    <div className="not-prose my-7 divide-y divide-gray-200 border-y border-gray-200 dark:divide-gray-800 dark:border-gray-800">
      {prompts.map(({ title, lines }) => {
        const start = first
        first += lines.length
        return (
          <details key={title}>
            <summary className="cursor-pointer py-4 text-base font-medium">
              <span className="ml-1 mr-3 font-mono text-xs tabular-nums text-gray-500">{start}–{first - 1}</span>
              {title}
            </summary>
            <ol start={start} className="mb-5 ml-7 list-decimal space-y-3 text-[0.965rem] leading-relaxed marker:text-xs marker:text-gray-500 sm:ml-10">
              {lines.map((line, index) => (
                <li key={index} className="whitespace-pre-line pl-2">{line}</li>
              ))}
            </ol>
          </details>
        )
      })}
    </div>
  )
}
