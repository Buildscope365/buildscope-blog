export const baseline = {
  workers: "工人人數",
  wage: "每人每日工資",
  premium: "加班 / Shift premium (%)",
  plant: "每日機械租金",
  fuel: "每日能源費",
  operator: "每日機手費（未計入人工）",
  maintenance: "每日機械維修",
  otherDay: "其他現有每日成本",
  currentDay: "現有每日總成本（選填，已包括上述成本，不含另列執漏及停機）",
  output: "現有每日產量 *",
  rework: "全年執漏成本",
  down: "全年停機成本",
};
export const forecast = {
  gain: "每日產量變動 (%) *",
  labourCut: "人工節省 (%) *",
  plantCut: "機械及機手節省 (%) *",
  reworkCut: "執漏節省 (%) *",
  downCut: "停機節省 (%) *",
  margin: "每單位額外產量可實現淨貢獻",
};
export const programme = {
  duration: "現有工期（日）",
  aiDuration: "預計 AI 工期（日）",
  saved: "直接輸入節省日數（優先採用）",
  prelim: "每日可避免嘅地盤經常費",
};
export const scenario = {
  gain: "產量變動 %",
  labourCut: "人工節省 %",
  reworkCut: "執漏節省 %",
  downCut: "停機節省 %",
  overrun: "前期投資變動 %",
};
export const cases = ["Worst", "Base", "Best"];
export const pilot = {
  Output: "每日產量",
  Cost: "每日工序總成本",
  Labour: "每日人工工時",
  Down: "每日停機小時",
  Rework: "每日執漏成本",
};
export const risks = [
  "Technology",
  "Integration",
  "Data quality",
  "Vendor",
  "Cybersecurity",
  "Productivity",
  "Site condition",
  "Operator adoption",
  "Programme",
];
export const types = [
  "Construction Robotics",
  "AI Site Inspection",
  "Computer Vision",
  "Autonomous Plant",
  "AI Planning / Scheduling",
  "AI Commercial / Document Analysis",
  "Digital Twin / Predictive Analytics",
  "Other",
];
export const uses = [
  "Rebar Handling",
  "Drilling",
  "Site Inspection",
  "Excavation",
  "Safety Monitoring",
  "Progress Monitoring",
  "Defect Detection",
  "Document Review",
  "Cost / Commercial Analysis",
  "Other",
];
