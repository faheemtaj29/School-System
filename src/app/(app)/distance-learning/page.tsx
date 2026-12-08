"use client";
import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSchoolProfile } from "@/lib/useSchoolProfile";
import { downloadCsv } from "@/lib/downloadCsv";
import { MaterialsPanel, embedUrl } from "@/components/elearning/Materials";
import { ContinueLearning, CourseCatalogue } from "@/components/elearning/Catalogue";
import { ProgramPanel } from "@/components/elearning/ProgramPanel";
import { IdentityBar, type LearnerType } from "@/components/elearning/IdentityBar";
import { LearnerCredentials } from "@/components/elearning/LearnerCredentials";
import { MyCourses } from "@/components/elearning/MyCourses";
import { LearningJourney } from "@/components/LearningJourney";
import {
  EmptyState,
  Field,
  Hero,
  ModalForm,
  NameCell,
  Panel,
  StatusBadge,
  inputClass,
} from "@/components/ui";
import {
  TeacherItem,
  formatNumber,
  fullName,
  prettyDate,
  toDateInput,
} from "@/lib/types";

type RefCourse = { _id: string; code: string; title: string; fee?: number; level?: string; mode?: string };
type RefPerson = { _id: string; firstName: string; lastName: string; admissionNo?: string; employeeId?: string };

type CourseItemType = "video" | "pdf" | "note" | "quiz" | "assignment" | "project";
type CourseOutlineItem = {
  id?: string;
  type: CourseItemType;
  title: string;
  required: boolean;
  url?: string;
  content?: string;
  lectureId?: string;
  materialId?: string;
  quizId?: string;
  homeworkId?: string;
  videoRequiredPercent?: number;
  videoDurationSeconds?: number;
};
type CourseTopic = { id?: string; title: string; items: CourseOutlineItem[] };
type CourseChapter = {
  id?: string;
  week: number;
  title: string;
  type: string;
  description?: string;
  deliverable?: string;
  topics: CourseTopic[];
};

type Course = {
  _id: string;
  code: string;
  title: string;
  description?: string;
  mode: string;
  level: string;
  teacherId?: RefPerson | string | null;
  durationWeeks: number;
  fee: number;
  maxSeats: number;
  startDate?: string;
  endDate?: string;
  status: string;
  liveLink?: string;
  thumbnail?: string;
  audience?: "school" | "external" | "both";
  credentialType?: "none" | "certificate" | "diploma";
  minimumProgressPercent?: number;
  assignmentRule?: "submission" | "grading";
  issuerRoles?: ("admin" | "teacher")[];
  outline?: CourseChapter[];
};

type Lecture = {
  _id: string;
  courseId: RefCourse | string;
  title: string;
  type: "live" | "recorded";
  teacherId?: RefPerson | string | null;
  scheduledAt?: string;
  durationMin: number;
  meetingUrl?: string;
  recordingUrl?: string;
  notes?: string;
  status: string;
  order: number;
};

type Enrollment = {
  _id: string;
  courseId: RefCourse | string;
  studentId: RefPerson | string;
  status: string;
  progress: number;
  completedLectureIds?: string[];
  feePaid: number;
  enrolledAt?: string;
  notes?: string;
};

type Diploma = {
  _id: string;
  studentId: RefPerson | string;
  courseId: RefCourse | string;
  title: string;
  diplomaNo: string;
  issueDate: string;
  grade?: string;
  status: string;
};

type QuizItem = {
  _id: string;
  title: string;
  passPercent: number;
  attemptLimit?: number;
  durationMin?: number;
  questions: { prompt: string; options: string[]; correctIndex?: number }[];
  courseId: { _id: string; code: string; title: string } | string;
};

type HomeworkOption = { _id: string; title: string; courseId?: { _id: string } | string | null };
type LearnerOption = {
  _id: string;
  firstName: string;
  lastName: string;
  admissionNo: string;
  status: string;
  learnerType?: "school" | "external";
};

type QuizAttemptView = {
  _id: string;
  quizId: { _id: string; title: string } | string;
  studentId: { _id: string; firstName: string; lastName: string; admissionNo?: string } | string;
  answers: number[];
  score: number;
  percent: number;
  passed: boolean;
  submittedAt: string;
  status?: "in-progress" | "submitted";
  startedAt?: string;
};

type Tab = "catalogue" | "courses" | "lectures" | "materials" | "enrollments" | "programs" | "diplomas" | "quizzes";

type CourseForm = {
  code: string;
  title: string;
  description: string;
  mode: string;
  level: string;
  teacherId: string;
  durationWeeks: number;
  fee: number;
  maxSeats: number;
  startDate: string;
  endDate: string;
  status: string;
  liveLink: string;
  thumbnail: string;
  audience: "school" | "external" | "both";
  credentialType: "none" | "certificate" | "diploma";
  minimumProgressPercent: number;
  assignmentRule: "submission" | "grading";
  issuerRoles: ("admin" | "teacher")[];
  outline: CourseChapter[];
};

const COURSE_TEMPLATES: { label: string; accent: string; description: string; values: Partial<CourseForm> }[] = [
  { label: "Play / Nursery", accent: "saffron", description: "Rhymes, flashcards, sounds, tracing and simple games.", values: { level: "short", mode: "hybrid", audience: "school", durationWeeks: 36, credentialType: "none" } },
  { label: "School class", accent: "jade", description: "Class syllabus with lessons, reading, typing practice and quizzes.", values: { level: "short", mode: "hybrid", audience: "both", durationWeeks: 36, credentialType: "none" } },
  { label: "Certificate", accent: "indigo", description: "Short certificate course with quizzes and a final certificate.", values: { level: "certificate", mode: "online", durationWeeks: 8, credentialType: "certificate", minimumProgressPercent: 80 } },
  { label: "Diploma", accent: "red", description: "Diploma programme with modules, assignments and a diploma on completion.", values: { level: "diploma", mode: "hybrid", durationWeeks: 24, credentialType: "diploma", minimumProgressPercent: 80 } },
  { label: "Degree / University", accent: "indigo", description: "Semester-based degree course with credit hours and assessments.", values: { level: "degree", mode: "hybrid", durationWeeks: 16, credentialType: "none" } },
];

const courseBlank: CourseForm = {
  code: "",
  title: "",
  description: "",
  mode: "online",
  level: "certificate",
  teacherId: "",
  durationWeeks: 8,
  fee: 0,
  maxSeats: 40,
  startDate: "",
  endDate: "",
  status: "open",
  liveLink: "",
  thumbnail: "",
  audience: "school",
  credentialType: "none",
  minimumProgressPercent: 100,
  assignmentRule: "grading",
  issuerRoles: ["admin"],
  outline: [],
};

const lectureBlank = {
  courseId: "",
  title: "",
  type: "live" as "live" | "recorded",
  teacherId: "",
  scheduledAt: "",
  durationMin: 45,
  meetingUrl: "",
  recordingUrl: "",
  notes: "",
  status: "scheduled",
  order: 1,
};

const enrollBlank = {
  courseId: "",
  studentId: "",
  status: "active",
  progress: 0,
  feePaid: 0,
  notes: "",
};

const externalLearnerBlank = { firstName: "", lastName: "", email: "", phone: "", branchCode: "" };

const diplomaBlank = {
  studentId: "",
  courseId: "",
  title: "",
  diplomaNo: "",
  issueDate: toDateInput(new Date()),
  grade: "",
  status: "issued",
  notes: "",
};

function idOf(v: { _id: string } | string | null | undefined) {
  if (!v) return "";
  return typeof v === "object" ? v._id : v;
}

function personLabel(v: RefPerson | string | null | undefined) {
  if (!v || typeof v === "string") return "—";
  return fullName(v);
}

function courseLabel(v: RefCourse | string | null | undefined) {
  if (!v || typeof v === "string") return "—";
  return `${v.code} · ${v.title}`;
}

function moveEntry<T>(entries: T[], from: number, to: number) {
  if (to < 0 || to >= entries.length) return entries;
  const updated = [...entries];
  const [entry] = updated.splice(from, 1);
  updated.splice(to, 0, entry);
  return updated;
}

export default function DistanceLearningPage() {
  const { currency: cur } = useSchoolProfile();
  const [tab, setTab] = useState<Tab>("courses");
  const [stats, setStats] = useState({ courses: 0, lectures: 0, enrollments: 0, diplomas: 0, liveNow: 0 });
  const [courses, setCourses] = useState<Course[]>([]);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [enrollmentCourse, setEnrollmentCourse] = useState("");
  const [journeyPick, setJourneyPick] = useState("");
  const [enrollmentStatus, setEnrollmentStatus] = useState("all");
  const [diplomas, setDiplomas] = useState<Diploma[]>([]);
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [homeworkOptions, setHomeworkOptions] = useState<HomeworkOption[]>([]);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttemptView[]>([]);
  const [takingQuiz, setTakingQuiz] = useState<QuizItem | null>(null);
  const [quizAttemptId, setQuizAttemptId] = useState("");
  const [quizSecondsLeft, setQuizSecondsLeft] = useState<number | null>(null);
  const quizSaveQueue = useRef<Promise<void>>(Promise.resolve());
  const hasQuizTimer = quizSecondsLeft !== null;
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [quizActionError, setQuizActionError] = useState("");
  const [quizResult, setQuizResult] = useState<{ percent: number; passed: boolean } | null>(null);
  const [quizForm, setQuizForm] = useState({
    courseId: "",
    title: "",
    passPercent: 50,
    attemptLimit: 0,
    durationMin: 0,
    prompt: "",
    options: "A, B, C, D",
    correctIndex: 0,
  });
  const [teachers, setTeachers] = useState<TeacherItem[]>([]);
  const [students, setStudents] = useState<LearnerOption[]>([]);
  const [open, setOpen] = useState(false);
  const [externalLearnerMode, setExternalLearnerMode] = useState(false);
  const [externalLearnerForm, setExternalLearnerForm] = useState(externalLearnerBlank);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [courseForm, setCourseForm] = useState<CourseForm>(courseBlank);
  const [lectureForm, setLectureForm] = useState(lectureBlank);
  const [enrollForm, setEnrollForm] = useState(enrollBlank);
  const [diplomaForm, setDiplomaForm] = useState(diplomaBlank);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState("admin");
  const [meName, setMeName] = useState("");
  const [portal, setPortal] = useState<{
    studentId?: string | null;
    studentIds?: string[];
    learnerType?: LearnerType;
    studentName?: string;
    admissionNo?: string;
    children?: { id: string; name: string; admissionNo?: string; learnerType?: "school" | "external" }[];
  } | null>(null);
  const [outlineUploading, setOutlineUploading] = useState("");
  const [uploading, setUploading] = useState(false);
  const [watching, setWatching] = useState<Lecture | null>(null);
  const [lessonCourse, setLessonCourse] = useState("");
  const canManage = role === "admin" || role === "teacher";
  const isStudent = role === "student" || role === "parent";
  const canCreateForTab =
    role === "admin" ||
    (role === "teacher" && (tab === "lectures" || tab === "quizzes"));
  const learnerType: LearnerType = role === "student"
    ? portal?.learnerType ?? null
    : role === "parent"
      ? portal?.children?.length && portal.children.every((child) => child.learnerType === "external")
        ? "external"
        : "school"
      : null;

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const meResponse = await fetch("/api/auth/me");
      if (!meResponse.ok) throw new Error("Your session has ended. Sign in again to open Distance Learning.");
      const me = await meResponse.json();
      const myRole = me.user?.role || "admin";
      setRole(myRole);
      setMeName(me.user?.name || "");
      const responses = await Promise.all([
        fetch("/api/elearning?kind=course"), fetch("/api/elearning?kind=lecture"),
        fetch("/api/elearning?kind=enrollment"), fetch("/api/elearning?kind=diploma"),
        fetch("/api/elearning?kind=quiz"),
      ]);
      const failed = responses.find((response) => !response.ok);
      if (failed) throw new Error("Some Distance Learning data could not be loaded. Refresh and try again.");
      const [c, l, e, d, q] = await Promise.all(responses.map((response) => response.json()));
      setPortal(e.portal || c.portal || null);
      setStats(c.stats || l.stats || { courses: 0, lectures: 0, enrollments: 0, diplomas: 0, liveNow: 0 });
      setCourses(c.courses || []);
      setLectures(l.lectures || []);
      setEnrollments(e.enrollments || []);
      setDiplomas(d.diplomas || []);
      setQuizzes(q.quizzes || []);
      if (["student", "parent", "teacher", "admin"].includes(myRole)) {
        const attemptsResponse = await fetch("/api/elearning?kind=quiz-attempt");
        if (!attemptsResponse.ok) throw new Error("Saved quiz results could not be loaded. Refresh and try again.");
        const attemptsData = await attemptsResponse.json();
        setQuizAttempts(attemptsData.attempts || []);
      } else setQuizAttempts([]);
      if (myRole === "admin" || myRole === "teacher") {
        const [teacherResponse, studentResponse, homeworkResponse] = await Promise.all([
          fetch("/api/teachers"),
          fetch("/api/students"),
          fetch("/api/homework?kind=homework"),
        ]);
        if (!teacherResponse.ok || !studentResponse.ok || !homeworkResponse.ok) throw new Error("Course setup lists could not be loaded. Refresh and try again.");
        const [teachersData, studentsData, homeworkData] = await Promise.all([
          teacherResponse.json(),
          studentResponse.json(),
          homeworkResponse.json(),
        ]);
        setTeachers(teachersData.teachers || []);
        let learnerOptions: LearnerOption[] = studentsData.students || [];
        if (myRole === "admin") {
          const externalResponse = await fetch("/api/elearning?kind=external-learner");
          if (!externalResponse.ok) throw new Error("External learner profiles could not be loaded.");
          const externalData = await externalResponse.json();
          learnerOptions = learnerOptions.concat((externalData.learners || []).map((learner: LearnerOption) => ({ ...learner, learnerType: "external" as const })));
        }
        setStudents(learnerOptions);
        setHomeworkOptions(homeworkData.items || []);
      }
    } catch (cause) {
      setErr(cause instanceof Error ? cause.message : "Distance Learning could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const visibleTabs = useMemo<[Tab, string][]>(() => {
    const all: [Tab, string][] = [
      ["courses", "Courses"],
      ["catalogue", "Course Catalogue"],
      ["lectures", "Live & Recorded"],
      ["materials", "Study Materials"],
      ["enrollments", "Enrollments"],
      ["programs", "Programs"],
      ["diplomas", "Diplomas"],
      ["quizzes", "Quizzes"],
    ];
    if (role === "admin" || role === "teacher") {
      return all.map(([key, label]) => [
        key,
        key === "courses" && role === "teacher" ? "My Courses" : key === "enrollments" && role === "teacher" ? "My Enrollments" : label,
      ]);
    }
    const learning: [Tab, string][] = [
      ["courses", role === "parent" ? "Linked Courses" : learnerType === "external" ? "My Course" : "My Courses"],
      ["lectures", "Live & Recorded"],
      ["materials", "Study Materials"],
      ["programs", "Programs"],
      ["diplomas", "My Certificates"],
      ["quizzes", "Quizzes"],
    ];
    if (role === "parent" || learnerType === "external") return learning;
    return [learning[0], ["catalogue", "Course Catalogue"], ...learning.slice(1)];
  }, [role, learnerType]);

  const startQuiz = useCallback(async (quiz: QuizItem) => {
    setQuizActionError("");
    setQuizResult(null);
    setQuestionIndex(0);
    setQuizSubmitting(true);
    try {
      const response = await fetch("/api/elearning?kind=quiz-attempt", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", quizId: quiz._id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not start this quiz.");
      const durationMs = Number(data.attempt.durationMin || 0) * 60_000;
      setQuizAttemptId(data.attempt._id);
      setQuizAnswers(Array.from({ length: quiz.questions.length }, (_, index) => data.attempt.answers?.[index] ?? -1));
      setQuizSecondsLeft(durationMs ? Number(data.attempt.secondsLeft ?? Math.floor(durationMs / 1000)) : null);
      setTakingQuiz(quiz);
      setQuizAttempts((current) => [...current.filter((attempt) => attempt._id !== data.attempt._id), { ...data.attempt, quizId: quiz._id, status: "in-progress" }]);
    } catch (cause) {
      setQuizActionError(cause instanceof Error ? cause.message : "Could not start this quiz.");
    } finally {
      setQuizSubmitting(false);
    }
  }, []);

  const requestedQuizId = useRef("");
  useEffect(() => {
    const quizId = new URLSearchParams(window.location.search).get("quiz");
    if (!quizId || requestedQuizId.current === quizId || takingQuiz) return;
    const quiz = quizzes.find((item) => item._id === quizId);
    if (!quiz) return;
    requestedQuizId.current = quizId;
    setTab("quizzes");
    void startQuiz(quiz);
  }, [quizzes, takingQuiz, startQuiz]);

  const submitQuizAttempt = useCallback(async () => {
    if (!takingQuiz) return;
    if (!quizAttemptId) return;
    if (quizAnswers.length !== takingQuiz.questions.length || (quizSecondsLeft !== 0 && quizAnswers.some((answer) => answer < 0))) {
      setQuizActionError("Answer every question before submitting.");
      return;
    }
    setQuizSubmitting(true);
    setQuizActionError("");
    try {
      await quizSaveQueue.current;
      const response = await fetch("/api/elearning?kind=quiz-attempt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit", attemptId: quizAttemptId, answers: quizAnswers }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Quiz submission failed.");
      setQuizResult({ percent: data.attempt.percent, passed: data.attempt.passed });
      setQuizAttempts((current) => current.map((attempt) => attempt._id === quizAttemptId ? { ...attempt, ...data.attempt, quizId: takingQuiz._id, status: "submitted" } : attempt));
      const attemptsResponse = await fetch("/api/elearning?kind=quiz-attempt");
      if (attemptsResponse.ok) {
        const attemptsData = await attemptsResponse.json();
        setQuizAttempts(attemptsData.attempts || []);
      }
    } catch (cause) {
      setQuizActionError(cause instanceof Error ? cause.message : "Quiz submission failed. Check your connection and try again.");
    } finally {
      setQuizSubmitting(false);
    }
  }, [takingQuiz, quizAttemptId, quizAnswers, quizSecondsLeft]);

  useEffect(() => {
    if (!takingQuiz || !hasQuizTimer || quizResult) return;
    const timer = window.setInterval(() => setQuizSecondsLeft((seconds) => seconds === null ? null : Math.max(0, seconds - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [takingQuiz, hasQuizTimer, quizResult]);

  useEffect(() => {
    if (!takingQuiz || !quizAttemptId || quizResult) return;
    const syncRemainingTime = () => {
      if (document.visibilityState !== "visible") return;
      void fetch("/api/elearning?kind=quiz-attempt", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "start", quizId: takingQuiz._id }),
      }).then((response) => response.json()).then((data) => {
        if (data.attempt?._id === quizAttemptId && typeof data.attempt.secondsLeft === "number") setQuizSecondsLeft(data.attempt.secondsLeft);
      }).catch(() => undefined);
    };
    document.addEventListener("visibilitychange", syncRemainingTime);
    return () => document.removeEventListener("visibilitychange", syncRemainingTime);
  }, [takingQuiz, quizAttemptId, quizResult]);

  useEffect(() => {
    if (quizSecondsLeft === 0 && takingQuiz && quizAttemptId && !quizResult && !quizSubmitting) {
      const submitTimer = window.setTimeout(() => void submitQuizAttempt(), 0);
      return () => window.clearTimeout(submitTimer);
    }
  }, [quizSecondsLeft, takingQuiz, quizAttemptId, quizResult, quizSubmitting, submitQuizAttempt]);

  function selectQuizAnswer(question: number, answer: number) {
    const updated = quizAnswers.map((current, index) => index === question ? answer : current);
    setQuizAnswers(updated);
    if (!quizAttemptId) return;
    quizSaveQueue.current = quizSaveQueue.current.then(async () => {
      const response = await fetch("/api/elearning?kind=quiz-attempt", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", attemptId: quizAttemptId, answers: updated }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Your answer could not be saved.");
      }
    }).catch((cause) => setQuizActionError(cause instanceof Error ? cause.message : "Your answer could not be saved."));
  }

  function openCreate() {
    setErr("");
    setEditingCourse(null);
    setExternalLearnerMode(false);
    if (tab === "courses") setCourseForm(courseBlank);
    if (tab === "lectures") {
      setLectureForm({
        ...lectureBlank,
        courseId: courses[0]?._id || "",
        teacherId: teachers[0]?._id || "",
      });
    }
    if (tab === "enrollments") {
      setEnrollForm({
        ...enrollBlank,
        courseId: courses[0]?._id || "",
        studentId: students[0]?._id || "",
      });
    }
    if (tab === "diplomas") {
      setDiplomaForm({
        ...diplomaBlank,
        courseId: courses[0]?._id || "",
        studentId: students[0]?._id || "",
        title: courses[0] ? `Diploma — ${courses[0].title}` : "",
        diplomaNo: `DL-${Date.now().toString().slice(-6)}`,
        issueDate: toDateInput(new Date()),
      });
    }
    if (tab === "quizzes") {
      setQuizForm({
        courseId: courses[0]?._id || "",
        title: "",
        passPercent: 50,
        attemptLimit: 0,
        durationMin: 0,
        prompt: "",
        options: "A, B, C, D",
        correctIndex: 0,
      });
    }
    setOpen(true);
  }

  function openExternalLearner() {
    setErr("");
    setExternalLearnerForm(externalLearnerBlank);
    setExternalLearnerMode(true);
    setTab("enrollments");
    setOpen(true);
  }

  function addChapter() {
    setCourseForm((current) => ({
      ...current,
      outline: [...current.outline, { week: current.outline.length + 1, title: "", type: "lecture", topics: [] }],
    }));
  }

  function patchChapter(chapterIndex: number, patch: Partial<CourseChapter>) {
    setCourseForm((current) => ({
      ...current,
      outline: current.outline.map((chapter, index) => index === chapterIndex ? { ...chapter, ...patch } : chapter),
    }));
  }

  function addTopic(chapterIndex: number) {
    const chapter = courseForm.outline[chapterIndex];
    if (!chapter) return;
    patchChapter(chapterIndex, { topics: [...chapter.topics, { title: "", items: [] }] });
  }

  function patchTopic(chapterIndex: number, topicIndex: number, patch: Partial<CourseTopic>) {
    const chapter = courseForm.outline[chapterIndex];
    if (!chapter) return;
    patchChapter(chapterIndex, {
      topics: chapter.topics.map((topic, index) => index === topicIndex ? { ...topic, ...patch } : topic),
    });
  }

  function addOutlineItem(chapterIndex: number, topicIndex: number) {
    const topic = courseForm.outline[chapterIndex]?.topics[topicIndex];
    if (!topic) return;
    patchTopic(chapterIndex, topicIndex, {
      items: [...topic.items, { type: "note", title: "", required: true }],
    });
  }

  function patchOutlineItem(chapterIndex: number, topicIndex: number, itemIndex: number, patch: Partial<CourseOutlineItem>) {
    const topic = courseForm.outline[chapterIndex]?.topics[topicIndex];
    if (!topic) return;
    patchTopic(chapterIndex, topicIndex, {
      items: topic.items.map((item, index) => index === itemIndex ? { ...item, ...patch } : item),
    });
  }

  function openEditCourse(c: Course) {
    setEditingCourse(c);
    setCourseForm({
      code: c.code,
      title: c.title,
      description: c.description || "",
      mode: c.mode,
      level: c.level,
      teacherId: idOf(c.teacherId),
      durationWeeks: c.durationWeeks,
      fee: c.fee,
      maxSeats: c.maxSeats,
      startDate: toDateInput(c.startDate),
      endDate: toDateInput(c.endDate),
      status: c.status,
      liveLink: c.liveLink || "",
      thumbnail: c.thumbnail || "",
      audience: c.audience || "school",
      credentialType: c.credentialType || "none",
      minimumProgressPercent: c.minimumProgressPercent ?? 100,
      assignmentRule: c.assignmentRule || "grading",
      issuerRoles: c.issuerRoles || ["admin"],
      outline: (c.outline || []).map((chapter) => ({
        ...chapter,
        topics: (chapter.topics || []).map((topic) => ({
          ...topic,
          items: topic.items || [],
        })),
      })),
    });
    setErr("");
    setOpen(true);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    let url = "/api/elearning";
    let method = "POST";
    let body: unknown = {};
    let kind = "course";

    if (externalLearnerMode) {
      kind = "external-learner";
      body = externalLearnerForm;
      url = "/api/elearning?kind=external-learner";
    } else if (tab === "courses") {
      kind = "course";
      body = courseForm;
      if (editingCourse) {
        url = `/api/elearning/${editingCourse._id}?kind=course`;
        method = "PUT";
      } else {
        url = "/api/elearning?kind=course";
      }
    } else if (tab === "lectures") {
      kind = "lecture";
      body = lectureForm;
      url = "/api/elearning?kind=lecture";
    } else if (tab === "enrollments") {
      kind = "enrollment";
      body = enrollForm;
      url = "/api/elearning?kind=enrollment";
    } else if (tab === "quizzes") {
      kind = "quiz";
      body = {
        courseId: quizForm.courseId,
        title: quizForm.title,
        passPercent: quizForm.passPercent,
        attemptLimit: quizForm.attemptLimit,
        durationMin: quizForm.durationMin,
        questions: [
          {
            prompt: quizForm.prompt,
            options: quizForm.options.split(",").map((s) => s.trim()).filter(Boolean),
            correctIndex: quizForm.correctIndex,
          },
        ],
        active: true,
      };
      url = "/api/elearning?kind=quiz";
    } else {
      kind = "diploma";
      body = diplomaForm;
      url = "/api/elearning?kind=diploma";
    }

    const res = await fetch(url.includes("kind=") ? url : `${url}?kind=${kind}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Failed");
      return;
    }
    if (externalLearnerMode) {
      setStudents((current) => [...current.filter((learner) => learner._id !== data.learner._id), { ...data.learner, learnerType: "external" }]);
      setEnrollForm((current) => ({ ...current, studentId: data.learner._id }));
    }
    setOpen(false);
    setExternalLearnerMode(false);
    setEditingCourse(null);
    load();
  }

  async function remove(kind: string, id: string, label: string) {
    if (!confirm(`Delete this ${label}?`)) return;
    await fetch(`/api/elearning/${id}?kind=${kind}`, { method: "DELETE" });
    load();
  }

  async function setLectureStatus(lec: Lecture, status: string) {
    const courseId = idOf(lec.courseId);
    const scheduled =
      lec.scheduledAt && !Number.isNaN(new Date(lec.scheduledAt).getTime())
        ? new Date(lec.scheduledAt).toISOString()
        : "";
    await fetch(`/api/elearning/${lec._id}?kind=lecture`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId,
        title: lec.title,
        type: lec.type,
        teacherId: idOf(lec.teacherId),
        scheduledAt: scheduled,
        durationMin: lec.durationMin,
        meetingUrl: lec.meetingUrl || "",
        recordingUrl: lec.recordingUrl || "",
        notes: lec.notes || "",
        status,
        order: lec.order,
      }),
    });
    load();
  }

  async function bumpProgress(en: Enrollment, progress: number) {
    await fetch(`/api/elearning/${en._id}?kind=enrollment`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        courseId: idOf(en.courseId),
        studentId: idOf(en.studentId),
        status: progress >= 100 ? "completed" : en.status,
        progress,
        feePaid: en.feePaid,
        notes: en.notes || "",
      }),
    });
    load();
  }

  function enrollmentForLecture(lecture: Lecture) {
    const courseId = idOf(lecture.courseId);
    return enrollments.find((item) => idOf(item.courseId) === courseId);
  }

  function trackableLectures(courseId: string) {
    return lectures.filter(
      (lecture) =>
        idOf(lecture.courseId) === courseId &&
        ((lecture.type === "recorded" && Boolean(lecture.recordingUrl)) ||
          (lecture.type === "live" && lecture.status === "completed"))
    );
  }

  async function markLecture(lecture: Lecture, completed: boolean) {
    const enrollment = enrollmentForLecture(lecture);
    if (!enrollment) {
      setErr("This lecture is not linked to one of your enrollments.");
      return;
    }
    const res = await fetch(`/api/elearning/${enrollment._id}?kind=enrollment`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "markLecture",
        lectureId: lecture._id,
        completed,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Could not update lecture progress");
      return;
    }
    await load();
  }

  const orderedLectures = [...lectures].sort((a, b) => a.order - b.order || a._id.localeCompare(b._id));
  const visibleLectures = orderedLectures.filter((lecture) => !lessonCourse || idOf(lecture.courseId) === lessonCourse);
  const playbackLessons = watching ? orderedLectures.filter((lecture) => idOf(lecture.courseId) === idOf(watching.courseId) && Boolean(lecture.recordingUrl)) : [];
  const playbackIndex = playbackLessons.findIndex((lecture) => lecture._id === watching?._id);

  function openCourseLessons(courseId = "", enrollmentId?: string) {
    setLessonCourse(courseId);
    setTab("lectures");
    const completed = enrollments.find((enrollment) => enrollmentId ? enrollment._id === enrollmentId : idOf(enrollment.courseId) === courseId)?.completedLectureIds || [];
    const recordings = orderedLectures.filter((lecture) => idOf(lecture.courseId) === courseId && Boolean(lecture.recordingUrl));
    setWatching(recordings.find((lecture) => !completed.includes(lecture._id)) || recordings[0] || null);
  }

  const actionLabel =
    tab === "courses"
      ? "New Course"
      : tab === "lectures"
        ? "Add Lecture"
        : tab === "enrollments"
          ? "Enroll Student"
          : tab === "quizzes"
            ? "New Quiz"
            : "Issue Diploma";

  async function uploadRecording(file: File) {
    setUploading(true);
    setErr("");
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/uploads/lecture", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Upload failed");
        return;
      }
      setLectureForm((f) => ({ ...f, recordingUrl: data.url, type: "recorded" }));
    } finally {
      setUploading(false);
    }
  }

  /** Upload an outline video/PDF straight into the course editor field. */
  async function uploadOutlineFile(chapterIndex: number, topicIndex: number, itemIndex: number, file: File) {
    const key = `${chapterIndex}-${topicIndex}-${itemIndex}`;
    setOutlineUploading(key);
    setErr("");
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("kind", "material");
      const res = await fetch("/api/uploads/lecture", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      const current = courseForm.outline[chapterIndex]?.topics[topicIndex]?.items[itemIndex];
      patchOutlineItem(chapterIndex, topicIndex, itemIndex, {
        url: data.url,
        title: current?.title?.trim()
          ? current.title
          : data.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "),
      });
    } catch (cause) {
      setErr(cause instanceof Error ? cause.message : "Upload failed");
    } finally {
      setOutlineUploading("");
    }
  }

  async function importProjectLibrary() {
    if (!confirm("Import default project courses (robotics, IoT, Python, web, design thinking, STEM)?")) {
      return;
    }
    setErr("");
    const res = await fetch("/api/elearning?kind=course", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "project-library" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Import failed");
      return;
    }
    setErr("");
    alert(`Project library ready: ${data.created} new · ${data.updated} updated`);
    load();
  }

  const visibleEnrollments = enrollments.filter((en) =>
    (!enrollmentCourse || idOf(en.courseId) === enrollmentCourse) &&
    (enrollmentStatus === "all" || en.status === enrollmentStatus)
  );

  return (
    <>
      <Hero
        title="Distance Learning"
        subtitle={
          isStudent
            ? learnerType === "external"
              ? "Your short course / diploma — course, progress and certificate"
              : "Your enrolled courses, live classes and recorded lectures"
            : role === "teacher"
              ? "Your courses — schedule live sessions and upload recorded lectures"
              : "Online classes, live & recorded lectures, enrollments and diplomas"
        }
        actionLabel={canCreateForTab && tab !== "materials" && tab !== "catalogue" ? actionLabel : undefined}
        onAction={canCreateForTab && tab !== "materials" && tab !== "catalogue" ? openCreate : undefined}
      />

      {!loading ? (
        <IdentityBar
          role={role}
          name={role === "student" ? portal?.studentName : meName}
          learnerType={learnerType}
          admissionNo={role === "student" ? portal?.admissionNo : undefined}
          detail={
            role === "parent" && portal?.children?.length
              ? portal.children.map((child) => child.name).join(", ")
              : role === "teacher"
                ? `${courses.length} assigned course${courses.length === 1 ? "" : "s"}`
                : undefined
          }
        />
      ) : null}

      {loading ? <p role="status" className="mk-muted">Loading Distance Learning data…</p> : null}

      <div className="pay-stat-row">
        <div className="pay-stat">
          <div className="tag">Courses</div>
          <div className="num">{stats.courses}</div>
        </div>
        <div className="pay-stat">
          <div className="tag">Lectures</div>
          <div className="num">{stats.lectures}</div>
        </div>
        <div className="pay-stat">
          <div className="tag">Active Enrollments</div>
          <div className="num">{stats.enrollments}</div>
        </div>
        <div className="pay-stat">
          <div className="tag">Live Now</div>
          <div className="num" style={{ color: "var(--red)" }}>{stats.liveNow}</div>
        </div>
        <div className="pay-stat">
          <div className="tag">Diplomas Issued</div>
          <div className="num" style={{ color: "var(--jade-dark)" }}>{stats.diplomas}</div>
        </div>
      </div>

      <div className="tabs">
        {visibleTabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`tab${tab === key ? " active" : ""}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "courses" ? (
        role === "student" && portal?.studentId ? (
          <MyCourses
            learnerId={portal.studentId}
            student
            showBrowse={learnerType !== "external"}
            external={learnerType === "external"}
          />
        ) : (
        <Panel title="Online / Distance Courses" meta={`${courses.length} PROGRAMS`}>
          {role === "admin" ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14, padding: "10px 14px", background: "var(--surface)", borderRadius: 8, border: "1px solid var(--line)" }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>Project Course Library</div>
                <div style={{ fontSize: 12, color: "var(--text-dim)" }}>Seed robotics, IoT, Python, web, design thinking and STEM courses in one click</div>
              </div>
              <button type="button" className="btn-ghost" onClick={importProjectLibrary} style={{ whiteSpace: "nowrap" }}>
                Import library
              </button>
            </div>
          ) : null}
          {!courses.length ? (
            <EmptyState message="No distance courses yet. Create a certificate, diploma or short course." />
          ) : (
            <div className="table-scroll">
              <table className="reg">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Course</th>
                    <th>Mode</th>
                    <th>Level</th>
                    <th>Teacher</th>
                    <th className="right">Fee</th>
                    <th className="right">Seats</th>
                    <th className="right">Status</th>
                    {canManage ? <th className="right">Actions</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {courses.map((c) => (
                    <tr key={c._id}>
                      <td className="num">{c.code}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.title}</div>
                        <div style={{ fontSize: 11, color: "var(--text-dim)" }}>
                          {c.durationWeeks} weeks
                          {role === "student" ? <> · <a href={`/homework?courseId=${encodeURIComponent(c._id)}`}>Assignments</a></> : null}
                          {c.outline?.length ? ` · ${c.outline.length}-module outline` : ""}
                          {c.liveLink ? (
                            <>
                              {" · "}
                              <a href={c.liveLink} target="_blank" rel="noreferrer">
                                Classroom link
                              </a>
                            </>
                          ) : null}
                        </div>
                      </td>
                      <td style={{ textTransform: "capitalize" }}>{c.mode}</td>
                      <td style={{ textTransform: "capitalize" }}>{c.level}</td>
                      <td>
                        <NameCell name={personLabel(c.teacherId as RefPerson)} />
                      </td>
                      <td className="num">{formatNumber(c.fee)}</td>
                      <td className="num">{c.maxSeats}</td>
                      <td className="right">
                        <StatusBadge
                          status={
                            c.status === "open" || c.status === "ongoing"
                              ? "active"
                              : c.status === "draft"
                                ? "pending"
                                : "overdue"
                          }
                        />
                      </td>
                      {canManage ? (
                        <td>
                          <div className="row-actions">
                            <button type="button" className="link-btn" onClick={() => openEditCourse(c)}>
                              Edit
                            </button>
                            {role === "admin" ? (
                              <button
                                type="button"
                                className="link-btn danger"
                                onClick={() => remove("course", c._id, "course")}
                              >
                                Delete
                              </button>
                            ) : null}
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        )
      ) : null}

      {isStudent && role === "parent" ? (
        <ContinueLearning
          courses={enrollments.map((e) => ({
            _id: e._id,
            title: typeof e.courseId === "string" ? "Course" : e.courseId.title,
            code: typeof e.courseId === "string" ? "" : e.courseId.code,
            progress: e.progress || 0,
            status: e.status,
          }))}
          onOpen={(enrollmentId) => {
            const enrollment = enrollments.find((entry) => entry._id === enrollmentId);
            openCourseLessons(enrollment ? idOf(enrollment.courseId) : "", enrollmentId);
          }}
        />
      ) : null}

      {tab === "catalogue" ? <CourseCatalogue isStudent={isStudent} canJoin={role === "student"} currency={cur} onJoined={load} /> : null}

      {tab === "materials" ? (
        <MaterialsPanel
          canManage={canManage}
          courses={courses.map((c) => ({ _id: c._id, code: c.code, title: c.title }))}
          lectures={lectures}
        />
      ) : null}

      {tab === "lectures" ? (
        <Panel title="Live Classes & Recorded Lectures" meta={`${visibleLectures.length} SESSIONS`}>
          <div className="mat-bar">
            <label htmlFor="lecture-course-filter">Course</label>
            <select id="lecture-course-filter" className="inp" value={lessonCourse} onChange={(event) => openCourseLessons(event.target.value)}>
              <option value="">All courses</option>
              {courses.map((course) => <option key={course._id} value={course._id}>{course.code} · {course.title}</option>)}
            </select>
          </div>
          {isStudent && watching?.recordingUrl ? (
            <div className="lecture-player">
              <div>
                <strong>{watching.title}</strong>
                <div className="sub">{courseLabel(watching.courseId)}</div>
              </div>
              {watching.recordingUrl.startsWith("/uploads/") ||
              /\.(mp4|webm|mov|mp3|m4a|wav)(\?.*)?$/i.test(watching.recordingUrl) ? (
                <video
                  key={watching._id}
                  src={watching.recordingUrl}
                  controls
                  preload="metadata"
                  onEnded={() => { if (role === "student") void markLecture(watching, true); }}
                />
              ) : embedUrl(watching.recordingUrl) ? (
                <iframe
                  className="lecture-embed"
                  src={embedUrl(watching.recordingUrl)!}
                  title={watching.title}
                  allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <a
                  className="btn-dark"
                  href={watching.recordingUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open recording
                </a>
              )}
              <div className="row-actions">
                <button type="button" className="btn-outline" disabled={playbackIndex <= 0} onClick={() => setWatching(playbackLessons[playbackIndex - 1])}>Previous lesson</button>
                <button type="button" className="btn-outline" disabled={playbackIndex < 0 || playbackIndex >= playbackLessons.length - 1} onClick={() => setWatching(playbackLessons[playbackIndex + 1])}>Next lesson</button>
              <button type="button" className="link-btn" onClick={() => setWatching(null)}>
                Close player
              </button>
              </div>
            </div>
          ) : null}
          {err && isStudent ? <div className="alert err">{err}</div> : null}
          {!visibleLectures.length ? (
            <EmptyState
              message={
                canManage
                  ? "No lectures yet. Schedule a live class or upload a recording."
                  : "No lectures for your courses yet."
              }
            />
          ) : (
            <div className="table-scroll">
              <table className="reg">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Lecture</th>
                    <th>Course</th>
                    <th>Type</th>
                    <th>When</th>
                    <th className="right">Status</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleLectures.map((lec) => (
                    <tr key={lec._id}>
                      <td className="num">{lec.order}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{lec.title}</div>
                        <div style={{ fontSize: 11, color: "var(--text-dim)" }}>
                          {lec.durationMin} min · {personLabel(lec.teacherId as RefPerson)}
                          {lec.type === "live" && lec.meetingUrl ? (
                            <>
                              {" · "}
                              <a href={lec.meetingUrl} target="_blank" rel="noreferrer">
                                Join live
                              </a>
                            </>
                          ) : null}
                          {lec.type === "recorded" && lec.recordingUrl ? (
                            <>
                              {" · "}
                              <a href={lec.recordingUrl} target="_blank" rel="noreferrer">
                                Watch recording
                              </a>
                            </>
                          ) : null}
                        </div>
                      </td>
                      <td>{courseLabel(lec.courseId as RefCourse)}</td>
                      <td style={{ textTransform: "capitalize" }}>{lec.type}</td>
                      <td className="num">{prettyDate(lec.scheduledAt)}</td>
                      <td className="right">
                        <StatusBadge
                          status={
                            lec.status === "live"
                              ? "overdue"
                              : lec.status === "completed"
                                ? "paid"
                                : lec.status === "cancelled"
                                  ? "overdue"
                                  : "pending"
                          }
                        />
                      </td>
                      <td>
                        <div className="row-actions">
                          {canManage && lec.type === "live" && lec.status === "scheduled" ? (
                            <button
                              type="button"
                              className="link-btn"
                              onClick={() => setLectureStatus(lec, "live")}
                            >
                              Go live
                            </button>
                          ) : null}
                          {canManage && lec.status === "live" ? (
                            <button
                              type="button"
                              className="link-btn"
                              onClick={() => setLectureStatus(lec, "completed")}
                            >
                              End
                            </button>
                          ) : null}
                          {canManage ? (
                            <button
                              type="button"
                              className="link-btn danger"
                              onClick={() => remove("lecture", lec._id, "lecture")}
                            >
                              Delete
                            </button>
                          ) : lec.type === "recorded" && lec.recordingUrl ? (
                            <>
                              <button
                                type="button"
                                className="link-btn"
                                onClick={() => setWatching(lec)}
                              >
                                Watch
                              </button>
                              {role === "student" && enrollmentForLecture(lec)?.completedLectureIds?.some(
                                (id) => String(id) === lec._id
                              ) ? (
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => markLecture(lec, false)}
                                >
                                  ✓ Completed
                                </button>
                              ) : role === "student" ? (
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => markLecture(lec, true)}
                                >
                                  Mark complete
                                </button>
                              ) : null}
                            </>
                          ) : lec.type === "live" &&
                            lec.status !== "completed" &&
                            lec.meetingUrl ? (
                            <a className="link-btn" href={lec.meetingUrl} target="_blank" rel="noreferrer">
                              Join
                            </a>
                          ) : isStudent && lec.type === "live" && lec.status === "completed" ? (
                            <button
                              type="button"
                              className="link-btn"
                              onClick={() =>
                                markLecture(
                                  lec,
                                  !enrollmentForLecture(lec)?.completedLectureIds?.some(
                                    (id) => String(id) === lec._id
                                  )
                                )
                              }
                            >
                              {enrollmentForLecture(lec)?.completedLectureIds?.some(
                                (id) => String(id) === lec._id
                              )
                                ? "✓ Attended"
                                : "Mark attended"}
                            </button>
                          ) : (
                            <span style={{ color: "var(--text-dim)", fontSize: 12 }}>—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      ) : null}

      {tab === "enrollments" ? (
        <Panel
          title={isStudent ? "My Enrollments" : "Student Enrollments"}
          meta={`${visibleEnrollments.length} OF ${enrollments.length} RECORDS`}
        >
          <div className="toolbar" style={{ marginBottom: 18 }}>
            <select className={inputClass} value={enrollmentCourse} onChange={(e) => setEnrollmentCourse(e.target.value)} aria-label="Filter enrollments by course" style={{ maxWidth: 280 }}>
              <option value="">All courses</option>
              {courses.map((course) => <option key={course._id} value={course._id}>{course.code} · {course.title}</option>)}
            </select>
            <select className={inputClass} value={enrollmentStatus} onChange={(e) => setEnrollmentStatus(e.target.value)} aria-label="Filter enrollments by status" style={{ maxWidth: 180 }}>
              <option value="all">All statuses</option><option value="active">Active</option><option value="pending">Pending</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
            </select>
            {role === "admin" ? <button type="button" className="btn-outline" onClick={openExternalLearner}>Create external learner profile</button> : null}
            {!isStudent ? <button type="button" className="btn-ghost" disabled={!visibleEnrollments.length} onClick={() => downloadCsv("distance-enrollments.csv", ["Student", "Admission No", "Course", "Progress %", "Completed Lectures", "Fee Paid", "Status"], visibleEnrollments.map((en) => { const st = typeof en.studentId === "object" ? en.studentId : null; return [st ? fullName(st) : "", st?.admissionNo, courseLabel(en.courseId), en.progress, en.completedLectureIds?.length || 0, en.feePaid, en.status]; }))}>Export enrollments</button> : null}
          </div>
          {!enrollments.length ? (
            <EmptyState
              message={
                isStudent ? "You are not enrolled in any distance course yet." : "No distance learners enrolled yet."
              }
            />
          ) : (
            !visibleEnrollments.length ? <EmptyState message="No enrollments match these filters." /> : <div className="table-scroll">
              <table className="reg">
                <thead>
                  <tr>
                    {!isStudent ? <th>Student</th> : null}
                    <th>Course</th>
                    <th className="right">Progress</th>
                    <th className="right">Fee Paid</th>
                    <th className="right">Status</th>
                    {role === "admin" ? <th className="right">Actions</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {visibleEnrollments.map((en) => {
                    const st = typeof en.studentId === "object" ? en.studentId : null;
                    return (
                      <tr key={en._id}>
                        {!isStudent ? (
                          <td>
                            <NameCell
                              name={st ? fullName(st) : "—"}
                              sub={st?.admissionNo || ""}
                            />
                            {st ? <button type="button" className="link-btn" onClick={() => setJourneyPick(idOf(en.studentId))}>View journey</button> : null}
                          </td>
                        ) : null}
                        <td>{courseLabel(en.courseId as RefCourse)}</td>
                        <td className="num">
                          <div style={{ minWidth: 110 }}>
                            <div style={{ marginBottom: 5 }}>
                              {en.progress}% · {en.completedLectureIds?.length || 0}/
                              {trackableLectures(idOf(en.courseId)).length}{" "}
                              lectures
                            </div>
                            <div className="progress">
                              <i style={{ width: `${en.progress}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="num">{formatNumber(en.feePaid)}</td>
                        <td className="right">
                          <StatusBadge
                            status={
                              en.status === "active" || en.status === "completed"
                                ? "active"
                                : en.status === "pending"
                                  ? "pending"
                                  : "overdue"
                            }
                          />
                        </td>
                        {role === "admin" ? (
                          <td>
                            <div className="row-actions">
                              {en.progress < 100 ? (
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => bumpProgress(en, Math.min(100, en.progress + 25))}
                                >
                                  +25%
                                </button>
                              ) : null}
                              <button
                                type="button"
                                className="link-btn danger"
                                onClick={() => remove("enrollment", en._id, "enrollment")}
                              >
                                Remove
                              </button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {!isStudent ? <StaffCourseRoster key={enrollmentCourse || "none"} courseId={enrollmentCourse} /> : null}
          {(() => {
            const journeyId = isStudent ? idOf(visibleEnrollments[0]?.studentId) : journeyPick;
            if (!journeyId) return null;
            return (
              <div style={{ marginTop: 22 }}>
                <div className="section-heading"><div><h3>Learner journey</h3><p>Lessons, typing, reading and games from the learner&apos;s own records.</p></div>{!isStudent ? <button type="button" className="btn-ghost" onClick={() => setJourneyPick("")}>Close journey</button> : null}</div>
                <LearningJourney key={journeyId} studentId={journeyId} links={isStudent
                  ? [{ label: "Homework & Diary", href: "/homework?due=1" }, { label: "My Results", href: "/portal?tab=results" }]
                  : [{ label: "Homework & Diary", href: "/homework" }, ...(role === "admin" || role === "teacher" ? [{ label: "Exams & Results", href: "/exams" }] : [])]} />
              </div>
            );
          })()}
        </Panel>
      ) : null}

      {tab === "programs" ? (
        <ProgramPanel canManage={canManage} isStudent={isStudent} learners={students} courses={courses} />
      ) : null}

      {tab === "diplomas" ? (
        isStudent ? (
          <LearnerCredentials
            courses={courses.map((course) => ({
              _id: course._id,
              code: course.code,
              title: course.title,
              level: course.level,
              credentialType: course.credentialType,
              minimumProgressPercent: course.minimumProgressPercent,
            }))}
            enrollments={enrollments}
            diplomas={diplomas}
            showStudent={role === "parent"}
          />
        ) : (
        <Panel
          title="Certificates & Diplomas"
          meta={`${diplomas.length} ISSUED`}
        >
          {!diplomas.length ? (
            <EmptyState
              message={
                isStudent
                  ? "No certificates issued to you yet."
                  : "No diplomas issued yet. Complete a course enrollment first."
              }
            />
          ) : (
            <div className="table-scroll">
              <table className="reg">
                <thead>
                  <tr>
                    <th>Diploma No</th>
                    {!isStudent ? <th>Student</th> : null}
                    <th>Program</th>
                    <th>Grade</th>
                    <th>Issued</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {diplomas.map((dip) => (
                    <tr key={dip._id}>
                      <td className="num">{dip.diplomaNo}</td>
                      {!isStudent ? (
                        <td>
                          <NameCell name={personLabel(dip.studentId as RefPerson)} />
                        </td>
                      ) : null}
                      <td>
                        <div style={{ fontWeight: 600 }}>{dip.title}</div>
                        <div style={{ fontSize: 11, color: "var(--text-dim)" }}>
                          {courseLabel(dip.courseId as RefCourse)}
                        </div>
                      </td>
                      <td>{dip.grade || "—"}</td>
                      <td className="num">{prettyDate(dip.issueDate)}</td>
                      <td>
                        <div className="row-actions">
                          <a
                            className="link-btn"
                            href={`/print/diploma?id=${encodeURIComponent(dip._id)}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Print certificate
                          </a>
                          {role === "admin" ? (
                            <button
                              type="button"
                              className="link-btn danger"
                              onClick={() => remove("diploma", dip._id, "diploma")}
                            >
                              Revoke
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        )
      ) : null}

      {tab === "quizzes" ? (
        <>
        <Panel title="Course quizzes" meta={`${quizzes.length} QUIZZES`}>
          {quizActionError && !takingQuiz ? <div role="alert" className="alert err">{quizActionError}</div> : null}
          {!quizzes.length ? (
            <EmptyState message="No quizzes yet. Create a short MCQ quiz linked to a distance course." />
          ) : (
            <div className="table-scroll">
              <table className="reg">
                <thead>
                  <tr>
                    <th>Quiz</th>
                    <th>Course</th>
                    <th>Questions</th>
                    <th>Pass / Attempts / Time</th>
                    {canManage ? <th className="right">Actions</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {quizzes.map((quiz) => (
                    <tr key={quiz._id}>
                      <td>{quiz.title}</td>
                      <td>{courseLabel(quiz.courseId as RefCourse)}</td>
                      <td className="num">{quiz.questions?.length || 0}</td>
                      <td className="num">{quiz.passPercent}% / {quiz.attemptLimit ? quiz.attemptLimit : "∞"} / {quiz.durationMin ? `${quiz.durationMin} min` : "Untimed"}</td>
                      <td>
                        <div className="row-actions">
                          {role === "student" ? (
                            <button
                              type="button"
                              className="link-btn"
                              disabled={quizSubmitting || (!!quiz.attemptLimit && quizAttempts.filter((attempt) => idOf(attempt.quizId) === quiz._id && attempt.status === "submitted").length >= quiz.attemptLimit && !quizAttempts.some((attempt) => idOf(attempt.quizId) === quiz._id && attempt.status === "in-progress"))}
                              onClick={() => void startQuiz(quiz)}
                            >
                              {quizAttempts.some((attempt) => idOf(attempt.quizId) === quiz._id && attempt.status === "in-progress") ? "Resume quiz" : "Start quiz"}
                            </button>
                          ) : null}
                          {canManage ? (
                            <button
                              type="button"
                              className="link-btn danger"
                              onClick={() => remove("quiz", quiz._id, "quiz")}
                            >
                              Delete
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        {isStudent ? (
          <Panel title={role === "parent" ? "Linked children’s quiz results" : "My saved quiz results"} meta={`${quizAttempts.filter((attempt) => attempt.status !== "in-progress").length} ATTEMPTS`}>
            {!quizAttempts.some((attempt) => attempt.status !== "in-progress") ? <EmptyState message="Submitted quiz scores will appear here and remain available after you sign in again." /> : (
              <div className="table-scroll">
                <table className="reg">
                  <thead><tr>{role === "parent" ? <th>Student</th> : null}<th>Quiz</th><th>Submitted</th><th>Score</th><th>Result</th></tr></thead>
                  <tbody>
                    {quizAttempts.filter((attempt) => attempt.status !== "in-progress").map((attempt) => {
                      const student = typeof attempt.studentId === "object" ? attempt.studentId : null;
                      const quiz = typeof attempt.quizId === "object" ? attempt.quizId : null;
                      const quizTitle = quiz?.title || quizzes.find((item) => item._id === attempt.quizId)?.title || "Quiz";
                      return (
                        <tr key={attempt._id}>
                          {role === "parent" ? <td>{student ? `${fullName(student)}${student.admissionNo ? ` · ${student.admissionNo}` : ""}` : "Linked student"}</td> : null}
                          <td>{quizTitle}</td>
                          <td>{prettyDate(attempt.submittedAt)}</td>
                          <td className="num">{attempt.score} / {attempt.answers.length} · {attempt.percent}%</td>
                          <td><StatusBadge status={attempt.passed ? "passed" : "needs review"} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        ) : null}
        {canManage ? (
          <Panel title={role === "teacher" ? "Results for my assigned courses" : "Quiz results"} meta={`${quizAttempts.filter((attempt) => attempt.status !== "in-progress").length} SUBMISSIONS`}>
            {!quizAttempts.some((attempt) => attempt.status !== "in-progress") ? <EmptyState message="Submitted learner attempts will appear here." /> : (
              <div className="table-scroll"><table className="reg">
                <thead><tr><th>Student</th><th>Quiz</th><th>Submitted</th><th>Score</th><th>Result</th></tr></thead>
                <tbody>{quizAttempts.filter((attempt) => attempt.status !== "in-progress").map((attempt) => {
                  const student = typeof attempt.studentId === "object" ? attempt.studentId : null;
                  const quiz = typeof attempt.quizId === "object" ? attempt.quizId : null;
                  return <tr key={attempt._id}>
                    <td>{student ? `${fullName(student)}${student.admissionNo ? ` · ${student.admissionNo}` : ""}` : "Student"}</td>
                    <td>{quiz?.title || "Quiz"}</td>
                    <td>{prettyDate(attempt.submittedAt)}</td>
                    <td className="num">{attempt.score} / {attempt.answers.length} · {attempt.percent}%</td>
                    <td><StatusBadge status={attempt.passed ? "passed" : "needs review"} /></td>
                  </tr>;
                })}</tbody>
              </table></div>
            )}
          </Panel>
        ) : null}
        </>
      ) : null}

      <ModalForm
        open={open}
        onClose={() => {
          setOpen(false);
          setEditingCourse(null);
        }}
        onSubmit={onSubmit}
        title={externalLearnerMode ? "Create External Learner Profile" :
          tab === "courses"
            ? editingCourse
              ? "Edit Course"
              : "New Distance Course"
            : tab === "lectures"
              ? "Add Live / Recorded Lecture"
              : tab === "enrollments"
                ? "Enroll Distance Learner"
                : tab === "quizzes"
                  ? "New Course Quiz"
                  : "Issue Diploma / Certificate"
        }
        submitLabel={externalLearnerMode ? "Create profile" :
          tab === "courses"
            ? editingCourse
              ? "Update"
              : "Create Course"
            : tab === "lectures"
              ? "Save Lecture"
              : tab === "enrollments"
                ? "Enroll"
                : tab === "quizzes"
                  ? "Create Quiz"
                  : "Issue"
        }
        wide
      >
        {err ? <div className="alert err">{err}</div> : null}

        {externalLearnerMode ? (
          <>
            <p className="sub">Create the learner record first. Then grant Student portal access through the existing Access screen; this profile form does not create login credentials.</p>
            <div className="form-grid">
              <Field label="First name" required>
                <input className={inputClass} value={externalLearnerForm.firstName} onChange={(e) => setExternalLearnerForm({ ...externalLearnerForm, firstName: e.target.value })} required />
              </Field>
              <Field label="Last name">
                <input className={inputClass} value={externalLearnerForm.lastName} onChange={(e) => setExternalLearnerForm({ ...externalLearnerForm, lastName: e.target.value })} />
              </Field>
              <Field label="Email" required>
                <input type="email" className={inputClass} value={externalLearnerForm.email} onChange={(e) => setExternalLearnerForm({ ...externalLearnerForm, email: e.target.value })} required />
              </Field>
              <Field label="Phone">
                <input className={inputClass} value={externalLearnerForm.phone} onChange={(e) => setExternalLearnerForm({ ...externalLearnerForm, phone: e.target.value })} />
              </Field>
              <Field label="Branch code">
                <input className={inputClass} value={externalLearnerForm.branchCode} onChange={(e) => setExternalLearnerForm({ ...externalLearnerForm, branchCode: e.target.value })} />
              </Field>
            </div>
          </>
        ) : null}

        {tab === "courses" ? (
          <>
            <div className="quick-setup" role="group" aria-label="Quick setup by level">
              <b>Quick setup:</b>
              {COURSE_TEMPLATES.map((template) => <button key={template.label} type="button" className={`quick-chip ${template.accent}`} onClick={() => setCourseForm({ ...courseForm, ...template.values, description: courseForm.description || template.description })}>{template.label}</button>)}
              <small>Fills level, duration and certificate settings. You can still change everything. Add rhymes, flashcards, typing and games in <Link href="/visual-lessons">Interactive Lessons</Link>.</small>
            </div>
            <div className="form-grid">
              <Field label="Code" required>
                <input
                  className={inputClass}
                  value={courseForm.code}
                  onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })}
                  required
                />
              </Field>
              <Field label="Title" required>
                <input
                  className={inputClass}
                  value={courseForm.title}
                  onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                  required
                />
              </Field>
              <Field label="Mode">
                <select
                  className={inputClass}
                  value={courseForm.mode}
                  onChange={(e) => setCourseForm({ ...courseForm, mode: e.target.value })}
                >
                  <option value="online">Online</option>
                  <option value="distance">Distance</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </Field>
              <Field label="Level">
                <select
                  className={inputClass}
                  value={courseForm.level}
                  onChange={(e) => setCourseForm({ ...courseForm, level: e.target.value })}
                >
                  <option value="certificate">Certificate</option>
                  <option value="diploma">Diploma</option>
                  <option value="short">Short Course</option>
                  <option value="degree">Degree</option>
                </select>
              </Field>
              <Field label="Teacher">
                <select
                  className={inputClass}
                  value={courseForm.teacherId}
                  onChange={(e) => setCourseForm({ ...courseForm, teacherId: e.target.value })}
                >
                  <option value="">— Assign later —</option>
                  {teachers.map((t) => (
                    <option key={t._id} value={t._id}>
                      {fullName(t)} ({t.employeeId})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Status">
                <select
                  className={inputClass}
                  value={courseForm.status}
                  onChange={(e) => setCourseForm({ ...courseForm, status: e.target.value })}
                >
                  <option value="draft">Draft</option>
                  <option value="open">Open for enrollment</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="closed">Closed</option>
                </select>
              </Field>
              <Field label="Duration (weeks)">
                <input
                  type="number"
                  className={inputClass}
                  value={courseForm.durationWeeks}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, durationWeeks: Number(e.target.value) })
                  }
                />
              </Field>
              <Field label="Fee">
                <input
                  type="number"
                  className={inputClass}
                  value={courseForm.fee}
                  onChange={(e) => setCourseForm({ ...courseForm, fee: Number(e.target.value) })}
                />
              </Field>
              <Field label="Max seats">
                <input
                  type="number"
                  className={inputClass}
                  value={courseForm.maxSeats}
                  onChange={(e) =>
                    setCourseForm({ ...courseForm, maxSeats: Number(e.target.value) })
                  }
                />
              </Field>
              <Field label="Start date">
                <input
                  type="date"
                  className={inputClass}
                  value={courseForm.startDate}
                  onChange={(e) => setCourseForm({ ...courseForm, startDate: e.target.value })}
                />
              </Field>
              <Field label="End date">
                <input
                  type="date"
                  className={inputClass}
                  value={courseForm.endDate}
                  onChange={(e) => setCourseForm({ ...courseForm, endDate: e.target.value })}
                />
              </Field>
              <Field label="Default live classroom link">
                <input
                  className={inputClass}
                  placeholder="https://meet.google.com/..."
                  value={courseForm.liveLink}
                  onChange={(e) => setCourseForm({ ...courseForm, liveLink: e.target.value })}
                />
              </Field>
              <Field label="Course cover image URL">
                <input
                  className={inputClass}
                  placeholder="Optional image URL"
                  value={courseForm.thumbnail}
                  onChange={(e) => setCourseForm({ ...courseForm, thumbnail: e.target.value })}
                />
              </Field>
              <Field label="Who can enroll">
                <select
                  className={inputClass}
                  value={courseForm.audience}
                  onChange={(e) => setCourseForm({ ...courseForm, audience: e.target.value as CourseForm["audience"] })}
                >
                  <option value="school">School students</option>
                  <option value="external">External learners</option>
                  <option value="both">Both school and external learners</option>
                </select>
              </Field>
              <Field label="Credential on completion">
                <select
                  className={inputClass}
                  value={courseForm.credentialType}
                  onChange={(e) => setCourseForm({ ...courseForm, credentialType: e.target.value as CourseForm["credentialType"] })}
                >
                  <option value="none">No certificate or diploma</option>
                  <option value="certificate">Certificate</option>
                  <option value="diploma">Diploma</option>
                </select>
              </Field>
              {courseForm.credentialType !== "none" ? (
                <>
                  <Field label="Minimum course progress for credential (%)">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className={inputClass}
                      value={courseForm.minimumProgressPercent}
                      onChange={(e) => setCourseForm({ ...courseForm, minimumProgressPercent: Number(e.target.value) })}
                    />
                  </Field>
                  <Field label="Who may issue the credential">
                    <div className="check-row">
                      {(["admin", "teacher"] as const).map((issuerRole) => (
                        <label key={issuerRole}>
                          <input
                            type="checkbox"
                            checked={courseForm.issuerRoles.includes(issuerRole)}
                            onChange={(e) => setCourseForm({
                              ...courseForm,
                              issuerRoles: e.target.checked
                                ? [...courseForm.issuerRoles, issuerRole]
                                : courseForm.issuerRoles.filter((role) => role !== issuerRole),
                            })}
                          />
                          {issuerRole === "admin" ? "Admin" : "Assigned teacher"}
                        </label>
                      ))}
                    </div>
                  </Field>
                </>
              ) : null}
              <Field label="Assignment completion rule">
                <select
                  className={inputClass}
                  value={courseForm.assignmentRule}
                  onChange={(e) => setCourseForm({ ...courseForm, assignmentRule: e.target.value as CourseForm["assignmentRule"] })}
                >
                  <option value="grading">Teacher must grade before it counts</option>
                  <option value="submission">Submission counts as complete</option>
                </select>
              </Field>
            </div>
            <div className="form-grid one" style={{ marginTop: 14 }}>
              <Field label="Description">
                <textarea
                  className={inputClass}
                  rows={3}
                  value={courseForm.description}
                  onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                />
              </Field>
            </div>
            <section className="course-outline-editor" aria-labelledby="course-outline-heading">
              <div className="section-heading">
                <div>
                  <h3 id="course-outline-heading">Chapters, topics and required activities</h3>
                  <p className="sub">Create the course structure here. Existing chapter, topic and activity IDs are kept when you rename or reorder items.</p>
                </div>
                <button type="button" className="btn-outline" onClick={addChapter}>Add chapter</button>
              </div>
              {!courseForm.outline.length ? <EmptyState message="No chapters yet. Add a chapter, then add its topics and learning activities." /> : null}
              {courseForm.outline.map((chapter, chapterIndex) => (
                <fieldset className="course-outline-chapter" key={chapter.id || `chapter-${chapterIndex}`}>
                  <div className="course-outline-heading">
                    <strong>Chapter {chapterIndex + 1}</strong>
                    <div className="row-actions">
                      <button type="button" className="link-btn" disabled={chapterIndex === 0} onClick={() => setCourseForm((current) => ({ ...current, outline: moveEntry(current.outline, chapterIndex, chapterIndex - 1) }))}>Move up</button>
                      <button type="button" className="link-btn" disabled={chapterIndex === courseForm.outline.length - 1} onClick={() => setCourseForm((current) => ({ ...current, outline: moveEntry(current.outline, chapterIndex, chapterIndex + 1) }))}>Move down</button>
                      <button type="button" className="link-btn danger" onClick={() => setCourseForm((current) => ({ ...current, outline: current.outline.filter((_, index) => index !== chapterIndex) }))}>Remove</button>
                    </div>
                  </div>
                  <div className="form-grid">
                    <Field label="Chapter title" required>
                      <input className={inputClass} required value={chapter.title} onChange={(e) => patchChapter(chapterIndex, { title: e.target.value })} />
                    </Field>
                    <Field label="Week">
                      <input type="number" min={1} className={inputClass} value={chapter.week} onChange={(e) => patchChapter(chapterIndex, { week: Number(e.target.value) })} />
                    </Field>
                    <Field label="Chapter type">
                      <select className={inputClass} value={chapter.type} onChange={(e) => patchChapter(chapterIndex, { type: e.target.value })}>
                        <option value="lecture">Lecture</option>
                        <option value="lab">Lab</option>
                        <option value="project">Project</option>
                        <option value="assessment">Assessment</option>
                      </select>
                    </Field>
                    <Field label="Chapter description">
                      <input className={inputClass} value={chapter.description || ""} onChange={(e) => patchChapter(chapterIndex, { description: e.target.value })} />
                    </Field>
                  </div>
                  <div className="course-outline-topics">
                    {chapter.topics.map((topic, topicIndex) => (
                      <div className="course-outline-topic" key={topic.id || `topic-${chapterIndex}-${topicIndex}`}>
                        <div className="course-outline-heading">
                          <strong>Topic {topicIndex + 1}</strong>
                          <div className="row-actions">
                            <button type="button" className="link-btn" disabled={topicIndex === 0} onClick={() => patchChapter(chapterIndex, { topics: moveEntry(chapter.topics, topicIndex, topicIndex - 1) })}>Move up</button>
                            <button type="button" className="link-btn" disabled={topicIndex === chapter.topics.length - 1} onClick={() => patchChapter(chapterIndex, { topics: moveEntry(chapter.topics, topicIndex, topicIndex + 1) })}>Move down</button>
                            <button type="button" className="link-btn danger" onClick={() => patchChapter(chapterIndex, { topics: chapter.topics.filter((_, index) => index !== topicIndex) })}>Remove topic</button>
                          </div>
                        </div>
                        <Field label="Topic title" required>
                          <input className={inputClass} required value={topic.title} onChange={(e) => patchTopic(chapterIndex, topicIndex, { title: e.target.value })} />
                        </Field>
                        <div className="course-outline-items">
                          {topic.items.map((item, itemIndex) => (
                            <div className="course-outline-item" key={item.id || `item-${chapterIndex}-${topicIndex}-${itemIndex}`}>
                              <div className="course-outline-heading">
                                <strong>Activity {itemIndex + 1}</strong>
                                <div className="row-actions">
                                  <button type="button" className="link-btn" disabled={itemIndex === 0} onClick={() => patchTopic(chapterIndex, topicIndex, { items: moveEntry(topic.items, itemIndex, itemIndex - 1) })}>Move up</button>
                                  <button type="button" className="link-btn" disabled={itemIndex === topic.items.length - 1} onClick={() => patchTopic(chapterIndex, topicIndex, { items: moveEntry(topic.items, itemIndex, itemIndex + 1) })}>Move down</button>
                                  <button type="button" className="link-btn danger" onClick={() => patchTopic(chapterIndex, topicIndex, { items: topic.items.filter((_, index) => index !== itemIndex) })}>Remove activity</button>
                                </div>
                              </div>
                              <div className="form-grid">
                                <Field label="Activity name" required>
                                  <input className={inputClass} required value={item.title} onChange={(e) => patchOutlineItem(chapterIndex, topicIndex, itemIndex, { title: e.target.value })} />
                                </Field>
                                <Field label="Activity type">
                                  <select className={inputClass} value={item.type} onChange={(e) => patchOutlineItem(chapterIndex, topicIndex, itemIndex, { type: e.target.value as CourseItemType })}>
                                    <option value="video">Video</option>
                                    <option value="pdf">PDF / reading file</option>
                                    <option value="note">Notes</option>
                                    <option value="quiz">Quiz</option>
                                    <option value="assignment">Assignment</option>
                                    <option value="project">Project</option>
                                  </select>
                                </Field>
                                <Field label="Required for course completion">
                                  <label className="check-row">
                                    <input type="checkbox" checked={item.required} onChange={(e) => patchOutlineItem(chapterIndex, topicIndex, itemIndex, { required: e.target.checked })} />
                                    Required item
                                  </label>
                                </Field>
                                {item.type === "video" || item.type === "pdf" ? (
                                  <>
                                    <Field label={item.type === "video" ? "Video URL" : "PDF URL"}>
                                      <input className={inputClass} value={item.url || ""} placeholder="https://… or /uploads/…" onChange={(e) => patchOutlineItem(chapterIndex, topicIndex, itemIndex, { url: e.target.value })} />
                                    </Field>
                                    <Field label={item.type === "video" ? "Or upload a video file" : "Or upload a PDF / document"}>
                                      <input
                                        type="file"
                                        className={inputClass}
                                        accept={item.type === "video" ? "video/*" : ".pdf,.doc,.docx,.ppt,.pptx,.txt,.png,.jpg,.jpeg"}
                                        disabled={outlineUploading === `${chapterIndex}-${topicIndex}-${itemIndex}`}
                                        onChange={(e) => {
                                          const file = e.target.files?.[0];
                                          e.target.value = "";
                                          if (file) void uploadOutlineFile(chapterIndex, topicIndex, itemIndex, file);
                                        }}
                                      />
                                      <small>
                                        {outlineUploading === `${chapterIndex}-${topicIndex}-${itemIndex}`
                                          ? "Uploading…"
                                          : item.url
                                            ? "File or link attached to this activity"
                                            : "Skip this if you already pasted a URL above."}
                                      </small>
                                    </Field>
                                  </>
                                ) : null}
                                {item.type === "video" ? (
                                  <>
                                    <Field label="Completion threshold (%)">
                                      <input type="number" min={1} max={100} className={inputClass} value={item.videoRequiredPercent ?? 90} onChange={(e) => patchOutlineItem(chapterIndex, topicIndex, itemIndex, { videoRequiredPercent: Number(e.target.value) })} />
                                    </Field>
                                    <Field label="Video duration (seconds)">
                                      <input type="number" min={1} className={inputClass} value={item.videoDurationSeconds || ""} onChange={(e) => patchOutlineItem(chapterIndex, topicIndex, itemIndex, { videoDurationSeconds: e.target.value ? Number(e.target.value) : undefined })} />
                                    </Field>
                                  </>
                                ) : null}
                                {item.type === "note" ? (
                                  <div className="form-grid one">
                                    <Field label="Lesson notes">
                                      <textarea className={inputClass} rows={3} value={item.content || ""} onChange={(e) => patchOutlineItem(chapterIndex, topicIndex, itemIndex, { content: e.target.value })} />
                                    </Field>
                                  </div>
                                ) : null}
                                {item.type === "quiz" ? (
                                  <Field label="Linked course quiz">
                                    <select className={inputClass} value={item.quizId || ""} onChange={(e) => patchOutlineItem(chapterIndex, topicIndex, itemIndex, { quizId: e.target.value || undefined })}>
                                      <option value="">Select quiz after saving course</option>
                                      {quizzes.filter((quiz) => (typeof quiz.courseId === "string" ? quiz.courseId : quiz.courseId._id) === (editingCourse?._id || "")).map((quiz) => (
                                        <option key={quiz._id} value={quiz._id}>{quiz.title}</option>
                                      ))}
                                    </select>
                                  </Field>
                                ) : null}
                                {item.type === "assignment" || item.type === "project" ? (
                                  <div className="form-grid one">
                                    <Field label="Linked Homework task">
                                      <select className={inputClass} value={item.homeworkId || ""} onChange={(e) => patchOutlineItem(chapterIndex, topicIndex, itemIndex, { homeworkId: e.target.value || undefined })}>
                                        <option value="">Select a Homework task</option>
                                        {homeworkOptions.filter((task) => {
                                          const taskCourseId = typeof task.courseId === "string" ? task.courseId : task.courseId?._id;
                                          return Boolean(editingCourse?._id && taskCourseId === editingCourse._id);
                                        }).map((task) => (
                                          <option key={task._id} value={task._id}>{task.title}</option>
                                        ))}
                                      </select>
                                      <p className="sub">{editingCourse ? "Create or assign the task to this course in Homework first, then select it here." : "Save the course first, create its Homework task, then edit the course to link it."}</p>
                                    </Field>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          ))}
                          <button type="button" className="btn-ghost" onClick={() => addOutlineItem(chapterIndex, topicIndex)}>Add video, PDF, note, quiz or task</button>
                        </div>
                      </div>
                    ))}
                    <button type="button" className="btn-ghost" onClick={() => addTopic(chapterIndex)}>Add topic</button>
                  </div>
                </fieldset>
              ))}
              <div className="course-preview" aria-live="polite">
                <strong>Course preview</strong>
                <h4>{courseForm.title || "Course title"}</h4>
                <p>{courseForm.outline.length} chapters · {courseForm.outline.reduce((count, chapter) => count + chapter.topics.length, 0)} topics · {courseForm.outline.reduce((count, chapter) => count + chapter.topics.reduce((topicCount, topic) => topicCount + topic.items.filter((item) => item.required).length, 0), 0)} required activities</p>
                <p>Enrollment: {courseForm.audience === "both" ? "School and external learners" : courseForm.audience === "external" ? "External learners" : "School students"} · Credential: {courseForm.credentialType === "none" ? "None" : courseForm.credentialType}</p>
                <p className="sub">Set Status to “Open for enrollment” when the course is ready to publish. Keep it as Draft while building.</p>
              </div>
            </section>
          </>
        ) : null}

        {tab === "lectures" ? (
          <div className="form-grid">
            <Field label="Course" required>
              <select
                className={inputClass}
                value={lectureForm.courseId}
                onChange={(e) => setLectureForm({ ...lectureForm, courseId: e.target.value })}
                required
              >
                <option value="">Select course</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Title" required>
              <input
                className={inputClass}
                value={lectureForm.title}
                onChange={(e) => setLectureForm({ ...lectureForm, title: e.target.value })}
                required
              />
            </Field>
            <Field label="Type">
              <select
                className={inputClass}
                value={lectureForm.type}
                onChange={(e) =>
                  setLectureForm({
                    ...lectureForm,
                    type: e.target.value as "live" | "recorded",
                  })
                }
              >
                <option value="live">Live class (teacher online)</option>
                <option value="recorded">Recorded lecture</option>
              </select>
            </Field>
            <Field label="Teacher">
              <select
                className={inputClass}
                value={lectureForm.teacherId}
                onChange={(e) => setLectureForm({ ...lectureForm, teacherId: e.target.value })}
              >
                <option value="">—</option>
                {teachers.map((t) => (
                  <option key={t._id} value={t._id}>
                    {fullName(t)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Scheduled at">
              <input
                type="datetime-local"
                className={inputClass}
                value={lectureForm.scheduledAt}
                onChange={(e) => setLectureForm({ ...lectureForm, scheduledAt: e.target.value })}
              />
            </Field>
            <Field label="Duration (min)">
              <input
                type="number"
                className={inputClass}
                value={lectureForm.durationMin}
                onChange={(e) =>
                  setLectureForm({ ...lectureForm, durationMin: Number(e.target.value) })
                }
              />
            </Field>
            <Field label="Order">
              <input
                type="number"
                className={inputClass}
                value={lectureForm.order}
                onChange={(e) => setLectureForm({ ...lectureForm, order: Number(e.target.value) })}
              />
            </Field>
            <Field label="Status">
              <select
                className={inputClass}
                value={lectureForm.status}
                onChange={(e) => setLectureForm({ ...lectureForm, status: e.target.value })}
              >
                <option value="scheduled">Scheduled</option>
                <option value="live">Live now</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </Field>
            {lectureForm.type === "live" ? (
              <Field label="Meeting URL (Zoom / Meet / Teams)">
                <input
                  className={inputClass}
                  value={lectureForm.meetingUrl}
                  onChange={(e) => setLectureForm({ ...lectureForm, meetingUrl: e.target.value })}
                />
              </Field>
            ) : (
              <>
                <Field label="Upload recording (mp4 / webm / mp3)">
                  <input
                    className={inputClass}
                    type="file"
                    accept="video/*,audio/*"
                    disabled={uploading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) uploadRecording(file);
                    }}
                  />
                  {uploading ? (
                    <div style={{ fontSize: 11, color: "var(--text-dim)", marginTop: 4 }}>
                      Uploading…
                    </div>
                  ) : null}
                </Field>
                <Field label="Or record now (in this browser)">
                  <LectureRecorder disabled={uploading} onDone={(file) => uploadRecording(file)} />
                  {(lectureForm.recordingUrl.startsWith("/uploads/lectures/") || lectureForm.recordingUrl.startsWith("/api/uploads/files/lectures/")) ? (
                    <div style={{ fontSize: 11, color: "var(--jade)", marginTop: 4 }}>Recording uploaded ✔ — press Save to publish the lecture.</div>
                  ) : null}
                </Field>
                <Field label="Or paste recording URL (YouTube / Vimeo / file)">
                  <input
                    className={inputClass}
                    value={lectureForm.recordingUrl}
                    onChange={(e) =>
                      setLectureForm({ ...lectureForm, recordingUrl: e.target.value })
                    }
                    placeholder="/api/uploads/files/lectures/… or https://…"
                  />
                </Field>
              </>
            )}
            <Field label="Notes">
              <input
                className={inputClass}
                value={lectureForm.notes}
                onChange={(e) => setLectureForm({ ...lectureForm, notes: e.target.value })}
              />
            </Field>
          </div>
        ) : null}

        {!externalLearnerMode && tab === "enrollments" ? (
          <div className="form-grid">
            <Field label="Course" required>
              <select
                className={inputClass}
                value={enrollForm.courseId}
                onChange={(e) => setEnrollForm({ ...enrollForm, courseId: e.target.value })}
                required
              >
                <option value="">Select course</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.code} — {c.title} ({cur} {formatNumber(c.fee)})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Student / external learner" required>
              <select
                className={inputClass}
                value={enrollForm.studentId}
                onChange={(e) => setEnrollForm({ ...enrollForm, studentId: e.target.value })}
                required
              >
                <option value="">Select learner</option>
                {students.filter((learner) => {
                  const course = courses.find((item) => item._id === enrollForm.courseId);
                  return !learner.learnerType || course?.audience === "both" || course?.audience === learner.learnerType;
                }).map((s) => (
                  <option key={s._id} value={s._id}>
                    {fullName(s)} ({s.admissionNo}){s.learnerType === "external" ? " · External" : ""}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                className={inputClass}
                value={enrollForm.status}
                onChange={(e) => setEnrollForm({ ...enrollForm, status: e.target.value })}
              >
                <option value="pending">Pending</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="dropped">Dropped</option>
              </select>
            </Field>
            <Field label="Fee paid">
              <input
                type="number"
                className={inputClass}
                value={enrollForm.feePaid}
                onChange={(e) => setEnrollForm({ ...enrollForm, feePaid: Number(e.target.value) })}
              />
            </Field>
            <Field label="Progress %">
              <input
                type="number"
                className={inputClass}
                value={enrollForm.progress}
                onChange={(e) => setEnrollForm({ ...enrollForm, progress: Number(e.target.value) })}
              />
            </Field>
            <Field label="Notes">
              <input
                className={inputClass}
                value={enrollForm.notes}
                onChange={(e) => setEnrollForm({ ...enrollForm, notes: e.target.value })}
              />
            </Field>
          </div>
        ) : null}

        {tab === "diplomas" ? (
          <div className="form-grid">
            <Field label="Student" required>
              <select
                className={inputClass}
                value={diplomaForm.studentId}
                onChange={(e) => setDiplomaForm({ ...diplomaForm, studentId: e.target.value })}
                required
              >
                <option value="">Select student</option>
                {students.map((s) => (
                  <option key={s._id} value={s._id}>
                    {fullName(s)} ({s.admissionNo})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Course" required>
              <select
                className={inputClass}
                value={diplomaForm.courseId}
                onChange={(e) => {
                  const c = courses.find((x) => x._id === e.target.value);
                  setDiplomaForm({
                    ...diplomaForm,
                    courseId: e.target.value,
                    title: c ? `Diploma — ${c.title}` : diplomaForm.title,
                  });
                }}
                required
              >
                <option value="">Select course</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Certificate / Diploma title" required>
              <input
                className={inputClass}
                value={diplomaForm.title}
                onChange={(e) => setDiplomaForm({ ...diplomaForm, title: e.target.value })}
                required
              />
            </Field>
            <Field label="Diploma No" required>
              <input
                className={inputClass}
                value={diplomaForm.diplomaNo}
                onChange={(e) => setDiplomaForm({ ...diplomaForm, diplomaNo: e.target.value })}
                required
              />
            </Field>
            <Field label="Issue date">
              <input
                type="date"
                className={inputClass}
                value={diplomaForm.issueDate}
                onChange={(e) => setDiplomaForm({ ...diplomaForm, issueDate: e.target.value })}
              />
            </Field>
            <Field label="Grade">
              <input
                className={inputClass}
                placeholder="A / Distinction / Pass"
                value={diplomaForm.grade}
                onChange={(e) => setDiplomaForm({ ...diplomaForm, grade: e.target.value })}
              />
            </Field>
          </div>
        ) : null}

        {tab === "quizzes" ? (
          <div className="form-grid">
            <Field label="Course" required>
              <select
                className={inputClass}
                value={quizForm.courseId}
                onChange={(e) => setQuizForm({ ...quizForm, courseId: e.target.value })}
                required
              >
                <option value="">Select course</option>
                {courses.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Quiz title" required>
              <input
                className={inputClass}
                value={quizForm.title}
                onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                required
              />
            </Field>
            <Field label="Pass %">
              <input
                type="number"
                className={inputClass}
                value={quizForm.passPercent}
                onChange={(e) => setQuizForm({ ...quizForm, passPercent: Number(e.target.value) })}
              />
            </Field>
            <Field label="Attempt limit (0 = unlimited)">
              <input type="number" min="0" max="100" step="1" className={inputClass} value={quizForm.attemptLimit} onChange={(e) => setQuizForm({ ...quizForm, attemptLimit: Number(e.target.value) })} />
            </Field>
            <Field label="Time limit in minutes (0 = untimed)">
              <input type="number" min="0" max="600" step="1" className={inputClass} value={quizForm.durationMin} onChange={(e) => setQuizForm({ ...quizForm, durationMin: Number(e.target.value) })} />
            </Field>
            <Field label="Question" required>
              <input
                className={inputClass}
                value={quizForm.prompt}
                onChange={(e) => setQuizForm({ ...quizForm, prompt: e.target.value })}
                required
              />
            </Field>
            <Field label="Options (comma-separated)" required>
              <input
                className={inputClass}
                value={quizForm.options}
                onChange={(e) => setQuizForm({ ...quizForm, options: e.target.value })}
                required
              />
            </Field>
            <Field label="Correct option index (0-based)">
              <input
                type="number"
                className={inputClass}
                value={quizForm.correctIndex}
                onChange={(e) => setQuizForm({ ...quizForm, correctIndex: Number(e.target.value) })}
              />
            </Field>
          </div>
        ) : null}
      </ModalForm>

      {takingQuiz ? (
        <div className="modal-backdrop" onClick={() => { if (!quizSubmitting) setTakingQuiz(null); }}>
          <div className="modal-box" role="dialog" aria-modal="true" aria-labelledby="quiz-attempt-title" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head">
              <b id="quiz-attempt-title">{takingQuiz.title}</b>
              {quizSecondsLeft !== null ? <strong aria-live="polite">{Math.floor(quizSecondsLeft / 60)}:{String(quizSecondsLeft % 60).padStart(2, "0")} left</strong> : null}
              {!quizSubmitting ? <button type="button" className="modal-close" onClick={() => setTakingQuiz(null)} aria-label="Close quiz">✕</button> : null}
            </div>
            {quizResult ? (
              <div className="modal-body stack">
                <p role="status"><strong>{quizResult.percent}% — {quizResult.passed ? "Passed" : "Keep practising"}</strong></p>
                <p>Your attempt is saved. You can find it again in My Saved Quiz Results.</p>
                <div className="modal-foot"><button type="button" className="btn-primary" onClick={() => setTakingQuiz(null)}>Close result</button></div>
              </div>
            ) : (
              <>
                <div className="modal-body stack">
                  <p>Question {questionIndex + 1} of {takingQuiz.questions.length}{quizSecondsLeft === 0 ? " · Time ended; unanswered questions count as incorrect." : ""}</p>
                  <div className="row-actions" aria-label="Question navigation">
                    {takingQuiz.questions.map((_, index) => (
                      <button key={index} type="button" className={index === questionIndex ? "btn-primary" : "btn-ghost"} aria-label={`Question ${index + 1}${quizAnswers[index] >= 0 ? ", answered" : ", unanswered"}`} aria-current={index === questionIndex ? "step" : undefined} onClick={() => setQuestionIndex(index)}>
                        {index + 1}{quizAnswers[index] >= 0 ? " ✓" : ""}
                      </button>
                    ))}
                  </div>
                  <h3>{takingQuiz.questions[questionIndex]?.prompt}</h3>
                  <div className="stack" role="group" aria-label="Answer choices">
                    {(takingQuiz.questions[questionIndex]?.options || []).map((option, index) => (
                      <button key={`${index}-${option}`} type="button" className={quizAnswers[questionIndex] === index ? "btn-primary" : "btn-outline"} aria-pressed={quizAnswers[questionIndex] === index} disabled={quizSecondsLeft === 0 || quizSubmitting} onClick={() => selectQuizAnswer(questionIndex, index)}>
                        {option}
                      </button>
                    ))}
                  </div>
                  <p>{quizAnswers.filter((answer) => answer < 0).length} unanswered</p>
                  {quizActionError ? <p role="alert" className="alert err">{quizActionError}</p> : null}
                </div>
                <div className="modal-foot">
                  <button type="button" className="btn-outline" disabled={questionIndex === 0 || quizSubmitting} onClick={() => setQuestionIndex((current) => Math.max(0, current - 1))}>Previous</button>
                  {questionIndex < takingQuiz.questions.length - 1 ? (
                    <button type="button" className="btn-primary" onClick={() => setQuestionIndex((current) => Math.min(takingQuiz.questions.length - 1, current + 1))}>Next</button>
                  ) : (
                    <button type="button" className="btn-primary" disabled={quizSubmitting || (quizSecondsLeft !== 0 && quizAnswers.some((answer) => answer < 0))} onClick={() => void submitQuizAttempt()}>{quizSubmitting ? "Saving result…" : "Submit quiz"}</button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

type StaffProgressRow = {
  enrollmentId: string;
  learner?: RefPerson | null;
  progress: { completed: number; total: number; percent: number };
  completedChapters: number;
  totalChapters: number;
  remainingRequiredItems: number;
  lastActivityAt?: string;
  chapters: { id: string; title: string; progress: { completed: number; total: number; percent: number } }[];
};

function StaffCourseRoster({ courseId }: { courseId: string }) {
  const [rows, setRows] = useState<StaffProgressRow[]>([]);
  const [loading, setLoading] = useState(Boolean(courseId));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!courseId) return;
    const controller = new AbortController();
    void fetch(`/api/elearning?kind=progress&courseId=${encodeURIComponent(courseId)}`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Course progress roster could not be loaded.");
        if (!controller.signal.aborted) setRows(result.roster || []);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Course progress roster could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [courseId]);

  return (
    <section className="staff-course-roster" aria-labelledby="staff-course-roster-heading">
      <div className="course-outline-heading">
        <div>
          <h3 id="staff-course-roster-heading">Learning progress roster</h3>
          <p className="sub">Progress, chapter counts, outstanding required work and last activity come from saved enrollment records.</p>
        </div>
      </div>
      {!courseId ? <p className="sub">Choose a course in the filter above to view its learner progress.</p>
        : error ? <p role="alert" className="alert err">{error}</p>
          : loading ? <p role="status">Loading progress roster…</p>
            : !rows.length ? <EmptyState message="No active course enrollments to report." />
              : (
                <div className="stack">
                  {rows.map((row) => (
                    <details className="staff-progress-row" key={row.enrollmentId}>
                      <summary>
                        <div>
                          <strong>{row.learner ? fullName(row.learner) : "Learner"}</strong>
                          <small>{row.learner?.admissionNo || ""} · {row.completedChapters}/{row.totalChapters} chapters · {row.remainingRequiredItems} required items remaining</small>
                        </div>
                        <div className="staff-progress-summary">
                          <span>{row.progress.completed}/{row.progress.total} · {row.progress.percent}%</span>
                          <div className="progress"><i style={{ width: `${row.progress.percent}%` }} /></div>
                        </div>
                        <small>Last activity: {row.lastActivityAt ? prettyDate(row.lastActivityAt) : "—"}</small>
                      </summary>
                      <div className="staff-progress-chapters">
                        {row.chapters.map((chapter) => (
                          <div className="staff-progress-chapter" key={chapter.id}>
                            <span>{chapter.title}</span>
                            <strong>{chapter.progress.completed}/{chapter.progress.total} ({chapter.progress.percent}%)</strong>
                            <div className="progress"><i style={{ width: `${chapter.progress.percent}%` }} /></div>
                          </div>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              )}
    </section>
  );
}

/**
 * Record a lecture in the browser: screen + microphone (slides / whiteboard app) or camera +
 * microphone, with pause, a timer and a preview; "Use this recording" uploads it.
 */
function LectureRecorder({ onDone, disabled }: { onDone: (file: File) => void; disabled?: boolean }) {
  const [mode, setMode] = useState<"screen" | "camera" | "audio">("screen");
  const [state, setState] = useState<"idle" | "rec" | "paused" | "done">("idle");
  const [secs, setSecs] = useState(0);
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const rec = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const streams = useRef<MediaStream[]>([]);
  const blob = useRef<Blob | null>(null);
  const live = useRef<HTMLVideoElement>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (state !== "rec") return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [state]);
  useEffect(() => () => streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop())), []);
  useEffect(() => {
    if ((state === "rec" || state === "paused") && live.current && mode !== "audio") {
      live.current.srcObject = new MediaStream(streams.current.flatMap((stream) => stream.getTracks()));
      void live.current.play().catch(() => undefined);
    }
  }, [state, mode]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function start() {
    setErr("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErr("Browser recording needs HTTPS or localhost and a supported browser. You can also upload an existing recording.");
      return;
    }
    if (mode === "screen" && !navigator.mediaDevices.getDisplayMedia) {
      setErr("Screen recording is unavailable in this browser. Choose camera/audio or upload an existing recording.");
      return;
    }
    setStarting(true);
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const tracks: MediaStreamTrack[] = [...mic.getAudioTracks()];
      streams.current = [mic];
      if (mode === "screen") {
        const scr = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false });
        streams.current.push(scr);
        tracks.unshift(...scr.getVideoTracks());
        scr.getVideoTracks()[0].addEventListener("ended", () => stop());
      } else if (mode === "camera") {
        const cam = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
        streams.current.push(cam);
        tracks.unshift(...cam.getVideoTracks());
      }
      const stream = new MediaStream(tracks);
      const type = mode === "audio" ? (MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "") : MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus") ? "video/webm;codecs=vp9,opus" : "video/webm";
      const r = new MediaRecorder(stream, type ? { mimeType: type, videoBitsPerSecond: 1_200_000 } : undefined);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => {
        const b = new Blob(chunks.current, { type: mode === "audio" ? "audio/webm" : "video/webm" });
        blob.current = b;
        setUrl(URL.createObjectURL(b));
        setState("done");
        streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
        if (live.current) live.current.srcObject = null;
      };
      r.start(1000);
      rec.current = r;
      setSecs(0);
      setState("rec");
    } catch {
      setErr("Recording was blocked. Allow the microphone (and screen or camera) in the browser and try again.");
      streams.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    } finally {
      setStarting(false);
    }
  }
  function stop() {
    if (rec.current && rec.current.state !== "inactive") rec.current.stop();
  }
  function pause() {
    if (!rec.current) return;
    if (rec.current.state === "recording") {
      rec.current.pause();
      setState("paused");
    } else {
      rec.current.resume();
      setState("rec");
    }
  }
  function use() {
    if (!blob.current) return;
    const ext = mode === "audio" ? "webm" : "webm";
    onDone(new File([blob.current], `lecture-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.${ext}`, { type: blob.current.type }));
  }
  function again() {
    if (url) URL.revokeObjectURL(url);
    setUrl("");
    blob.current = null;
    setState("idle");
    setSecs(0);
  }
  const clock = `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;

  return (
    <div className="lec-rec">
      {state === "idle" ? (
        <div className="lec-rec-row">
          <select aria-label="Recording mode" className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} disabled={disabled || starting}>
            <option value="screen">Screen + mic (slides, whiteboard)</option>
            <option value="camera">Camera + mic</option>
            <option value="audio">Audio only</option>
          </select>
          <button type="button" className="btn-primary" onClick={start} disabled={disabled || starting}>{starting ? "Opening recorder…" : "● Record now"}</button>
        </div>
      ) : null}
      {state === "rec" || state === "paused" ? (
        <>
          {mode !== "audio" ? <video ref={live} muted playsInline className="lec-rec-video" /> : null}
          <div className="lec-rec-row">
            <span className={`lec-rec-dot${state === "rec" ? " on" : ""}`} /> <b>{clock}</b> {state === "paused" ? "paused" : "recording…"}
            <button type="button" className="btn-ghost" onClick={pause}>{state === "paused" ? "Resume" : "Pause"}</button>
            <button type="button" className="btn-primary" onClick={stop}>■ Stop</button>
          </div>
        </>
      ) : null}
      {state === "done" && url ? (
        <>
          {mode === "audio" ? <audio src={url} controls style={{ width: "100%" }} /> : <video src={url} controls className="lec-rec-video" />}
          <div className="lec-rec-row">
            <span>{clock} recorded</span>
            <button type="button" className="btn-primary" onClick={use} disabled={disabled}>Use this recording</button>
            <button type="button" className="btn-ghost" onClick={again}>Record again</button>
          </div>
        </>
      ) : null}
      {err ? <div className="alert err" style={{ marginTop: 6 }}>{err}</div> : null}
    </div>
  );
}
