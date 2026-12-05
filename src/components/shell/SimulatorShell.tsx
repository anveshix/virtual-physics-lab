import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useMedia } from "@/lab/fx/media";
import { motionAllowed } from "@/lab/fx/motion";
import { Link } from "react-router-dom";
import type {
  EducationPack,
  ExperimentDefinition,
  NotebookSpec,
  Readout,
  SliderControl,
} from "@/types/lab";
import type { ModelOutput } from "@/components/shell/PhysicsExperiment";
import type { LabState } from "@/hooks/useLabState";
import type { NotebookRow } from "@/hooks/useNotebook";
import { Viewport } from "@/components/shell/Viewport";
import { Controls } from "@/components/controls/Controls";
import { LineChart } from "@/components/charts/LineChart";
import { LabNotebook } from "@/components/lab-notebook/LabNotebook";
import { Tex } from "@/components/math/Tex";
import { Icons } from "@/components/common/Icons";
import { Chip } from "@/components/common/UI";
import { formatReading } from "@/utils/format";
import { unitInfo } from "@/data/units";
import { useLocalized } from "@/i18n";
import { SceneLayer, type CanvasScene } from "@/lab/canvas";

const TABS = [
  "theory",
  "formulae",
  "variables",
  "procedure",
  "precautions",
  "viva",
] as const;
type Tab = (typeof TABS)[number];

const TAB_LABEL: Record<Tab, string> = {
  theory: "Theory",
  formulae: "Formulae",
  variables: "Variables",
  procedure: "Procedure",
  precautions: "Precautions",
  viva: "Viva",
};

export interface SimulatorShellProps {
  definition: ExperimentDefinition;
  education: EducationPack;
  model: ModelOutput;
  lab: LabState;
  stage: ReactNode;
  overlay?: ReactNode;
  /** Canvas render layer for the physics entities, over the SVG apparatus. */
  scene?: CanvasScene;
  notebookSpec?: NotebookSpec;
  notebookRows: NotebookRow[];
  notebookConclusion: string;
  onRecord: () => void;
  onRemoveRow: (n: number) => void;
  onAnnotateRow: (n: number, note: string) => void;
  onConclusion: (text: string) => void;
  onClearNotebook: () => void;
}

/**
 * One measurement. When its value changes it gives a short glow — so while a
 * student drags a control, exactly the readings that depend on it light up:
 * cause and effect, shown rather than told. Skipped when motion is reduced.
 */
function ReadoutCell({ r }: { r: Readout }) {
  const ref = useRef<HTMLDivElement>(null);
  // A computed value carries its SI prefix into the unit ("551.3 THz", not "551.3T Hz").
  const reading =
    r.text !== undefined
      ? { text: r.text, unit: r.unit ?? "" }
      : formatReading(r.value, r.precision, r.unit ?? "");
  const text = reading.text;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current;
    if (!el || typeof el.animate !== "function" || !motionAllowed()) return;
    el.animate(
      [
        { outlineColor: "rgba(124, 247, 212, 0.75)" },
        { outlineColor: "rgba(124, 247, 212, 0)" },
      ],
      { duration: 650, easing: "ease-out" },
    );
  }, [text]);
  return (
    <div ref={ref} className={`readout-cell tone-${r.tone ?? "normal"}`}>
      <span className="readout-label">{r.label}</span>
      <span className="readout">
        {text}
        {reading.unit && !NO_UNIT.has(reading.unit.trim()) ? (
          <i> {reading.unit}</i>
        ) : null}
      </span>
      {r.sub ? <span className="readout-sub">{r.sub}</span> : null}
    </div>
  );
}

/** Placeholder "units" for pure numbers: shown as nothing rather than a dash. */
const NO_UNIT = new Set(["", "-", "–", "—", "×"]);

/** Chrome around one apparatus: header, viewport, readouts, graph, notebook, tabs. */
export function SimulatorShell({
  definition,
  education,
  model,
  lab,
  stage,
  overlay,
  scene,
  notebookSpec,
  notebookRows,
  notebookConclusion,
  onRecord,
  onRemoveRow,
  onAnnotateRow,
  onConclusion,
  onClearNotebook,
}: SimulatorShellProps) {
  const [tab, setTab] = useState<Tab>("theory");
  // Smart-board use: the side panel can be folded away, and Show mode fills the
  // whole screen with the apparatus (full screen where the browser allows it).
  const [panelOpen, setPanelOpen] = useState(true);
  const [show, setShow] = useState(false);
  const articleRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = articleRef.current;
    if (!el) return;
    if (show) {
      // The stage is sized to the drawing's own aspect ratio, so nothing is cropped.
      const vb = el.querySelector<SVGSVGElement>(".viewport-stage > svg")?.viewBox.baseVal;
      if (vb && vb.height > 0) el.style.setProperty("--stage-aspect", String(vb.width / vb.height));
      el.requestFullscreen?.().catch(() => undefined);
    } else if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    }
  }, [show]);
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) setShow(false);
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const { unitLabel } = useLocalized();
  const info = unitInfo(definition.unit);

  // Controls not pinned to the apparatus fall back to the dock beneath it.
  const dockControls = useMemo(
    () =>
      definition.controls.filter(
        (c) => !c.onStage && !("stage" in c && c.stage),
      ),
    [definition.controls],
  );

  // On a phone the apparatus is drawn small, so its knobs are small too. The
  // same controls are offered again as full-width native sliders beneath it,
  // bound to the same state — the stage still works; this is the thumb path.
  const phone = useMedia("(max-width: 720px)");
  const phoneControls = useMemo(
    () =>
      phone
        ? definition.controls.filter(
            (c) => c.onStage || ("stage" in c && c.stage),
          )
        : [],
    [phone, definition.controls],
  );

  const issues = model.issues ?? [];
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");

  return (
    <article
      ref={articleRef}
      className={`simulator${show ? " is-show" : ""}`}
      style={{ "--accent": info?.accent ?? "#25d0ee" } as CSSProperties}
    >
      <header className="sim-head page">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link to="/simulators">Simulators</Link>
          <Icons.ChevronRight width={11} height={11} />
          <Link to={info?.href ?? "/class-12"}>
            {unitLabel(definition.unit, info?.label ?? definition.chapter)}
          </Link>
        </nav>
        <div className="sim-head-main">
          <div>
            <h1>{definition.title}</h1>
            <p className="sim-aim">{definition.aim}</p>
          </div>
          <div className="sim-head-chips">
            {definition.practicalNo ? (
              <span className="exp-card-no is-inline">
                {definition.practicalNo}
              </span>
            ) : null}
            <Chip tone={definition.kind === "practical" ? "primary" : "ghost"}>
              {definition.kind}
            </Chip>
            <Chip tone="ghost">{definition.difficulty}</Chip>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => setShow(true)}
              aria-label="Show mode: fill the screen with the apparatus"
            >
              Show mode
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setPanelOpen((o) => !o)}
              aria-expanded={panelOpen}
            >
              {panelOpen ? "Hide panel" : "Show panel"}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={lab.reset}
              disabled={!lab.dirty}
            >
              <Icons.Reset width={13} height={13} /> Reset apparatus
            </button>
          </div>
        </div>
      </header>

      {show ? (
        <div className="show-bar">
          <strong>{definition.title}</strong>
          <span>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPanelOpen((o) => !o)} aria-expanded={panelOpen}>
              {panelOpen ? "Hide readings" : "Show readings"}
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setShow(false)}>
              Exit show mode
            </button>
          </span>
        </div>
      ) : null}

      <div className={`page sim-grid${panelOpen ? "" : " panel-closed"}`}>
        <div className="sim-main">
          <Viewport
            overlay={overlay}
            caption={model.description}
            canvas={
              scene ? (
                <SceneLayer scene={scene} params={lab.params} model={model} />
              ) : undefined
            }
          >
            {stage}
          </Viewport>

          {errors.length > 0 || warnings.length > 0 ? (
            <ul className="issue-list" aria-live="polite">
              {[...errors, ...warnings].map((i, k) => (
                <li
                  key={`${i.field}-${k}`}
                  className={`callout callout-${i.severity === "error" ? "danger" : "warning"}`}
                >
                  <Icons.Warning width={14} height={14} />
                  <span>{i.message}</span>
                </li>
              ))}
            </ul>
          ) : null}

          {dockControls.length > 0 || phoneControls.length > 0 ? (
            <Controls
              specs={[...phoneControls, ...dockControls]}
              params={lab.params}
              onChange={lab.set}
            />
          ) : null}
        </div>

        <aside className="sim-side">
          <section className="panel" aria-labelledby="measurements-title">
            <header className="panel-head">
              <h2 id="measurements-title">
                <Icons.Target width={15} height={15} /> Measurements
              </h2>
            </header>
            <div className="panel-body readout-grid">
              {model.readouts.map((r) => (
                <ReadoutCell key={r.key} r={r} />
              ))}
            </div>
          </section>

          <section className="panel" aria-labelledby="graph-title">
            <header className="panel-head">
              <h2 id="graph-title">
                <Icons.Chart width={15} height={15} /> Graph
              </h2>
            </header>
            <div className="panel-body">
              <LineChart spec={model.graph} />
            </div>
          </section>
        </aside>
      </div>

      <div className="page">
        <section className="panel result-panel">
          <header className="panel-head">
            <h2>Result</h2>
          </header>
          <div className="panel-body">
            <p>{model.result}</p>
            <p className="muted">{education.resultTemplate}</p>
          </div>
        </section>

        {notebookSpec ? (
          <LabNotebook
            spec={notebookSpec}
            rows={notebookRows}
            title={definition.title}
            slug={definition.slug}
            conclusion={notebookConclusion}
            onRecord={onRecord}
            onRemove={onRemoveRow}
            onAnnotate={onAnnotateRow}
            onConclusion={onConclusion}
            onClear={onClearNotebook}
          />
        ) : null}

        <section className="panel education">
          <div className="tabs" role="tablist" aria-label="Study material">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                id={`tab-${t}`}
                aria-selected={tab === t}
                aria-controls={`panel-${t}`}
                tabIndex={tab === t ? 0 : -1}
                className={`tab${tab === t ? " is-active" : ""}`}
                onClick={() => setTab(t)}
              >
                {TAB_LABEL[t]}
              </button>
            ))}
          </div>
          <div
            className="panel-body"
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
          >
            {tab === "theory" ? (
              <div className="prose">
                {education.theory.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                {education.tips?.length ? (
                  <>
                    <h3>Try this</h3>
                    <ul>
                      {education.tips.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>
            ) : null}

            {tab === "formulae" ? (
              <ul className="formula-list">
                {education.formulas.map((f, i) => (
                  <li key={i}>
                    <Tex block>{f.tex}</Tex>
                    {f.caption ? (
                      <span className="muted">{f.caption}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}

            {tab === "variables" ? (
              <div className="table-scroll">
                <table className="var-table">
                  <thead>
                    <tr>
                      <th scope="col">Symbol</th>
                      <th scope="col">Quantity</th>
                      <th scope="col">SI unit</th>
                      <th scope="col">Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {education.variables.map((v) => (
                      <tr key={v.symbol + v.name}>
                        <td>
                          <Tex>{v.symbol}</Tex>
                        </td>
                        <td>{v.name}</td>
                        <td>{v.unit || "—"}</td>
                        <td className="muted">{v.note ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {tab === "procedure" ? (
              <ol className="prose numbered">
                {education.procedure.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ol>
            ) : null}

            {tab === "precautions" ? (
              <div className="prose">
                <ul>
                  {education.precautions.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
                {education.sourcesOfError?.length ? (
                  <>
                    <h3>Sources of error</h3>
                    <ul>
                      {education.sourcesOfError.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </>
                ) : null}
              </div>
            ) : null}

            {tab === "viva" ? (
              <dl className="viva-list">
                {education.viva.map((v, i) => (
                  <div key={i}>
                    <dt>{v.q}</dt>
                    <dd>{v.a}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        </section>
      </div>
    </article>
  );
}

export type { SliderControl };
