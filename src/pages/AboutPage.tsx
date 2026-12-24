import { useEffect, useRef, type ReactNode } from "react";
import { BRAND, TEAM, documentTitle } from "@/app/branding/brand";
import { EXPERIMENT_COUNT, EXPERIMENTS } from "@/experiments/registry";
import { UNITS } from "@/data/units";
import { CREDITS, type Credit } from "@/data/credits";
import { UnitTile } from "@/components/common/Catalogue";
import { Icons } from "@/components/common/Icons";
import { useT } from "@/i18n";
import { useReveal } from "@/lab/fx/motion";

const PRINCIPLES: [ReactNode, string, string][] = [
  [
    <Icons.Atom key="i" />,
    "Real equations",
    "Every reading, ray and graph is computed in SI units — nothing is a canned animation.",
  ],
  [
    <Icons.Flask key="i" />,
    "Real instruments",
    "Meters deflect by the current that actually flows; a bridge balances only where it should.",
  ],
  [
    <Icons.Warning key="i" />,
    "Honest limits",
    "If a setup cannot work — a weak cell, an overloaded diode — the lab tells you instead of faking a number.",
  ],
  [
    <Icons.Notebook key="i" />,
    "Your notebook",
    "Record trials, plot them and export a CSV for your practical file. Saved in this browser only.",
  ],
];

const CREDIT_GROUPS: [Credit["use"], string][] = [
  ["idea", "Ideas we learned from"],
  ["shipped", "Software inside the lab"],
  ["build", "Used to build and check it"],
];

/** Who this lab stands on, and exactly what each project gave it. */
function Acknowledgements() {
  return (
    <section className="section section-tight" aria-labelledby="about-credits">
      <div className="section-head" data-reveal>
        <h2 id="about-credits">Acknowledgements</h2>
      </div>
      <div className="credit-groups">
        {CREDIT_GROUPS.map(([use, title]) => (
          <div key={use} className="credit-group glass-lite" data-reveal>
            <h3>{title}</h3>
            <ul className="credits">
              {CREDITS.filter((c) => c.use === use).map((c) => (
                <li key={c.name}>
                  <a href={c.url} target="_blank" rel="noreferrer">
                    {c.name}
                  </a>
                  <span className="credit-licence">{c.licence}</span>
                  <span className="credit-by">{c.by}</span>
                  <span className="credit-gave">{c.gave}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Who made the lab and who checked it. */
function ProjectTeam() {
  const t = useT();
  return (
    <section className="section section-tight" aria-labelledby="about-team">
      <div className="section-head" data-reveal>
        <h2 id="about-team">{t("team.title")}</h2>
      </div>
      <dl className="team glass-lite" data-reveal>
        <div>
          <dt>{t("team.developer")}</dt>
          <dd>
            <b>{TEAM.developer.name}</b>
            <span>{TEAM.developer.studio}</span>
          </dd>
        </div>
        <div>
          <dt>{t("team.reviewer")}</dt>
          <dd>
            <b>{TEAM.reviewer.name}</b>
          </dd>
        </div>
      </dl>
    </section>
  );
}

export default function AboutPage() {
  useEffect(() => {
    document.title = documentTitle("About");
  }, []);
  const page = useRef<HTMLDivElement>(null);
  useReveal(page);
  const practicals = EXPERIMENTS.filter(
    (e) => e.meta.kind === "practical",
  ).length;

  return (
    <div className="page page-narrow" ref={page}>
      <header className="about-hero glass" data-reveal>
        <h1>{BRAND.name}</h1>
        <p className="lede">
          An interactive laboratory for {BRAND.curriculum}.
        </p>
        <dl className="about-stats">
          <div>
            <dt>Experiments</dt>
            <dd>{EXPERIMENT_COUNT}</dd>
          </div>
          <div>
            <dt>CBSE practicals</dt>
            <dd>{practicals}</dd>
          </div>
          <div>
            <dt>Units</dt>
            <dd>{UNITS.filter((u) => u.marks).length}</dd>
          </div>
        </dl>
      </header>

      <section className="section section-tight" aria-labelledby="about-how">
        <div className="section-head" data-reveal>
          <h2 id="about-how">How the lab works</h2>
        </div>
        <ul className="how-steps">
          {PRINCIPLES.map(([icon, title, body]) => (
            <li key={title} className="how-step glass-lite" data-reveal>
              <span className="how-step-icon" aria-hidden="true">
                {icon}
              </span>
              <b>{title}</b>
              <span>{body}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="section section-tight" aria-labelledby="about-units">
        <div className="section-head" data-reveal>
          <h2 id="about-units">Browse by unit</h2>
        </div>
        <div className="unit-grid">
          {UNITS.filter((u) =>
            EXPERIMENTS.some((e) => e.meta.unit === u.slug),
          ).map((u) => (
            <UnitTile key={u.slug} unit={u} />
          ))}
        </div>
      </section>

      <ProjectTeam />

      <Acknowledgements />

      <p className="footnote">
        Keyboard operable, screen-reader labelled and reduced-motion aware. The
        lab’s code, artwork and text are original; ideas from GPL projects are
        reimplemented, never copied. Licence texts are in
        THIRD_PARTY_NOTICES.md.
      </p>
    </div>
  );
}
