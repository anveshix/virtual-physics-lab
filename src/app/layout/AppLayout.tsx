import { lazy, Suspense, type ReactNode } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { AuroraBackdrop } from "@/lab/fx/AuroraBackdrop";

// Three.js is heavy; only pull it in for the Home page, where the glassmorphism
// hero lives. Everywhere else the lighter ogl AuroraBackdrop stays in play, and
// experiment pages (which need the GPU for the apparatus) get neither.
const GlassBackdrop = lazy(() =>
  import("@/lab/fx/GlassBackdrop").then((m) => ({ default: m.default })),
);
import { BRAND } from "@/app/branding/brand";
import { Icons } from "@/components/common/Icons";
import { usePreferences } from "@/app/providers/PreferencesProvider";
import { useT } from "@/i18n";
import { useAudioUnlock } from "@/lab/audio";
import { CONSTANTS } from "@/physics-engine/constants";
import { formatNumber } from "@/utils/format";

/** Shown while a code-split route or experiment module is loading. */
export function RouteFallback() {
  return (
    <div className="route-fallback" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>Loading apparatus…</span>
    </div>
  );
}

const NAV = [
  { to: "/", label: "nav.home", end: true },
  { to: "/class-12", label: "nav.class12", end: false },
  { to: "/simulators", label: "nav.simulators", end: false },
  { to: "/practicals", label: "nav.practicals", end: false },
  { to: "/about", label: "nav.about", end: false },
] as const;

/** The animated brand mark: a nucleus with two tilted orbits. */
function BrandMark() {
  return (
    <svg className="vpl-mark" viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="bm-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#5ef0ff" />
          <stop offset="100%" stopColor="#9d8cff" />
        </linearGradient>
      </defs>
      {[0, 60, -60].map((tilt, i) => (
        <g key={tilt} transform={`rotate(${tilt} 16 16)`}>
          <ellipse
            className={`bm-orbit bm-orbit-${i + 1}`}
            cx="16"
            cy="16"
            rx="13"
            ry="5.2"
            fill="none"
            stroke="url(#bm-g)"
            strokeWidth="1.6"
          />
        </g>
      ))}
      <circle cx="16" cy="16" r="2.8" fill="#ffd257" />
    </svg>
  );
}

export function AppLayout({ children }: { children?: ReactNode }) {
  const prefs = usePreferences();
  const t = useT();
  const { pathname } = useLocation();
  // Browsers refuse to start an AudioContext outside a gesture, so the shell
  // arms it once rather than every control that might make a noise.
  useAudioUnlock(prefs.sound, prefs.volume);
  // On an experiment the GPU and the student's attention belong to the
  // apparatus: no animated backdrop at all, just a calm, flat dark bench.
  const onExperiment = /\/simulators\/physics\/[^/]+/.test(pathname);
  const isHome = pathname === "/" || pathname === "";

  return (
    <div className={`app${onExperiment ? " is-experiment" : ""}`}>
      {/* High contrast means nothing glowing behind the text, either. The
          Home page gets the richer three.js glass hero; every other route keeps
          the lighter ogl aurora; experiment pages get a calm, flat bench. */}
      {onExperiment || prefs.contrast ? null : isHome ? (
        <Suspense fallback={null}>
          <GlassBackdrop />
        </Suspense>
      ) : (
        <AuroraBackdrop />
      )}
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <div className="shell-width header-inner glass">
          <Link to="/" className="brand" aria-label={`${BRAND.name} — home`}>
            <BrandMark />
            <span className="brand-text">
              <b>{BRAND.name}</b>
              <i>Class XII · {BRAND.year}</i>
            </span>
          </Link>
          <nav className="app-nav" aria-label="Main">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `nav-link${isActive ? " is-active" : ""}`
                }
              >
                {t(n.label as Parameters<typeof t>[0])}
              </NavLink>
            ))}
          </nav>
          <div className="header-actions">
            <button
              type="button"
              className="hbtn"
              onClick={() => prefs.setLang(prefs.lang === "en" ? "hi" : "en")}
              aria-label={
                prefs.lang === "en" ? "Switch to Hindi" : "अंग्रेज़ी में देखें"
              }
              title={prefs.lang === "en" ? "हिन्दी" : "English"}
            >
              <Icons.Globe width={15} height={15} />
              <span className="hbtn-text">
                {prefs.lang === "en" ? "हि" : "EN"}
              </span>
            </button>
            <button
              type="button"
              className="hbtn"
              aria-pressed={prefs.sound}
              // Sound is off until it is asked for: a lab that makes noise on
              // load is a lab a student mutes for good. The first click is also
              // the gesture the browser needs before an AudioContext may start.
              onClick={() => prefs.setSound(!prefs.sound)}
              aria-label={
                prefs.sound
                  ? "Turn apparatus sound off"
                  : "Turn apparatus sound on"
              }
              title={prefs.sound ? "Sound on" : "Sound off"}
            >
              {prefs.sound ? (
                <Icons.Speaker width={15} height={15} />
              ) : (
                <Icons.SpeakerMute width={15} height={15} />
              )}
            </button>
            <button
              type="button"
              className="hbtn"
              aria-pressed={prefs.contrast}
              aria-label={
                prefs.contrast
                  ? "High contrast on — press for the standard look"
                  : "High contrast off — press for bright rooms and projectors"
              }
              title={prefs.contrast ? "High contrast on" : "High contrast off"}
              onClick={() => prefs.setContrast(!prefs.contrast)}
            >
              <Icons.Contrast width={15} height={15} />
            </button>
            <button
              type="button"
              className="hbtn"
              aria-pressed={!prefs.motion}
              aria-label={
                prefs.motion
                  ? "Motion on — press to reduce motion"
                  : "Motion off — press to allow motion"
              }
              title={prefs.motion ? "Motion on" : "Motion off"}
              onClick={() => prefs.setMotion(!prefs.motion)}
            >
              {prefs.motion ? (
                <Icons.PlayCircle width={15} height={15} />
              ) : (
                <Icons.PauseCircle width={15} height={15} />
              )}
            </button>
          </div>
        </div>
      </header>

      <main id="main">
        <Suspense fallback={<RouteFallback />}>
          {children ?? <Outlet />}
        </Suspense>
      </main>

      <footer className="app-footer">
        <div className="shell-width footer-inner">
          <span className="footer-brand">
            <BrandMark /> {BRAND.name}
          </span>
          <span className="muted">CBSE Class XII Physics · {BRAND.year}</span>
          <nav aria-label="Footer" className="footer-links">
            <Link to="/simulators">Experiments</Link>
            <Link to="/practicals">Practicals</Link>
            <Link to="/about">About</Link>
          </nav>
        </div>
        <ConstantsCard />
      </footer>
    </div>
  );
}

/**
 * The constants a Class XII numerical needs, on every page, taken from the
 * same module the experiments compute with so the two can never disagree.
 */
const CONSTANT_ROWS: [
  symbol: string,
  value: number,
  unit: string,
  name: string,
][] = [
  ["c", CONSTANTS.C_LIGHT, "m s⁻¹", "Speed of light in vacuum"],
  ["h", CONSTANTS.H_PLANCK, "J s", "Planck constant"],
  ["e", CONSTANTS.E_CHARGE, "C", "Elementary charge"],
  ["mₑ", CONSTANTS.M_E, "kg", "Electron mass"],
  ["mₚ", CONSTANTS.M_P, "kg", "Proton mass"],
  ["ε₀", CONSTANTS.EPSILON_0, "C² N⁻¹ m⁻²", "Permittivity of free space"],
  ["1/4πε₀", CONSTANTS.K_E, "N m² C⁻²", "Coulomb constant"],
  ["μ₀", CONSTANTS.MU_0, "T m A⁻¹", "Permeability of free space"],
];

function ConstantsCard() {
  const t = useT();
  return (
    <section
      className="shell-width constants"
      aria-label={t("footer.constants")}
    >
      <h2 className="constants-title">{t("footer.constants")}</h2>
      <dl className="constants-list">
        {CONSTANT_ROWS.map(([sym, value, unit, name]) => (
          <div key={sym} className="constant" title={name}>
            <dt>
              <span className="sr-only">{name}, </span>
              {sym}
            </dt>
            <dd>
              {formatNumber(value, 4)}{" "}
              <span className="constant-unit">{unit}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
