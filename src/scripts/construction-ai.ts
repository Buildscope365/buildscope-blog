import {
  assess,
  change,
  payback,
  type Numbers,
} from "../lib/construction-ai/model";
import {
  cases,
  forecast,
  pilot,
  risks,
  scenario,
} from "../lib/construction-ai/fields";
const el = (id: string) => document.getElementById(id)!;
const form = el("assessment") as HTMLFormElement;
type Control = HTMLInputElement | HTMLSelectElement;
const controls = () =>
  Array.from(form.querySelectorAll("input,select")) as unknown as Control[];
const get = (key: string) =>
  (form.elements.namedItem(key) as Control)?.value ?? "";
const set = (key: string, value: string) => {
  const field = form.elements.namedItem(key) as Control;
  if (field) field.value = value;
};
const key = "buildscope.ai-assessment.v1";
const exampleNote =
  "Illustrative example only. Not actual project data. Illustrative assumptions only — not industry benchmarks.";
let example = false;
let rows = 0;
let exportsList: string[][] = [];
let last: Numbers | null = null;
const number = new Intl.NumberFormat("zh-HK", { maximumFractionDigits: 2 });
const fmt = (x: number | null) => (x === null ? "未能計算" : number.format(x));
const cash = (x: number | null) =>
  x === null
    ? "未能計算"
    : (get("currency") === "HKD" ? "HK$" : get("currency") + " ") + fmt(x);
const pct = (x: number | null) => (x === null ? "未能計算" : fmt(x) + "%");
const time = (x: number | null) =>
  x === null
    ? "No positive simple payback under current assumptions."
    : fmt(x * 12) + " 個月 / " + fmt(x) + " 年";
function node(tag: string, value: string, parent: HTMLElement) {
  const item = document.createElement(tag);
  item.textContent = value;
  parent.appendChild(item);
  return item;
}
function assumption() {
  const index = rows++,
    box = node("fieldset", "", el("assumptions"));
  node("legend", "假設 " + rows, box);
  for (const name of [
    "Assumption",
    "Value",
    "Source",
    "Confidence",
    "Responsible Person",
    "Review Date",
  ]) {
    const label = node("label", name, box),
      input = document.createElement(
        name === "Confidence" ? "select" : "input",
      );
    input.name = "assumption" + index + name;
    if (input instanceof HTMLSelectElement)
      for (const v of ["", "High", "Medium", "Low"])
        input.add(new Option(v, v));
    if (input instanceof HTMLInputElement && name === "Review Date")
      input.type = "date";
    label.appendChild(input);
  }
}
function invalidate() {
  last = null;
  exportsList = [];
  el("results").replaceChildren();
  el("sresult").replaceChildren();
  for (const [i] of risks.entries()) {
    const scores = ["", "Low", "Medium", "High"];
    const score =
      scores.indexOf(get("risk" + i + "Probability")) *
      scores.indexOf(get("risk" + i + "Impact"));
    el("rating" + i).textContent = score
      ? "Rating · " + (score >= 6 ? "High" : score >= 3 ? "Medium" : "Low")
      : "";
  }
  for (const box of form.querySelectorAll("details")) {
    let p = box.querySelector(".ai-example");
    if (example && !p) {
      p = node("p", exampleNote, box);
      p.className = "ai-example";
    } else if (!example) p?.remove();
  }
}
function clear() {
  form.reset();
  rows = 0;
  el("assumptions").replaceChildren();
  assumption();
  example = false;
  invalidate();
}
function section(
  title: string,
  items: [string, string][],
  parent = el("results"),
) {
  const box = node("section", "", parent);
  node("h3", title, box);
  if (example) node("small", exampleNote, box);
  const grid = node("dl", "", box);
  grid.className = "ai-cards";
  for (const [k, v] of items) {
    const card = node("div", "", grid);
    node("dt", k, card);
    node("dd", v, card);
    exportsList.push([title, k, v]);
  }
}
function sliders() {
  if (!last) return;
  const n = { ...last };
  for (const k of ["gain", "labourCut", "overrun"]) {
    const slider = document.querySelector<HTMLInputElement>(
      '[name="s' + k + '"]',
    )!;
    n[k] = Number(slider.value);
    el("sval" + k).textContent = pct(n[k]);
  }
  const r = assess(n);
  el("sresult").textContent =
    (example ? exampleNote + " " : "") +
    "簡單回本 " +
    time(r.payback) +
    " · ROI " +
    pct(r.roi);
}
function calculate(scroll = false) {
  invalidate();
  try {
    for (const f of controls()) {
      f.removeAttribute("aria-invalid");
      const required = [
        "unit",
        "years",
        "days",
        "output",
        ...Object.keys(forecast).filter((k) => k !== "margin"),
      ].includes(f.name);
      if (!f.validity.valid || (required && !f.value.trim())) {
        (f.closest("details") as HTMLDetailsElement).open = true;
        f.setAttribute("aria-invalid", "true");
        f.focus();
        throw Error(
          "請檢查「" + f.labels?.[0]?.textContent?.trim() + "」並輸入有效值。",
        );
      }
    }
    const n: Numbers = Object.fromEntries(
      controls()
        .filter((f) => f.type === "number" && f.value !== "")
        .map((f) => [f.name, Number(f.value)]),
    );
    // Scenario adjustments may be signed. Pass only the active set into the model.
    const main = Object.fromEntries(
      Object.entries(n).filter(([k]) => !cases.some((c) => k.startsWith(c))),
    );
    const r = assess(main),
      unit = get("unit"),
      out = el("results");
    node("h2", get("project") || "商務評估結果", out);
    section("Commercial decision dashboard", [
      [
        "每單位成本 · Before → After",
        cash(r.beforeUnit) +
          " → " +
          cash(r.afterUnit) +
          " / " +
          unit +
          " (" +
          pct(r.movement) +
          ")",
      ],
      [
        "每日產量 · Before → After",
        fmt(r.output / n.days) + " → " + fmt(r.after / n.days) + " " + unit,
      ],
      ["前期投資", cash(r.upfront)],
      ["年度 AI 營運成本", cash(r.opex)],
      ["首年淨效益", cash(r.net)],
      ["簡單回本", time(r.payback)],
      ["期內 ROI", pct(r.roi)],
    ]);
    section("成本及效益明細", [
      ["AI / 數據初期成本", cash(r.initial)],
      ["整合及部署", cash(r.deployment)],
      ["期內 TCO", cash(r.tco)],
      ["每日現有成本", cash(r.baseline / n.days)],
      ["全年現有成本", cash(r.baseline)],
      ["全年產量 Before → After", fmt(r.output) + " → " + fmt(r.after)],
      ["全年人工 Before → After", cash(r.labour) + " → " + cash(r.aiLabour)],
      ["人工節省", cash(r.labourSaving)],
      ["機械節省", cash(r.plantSaving)],
      ["執漏節省", cash(r.reworkSaving)],
      ["停機節省", cash(r.downSaving)],
      ["額外產量淨貢獻", cash(r.extra)],
      ["一次性工期效益", cash(r.programme)],
      ["首年總效益", cash(r.benefit)],
      ["經常性淨效益（首年價格）", cash(r.recurringNet)],
      ["期內總效益", cash(r.totalBenefit)],
    ]);
    const sc = node("div", "", out);
    sc.className = "ai-scenarios";
    for (const c of cases) {
      const adjusted = { ...main };
      for (const k of Object.keys(scenario))
        if (c + k in n) adjusted[k] = n[c + k];
      const s = assess(adjusted);
      section(
        c + " Case",
        [
          ["前期投資", cash(s.upfront)],
          ["首年總效益", cash(s.benefit)],
          ["首年淨效益", cash(s.net)],
          ["簡單回本", time(s.payback)],
          ["ROI", pct(s.roi)],
          ["單位成本", cash(s.afterUnit) + " / " + unit],
        ],
        sc,
      );
    }
    let validated = false;
    const pairs = Object.keys(pilot);
    if (pairs.some((k) => "Before" + k in n || "Pilot" + k in n)) {
      const items: [string, string][] = [];
      for (const k of pairs) {
        if (!("Before" + k in n && "Pilot" + k in n)) {
          items.push([pilot[k as keyof typeof pilot], "兩組數據未齊"]);
          continue;
        }
        const d = change(n["Before" + k], n["Pilot" + k]);
        items.push([
          pilot[k as keyof typeof pilot] + " 改善",
          pct(d === null ? null : k === "Output" ? d : -d),
        ]);
      }
      if ("BeforeOutput" in n && "PilotOutput" in n)
        items.push([
          "產量增幅 · Forecast / Pilot",
          pct(n.gain) + " / " + pct(change(n.BeforeOutput, n.PilotOutput)),
        ]);
      if ("BeforeCost" in n && "PilotCost" in n) {
        const actual = (n.BeforeCost - n.PilotCost) * n.days;
        const predicted =
          r.labourSaving + r.plantSaving + r.reworkSaving + r.downSaving;
        items.push(
          [
            "全年直接節省 · Forecast / Pilot",
            cash(predicted) + " / " + cash(actual),
          ],
          [
            "回本 · Forecast / Pilot",
            time(r.payback) + " / " + time(payback(r.upfront, actual - r.opex)),
          ],
          [
            "實測重估期內 ROI",
            pct(r.tco ? ((actual * n.years - r.tco) / r.tco) * 100 : null),
          ],
        );
        validated =
          n.BeforeOutput > 0 &&
          n.PilotOutput >= n.BeforeOutput * (1 + n.gain / 100) &&
          actual >= predicted;
      }
      section("Pilot · 預測對實績", items);
    }
    const reasons: string[] = [];
    if (!validated) reasons.push("Pilot 尚未證實預測產量及直接節省");
    for (const [k, label, pass] of [
      ["maxPay", "回本期", r.payback !== null && r.payback <= n.maxPay],
      ["minRoi", "ROI", r.roi !== null && r.roi >= n.minRoi],
      [
        "minUnit",
        "單位成本改善",
        r.movement !== null && -r.movement >= n.minUnit,
      ],
    ] as const) {
      if (!(k in n)) reasons.push(label + "門檻未設定");
      else if (!pass) reasons.push(label + "未達輸入門檻");
    }
    if (r.net <= 0) reasons.unshift("首年淨效益 ≤ 0");
    section("Commercial assessment", [
      [
        r.net <= 0
          ? "Weak Under Current Assumptions"
          : reasons.length
            ? "Requires Further Validation"
            : "Stronger Business Case",
        reasons.join("；") ||
          "首年淨效益為正，三項門檻均達標，Pilot 已達預測產量及直接節省。",
      ],
    ]);
    last = main;
    for (const k of ["gain", "labourCut", "overrun"]) {
      const s = document.querySelector<HTMLInputElement>(
        '[name="s' + k + '"]',
      )!;
      s.max = String(Math.max(k === "overrun" ? 50 : 100, main[k] ?? 0));
      s.step = "any";
      s.value = String(main[k] ?? 0);
    }
    sliders();
    el("status").textContent = example ? exampleNote : "已按輸入假設計算。";
    if (scroll) out.scrollIntoView();
    return true;
  } catch (e) {
    last = null;
    exportsList = [];
    el("results").replaceChildren();
    el("status").textContent = (e as Error).message;
    node("p", (e as Error).message, el("results")).setAttribute(
      "role",
      "alert",
    );
    return false;
  }
}
form.addEventListener("input", invalidate);
el("calculate").onclick = () => calculate(true);
el("add").onclick = () => {
  assumption();
  invalidate();
};
el("sensitivity").addEventListener("input", sliders);
el("example").onclick = () => {
  clear();
  example = true;
  const data = {
    project: "Example — AI Construction Robot Pilot",
    unit: "孔",
    technology: "Construction Robotics",
    use: "Drilling",
    years: 3,
    days: 200,
    Robot: 180000,
    "System integration": 20000,
    "Technical support": 24000,
    workers: 3,
    wage: 1000,
    plant: 600,
    output: 100,
    rework: 20000,
    down: 10000,
    gain: 20,
    labourCut: 20,
    plantCut: 0,
    reworkCut: 10,
    downCut: 10,
    Worstgain: 0,
    WorstlabourCut: 5,
    Worstoverrun: 25,
    Bestgain: 35,
    BestlabourCut: 30,
    maxPay: 3,
    minRoi: 10,
    minUnit: 5,
    assumption0Assumption: "每日產量增幅",
    assumption0Value: "20%",
    assumption0Source: "Fictional pilot forecast",
    assumption0Confidence: "Low",
  };
  for (const [k, v] of Object.entries(data)) set(k, String(v));
  calculate();
};
el("reset").onclick = () => {
  clear();
  try {
    localStorage.removeItem(key);
    el("status").textContent = "已清空。";
  } catch {
    el("status").textContent = "表格已清空，瀏覽器未能刪除儲存紀錄。";
  }
};
el("save").onclick = () => {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        rows,
        example,
        values: Object.fromEntries(controls().map((f) => [f.name, f.value])),
      }),
    );
    el("status").textContent = "已儲存到此瀏覽器。";
  } catch {
    el("status").textContent = "瀏覽器未能儲存，請匯出 CSV。";
  }
};
el("csv").onclick = () => {
  if (!last && !calculate()) return;
  const values = controls().map((f) => ["Input", f.name, f.value]);
  const all = [
    ["Section", "Item", "Value"],
    ...(example ? [["Example", "Notice", exampleNote]] : []),
    ...values,
    ...exportsList,
  ];
  const csv = all
    .map((row) =>
      row
        .map(
          (cell) =>
            '"' +
            (/^[\s]*[=+@\-]/.test(cell) ? "'" : "") +
            cell.replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "BuildScope-AI-assessment.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
el("print").onclick = () => {
  if (last || calculate()) window.print();
};
clear();
try {
  const data = JSON.parse(localStorage.getItem(key) ?? "null");
  if (data) {
    while (rows < data.rows && rows < 1000) assumption();
    for (const [k, v] of Object.entries(data.values)) set(k, String(v));
    example = data.example === true;
    invalidate();
    el("status").textContent = "已載入本機紀錄。";
  }
} catch {
  el("status").textContent = "未能載入本機紀錄。";
}
