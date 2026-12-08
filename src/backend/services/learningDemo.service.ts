/**
 * "Learning demo": shows how learning works from Play Group upward. Students in the school's
 * early classes, two teachers, a few days of attendance, homework with submissions, learning
 * progress on published interactive lessons, and two distance-learning courses with lectures
 * and enrolments. No fees, salaries or other amounts are created. "Remove learning demo"
 * deletes exactly these records.
 */
import { dbConnect } from "@/backend/config/database";
import { earlyYearsLevel } from "@/backend/data/earlyYears";
import { Attendance } from "@/backend/models/Attendance";
import { ClassModel } from "@/backend/models/Class";
import { Course, Enrollment, Lecture, QuizAttempt, VisualLesson } from "@/backend/models/ELearning";
import { Homework, HomeworkSubmission } from "@/backend/models/Homework";
import { LearningProgress } from "@/backend/models/LearningProgress";
import { SampleData } from "@/backend/models/SampleData";
import { Student } from "@/backend/models/Student";
import { Teacher } from "@/backend/models/Teacher";
import { User } from "@/backend/models/User";
import { studentService } from "@/backend/services/student.service";
import { teacherService } from "@/backend/services/teacher.service";
import { ServiceError, type SessionUser } from "@/backend/types";
import { studentSchema } from "@/backend/validators/student.validator";
import { teacherSchema } from "@/backend/validators/teacher.validator";
import { Types } from "mongoose";

const KEY = "learning-demo";
const NAMES: [string, string, "male" | "female", string][] = [
  ["Aiza", "Malik", "female", "Shahid Malik"], ["Rayan", "Chaudhry", "male", "Adnan Chaudhry"],
  ["Mahnoor", "Siddiqui", "female", "Waqas Siddiqui"], ["Ahmad", "Farooq", "male", "Farooq Ahmed"],
  ["Laiba", "Khan", "female", "Irfan Khan"], ["Zayan", "Sheikh", "male", "Naeem Sheikh"],
  ["Areeba", "Bashir", "female", "Bashir Ahmed"], ["Hassan", "Mirza", "male", "Rizwan Mirza"],
  ["Noor", "Fatima", "female", "Aslam Hussain"], ["Moiz", "Javed", "male", "Javed Iqbal"],
  ["Sara", "Anwar", "female", "Anwar Ali"], ["Taha", "Rauf", "male", "Rauf Ahmed"],
];
const day = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return d.toISOString().slice(0, 10); };
const at = (offset: number, hour = 10) => { const d = new Date(); d.setDate(d.getDate() + offset); d.setHours(hour, 0, 0, 0); return d; };

type Extra = { courseIds?: string[]; homeworkIds?: string[]; attendanceIds?: string[]; progressStudentIds?: string[] };

export const learningDemoService = {
  async status() {
    await dbConnect();
    const doc = await SampleData.findOne({ key: KEY }).lean();
    if (!doc) return { loaded: false };
    return { loaded: true, students: (doc.studentIds || []).length, teachers: (doc.teacherIds || []).length, loadedAt: doc.createdAt };
  },

  async load(actor: SessionUser) {
    await dbConnect();
    if (await SampleData.exists({ key: KEY })) throw new ServiceError("CONFLICT", "The learning demo is already loaded. Remove it first to load it again.", 409);
    const all = await ClassModel.find({}).sort({ level: 1, name: 1 }).lean<{ _id: Types.ObjectId; name: string; section?: string }[]>();
    const seen = new Set<string>();
    const classes = all.filter((c) => {
      const level = earlyYearsLevel(c.name);
      if (!level || seen.has(level)) return false;
      seen.add(level);
      return true;
    }).slice(0, 6);
    if (!classes.length) throw new ServiceError("VALIDATION", "Add classes such as Play Group, Nursery or Prep first (Classes & Sections).", 400);

    const record = await SampleData.create({ key: KEY, classIds: classes.map((c) => c._id) });
    const extra: Extra = {};
    try {
      const stamp = Date.now().toString(36);
      const teacherIds: string[] = [];
      for (const [i, [first, last, gender, designation]] of ([
        ["Sana", "Tariq", "female", "Early Years Teacher"], ["Imran", "Shah", "male", "Distance Learning Teacher"],
      ] as [string, string, "male" | "female", string][]).entries()) {
        const t = await teacherService.create(teacherSchema.parse({
          firstName: first, lastName: last, gender, email: `demo.${first.toLowerCase()}.${stamp}@example.com`,
          phone: `0300-66600${i + 1}${i + 2}`, designation, department: i ? "Distance Learning" : "Early Years",
          qualification: "B.Ed", joinDate: day(-300), classes: classes.map((c) => String(c._id)),
        }));
        if (t?._id) teacherIds.push(String(t._id));
      }
      await SampleData.updateOne({ _id: record._id }, { $set: { teacherIds } });
      if (teacherIds[0]) await ClassModel.updateOne({ _id: classes[0]._id, classTeacher: { $exists: false } }, { $set: { classTeacher: teacherIds[0] } });

      const studentIds: string[] = [];
      const byClass = new Map<string, string[]>();
      for (const [i, [first, last, gender, father]] of NAMES.slice(0, classes.length * 2).entries()) {
        const cls = classes[Math.floor(i / 2)];
        const s = await studentService.create(studentSchema.parse({
          firstName: first, lastName: last, gender, classId: String(cls._id), parentName: father,
          parentPhone: `0302-88${String(2000 + i * 41).slice(-4)}${i}`, dateOfBirth: day(-365 * (3 + Math.floor(i / 2)) - i * 9),
          admissionDate: day(-120), religion: "Islam", nationality: "Pakistani",
        }));
        const id = String((s as { _id: unknown })._id);
        studentIds.push(id);
        byClass.set(String(cls._id), [...(byClass.get(String(cls._id)) || []), id]);
      }
      await SampleData.updateOne({ _id: record._id }, { $set: { studentIds } });

      // Attendance for the last five school days — only where the demo students are the whole class.
      const attendanceIds: string[] = [];
      for (const cls of classes) {
        const ids = byClass.get(String(cls._id)) || [];
        const everyone = await Student.countDocuments({ classId: cls._id, status: "active" });
        if (!ids.length || everyone !== ids.length) continue;
        for (let d = 1; d <= 5; d++) {
          const date = new Date(day(-d));
          if (date.getUTCDay() === 0) continue;
          const sheet = await Attendance.create({ classId: cls._id, date, records: ids.map((id, k) => ({ studentId: id, status: (d + k) % 5 === 0 ? "absent" : "present" })), takenBy: actor.id });
          attendanceIds.push(String(sheet._id));
        }
      }
      extra.attendanceIds = attendanceIds;

      // Homework with submissions.
      const homeworkIds: string[] = [];
      for (const cls of classes) {
        const ids = byClass.get(String(cls._id)) || [];
        const hw = await Homework.create({ kind: "homework", title: `Homework: ${cls.name} activity`, details: "Practise today's letters, numbers or rhyme with a parent. Show it in class.", classId: cls._id, assignedDate: at(-3), dueDate: at(2), createdByName: "Learning demo" });
        const diary = await Homework.create({ kind: "diary", title: `Diary: ${cls.name}`, details: "Today we enjoyed circle time, a rhyme and colouring. Please bring a water bottle.", classId: cls._id, assignedDate: at(0), createdByName: "Learning demo" });
        homeworkIds.push(String(hw._id), String(diary._id));
        if (ids[0]) await HomeworkSubmission.create({ homeworkId: hw._id, studentId: ids[0], status: "graded", grade: "A", feedback: "Well done!", attempts: [{ requestId: `demo-${hw._id}-0`, responseText: "Done with mama.", attachments: [], submittedAt: at(-1), grade: "A", gradedAt: at(0) }] });
        if (ids[1]) await HomeworkSubmission.create({ homeworkId: hw._id, studentId: ids[1], status: "submitted", attempts: [{ requestId: `demo-${hw._id}-1`, responseText: "Finished.", attachments: [], submittedAt: at(0) }] });
      }
      extra.homeworkIds = homeworkIds;

      // Learning progress on published interactive lessons of each class.
      const progressStudentIds: string[] = [];
      for (const cls of classes) {
        const ids = byClass.get(String(cls._id)) || [];
        const lessons = await VisualLesson.find({ classId: cls._id, status: "published" }).limit(4).lean<{ _id: Types.ObjectId; subjectId: Types.ObjectId }[]>();
        for (const [si, sid] of ids.entries()) {
          for (const [li, lesson] of lessons.entries()) {
            if (li > (si ? 1 : 3)) break;
            await LearningProgress.create({ studentId: sid, classId: cls._id, subjectId: lesson.subjectId, resourceId: lesson._id, status: li < 2 ? "completed" : "started", completedAt: li < 2 ? at(-li) : undefined, activity: { games: { played: 2 + li, won: 1 + (li % 2), at: at(-li) } } });
          }
        }
        progressStudentIds.push(...ids);
      }
      extra.progressStudentIds = progressStudentIds;

      // Two distance-learning courses with lectures and enrolments (free: fee 0).
      const courseIds: string[] = [];
      const courseDefs: [string, string, string, number][] = [
        ["Phonics and Reading at Home", "Short video lessons and live sessions so children can keep learning at home.", "DEMO-PHON-" + stamp, 0],
        ["Number Fun for Little Learners", "Counting, shapes and number games with a weekly live class.", "DEMO-NUM-" + stamp, 1],
      ];
      for (const [title, description, code, ti] of courseDefs) {
        const course = await Course.create({ code, title, description, mode: "distance", level: "short", teacherId: teacherIds[ti] || teacherIds[0], durationWeeks: 4, fee: 0, maxSeats: 40, startDate: at(-7), endDate: at(21), status: "ongoing", audience: "school" });
        courseIds.push(String(course._id));
        const lectureIds: Types.ObjectId[] = [];
        for (let n = 1; n <= 4; n++) {
          const live = n % 2 === 0;
          const lec = await Lecture.create({ courseId: course._id, title: `${live ? "Live class" : "Video lesson"} ${n}`, type: live ? "live" : "recorded", teacherId: teacherIds[ti] || teacherIds[0], scheduledAt: at(n * 3 - 8, 11), durationMin: 30, notes: "Sample lecture from the learning demo.", status: n <= 2 ? "completed" : "scheduled", order: n });
          lectureIds.push(lec._id);
        }
        for (const [k, sid] of studentIds.entries()) {
          const done = k % 3 === 0 ? lectureIds.slice(0, 2) : k % 3 === 1 ? lectureIds.slice(0, 1) : [];
          await Enrollment.create({ courseId: course._id, studentId: sid, status: "active", progress: Math.round((done.length / lectureIds.length) * 100), completedLectureIds: done });
        }
      }
      extra.courseIds = courseIds;
      await SampleData.updateOne({ _id: record._id }, { $set: { extra } });
      return { students: studentIds.length, teachers: teacherIds.length, classes: classes.map((c) => c.name), courses: courseIds.length };
    } catch (e) {
      await SampleData.updateOne({ _id: record._id }, { $set: { extra } }).catch(() => undefined);
      await this.remove().catch(() => undefined);
      throw e;
    }
  },

  async remove() {
    await dbConnect();
    const doc = await SampleData.findOne({ key: KEY }).lean<{ _id: Types.ObjectId; studentIds?: Types.ObjectId[]; teacherIds?: Types.ObjectId[]; extra?: Extra }>();
    if (!doc) return { ok: true, students: 0, teachers: 0 };
    const studentIds = doc.studentIds || [];
    const teacherIds = doc.teacherIds || [];
    const extra = doc.extra || {};
    const students = await Student.find({ _id: { $in: studentIds } }).select("user parentUser").lean<{ user?: Types.ObjectId; parentUser?: Types.ObjectId }[]>();
    const teachers = await Teacher.find({ _id: { $in: teacherIds } }).select("user").lean<{ user?: Types.ObjectId }[]>();
    const homeworkIds = (extra.homeworkIds || []).map((id) => new Types.ObjectId(id));
    const courseIds = (extra.courseIds || []).map((id) => new Types.ObjectId(id));
    await Promise.all([
      HomeworkSubmission.deleteMany({ homeworkId: { $in: homeworkIds } }),
      Homework.deleteMany({ _id: { $in: homeworkIds } }),
      Enrollment.deleteMany({ courseId: { $in: courseIds } }),
      Lecture.deleteMany({ courseId: { $in: courseIds } }),
      Course.deleteMany({ _id: { $in: courseIds } }),
      Attendance.deleteMany({ _id: { $in: (extra.attendanceIds || []).map((id) => new Types.ObjectId(id)) } }),
      LearningProgress.deleteMany({ studentId: { $in: studentIds } }),
      QuizAttempt.deleteMany({ studentId: { $in: studentIds } }),
    ]);
    const logins = [...students.flatMap((s) => [s.user, s.parentUser]), ...teachers.map((t) => t.user)].filter(Boolean);
    await Student.deleteMany({ _id: { $in: studentIds } });
    await Teacher.deleteMany({ _id: { $in: teacherIds } });
    if (logins.length) await User.deleteMany({ _id: { $in: logins }, role: { $in: ["student", "parent", "teacher"] } });
    await SampleData.deleteOne({ _id: doc._id });
    return { ok: true, students: students.length, teachers: teachers.length };
  },
};
