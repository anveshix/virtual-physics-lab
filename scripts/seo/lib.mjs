// SEO kit (खोज अनुकूलन) shared by the five Anveshix learning apps: the same file is copied into each repo.
// Pure text generation, no dependencies. A repo's build.mjs supplies the data; this file turns it into
// static crawlable pages, <head> tags, sitemap.xml and checks. © Paras Pranav.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const ORIGIN = 'https://anveshix.github.io';

/** Sister apps: every generated page links to the others, so Google can walk from one site to all five. */
export const NETWORK = [
  { repo: 'Anvexia-Science-flipbook', name: 'Anvexia Science Flipbook (Class IX–X)' },
  { repo: 'ifinite-horizon', name: 'Infinite Horizons: Science in 3D (Class IX–X)' },
  { repo: 'virtual-physics-lab', name: 'Virtual Physics Lab (Class XII)' },
  { repo: 'cbse-economics-simulator', name: 'EconSim Pro: Economics (Class XI–XII)' },
  { repo: 'accounting-universe', name: 'Accounting Universe: Accountancy (Class XI–XII)' },
];

export const siteUrl = (repo) => `${ORIGIN}/${repo}/`;

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const slug = (s) =>
  String(s)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
    .replace(/-+$/, '');

/** Cut at a word boundary so a snippet never ends mid-word. */
export function clip(s, max = 158) {
  const t = String(s).replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  return t.slice(0, max - 1).replace(/[\s,;:·(–—-]+\S*$/, '') + '…';
}

const ld = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

/** Canonical, Open Graph, Twitter and structured data for one URL. */
export function headTags(cfg, page) {
  const url = cfg.site + page.path;
  const image = cfg.site + (cfg.image ?? 'og.png');
  const graph = [
    {
      '@type': page.path === '' ? 'WebApplication' : 'LearningResource',
      name: page.name ?? page.title,
      description: page.description,
      url,
      inLanguage: ['en-IN', 'hi-IN'],
      isAccessibleForFree: true,
      ...(page.path === '' ? { applicationCategory: 'EducationalApplication', operatingSystem: 'Any (web browser)' } : {}),
      ...(page.level ? { educationalLevel: page.level } : {}),
      author: { '@type': 'Person', name: 'Paras Pranav' },
    },
  ];
  if (page.crumbs?.length) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [...page.crumbs, { name: page.name ?? page.title, path: page.path }].map((c, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: c.name,
        item: cfg.site + c.path,
      })),
    });
  }
  return [
    `<link rel="canonical" href="${esc(url)}">`,
    cfg.googleVerification ? `<meta name="google-site-verification" content="${esc(cfg.googleVerification)}">` : '',
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${esc(cfg.siteName)}">`,
    `<meta property="og:locale" content="en_IN">`,
    `<meta property="og:title" content="${esc(page.title)}">`,
    `<meta property="og:description" content="${esc(page.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(image)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    ld({ '@context': 'https://schema.org', '@graph': graph }),
  ]
    .filter(Boolean)
    .join('\n');
}

const BEGIN = '<!-- seo:begin -->';
const END = '<!-- seo:end -->';

/** Rewrite <title>, meta description and the seo block of an existing HTML document. Idempotent. */
export function applyHead(html, cfg, page) {
  const cut = html.indexOf('</head>');
  if (cut < 0) throw new Error('no </head> in document');
  let head = html.slice(0, cut);
  const rest = html.slice(cut);
  head = head.replace(new RegExp(`${BEGIN}[\\s\\S]*?${END}\\n?`), '');
  // drop hand-written tags that the block now owns
  head = head.replace(/^[ \t]*<meta\s+property="og:[^>]*>[ \t]*\r?\n/gm, '');
  head = head.replace(/^[ \t]*<meta\s+name="twitter:[^>]*>[ \t]*\r?\n/gm, '');
  head = head.replace(/^[ \t]*<link\s+rel="canonical"[^>]*>[ \t]*\r?\n/gm, '');
  if (!/<title>[\s\S]*?<\/title>/.test(head)) throw new Error('no <title> in <head>');
  head = head.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(page.title)}</title>`);
  const desc = `<meta name="description" content="${esc(page.description)}">`;
  head = /<meta\s+name="description"/.test(head)
    ? head.replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, () => desc)
    : head + desc + '\n';
  return `${head}${BEGIN}\n${headTags(cfg, page)}\n${END}\n${rest}`;
}

const CSS = `:root{color-scheme:light dark}body{margin:0;font:17px/1.6 system-ui,"Segoe UI",Roboto,"Noto Sans","Noto Sans Devanagari",sans-serif}
main,header,footer{max-width:46rem;margin:auto;padding:1rem}h1{line-height:1.25;margin:.4rem 0}nav{font-size:.9rem}
.hi{opacity:.75}.open{display:inline-block;padding:.7rem 1.1rem;border:2px solid;border-radius:.6rem;font-weight:700;text-decoration:none}
li{margin:.25rem 0}footer{font-size:.9rem;border-top:1px solid;margin-top:2rem}`;

/** The visible body of a landing page. `up` is the relative prefix back to the site root. */
export function bodyHtml(cfg, page, up) {
  const link = (href) => (/^https?:/.test(href) ? href : href.startsWith('#') ? (up || './') + href : up + href || './');
  const crumbs = (page.crumbs ?? [])
    .map((c) => `<a href="${esc(link(c.path))}">${esc(c.name)}</a>`)
    .join(' › ');
  const item = (i) => {
    const text = `${esc(i.text)}${i.hi ? ` <span class="hi" lang="hi">(${esc(i.hi)})</span>` : ''}`;
    return `<li>${i.path !== undefined ? `<a href="${esc(link(i.path))}">${text}</a>` : text}</li>`;
  };
  const sections = (page.sections ?? [])
    .map(
      (s) =>
        `<section>\n<h2>${esc(s.heading)}</h2>\n${s.text ? `<p>${esc(s.text)}</p>\n` : ''}${
          s.items?.length ? `<ul>\n${s.items.map(item).join('\n')}\n</ul>\n` : ''
        }</section>`,
    )
    .join('\n');
  const others = NETWORK.filter((n) => n.repo !== cfg.repo)
    .map((n) => `<li><a href="${siteUrl(n.repo)}">${esc(n.name)}</a></li>`)
    .join('\n');
  return `<header><nav>${crumbs}</nav></header>
<main>
<h1>${esc(page.h1)}</h1>
${page.hi ? `<p class="hi" lang="hi">${esc(page.hi)}</p>\n` : ''}${page.intro ? `<p>${esc(page.intro)}</p>\n` : ''}${
    page.open ? `<p><a class="open" href="${esc(link(page.open.href))}">${esc(page.open.label)}</a></p>\n` : ''
  }${sections}
</main>
<footer>
<p>More free CBSE learning apps (और ऐप):</p>
<ul>
${others}
</ul>
<p>${esc(cfg.credit)}</p>
</footer>`;
}

/** A complete standalone landing page. */
export function standalonePage(cfg, page) {
  const up = '../'.repeat(page.path.split('/').filter(Boolean).length);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="author" content="Paras Pranav">
<meta name="rights" content="Proprietary. Copying, mirroring and AI training prohibited without written permission of the proprietor.">
<meta name="robots" content="noai, noimageai">
<title>${esc(page.title)}</title>
<meta name="description" content="${esc(page.description)}">
${headTags(cfg, page)}
<style>${CSS}</style>
</head>
<body>
${bodyHtml(cfg, page, up)}
</body>
</html>
`;
}

export function sitemap(cfg, paths) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `<url><loc>${esc(cfg.site + p)}</loc></url>`).join('\n')}
</urlset>
`;
}

export function robots(text, cfg) {
  const rest = text.replace(/^Sitemap:.*\r?\n?/gm, '').replace(/\s*$/, '');
  return `${rest}\n\nSitemap: ${cfg.site}sitemap.xml\n`;
}

/** Problems Google would punish: duplicate or over-long titles, duplicate descriptions, broken links. */
export function problems(pages) {
  const out = [];
  const seen = { path: new Set(), title: new Set(), description: new Set() };
  const paths = new Set(['', ...pages.map((p) => p.path)]);
  for (const p of pages) {
    for (const k of ['path', 'title', 'description']) {
      if (seen[k].has(p[k])) out.push(`duplicate ${k}: ${p[k]}`);
      seen[k].add(p[k]);
    }
    if (p.title.length > 70) out.push(`title over 70 characters: ${p.title}`);
    if (p.description.length < 50 || p.description.length > 160) out.push(`description not 50–160 characters: ${p.path}`);
    const links = [...(p.crumbs ?? []), ...(p.sections ?? []).flatMap((s) => s.items ?? [])];
    for (const l of links) if (l.path !== undefined && !paths.has(l.path.split('#')[0])) out.push(`broken link on ${p.path}: ${l.path}`);
  }
  return out;
}

/**
 * Write a set of files, or with `check` only report the ones that are out of date.
 * `files` maps a repo-relative path to its full text.
 */
export function emit(root, files, check) {
  const stale = [];
  for (const [rel, text] of Object.entries(files)) {
    const path = join(root, rel);
    if (existsSync(path) && readFileSync(path, 'utf8') === text) continue;
    stale.push(rel);
    if (check) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  return stale;
}

/** For repos whose pages are committed to git (no build step on deploy). */
export function runCommitted({ root, cfg, home, pages }) {
  const check = process.argv.includes('--check');
  const bad = problems(pages);
  if (bad.length) throw new Error('SEO problems:\n' + bad.join('\n'));
  const read = (rel) => readFileSync(join(root, rel), 'utf8');
  const files = {};
  for (const p of pages) files[`${p.path}index.html`] = standalonePage(cfg, p);
  if (home) files[home.file] = applyHead(read(home.file), cfg, home.page);
  files['sitemap.xml'] = sitemap(cfg, ['', ...pages.map((p) => p.path)]);
  files['robots.txt'] = robots(existsSync(join(root, 'robots.txt')) ? read('robots.txt') : 'User-agent: *\nAllow: /\n', cfg);
  const stale = emit(root, files, check);
  if (check && stale.length) {
    console.error(`SEO output is out of date, run the SEO build:\n${stale.join('\n')}`);
    process.exit(1);
  }
  console.log(check ? `SEO check OK: ${pages.length + 1} URLs` : `SEO: ${pages.length + 1} URLs, ${stale.length} file(s) written`);
}
