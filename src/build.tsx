// Builds the whole site into dist/:
//   public/*            copied as-is (landing page, images, CNAME)
//   posts/<slug>.md  →  dist/blog/<slug>/index.html
//   dist/blog/index.html (post list), dist/blog/feed.xml (RSS), dist/blog/blog.css
//
// Run with --drafts to include posts marked `draft: true`.

import { cp, rm } from "node:fs/promises";
import { join } from "node:path";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BlogIndex, PostPage } from "./pages";
import { loadPosts, type Post } from "./posts";
import { site } from "./site";

const root = join(import.meta.dir, "..");
const out = join(root, "dist");
const drafts = process.argv.includes("--drafts");

const posts = await loadPosts(join(root, "posts"), { drafts });
await checkImages(posts);

await rm(out, { recursive: true, force: true });
await cp(join(root, "public"), out, { recursive: true });

// Every page, the copied landing page included, gets the analytics script.
const analytics = analyticsTag(site.goatcounter);
const withAnalytics = (page: string) => page.replace("</head>", analytics + "</head>");
for await (const file of new Bun.Glob("**/*.html").scan(join(root, "public"))) {
  const path = join(out, file);
  await Bun.write(path, withAnalytics(await Bun.file(path).text()));
}

const html = (page: ReactElement) =>
  withAnalytics("<!doctype html>\n" + renderToStaticMarkup(page));

await Promise.all([
  Bun.write(join(out, "blog/index.html"), html(<BlogIndex posts={posts} />)),
  Bun.write(join(out, "blog/blog.css"), Bun.file(join(import.meta.dir, "blog.css"))),
  Bun.write(join(out, "blog/feed.xml"), rss(posts.filter((p) => !p.draft))),
  // Posts are newest first, so the one before is newer and the one after is older.
  ...posts.map((post, i) =>
    Bun.write(
      join(out, "blog", post.slug, "index.html"),
      html(<PostPage post={post} newer={posts[i - 1]} older={posts[i + 1]} />),
    ),
  ),
]);

console.log(`Built ${posts.length} post${posts.length === 1 ? "" : "s"} into dist/`);

// GoatCounter's script counts page views without cookies. It ignores visits from
// localhost, so `bun run dev` previews don't count.
function analyticsTag(name: string): string {
  if (!name) return "";
  if (!/^[a-z0-9-]+$/.test(name)) {
    throw new Error(`site.goatcounter should be just the name, like "akhil", not "${name}"`);
  }
  return `<script data-goatcounter="https://${name}.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>`;
}

// Catch a mistyped image path now rather than as a broken image on the live site.
async function checkImages(posts: Post[]) {
  const missing: string[] = [];
  for (const post of posts) {
    const srcs = [...post.html.matchAll(/<img[^>]+src="(\/[^"/][^"]*)"/g)].map((m) => m[1]!);
    if (post.image?.startsWith("/")) srcs.push(post.image);
    for (const src of srcs) {
      if (!(await Bun.file(join(root, "public", decodeURI(src))).exists())) {
        missing.push(`posts/${post.slug}.md: ${src} is not in public/`);
      }
    }
  }
  if (missing.length) throw new Error("Missing images:\n  " + missing.join("\n  "));
}

function rss(posts: Post[]): string {
  const items = posts.map((p) => {
    const url = `${site.url}/blog/${p.slug}/`;
    const cover = p.image ? `<img src="${p.image}" alt="${xml(p.imageAlt ?? "")}" />` : "";
    return `    <item>
      <title>${xml(p.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(p.date + "T00:00:00Z").toUTCString()}</pubDate>
      <description>${xml(absoluteLinks(cover + p.html))}</description>
    </item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(site.name)}</title>
    <link>${site.url}/blog/</link>
    <description>${xml(`Writing by ${site.name}.`)}</description>
    <atom:link href="${site.url}/blog/feed.xml" rel="self" type="application/rss+xml"/>
${items.join("\n")}
  </channel>
</rss>
`;
}

// Feed readers don't know our domain, so "/img/x.png" must become "https://…/img/x.png".
function absoluteLinks(html: string): string {
  return html.replace(/(src|href)="\/(?!\/)/g, `$1="${site.url}/`);
}

function xml(s: string): string {
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
