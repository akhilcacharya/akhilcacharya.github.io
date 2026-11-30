import type { ReactNode } from "react";
import type { Post } from "./posts";
import { site } from "./site";

const FONTS =
  "https://fonts.googleapis.com/css2" +
  "?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400" +
  "&family=Space+Mono:wght@400;700" +
  "&family=Inter:wght@400;500;600" +
  "&display=swap";

type PageProps = {
  title: string;
  description?: string;
  path: string;
  image?: string;
  article?: boolean;
  children: ReactNode;
};

function Page({ title, description, path, image, article, children }: PageProps) {
  const url = site.url + path;
  const imageUrl = image?.startsWith("/") ? site.url + image : image;
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#0a0a0a" />
        <title>{`${title} · ${site.name}`}</title>
        {description && <meta name="description" content={description} />}
        <link rel="canonical" href={url} />

        {/* How the link looks when shared */}
        <meta property="og:site_name" content={site.name} />
        <meta property="og:type" content={article ? "article" : "website"} />
        <meta property="og:title" content={title} />
        <meta property="og:url" content={url} />
        {description && <meta property="og:description" content={description} />}
        {imageUrl && <meta property="og:image" content={imageUrl} />}
        <meta name="twitter:card" content={imageUrl ? "summary_large_image" : "summary"} />

        <link rel="alternate" type="application/rss+xml" title={`${site.name}'s blog`} href="/blog/feed.xml" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONTS} />
        <link rel="stylesheet" href="/blog/blog.css" />
      </head>
      <body>
        <div className="wrap">
          <header className="top">
            <a href="/" className="name">
              {site.name}
            </a>
            <nav>
              <a href="/blog/">blog</a>
              <a href="/blog/feed.xml">rss</a>
            </nav>
          </header>
          <main>{children}</main>
          <footer className="bottom">
            <span>{site.name}</span>
            <nav>
              {site.links.map(([label, href]) => (
                <a key={label} href={href} rel="noopener">
                  {label}
                </a>
              ))}
            </nav>
          </footer>
        </div>
      </body>
    </html>
  );
}

function longDate(date: string) {
  return new Date(date + "T00:00:00Z").toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function shortDate(date: string) {
  return new Date(date + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function Meta({ post }: { post: Post }) {
  return (
    <>
      <time dateTime={post.date}>{longDate(post.date)}</time>
      <span className="sep">·</span>
      <span>{post.minutes} min read</span>
      {post.draft && <span className="draft">draft</span>}
    </>
  );
}

const href = (post: Post) => `/blog/${post.slug}/`;

const fromCollege = (post: Post) => post.date < site.collegeUntil;

// A clear note on posts written in college, on the blog page and on each such post.
function CollegeNote({ post }: { post?: Post }) {
  return (
    <aside className="college-note">
      <p className="label">From the archive</p>
      <p>
        {post
          ? `I wrote this in ${post.date.slice(0, 4)}, when I was in college. It's kept as it was written.`
          : "Everything below is from before 2021, when I was in college. It's kept as it was written."}
      </p>
    </aside>
  );
}

export function BlogIndex({ posts }: { posts: Post[] }) {
  const [latest, ...rest] = posts;

  const years = new Map<string, Post[]>();
  for (const post of rest) {
    const year = post.date.slice(0, 4);
    years.set(year, [...(years.get(year) ?? []), post]);
  }
  // The college note goes just above the first post from college.
  const firstCollegeYear = [...years].find(([, list]) => list.some(fromCollege))?.[0];

  return (
    <Page title="Blog" description={`Writing by ${site.name}.`} path="/blog/">
      <h1 className="page-title">Blog</h1>

      {!latest && <p className="empty">Nothing here yet.</p>}

      {latest && fromCollege(latest) && <CollegeNote />}

      {latest && (
        <a className="featured" href={href(latest)}>
          {latest.image && <img src={latest.image} alt={latest.imageAlt ?? ""} />}
          <div className="featured-text">
            <p className="meta">
              <span className="latest">Latest</span>
              <Meta post={latest} />
            </p>
            <h2>{latest.title}</h2>
            {latest.summary && <p className="summary">{latest.summary}</p>}
          </div>
        </a>
      )}

      {[...years].map(([year, list]) => (
        <section className="year" key={year}>
          {year === firstCollegeYear && !fromCollege(latest!) && <CollegeNote />}
          <h2>{year}</h2>
          <ul>
            {list.map((post) => (
              <li key={post.slug}>
                <a href={href(post)}>
                  <span className="title">
                    {post.title}
                    {post.draft && <span className="draft">draft</span>}
                  </span>
                  <time dateTime={post.date}>{shortDate(post.date)}</time>
                  {post.summary && <span className="summary">{post.summary}</span>}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}

type PostPageProps = { post: Post; newer?: Post; older?: Post };

export function PostPage({ post, newer, older }: PostPageProps) {
  return (
    <Page title={post.title} description={post.summary} path={href(post)} image={post.image} article>
      <article>
        <header className="post-head">
          <p className="meta">
            <Meta post={post} />
          </p>
          <h1>{post.title}</h1>
          {post.summary && <p className="dek">{post.summary}</p>}
        </header>
        {fromCollege(post) && <CollegeNote post={post} />}
        {post.image && (
          <figure className="cover">
            <img src={post.image} alt={post.imageAlt ?? ""} />
          </figure>
        )}
        <div className="post-body" dangerouslySetInnerHTML={{ __html: post.html }} />
      </article>

      <nav className="post-nav" aria-label="More posts">
        {older ? (
          <a href={href(older)} rel="prev">
            <span className="label">← Older</span>
            <span className="title">{older.title}</span>
          </a>
        ) : (
          <span />
        )}
        {newer ? (
          <a href={href(newer)} rel="next" className="next">
            <span className="label">Newer →</span>
            <span className="title">{newer.title}</span>
          </a>
        ) : (
          <a href="/blog/" className="next">
            <span className="label">Blog →</span>
            <span className="title">All posts</span>
          </a>
        )}
      </nav>
    </Page>
  );
}
