# akhilcacharya.com

A landing page plus a blog. Posts are Markdown files in `posts/`. A Bun script turns them into
plain HTML at build time, and GitHub Actions deploys the result on every push to `master`.

## Write a post

Add `posts/my-post.md`. The file name becomes the URL: `/blog/my-post/`.

```markdown
---
title: My post
date: 2026-11-30
summary: One line shown under the title. Optional.
image: /img/my-post.jpg # optional cover image, kept in public/img/
imageAlt: What the cover image shows
draft: true # optional; drafts show in the preview but never go live
---

Write here. Code blocks with a language (```go) get coloured at build time.
Put images in public/img/ and link them as /img/name.png.
```

## Preview

```sh
bun install
bun run dev     # http://localhost:3000, rebuilds when you save; shows drafts
bun run build   # writes the live site to dist/
```

## Analytics

Page views go to [GoatCounter](https://www.goatcounter.com). It sets no cookies, so the site
needs no cookie banner. Set your GoatCounter name in `src/site.ts` (`goatcounter: "name"`) and
every page gets the script; leave it empty to turn it off. Local previews are never counted.
To stop counting your own visits, open `akhilcacharya.com/#toggle-goatcounter` once in each
browser you use.

## Landing page proteins

The landing page folds real proteins from the [Protein Data Bank](https://www.rcsb.org):
FOXP2 holding DNA, calmodulin, green fluorescent protein, myoglobin and ubiquitin. Tapping
(or clicking) unfolds one and folds the next; tilting a phone turns it. Colours show what
each part of the chain is made of, oily parts fold in first, helices and sheets are drawn
thicker, and loops wobble as much as the experiment measured.

The page reads `public/proteins.json`, which `bun run proteins` builds from the list at the
top of `src/proteins.ts`. Run it after changing that list and commit the result.

## Layout

- `posts/` — the Markdown posts
- `public/` — copied as-is: the landing page, images, CNAME
- `src/build.tsx` — the build; `src/pages.tsx` — the React page templates
- `src/blog.css` — blog styles
