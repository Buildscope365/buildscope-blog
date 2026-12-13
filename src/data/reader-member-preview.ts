export interface ReaderMemberPreviewConfig {
  slug: string;
  publicPages: readonly number[];
  originalPages?: readonly number[];
  directoryPageCount?: number;
  classroomSlidesVerified: boolean;
  courseName: string;
  courseSummary: string;
  floatingActionLabel?: string;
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

export const readerMemberPreviews = [readerMemberPreview, fireServicesPreview];
