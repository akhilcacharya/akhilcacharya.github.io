import type { ReactNode } from "react";
import type { Post } from "./posts";
import { site } from "./site";

const FONTS =
  "https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Inter:wght@400;600&display=swap";

function Page(props: { title: string; description?: string; path: string; children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{props.title}</title>
        {props.description && <meta name="description" content={props.description} />}
        <link rel="canonical" href={site.url + props.path} />
        <link rel="alternate" type="application/rss+xml" title={`${site.name}'s blog`} href="/blog/feed.xml" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONTS} />
        <link rel="stylesheet" href="/blog/blog.css" />
      </head>
      <body>
        <div className="wrap">
          <header className="top">
            <a href="/">{site.name}</a>
            <nav>
              <a href="/blog/">blog</a>
              <a href="/blog/feed.xml">rss</a>
            </nav>
          </header>
          <main>{props.children}</main>
        </div>
      </body>
    </html>
  );
}

function PostDate({ date }: { date: string }) {
  const nice = new Date(date + "T00:00:00Z").toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  return <time dateTime={date}>{nice}</time>;
}

export function BlogIndex({ posts }: { posts: Post[] }) {
  return (
    <Page title={`Blog · ${site.name}`} description={`Writing by ${site.name}.`} path="/blog/">
      <h1 className="page-title">Blog</h1>
      {posts.length === 0 && <p className="muted">Nothing here yet.</p>}
      <ul className="post-list">
        {posts.map((post) => (
          <li key={post.slug}>
            <PostDate date={post.date} />
            <div>
              <a href={`/blog/${post.slug}/`}>
                {post.title}
                {post.draft && <span className="draft">draft</span>}
              </a>
              {post.summary && <p>{post.summary}</p>}
            </div>
          </li>
        ))}
      </ul>
    </Page>
  );
}

export function PostPage({ post }: { post: Post }) {
  return (
    <Page title={`${post.title} · ${site.name}`} description={post.summary} path={`/blog/${post.slug}/`}>
      <article>
        <header className="post-head">
          <h1>{post.title}</h1>
          <PostDate date={post.date} />
          {post.draft && <span className="draft">draft</span>}
        </header>
        <div className="post-body" dangerouslySetInnerHTML={{ __html: post.html }} />
      </article>
      <footer className="post-foot">
        <a href="/blog/">← all posts</a>
      </footer>
    </Page>
  );
}
