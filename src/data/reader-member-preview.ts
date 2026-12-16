export interface ReaderMemberPreviewConfig {
  slug: string;
  publicPages: readonly number[];
  originalPages?: readonly number[];
  directoryPageCount?: number;
  classroomSlidesVerified: boolean;
  courseName: string;
  courseSummary: string;
  floatingActionLabel?: string;
  desktopFloatingCTA?: boolean;
}

export const readerMemberPreview: ReaderMemberPreviewConfig = {
  slug: "practical-completion",
  publicPages: [1, 7],
  // The Micro Course exists. Enable the full-set copy after matching all nine original slides in Classroom.
  classroomSlidesVerified: false,
  courseName: "Practical Completion",
  courseSummary: "繼續學習 Practical Completion 專題，由判斷 Defect 會否影響完工，到核對 PC 前嘅檢查及交收安排。",
};

const fireServicesPreview: ReaderMemberPreviewConfig = {
  slug: "fire-services",
  publicPages: [1, 2],
  originalPages: [1, 7],
  directoryPageCount: 9,
  classroomSlidesVerified: false,
  courseName: "Fire Services",
  floatingActionLabel: "完整9頁PDF圖解",
  courseSummary: "由煙霧探測、火警警報到消防泵同排煙，睇清各個設備嘅觸發條件，以及點樣用聯動表核對系統反應。",
};

const hospitalProjectDeliveryPreview: ReaderMemberPreviewConfig = {
  slug: "hospital-project-delivery",
  publicPages: [1, 2],
  originalPages: [1, 7],
  directoryPageCount: 9,
  classroomSlidesVerified: false,
  courseName: "醫院工程交付",
  floatingActionLabel: "完整9頁PDF圖解",
  desktopFloatingCTA: true,
  courseSummary: "由系統調試、綜合測試到臨床啟用，用六節課同交付檢查清單梳理工程、合約同營運團隊嘅交付工作。",
};

const publicWorksGazettalPreview: ReaderMemberPreviewConfig = {
  slug: "hk-public-works-gazettal-to-commencement",
  publicPages: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  directoryPageCount: 9,
  classroomSlidesVerified: false,
  courseName: "公共工程由刊憲到開工",
  courseSummary: "",
};

const tcpSiteSupervisionPreview: ReaderMemberPreviewConfig = {
  slug: "tcp-site-supervision",
  publicPages: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  directoryPageCount: 9,
  classroomSlidesVerified: false,
  courseName: "TCP 地盤監督責任",
  courseSummary: "",
};

const defectsLiabilityPeriodPreview: ReaderMemberPreviewConfig = {
  slug: "defects-liability-period",
  publicPages: [1, 2],
  originalPages: [1, 7],
  directoryPageCount: 9,
  classroomSlidesVerified: true,
  courseName: "Defects Liability Period",
  floatingActionLabel: "完整9頁PDF圖解",
  courseSummary: "由收到 Defect Notice、調查成因到修復同覆檢，用六節課掌握執漏流程，並用費用分配計算器同 10-Point Checklist 練習判斷責任。",
};

export const readerMemberPreviews = [
  readerMemberPreview,
  fireServicesPreview,
  hospitalProjectDeliveryPreview,
  publicWorksGazettalPreview,
  tcpSiteSupervisionPreview,
  defectsLiabilityPeriodPreview,
];
