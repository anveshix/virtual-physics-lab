import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { NotebookSpec } from "@/types/lab";
import type { NotebookRow } from "@/hooks/useNotebook";
import { NotebookGraph, slopeUnit } from "./NotebookGraph";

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

describe("notebook graph", () => {
  it("plots the practical’s graph and reads R off the slope with its error", () => {
    render(<NotebookGraph spec={spec} rows={rows} />);
    expect(screen.getByText("Slope = R")).toBeInTheDocument();
    // Least squares through these readings: 19.88 ± 0.18 V/A (checked in Python).
    expect(screen.getByText(/19\.88 ± 0\.18 V\/A/)).toBeInTheDocument();
    expect(screen.getByLabelText("x-axis")).toHaveValue("i");
  });

  it("never offers a constant column as an axis", () => {
    render(<NotebookGraph spec={spec} rows={rows} />);
    const options = [
      ...(screen.getByLabelText("y-axis") as HTMLSelectElement).options,
    ].map((o) => o.value);
    expect(options).toEqual(["rheo", "v", "i"]);
  });

  it("lets the student turn the line off and choose other axes", async () => {
    render(<NotebookGraph spec={spec} rows={rows} />);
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
    render(<NotebookGraph spec={spec} rows={withGap} />);
    expect(screen.getByText(/19\.88 ± 0\.18 V\/A/)).toBeInTheDocument();
    expect(
      screen.getByText(/4 points \(1 without a reading\)/),
    ).toBeInTheDocument();
  });

  it("needs two readings", () => {
    const { container } = render(
      <NotebookGraph spec={spec} rows={rows.slice(0, 1)} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("writes the slope unit as y per x", () => {
    expect(slopeUnit("V", "A")).toBe("V/A");
    expect(slopeUnit("V", "×10¹⁴ Hz")).toBe("V/(×10¹⁴ Hz)");
    expect(slopeUnit("—", "—")).toBe("");
    expect(slopeUnit("—", "°C")).toBe("1/°C");
  });
});
