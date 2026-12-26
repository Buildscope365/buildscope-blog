export interface ReaderMemberPreviewConfig {
  slug: string;
  publicPages: readonly number[];
  originalPages?: readonly number[];
  directoryPageCount?: number;
  classroomSlidesVerified: boolean;
  courseName: string;
  courseSummary: string;
  courseCard?: {
    heading: string;
    items: readonly string[];
    actionLabel: string;
  };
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
  courseSummary: "由收到 Defect Notice 到安排修復同覆檢，學點樣查清缺陷成因、判斷責任同分配費用。",
  courseCard: {
    heading: "DLP 執漏實務課程",
    items: [
      "課程影片講解",
      "互動執漏費用分配計算器",
      "互動執漏管理清單（10 項）",
      "互動知識測驗",
    ],
    actionLabel: "前往 DLP 課程",
  },
};

const treeProtectionProgrammePreview: ReaderMemberPreviewConfig = {
  slug: "tree-protection-programme",
  publicPages: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  directoryPageCount: 9,
  classroomSlidesVerified: false,
  courseName: "樹木保護與工期風險",
  courseSummary: "",
};

const fireServicesContractorSupervisionPreview: ReaderMemberPreviewConfig = {
  slug: "fire-services-contractor-supervision",
  publicPages: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  directoryPageCount: 9,
  classroomSlidesVerified: false,
  courseName: "消防工程監管與監督責任",
  courseSummary: "",
};

const openingChangePreview: ReaderMemberPreviewConfig = {
  slug: "opening-change",
  publicPages: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  directoryPageCount: 9,
  classroomSlidesVerified: false,
  courseName: "Opening 改位與跨工種協調",
  courseSummary: "",
};

const ubwRemovalOrderPreview: ReaderMemberPreviewConfig = {
  slug: "ubw-removal-order",
  publicPages: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  directoryPageCount: 9,
  classroomSlidesVerified: false,
  courseName: "僭建物與清拆令",
  courseSummary: "",
};

export const readerMemberPreviews = [
  readerMemberPreview,
  fireServicesPreview,
  hospitalProjectDeliveryPreview,
  publicWorksGazettalPreview,
  tcpSiteSupervisionPreview,
  defectsLiabilityPeriodPreview,
  treeProtectionProgrammePreview,
  fireServicesContractorSupervisionPreview,
  openingChangePreview,
  ubwRemovalOrderPreview,
];
