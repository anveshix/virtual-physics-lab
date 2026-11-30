import { useId, useMemo } from "react";
import type { GraphSpec, NotebookSpec, ObservationColumn } from "@/types/lab";
import type { NotebookRow } from "@/hooks/useNotebook";
import { LineChart } from "@/components/charts/LineChart";
import { linearFit } from "@/physics-engine/numerical";
import { formatNumber, formatWithError } from "@/utils/format";

/** Units that carry no dimension in a slope: "—", "×", blank. */
const dimensionless = (u: string) => !u || u === "—" || u === "×";

/** The slope's unit as y-unit per x-unit: `V/A`, `Ω/°C`, `V/(×10¹⁴ Hz)`. */
export function slopeUnit(y: string, x: string): string {
  if (dimensionless(x)) return dimensionless(y) ? "" : y;
  if (y === x) return ""; // mm per mm: a pure number
  const per = /[\s×/]/.test(x) ? `(${x})` : x;
  const unit = `${dimensionless(y) ? "1" : y}/${per}`;
  return NAMED[unit] ?? unit;
}

/** Ratios that have a name of their own, as a student would write the slope. */
const NAMED: Record<string, string> = { "V/A": "Ω", "A/V": "S", "mA/V": "mS" };

const axisLabel = (c: ObservationColumn) =>
  dimensionless(c.unit) ? c.label : `${c.label} (${c.unit})`;

const finite = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v);

/**
 * Columns worth plotting: at least two numeric readings, not all the same.
 * A dash ("no emission", "not measured") is a missing point, not a zero.
 */
function plottable(
  spec: NotebookSpec,
  rows: NotebookRow[],
): ObservationColumn[] {
  return spec.columns.filter((c) => {
    const vs = rows.map((r) => r[c.key]).filter(finite);
    return vs.length >= 2 && new Set(vs).size > 1;
  });
}

/** The student's choice of axes and whether the least-squares line is drawn. */
export interface GraphView {
  x?: string;
  y?: string;
  fit: boolean;
}

export const defaultView = (spec: NotebookSpec): GraphView => ({
  fit: spec.graph ? spec.graph.fit !== false : false,
});

/**
 * Everything the graph shows, worked out from the rows — shared by the chart
 * and the CSV export so the two can never disagree. Null when there is not a
 * graph to draw (fewer than two points on two varying columns).
 */
export function resolveGraph(
  spec: NotebookSpec,
  rows: NotebookRow[],
  view: GraphView,
) {
  const columns = plottable(spec, rows);
  const preset = spec.graph;
  // A chosen column can stop being plottable (a row removed); fall back quietly.
  const has = (k?: string) => columns.find((c) => c.key === k);
  const xCol = has(view.x) ?? has(preset?.x) ?? columns[0];
  const yCol =
    has(view.y) ??
    has(preset?.y) ??
    columns.find((c) => c !== xCol) ??
    columns[1];
  if (!xCol || !yCol) return null;
  // Plot what the table shows: each value rounded to its column's least count,
  // as a student copies readings onto graph paper. Exact model values would
  // fit perfectly and claim a standard error of a millionth of an ohm.
  const read = (r: NotebookRow, c: ObservationColumn) =>
    Number(Number(r[c.key]).toFixed(c.precision ?? 3));
  const points = rows
    .filter((r) => finite(r[xCol.key]) && finite(r[yCol.key]))
    .map((r) => ({ x: read(r, xCol), y: read(r, yCol) }));
  if (points.length < 2) return null;
  const fit = view.fit ? linearFit(points) : null;
  const isPreset = Boolean(
    preset && xCol.key === preset.x && yCol.key === preset.y,
  );
  return {
    columns,
    xCol,
    yCol,
    points,
    skipped: rows.length - points.length,
    fitted: fit && Number.isFinite(fit.slope) ? fit : null,
    slopeName: isPreset ? preset?.slope : undefined,
    slopeUnit: slopeUnit(yCol.unit, xCol.unit),
    interceptUnit: dimensionless(yCol.unit) ? "" : yCol.unit,
  };
}

/** The fit as label/value lines, for the CSV export. */
export function fitSummary(
  g: NonNullable<ReturnType<typeof resolveGraph>>,
): [string, string][] {
  const out: [string, string][] = [
    ["Graph", `${g.yCol.label} against ${g.xCol.label}`],
  ];
  if (!g.fitted) return out;
  const unit = (u: string) => (u ? ` (${u})` : "");
  return [
    ...out,
    [
      `Slope${g.slopeName ? ` = ${g.slopeName}` : ""}${unit(g.slopeUnit)}`,
      formatWithError(g.fitted.slope, g.fitted.slopeErr),
    ],
    [
      `Intercept on y-axis${unit(g.interceptUnit)}`,
      formatWithError(g.fitted.intercept, g.fitted.interceptErr),
    ],
    ["R²", g.fitted.r2.toFixed(4)],
  ];
}

/**
 * The graph a CBSE practical asks for, drawn from the student's own readings,
 * with the least-squares line and its slope ± standard error. Ideas from PhET
 * "Least-Squares Regression" and Concord Consortium "Lab" (see About).
 */
export function NotebookGraph({
  spec,
  rows,
  view,
  onView,
}: {
  spec: NotebookSpec;
  rows: NotebookRow[];
  view: GraphView;
  onView: (next: GraphView) => void;
}) {
  const id = useId();
  const g = useMemo(() => resolveGraph(spec, rows, view), [spec, rows, view]);
  if (!g) return null;
  const { columns, xCol, yCol, points, skipped, fitted } = g;
  const fitOn = view.fit;
  const xs = points.map((p) => p.x);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const unit = g.slopeUnit;

  const graph: GraphSpec = {
    title: `${yCol.label} against ${xCol.label} · ${points.length} points${skipped ? ` (${skipped} without a reading)` : ""}`,
    xLabel: axisLabel(xCol),
    yLabel: axisLabel(yCol),
    xFormat: (v) => formatNumber(v, 3),
    yFormat: (v) => formatNumber(v, 3),
    series: fitted
      ? [
          {
            key: "fit",
            label: "Best-fit line",
            color: "#ffc65c",
            points: [
              { x: x0, y: fitted.slope * x0 + fitted.intercept },
              { x: x1, y: fitted.slope * x1 + fitted.intercept },
            ],
          },
        ]
      : [],
    markers: points.map((p) => ({ ...p, color: "#25d0ee" })),
  };

  return (
    <details className="notebook-graph" open={Boolean(spec.graph)}>
      <summary>
        Graph of readings
        <span className="muted">
          {" "}
          · {yCol.label} against {xCol.label}
        </span>
      </summary>
      <div className="notebook-graph-controls">
        {(["x", "y"] as const).map((axis) => (
          <label key={axis} htmlFor={`${id}-${axis}`}>
            {axis === "x" ? "x-axis" : "y-axis"}
            <select
              id={`${id}-${axis}`}
              value={(axis === "x" ? xCol : yCol).key}
              onChange={(e) => onView({ ...view, [axis]: e.target.value })}
            >
              {columns.map((c) => (
                <option key={c.key} value={c.key}>
                  {axisLabel(c)}
                </option>
              ))}
            </select>
          </label>
        ))}
        <div className="notebook-graph-fit">
          <span id={`${id}-fit`}>Best-fit line</span>
          <button
            type="button"
            role="switch"
            aria-checked={fitOn}
            aria-labelledby={`${id}-fit`}
            className={`switch-btn${fitOn ? " is-on" : ""}`}
            onClick={() => onView({ ...view, fit: !fitOn })}
          >
            <span className="switch-knob" aria-hidden="true" />
            <span className="switch-text">{fitOn ? "On" : "Off"}</span>
          </button>
        </div>
      </div>
      <LineChart spec={graph} />
      {fitted ? (
        <>
          <dl className="notebook-compare notebook-fit" aria-live="polite">
            <div>
              <dt>Slope{g.slopeName ? ` = ${g.slopeName}` : ""}</dt>
              <dd className="readout">
                {formatWithError(fitted.slope, fitted.slopeErr)} {unit}
              </dd>
            </div>
            <div>
              <dt>Intercept on y-axis</dt>
              <dd className="readout">
                {formatWithError(fitted.intercept, fitted.interceptErr)}{" "}
                {g.interceptUnit}
              </dd>
            </div>
            <div>
              <dt>R²</dt>
              <dd className={`readout${fitted.r2 < 0.95 ? " is-alert" : ""}`}>
                {fitted.r2.toFixed(4)}
              </dd>
            </div>
          </dl>
          <p className="muted notebook-fit-note">
            {fitted.r2 < 0.95
              ? "These readings do not lie on a straight line, so a single slope does not describe them."
              : points.length < 3
                ? "Two readings fix a line but not its uncertainty: record a third."
                : "± is the standard error of the least-squares fit."}
          </p>
        </>
      ) : null}
    </details>
  );
}
