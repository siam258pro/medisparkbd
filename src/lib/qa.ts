export type QaSubject = {
  id: string;
  name: string;
  order: number;
  /** Persisted Lucide icon key (falls back to auto-selection by name). */
  icon?: string;
};

export type QaQuestionStatus = "answered" | "unanswered";

export type TeacherAnswer = {
  id: string;
  teacherName: string;
  content: string;
  answeredAt: string;
};

export type QaQuestion = {
  id: string;
  subjectId: string;
  /** Course context saved with every question (Course Control ids). */
  categoryId: string | null;
  courseId: string | null;
  categoryName: string | null;
  courseName: string | null;
  subjectName: string | null;
  imageUrl: string | null;
  studentName: string;
  studentAvatar: string;
  text: string;
  hasPicture: boolean;
  createdAt: string;
  status: QaQuestionStatus;
  answer?: TeacherAnswer;
  isFavourite?: boolean;
};

/** Ask-a-question dropdown data — derived from real Course Control +
 *  enrollment data, never a separate Q&A list. */
export type QaCategoryOption = {
  id: string;
  name: string;
};

export type QaCourseOption = {
  id: string;
  name: string;
  categoryId: string | null;
};

export type QaSubjectOption = {
  id: string;
  name: string;
  courseId: string;
};

export type QaAskOptions = {
  categories: QaCategoryOption[];
  courses: QaCourseOption[];
  subjects: QaSubjectOption[];
};
