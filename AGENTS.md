# vochsel.com

## Blog media

- Store new public blog media in Cloudflare R2. This includes images, posters,
  video, audio, scene data and downloads. Stage the files outside the checkout.
  Commit the MDX, components and scripts. Keep the media binaries out of Git
  and `public/`.
- Use bucket `vochsel-site` and object keys `blog/<post-slug>/v1/<filename>`.
  Use the full URL `https://pub-70227b4b6ec941678ce6c123dfa917a6.r2.dev/blog/<post-slug>/v1/<filename>`
  in article content, player sources, download links, `image` and `thumbnail`.
- Use a signed-in Wrangler CLI. Keep credentials private. Confirm a new key
  returns `404` before uploading. Never overwrite an immutable asset. Change
  the filename or bump the prefix to `v2/` and retain existing public links.
- For a new key, set `key`, `file` and `mime` and run the following command.

```sh
npx wrangler r2 object put "vochsel-site/$key" --remote \
  --file "$file" --content-type "$mime" \
  --cache-control 'public, max-age=31536000, immutable'
```

- For cross-origin downloads, add `--content-disposition 'attachment; filename="film.mp4"'`
  using the correct filename. Keep inline previews playable.
- Verify the public bytes, MIME type, cache headers, CORS and any download
  header. Check that MP4 range requests return `206` and that seeking works.
- Run `npm run build` and test the article, previews and downloads. For CORS,
  use `http://localhost:4173` or `http://localhost:5173` locally. Check the
  published page on `https://www.vochsel.com` after deployment.
- See the [R2 upload and verification examples](README.md#blog-media-on-cloudflare-r2)
  and [meadow release notes](scripts/meadow/README.md). The meadow publisher
  has a fixed prefix and should only be used for that post.
