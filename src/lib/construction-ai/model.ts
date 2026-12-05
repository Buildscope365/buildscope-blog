export type Numbers = Record<string, number>;
export const costs = {
  software: [
    "Software licence",
    "AI platform",
    "Model development",
    "Customisation",
  ],
  data: [
    "Data procurement",
    "Data collection",
    "Data cleaning",
    "Annotation",
    "Data QA",
  ],
  hardware: [
    "Robot",
    "Sensors",
    "Cameras",
    "LiDAR",
    "Edge computing",
    "Server / GPU",
    "Other hardware",
  ],
  services: [
    "Consultant",
    "System integrator",
    "Specialist subcontractor",
    "AI vendor engineering",
  ],
  deployment: [
    "System integration",
    "BIM / CDE integration",
    "API integration",
    "Testing",
    "Site trial / pilot",
    "Commissioning",
    "Training of staff",
    "Mobilisation",
    "Safety assessment",
    "Temporary works / site setup",
    "Other deployment cost",
  ],
  annual: [
    "Annual software subscription",
    "Cloud / compute",
    "Data storage",
    "AI model update",
    "Technical support",
    "Maintenance",
    "Robot maintenance",
    "Replacement parts",
    "Connectivity",
    "Cybersecurity",
    "Additional data collection",
    "Staff / operator cost",
    "Other annual cost",
  ],
};
export const change = (a: number, b: number) =>
  a ? ((b - a) / a) * 100 : null;
export const payback = (investment: number, net: number) =>
  net > 0 ? investment / net : null;

export function assess(n: Numbers) {
  const v = (key: string) => n[key] ?? 0;
  if (Object.values(n).some((x) => !Number.isFinite(x)))
    throw Error("請輸入有限數值。");
  const signed = ["gain", "overrun"];
  if (Object.entries(n).some(([k, x]) => x < 0 && !signed.includes(k)))
    throw Error("成本、數量及節省比例必須 ≥ 0。");
  for (const k of ["labourCut", "plantCut", "reworkCut", "downCut"])
    if (v(k) > 100) throw Error("節省比例上限為 100%。");
  if (v("gain") < -100 || v("overrun") < -100)
    throw Error("調整幅度最低為 −100%。");
  const years = v("years"),
    days = v("days");
  if (
    !Number.isInteger(years) ||
    years < 1 ||
    years > 100 ||
    days < 1 ||
    days > 366 ||
    v("output") <= 0
  )
    throw Error(
      "請填寫評估年期（1–100 整年）、每年工作日（1–366）及大於零嘅每日產量。",
    );
  const sum = (keys: string[]) => keys.reduce((s, k) => s + v(k), 0);
  const factor = 1 + v("overrun") / 100;
  const initial =
    sum([
      ...costs.software,
      ...costs.data,
      ...costs.hardware,
      ...costs.services,
    ]) * factor;
  const deployment = sum(costs.deployment) * factor,
    upfront = initial + deployment;
  const opex = sum(costs.annual),
    escalation = v("escalation") / 100;
  let tco = upfront;
  for (let i = 0; i < years; i++) tco += opex * (1 + escalation) ** i;
  const labour = v("workers") * v("wage") * (1 + v("premium") / 100) * days;
  const plant = sum(["plant", "fuel", "operator", "maintenance"]) * days;
  const itemised = labour + plant + v("otherDay") * days;
  const activityCost = "currentDay" in n ? v("currentDay") * days : itemised;
  if (activityCost + 0.000001 < itemised)
    throw Error("現有每日總成本低過已輸入嘅人工、機械及其他成本，請核對範圍。");
  const baseline = activityCost + v("rework") + v("down");
  const output = v("output") * days,
    after = output * (1 + v("gain") / 100);
  const labourSaving = (labour * v("labourCut")) / 100,
    plantSaving = (plant * v("plantCut")) / 100;
  const reworkSaving = (v("rework") * v("reworkCut")) / 100,
    downSaving = (v("down") * v("downCut")) / 100;
  const direct = labourSaving + plantSaving + reworkSaving + downSaving;
  const extra = (after - output) * v("margin");
  const recurring = direct + extra;
  const programme =
    ("saved" in n ? v("saved") : Math.max(0, v("duration") - v("aiDuration"))) *
    v("prelim");
  if (!("saved" in n) && "duration" in n !== "aiDuration" in n)
    throw Error("請同時填寫兩個工期，或直接輸入節省日數。");
  const benefit = recurring + programme,
    net = benefit - opex,
    recurringNet = recurring - opex;
  const totalBenefit = recurring * years + programme;
  const beforeUnit = baseline / output,
    afterUnit = after > 0 ? (baseline - direct + opex) / after : null;
  const result = {
    initial,
    deployment,
    upfront,
    opex,
    tco,
    labour,
    aiLabour: labour - labourSaving,
    baseline,
    output,
    after,
    labourSaving,
    plantSaving,
    reworkSaving,
    downSaving,
    extra,
    programme,
    benefit,
    net,
    recurringNet,
    totalBenefit,
    beforeUnit,
    afterUnit,
    movement: afterUnit === null ? null : change(beforeUnit, afterUnit),
    payback: payback(upfront, net),
    roi: tco ? ((totalBenefit - tco) / tco) * 100 : null,
  };
  if (Object.values(result).some((x) => x !== null && !Number.isFinite(x)))
    throw Error("數值超出可計算範圍。");
  return result;
}
