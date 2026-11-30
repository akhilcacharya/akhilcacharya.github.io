import { readdir } from "node:fs/promises";
import { basename, join } from "node:path";
import { codeToHtml } from "shiki";

export type Post = {
  slug: string; // file name without .md; also the URL: /blog/<slug>/
  title: string;
  date: string; // YYYY-MM-DD
  summary?: string;
  image?: string; // cover image, e.g. /img/cover.jpg
  imageAlt?: string;
  draft: boolean;
  minutes: number; // reading time
  html: string;
};

const HEADER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Reads every .md file in `dir`, newest first. Drafts are left out unless asked for.
export async function loadPosts(dir: string, { drafts = false } = {}): Promise<Post[]> {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".md"));
  const posts = await Promise.all(files.map((f) => loadPost(join(dir, f))));
  return posts
    .filter((p) => drafts || !p.draft)
    .sort((a, b) => b.date.localeCompare(a.date));
}

async function loadPost(path: string): Promise<Post> {
  const text = await Bun.file(path).text();
  const header = text.match(HEADER);
  if (!header) throw new Error(`${path}: must start with a --- header block`);

  const meta = (Bun.YAML.parse(header[1] ?? "") ?? {}) as Record<string, unknown>;
  const { title, date, summary, image, imageAlt, draft } = meta;
  if (typeof title !== "string" || !title) throw new Error(`${path}: needs a title`);
  if (typeof date !== "string" || !DATE.test(date)) {
    throw new Error(`${path}: date must look like 2026-11-30`);
  }

  const body = text.slice(header[0].length);
  const html = Bun.markdown.html(body, { autolinks: true, headings: { ids: true } });

  return {
    slug: basename(path, ".md"),
    title,
    date,
    summary: str(summary),
    image: str(image),
    imageAlt: str(imageAlt),
    draft: draft === true,
    minutes: readingMinutes(html),
    html: await colorCode(html),
  };
}

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

// About 230 words a minute, not counting code and tables, which people skim.
function readingMinutes(html: string): number {
  const prose = html
    .replace(/<(pre|table)[\s\S]*?<\/\1>/g, " ")
    .replace(/<[^>]+>/g, " ");
  const words = prose.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}

// Bun's Markdown output marks fenced code as <pre><code class="language-x">.
// Swap each of those for Shiki's coloured version, done once here at build time.
const CODE_BLOCK = /<pre><code class="language-([^"\s]+)">([\s\S]*?)<\/code><\/pre>/g;

async function colorCode(html: string): Promise<string> {
  const blocks = [...html.matchAll(CODE_BLOCK)];
  const colored = await Promise.all(
    blocks.map(([, lang, code]) => highlight(unescape(code!).trimEnd(), lang!)),
  );
  let i = 0;
  return html.replace(CODE_BLOCK, () => colored[i++]!);
}

async function highlight(code: string, lang: string): Promise<string> {
  const theme = "vitesse-dark";
  try {
    return await codeToHtml(code, { lang, theme });
  } catch {
    return codeToHtml(code, { lang: "text", theme }); // language Shiki doesn't know
  }
}

function unescape(s: string): string {
  return s
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&");
}
