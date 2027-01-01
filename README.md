# vochsel.com

The [wiki](https://vochsel.com/wiki) collects notes on software and tools.
[Blog posts](https://vochsel.com/blog) live in `src/content/blog/` as MDX files.

## Blog media on Cloudflare R2

Upload new blog images, video, audio, downloadable files and 3D data to the
site's public R2 bucket. Keep the article, components and preparation scripts
in Git. Stage media outside the checkout so it stays out of `public/` and
the Vercel build.

| Setting | Value |
| --- | --- |
| Bucket | `vochsel-site` |
| Public origin | `https://pub-70227b4b6ec941678ce6c123dfa917a6.r2.dev` |
| Object key | `blog/<post-slug>/v1/<filename>` |
| Cache control | `public, max-age=31536000, immutable` |

### Upload

Use an authenticated Wrangler CLI with access to `vochsel-site`. Check the
bucket with `npx wrangler r2 bucket info vochsel-site`. Only upload material
intended for public access. Keep credentials out of the repository.

Choose a new key for each changed file. The CDN and browsers may retain a
cached copy for a year. For a new set of assets, use `v2/`, update the
references together and keep the previous URLs working.

This example uploads a streaming MP4. Set the slug and local file first.

```sh
origin='https://pub-70227b4b6ec941678ce6c123dfa917a6.r2.dev'
slug='your-post-slug'
file='../media/preview.mp4'
key="blog/$slug/v1/preview.mp4"
url="$origin/$key"

# A 404 means the key is unused. Investigate other errors before uploading.
curl -sSI "$url"
```

For an unused key, upload with `--remote` and the correct content type.

```sh
npx wrangler r2 object put "vochsel-site/$key" --remote \
  --file "$file" --content-type 'video/mp4' \
  --cache-control 'public, max-age=31536000, immutable'
```

Use `image/webp`, `image/jpeg` or the appropriate MIME type for other media.
For a file that should download when clicked, add
`--content-disposition 'attachment; filename="film.mp4"'` with its intended
filename. An HTML `download` attribute alone can be ignored across origins.
Leave that header off inline previews.

### Link and verify

Use the absolute public URL in MDX, components and the frontmatter fields
`image` and `thumbnail`. The URL starts at the object key under the public
origin. The bucket name only appears in the upload command.

```sh
curl -fsSI -H 'Origin: https://www.vochsel.com' "$url"
curl -fsS -H 'Range: bytes=0-1023' -D - -o /dev/null "$url"
curl -fsS "$url" | cmp "$file" -
npm run build
npm run preview -- --host localhost --port 4173 --strictPort
```

Check the content type, cache policy, content length, CORS and any attachment
header. For video, the range request should return `206` with a matching
`Content-Range`. Test playback, seeking and downloads in a browser. The
bucket allows GET and HEAD from `https://vochsel.com`,
`https://www.vochsel.com`, `http://localhost:4173` and `http://localhost:5173`.
Use one of those origins when testing browser requests.

The [meadow instructions](scripts/meadow/README.md) and
[upload script](scripts/meadow/publish.mjs) cover the versioned
`blog/walking-into-a-photo/v1/` release. That script targets the meadow
specifically. For a different article, use its own prefix.
