/**
 * Open-source work this lab builds on, shown on the About page and mirrored in
 * THIRD_PARTY_NOTICES.md. `use` says exactly what was taken: an idea (no code
 * copied — required for the GPL projects, as this repository is not GPL),
 * code shipped in the app, or a tool used only while building it.
 */
export interface Credit {
  name: string;
  by: string;
  url: string;
  licence: string;
  use: "idea" | "shipped" | "build";
  /** What it gave this lab, in one line. */
  gave: string;
}

export const CREDITS: Credit[] = [
  {
    name: "Least-Squares Regression",
    by: "PhET Interactive Simulations, University of Colorado Boulder",
    url: "https://github.com/phetsims/least-squares-regression",
    licence: "GPL-3.0",
    use: "idea",
    gave: "Plotting your own data with a best-fit line and its goodness of fit, as in the notebook graph.",
  },
  {
    name: "Lab",
    by: "The Concord Consortium",
    url: "https://github.com/concord-consortium/lab",
    licence: "MIT",
    use: "idea",
    gave: "Graphing recorded readings beside the model, with the axes chosen by the student.",
  },
  {
    name: "CircuitJS",
    by: "Paul Falstad and contributors",
    url: "https://github.com/pfalstad/circuitjs1",
    licence: "GPL-2.0",
    use: "idea",
    gave: "Leads coloured by potential and moving dots for current: the circuit bench conventions.",
  },
  {
    name: "simple-statistics",
    by: "Tom MacWright and contributors",
    url: "https://github.com/simple-statistics/simple-statistics",
    licence: "ISC",
    use: "build",
    gave: "Reference answers that test the notebook’s least-squares fit (tests only, not shipped).",
  },
  {
    name: "andrej-karpathy-skills",
    by: "multica-ai (forrestchang)",
    url: "https://github.com/multica-ai/andrej-karpathy-skills",
    licence: "MIT (declared)",
    use: "build",
    gave: "The coding guidelines this lab is built by: think first, keep it simple, change surgically, verify.",
  },
  {
    name: "React and React Router",
    by: "Meta Platforms; Remix Software",
    url: "https://github.com/facebook/react",
    licence: "MIT",
    use: "shipped",
    gave: "The interface and page routing.",
  },
  {
    name: "ogl",
    by: "Nathan Gordon and contributors",
    url: "https://github.com/oframe/ogl",
    licence: "Unlicense",
    use: "shipped",
    gave: "WebGL for the home-page field and the backdrop.",
  },
  {
    name: "anime.js",
    by: "Julian Garnier",
    url: "https://github.com/juliangarnier/anime",
    licence: "MIT",
    use: "shipped",
    gave: "Page reveal motion, which respects reduced-motion settings.",
  },
  {
    name: "three.js",
    by: "three.js authors",
    url: "https://github.com/mrdoob/three.js",
    licence: "MIT",
    use: "shipped",
    gave: "The optional 3D apparatus view, loaded when online.",
  },
  {
    name: "Inter, Space Grotesk, JetBrains Mono",
    by: "Rasmus Andersson; Florian Karsten; JetBrains",
    url: "https://github.com/rsms/inter",
    licence: "OFL-1.1",
    use: "shipped",
    gave: "Text, headings and instrument readouts.",
  },
];
