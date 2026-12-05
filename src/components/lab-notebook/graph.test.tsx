import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { NotebookSpec } from "@/types/lab";
import type { NotebookRow } from "@/hooks/useNotebook";
import { useState } from "react";
import {
  NotebookGraph,
  defaultView,
  fitSummary,
  resolveGraph,
  slopeUnit,
} from "./NotebookGraph";

const spec: NotebookSpec = {
  title: "V–I",
  columns: [
    { key: "rheo", label: "Rheostat", unit: "Ω" },
    { key: "v", label: "V", unit: "V" },
    { key: "i", label: "I", unit: "A" },
    { key: "n", label: "Reading", unit: "—" },
  ],
  capture: () => ({}),
  graph: { x: "i", y: "v", slope: "R" },
};

const row = (n: number, v: number, i: number): NotebookRow => ({
  __n: n,
  __t: 0,
  __note: "",
  __settings: "",
  rheo: 10 * n,
  v,
  i,
  n: 1,
});
const rows = [
  row(1, 1.02, 0.05),
  row(2, 1.98, 0.1),
  row(3, 3.01, 0.15),
  row(4, 3.99, 0.2),
];

afterEach(cleanup);

/** The notebook owns the view; the harness plays that part. */
function Graph({
  spec: sp = spec,
  rows: rs,
}: {
  spec?: NotebookSpec;
  rows: NotebookRow[];
}) {
  const [view, setView] = useState(() => defaultView(sp));
  return <NotebookGraph spec={sp} rows={rs} view={view} onView={setView} />;
}

describe("notebook graph", () => {
  it("plots the practical’s graph and reads R off the slope with its error", () => {
    render(<Graph rows={rows} />);
    expect(screen.getByText("Slope = R")).toBeInTheDocument();
    // Least squares through these readings: 19.88 ± 0.18 Ω (checked in Python).
    expect(screen.getByText(/19\.88 ± 0\.18 Ω/)).toBeInTheDocument();
    expect(screen.getByLabelText("x-axis")).toHaveValue("i");
  });

  it("never offers a constant column as an axis", () => {
    render(<Graph rows={rows} />);
    const options = [
      ...(screen.getByLabelText("y-axis") as HTMLSelectElement).options,
    ].map((o) => o.value);
    expect(options).toEqual(["rheo", "v", "i"]);
  });

  it("lets the student turn the line off and choose other axes", async () => {
    render(<Graph rows={rows} />);
    await userEvent.selectOptions(screen.getByLabelText("x-axis"), "rheo");
    expect(screen.queryByText("Slope = R")).toBeNull(); // the label belongs to I–V only
    expect(screen.getByText("Slope")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("switch", { name: /best-fit line/i }),
    );
    expect(screen.queryByText("Slope")).toBeNull();
  });

  it("treats a dash as a missing point, not a zero", () => {
    // Below threshold the photoelectric notebook records V₀ as "—": no emission.
    const withGap = [...rows, { ...row(5, 0, 0.25), v: "—" }];
    render(<Graph rows={withGap} />);
    expect(screen.getByText(/19\.88 ± 0\.18 Ω/)).toBeInTheDocument();
    expect(
      screen.getByText(/4 points \(1 without a reading\)/),
    ).toBeInTheDocument();
  });

  it("needs two readings", () => {
    const { container } = render(<Graph rows={rows.slice(0, 1)} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("writes the slope unit as y per x", () => {
    expect(slopeUnit("V", "A")).toBe("Ω");
    expect(slopeUnit("mA", "V")).toBe("mS");
    expect(slopeUnit("Ω", "°C")).toBe("Ω/°C");
    expect(slopeUnit("mm", "mm")).toBe("");
    expect(slopeUnit("V", "×10¹⁴ Hz")).toBe("V/(×10¹⁴ Hz)");
    expect(slopeUnit("—", "—")).toBe("");
    expect(slopeUnit("—", "°C")).toBe("1/°C");
  });

  it("exports the graph on screen, fit included", () => {
    const g = resolveGraph(spec, rows, defaultView(spec));
    expect(g && fitSummary(g)).toEqual([
      ["Graph", "V against I"],
      ["Slope = R (Ω)", "19.88 ± 0.18"],
      ["Intercept on y-axis (V)", "0.015 ± 0.025"],
      ["R²", "0.9998"],
    ]);
  });
});
