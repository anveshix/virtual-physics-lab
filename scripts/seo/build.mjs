// Post-build step: one real HTML file per route (GitHub Pages serves 404 for client-side routes otherwise),
// with its own title, description, readable text, plus sitemap.xml and 404.html.
import { copyFileSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyHead, bodyHtml, clip, emit, problems, sitemap, siteUrl } from './lib.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const dist = root + 'dist/';
const repo = 'virtual-physics-lab';
const cfg = { repo, site: siteUrl(repo), siteName: 'Virtual Physics Lab', image: 'og.png', credit: '© PP Creations © Paras Pranav', googleVerification: '' };

const field = (src, key) => {
  const m = src.match(new RegExp(`\\b${key}: ("(?:\\\\.|[^"\\\\])*")`));
  return m ? JSON.parse(m[1]) : '';
};
const dir = root + 'src/simulations/experiments/';
const experiments = readdirSync(dir)
  .filter((f) => f.endsWith('.meta.ts'))
  .sort()
  .map((f) => {
    const src = readFileSync(dir + f, 'utf8');
    return Object.fromEntries(['slug', 'title', 'shortTitle', 'aim', 'unit', 'chapter'].map((k) => [k, field(src, k)]));
  });

const home = { name: 'Virtual Physics Lab', path: '' };
const all = { name: 'Simulators', path: 'simulators/' };
const pathOf = (e) => `simulators/physics/${e.slug}/`;
const items = (list) => list.map((e) => ({ text: e.shortTitle, path: pathOf(e) }));
const units = [...new Set(experiments.map((e) => e.unit))];
// unit names exactly as the app shows them (src/data/units.ts)
const UNIT_LABELS = Object.fromEntries(
  [...readFileSync(root + 'src/data/units.ts', 'utf8').matchAll(/slug: '([^']+)',[\s\S]*?label: '((?:\\.|[^'\\])*)'/g)].map((m) => [m[1], m[2].replace(/\\'/g, "'")]),
);
const unitName = (u) => UNIT_LABELS[u] ?? experiments.find((e) => e.unit === u).chapter;
const byUnit = units.map((u) => ({ heading: unitName(u), items: items(experiments.filter((e) => e.unit === u)) }));
const listPage = (path, title, description, h1) => ({ path, title, description, h1, crumbs: [home], sections: byUnit });

const pages = [
  listPage('simulators/', 'Class 12 Physics Simulators, Free Online | Virtual Physics Lab', 'All interactive CBSE Class XII physics simulations: change the controls, read the instruments, plot the graph.', 'Class XII physics simulators'),
  listPage('simulators/physics/', 'Physics Experiment Simulations for Class 12 | Virtual Physics Lab', 'Browse CBSE Class XII physics experiment simulations unit by unit, with real numerical models and a lab notebook.', 'Physics experiment simulations'),
  listPage('class-12/', 'CBSE Class 12 Physics Lab 2026-27 | Virtual Physics Lab', 'CBSE Class XII physics, unit by unit, as interactive experiments you can run in the browser.', 'CBSE Class XII Physics (2026-27)'),
  { path: 'practicals/', title: 'Class 12 Physics Practicals Online | Virtual Physics Lab', description: 'CBSE Class XII physics board practicals as virtual experiments with apparatus, readings, graphs and viva practice.', h1: 'Class XII physics practicals', crumbs: [home], sections: byUnit },
  { path: 'practicals/section-a/', title: 'Class 12 Physics Practicals, Section A | Virtual Physics Lab', description: 'Section A of the CBSE Class XII physics practicals as virtual experiments you can perform and record online.', h1: 'Practicals: Section A', crumbs: [home] },
  { path: 'practicals/section-b/', title: 'Class 12 Physics Practicals, Section B | Virtual Physics Lab', description: 'Section B of the CBSE Class XII physics practicals as virtual experiments you can perform and record online.', h1: 'Practicals: Section B', crumbs: [home] },
  { path: 'about/', title: 'About the Virtual Physics Lab', description: 'What the Virtual Physics Lab is: interactive CBSE Class XII physics experiments driven by real numerical models.', h1: 'About the Virtual Physics Lab', crumbs: [home] },
  ...units.map((u) => ({
    path: `class-12/${u}/`,
    name: unitName(u),
    title: clip(`${unitName(u).split('·').pop().trim()}: Class 12 Physics Experiments`, 70),
    description: clip(`CBSE Class XII Physics, ${unitName(u)}: ${experiments.filter((e) => e.unit === u).map((e) => e.shortTitle).join(', ')}.`),
    h1: unitName(u),
    crumbs: [home, all],
    sections: byUnit.filter((s) => s.heading === unitName(u)),
  })),
  ...experiments.map((e) => ({
    path: pathOf(e),
    level: 'Class XII',
    name: e.shortTitle,
    title: clip(e.shortTitle, 43) + ' | Class 12 Physics Simulator',
    description: clip(`${e.shortTitle}: ${e.aim} Free interactive CBSE Class XII physics simulation.`),
    h1: e.title,
    intro: e.aim,
    crumbs: [home, all, { name: unitName(e.unit), path: `class-12/${e.unit}/` }],
    sections: [{ heading: 'More experiments in this unit', items: items(experiments.filter((x) => x.unit === e.unit && x !== e)) }],
  })),
];

const bad = problems(pages);
if (bad.length) throw new Error('SEO problems:\n' + bad.join('\n'));

const template = readFileSync(dist + 'index.html', 'utf8');
const MOUNT = '<div id="root"></div>';
if (!template.includes(MOUNT)) throw new Error('index.html: mount point not found');
// React replaces this content when it starts; a crawler or a reader without JavaScript still sees it.
const render = (page) =>
  applyHead(template, cfg, page).replace(MOUNT, () => `<div id="root">${bodyHtml(cfg, page, '/virtual-physics-lab/')}</div>`);

const homePage = {
  path: '',
  name: 'Virtual Physics Lab',
  title: 'Virtual Physics Lab: Free CBSE Class 12 Physics Simulations',
  description: 'Free CBSE Class XII physics lab online: interactive experiments and board practicals with instruments, graphs and a lab notebook.',
  h1: 'Virtual Physics Lab: CBSE Class XII',
  sections: [{ heading: 'Start here', items: [{ text: 'All simulators', path: 'simulators/' }, { text: 'Practicals', path: 'practicals/' }] }, ...byUnit],
};
const files = { 'sitemap.xml': sitemap(cfg, ['', ...pages.map((p) => p.path)]), '404.html': template.replace('<head>', '<head><meta name="robots" content="noindex">'), 'index.html': render(homePage) };
for (const p of pages) files[`${p.path}index.html`] = render(p);
emit(dist, files, false);
console.log(`SEO: ${pages.length + 1} URLs written to dist`);
