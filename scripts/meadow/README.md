# Alpine meadow media

The post at `/blog/walking-into-a-photo` uses the site's Cloudflare R2 bucket
`vochsel-site`. The public prefix for this release is
`https://pub-70227b4b6ec941678ce6c123dfa917a6.r2.dev/blog/walking-into-a-photo/v1/`.
This follows the versioned storage used by the [splat gallery](../../src/data/splats.ts)
and [motion viewer](../../src/motion/README.md). The custom domain list was empty
at publication. The bucket allows GET and HEAD from both site domains and
`http://localhost:4173` and `http://localhost:5173`.

The post shows the film and four turntables. Each video has a separate download. The standalone
viewer at `public/blog/walking-into-a-photo/meadow.html` stays available at its
original URL for existing links. It loads the baked lighting or the 3D point
data from R2 on demand.
The self-contained download is a separate HTML file in R2 containing both
renderers and their data. The downloads use `Content-Disposition: attachment`
so browser downloads work across origins. The MP4s, photos, article illustrations,
preview covers and 3D data are stored in R2. Keep the old media URLs in
`vercel.json` working when changing keys.

## Refresh the post

Start with the WURLD repository beside this checkout. The existing shoot in
`../wurld/shots/meadow` contains the film, numbered checks, archived source trees
and original photograph. The commands accept an absolute `MEADOW_DIR` and the
preparation script accepts `WURLD_WEB` if the repositories are laid out differently.
The normal site build has no dependency on the shoot or FFmpeg.

Run these commands from the site root for a fresh build. The capture step needs
a WebGL 2 workstation with the WURLD web dependencies and Playwright installed.
It reopens checks 64, 100 and 121 to make the matching pairs. The camera move
and film are reused.

```sh
export MEADOW_CDN='https://pub-70227b4b6ec941678ce6c123dfa917a6.r2.dev/blog/walking-into-a-photo/v1/'
(cd ../wurld/web && npm run meadow:bundle -- --online)
node scripts/meadow/prepare.mjs --capture
```

The media stage is `$MEADOW_DIR/online/cdn/v1`. The local viewer is copied
to `public/blog/walking-into-a-photo/`. Omit `--capture` to reuse the close-ups.
For a change limited to viewer controls, `--online --reuse-bake` can reuse
the existing lighting and 3D survey. Rebuild the samples after geometry,
lighting or lens changes.

## Refresh the turntables

Run from the site root with FFmpeg and FFprobe installed. The renderer saves
four silent 12-second loops and posters under `$MEADOW_DIR/turntables/`.
The staging script checks the originals and makes smaller inline copies.
Both versions are 720 × 720 at 30 fps.

```sh
(cd ../wurld/web && npm run meadow:turntables)
node scripts/meadow/turntables.mjs
```

To publish only these files, pass `turn-{trees,barn,grass,mountains}.{jpg,mp4}`
and `turn-{trees,barn,grass,mountains}-hq.mp4` to the publisher in Bash or Zsh.
The `-hq.mp4` files are the original downloads.

## Publish and check

Use the signed-in Wrangler CLI with access to the site's bucket. Set
`WRANGLER` to the executable path if needed. To publish only specific keys,
append their filenames to the publish command.

```sh
node scripts/meadow/publish.mjs
npm run build
npm run preview -- --host localhost --port 4173 --strictPort
```

The publisher checks for conflicts, verifies MIME type, CORS and download
headers and compares the uploaded bytes. It refuses to replace existing
objects with different contents. The cache policy is one year, immutable.
Use a new filename or version prefix for changed assets. Update the player,
article metadata, viewer resource URLs, preparation script and redirects
together when bumping the prefix.

In Chrome, check the film's 720p and 1080p switch mid-playback, both downloads,
the six comparisons and jumps in the archive. Check each turntable loops in
view and pauses out of view. With reduced motion enabled, check the player
waits for a tap. Test all four MP4 downloads. The post should load no 3D
viewer or scene data. Test the standalone viewer separately with hardware
acceleration enabled and disabled.
Append `?cpu=1` to the viewer URL to force the CPU renderer. Open the downloaded
HTML without a network connection and try the camera menu and HQ switch.
The WURLD command `node test/meadow.mjs --online` in `web/` checks both
paths, including a browser refusing all WebGL context attempts.
