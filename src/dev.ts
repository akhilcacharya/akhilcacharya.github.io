// Local preview: builds the site (drafts included), serves dist/, and rebuilds
// whenever anything in posts/, public/ or src/ changes. Refresh to see edits.

import { watch } from "node:fs";
import { join, normalize } from "node:path";

const root = join(import.meta.dir, "..");
const out = join(root, "dist");

async function build() {
  // A fresh process each time, so template changes are picked up too.
  const proc = Bun.spawn(["bun", join(import.meta.dir, "build.tsx"), "--drafts"], {
    stdout: "inherit",
    stderr: "inherit",
  });
  await proc.exited;
}

let pending: Timer | undefined;
for (const dir of ["posts", "public", "src"]) {
  watch(join(root, dir), { recursive: true }, () => {
    clearTimeout(pending);
    pending = setTimeout(build, 100);
  });
}

await build();

const server = Bun.serve({
  port: Number(process.env.PORT ?? 3000),
  async fetch(req) {
    const path = normalize(decodeURIComponent(new URL(req.url).pathname));
    const file = Bun.file(join(out, path.endsWith("/") ? path + "index.html" : path));
    if (await file.exists()) return new Response(file);
    // /blog/some-post → /blog/some-post/, as GitHub Pages does
    if (await Bun.file(join(out, path, "index.html")).exists()) {
      return Response.redirect(path + "/", 301);
    }
    return new Response("Not found", { status: 404 });
  },
});

console.log(`Preview at ${server.url}`);
