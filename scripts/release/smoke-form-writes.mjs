import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import mongoose from "mongoose";
import path from "node:path";
import { unlink } from "node:fs/promises";

export async function verifyFormWrites(request, cookie, uri, appRoot) {
  const connection = await mongoose.createConnection(uri).asPromise();
  const uploadedFiles = [];
  try {
    async function save(route, payload, method = "POST") {
      const response = await request(route, {
        method, headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      assert.equal(response.status, method === "POST" ? 201 : 200, `${method} ${route}: ${result.error ?? ""}`);
      return result;
    }

    async function stored(collection, id) {
      assert.ok(id, `No record ID returned for ${collection}.`);
      const record = await connection.db.collection(collection).findOne({ _id: new mongoose.Types.ObjectId(id) });
      assert.ok(record, `${collection} record missing from MongoDB.`);
      return record;
    }

    function fields(record, expected) {
      const normalize = (value) => {
        const parsed = JSON.parse(JSON.stringify(value ?? null));
        const stripGeneratedIds = (item) => {
          if (Array.isArray(item)) return item.map(stripGeneratedIds);
          if (item && typeof item === "object") {
            delete item._id;
            for (const child of Object.values(item)) stripGeneratedIds(child);
          }
          return item;
        };
        return stripGeneratedIds(parsed);
      };
      for (const [key, value] of Object.entries(expected)) {
        assert.deepEqual(normalize(record[key]), normalize(value), `MongoDB field ${key}`);
      }
    }

    async function responseJson(route, init, expectedStatus, label) {
      const response = await request(route, init);
      const data = await response.json();
      assert.equal(response.status, expectedStatus, `${label}: ${data.error ?? JSON.stringify(data)}`);
      return data;
    }

    async function login(email, password, role) {
      const response = await request("/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();
      assert.equal(response.status, 200, `${role} portal login: ${result.error ?? JSON.stringify(result)}`);
      assert.equal(result.user.role, role, `${role} login resolved to the wrong role`);
      const cookie = response.headers.getSetCookie()[0]?.split(";")[0];
      assert.ok(cookie, `${role} login did not set a session cookie`);
      return cookie;
    }

    async function upload(cookie, kind, name, mime, bytes, homeworkId) {
      const form = new FormData();
      form.append("kind", kind);
      if (homeworkId) form.append("homeworkId", homeworkId);
      form.append("file", new Blob([bytes], { type: mime }), name);
      const result = await responseJson("/api/uploads/lecture", {
        method: "POST", headers: { cookie }, body: form,
      }, 201, `${kind} file upload`);
      uploadedFiles.push(result.url);
      return result;
    }

    const subject = { name: "Audit Mathematics", code: "AUD-MATH", credits: 3, description: "Example subject",
      stage: "middle", markComponents: [{ key: "written", label: "Written", maxMarks: 70 }] };
    const { subject: { _id: subjectId } } = await save("/api/subjects", subject);
    await save(`/api/subjects/${subjectId}`, { ...subject, credits: 4 }, "PUT");
    fields(await stored("subjects", subjectId), { ...subject, credits: 4 });

    const classInput = { name: "Audit Class", section: "A", academicYear: "2026", room: "R-12",
      capacity: 36, stage: "middle", stream: "General", level: 6, subjects: [subjectId] };
    const { class: { _id: classId } } = await save("/api/classes", classInput);
    await save(`/api/classes/${classId}`, { ...classInput, room: "R-13" }, "PUT");
    fields(await stored("classes", classId), { ...classInput, room: "R-13" });
    const yearsResponse = await request("/api/timetable?action=years", { headers: { cookie } });
    assert.equal(yearsResponse.status, 200);
    const years = await yearsResponse.json();
    assert.ok(years.academicYears.includes("2026"), "Timetable academic years must come from stored classes.");
    assert.equal(years.defaultAcademicYear, "2026", "Timetable should default to an academic year that has classes.");
    const timetableClasses = await request("/api/timetable?action=classes&academicYear=2026", { headers: { cookie } });
    assert.equal(timetableClasses.status, 200);
    assert.ok((await timetableClasses.json()).some((entry) => entry._id === classId),
      "Timetable class selector did not return the class for its stored academic year.");

    const syllabuses = connection.db.collection(mongoose.pluralize()("syllabus"));
    const chapter = { no: 1, title: "Equivalent fractions", topics: ["Compare fractions"] };
    const syllabus = {
      classId: new mongoose.Types.ObjectId(classId), subjectId: new mongoose.Types.ObjectId(subjectId),
      title: "Audit mathematics syllabus", units: [chapter], published: true, updatedAt: new Date(),
    };
    const now = new Date();
    const syllabusYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
    const orphanSyllabusId = new mongoose.Types.ObjectId();
    await syllabuses.insertOne({
      ...syllabus,
      _id: orphanSyllabusId,
      classId: new mongoose.Types.ObjectId(),
      academicYear: `${syllabusYear}-${String(syllabusYear + 1).slice(2)}`,
    });
    const coverage = await responseJson("/api/academics?kind=coverage", { headers: { cookie } }, 200,
      "Read syllabus coverage with an orphaned class reference");
    const orphanCoverage = coverage.coverage.find((item) => item.id === orphanSyllabusId.toString());
    assert.ok(orphanCoverage, "Coverage must retain a syllabus whose class record is missing.");
    assert.equal(orphanCoverage.className, "Unknown class");
    await syllabuses.insertOne({ ...syllabus, academicYear: "2025" });
    const topicsUrl = "/api/learning/topics";
    const readTopics = () => responseJson(`${topicsUrl}?classId=${classId}&subjectId=${subjectId}`,
      { headers: { cookie } }, 200, "Read class syllabus topics");
    const createChapter = (draftId, expectedStatus) => responseJson(topicsUrl, {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ classId, subjectId, unitNo: chapter.no, draftId, language: "english" }),
    }, expectedStatus, "Create chapter draft");
    const staleId = new mongoose.Types.ObjectId().toString();
    const previousTopics = (await readTopics()).syllabus.units[0];
    assert.equal(previousTopics.title, chapter.title, "Previous topics must remain available for reference.");
    assert.equal(previousTopics.draftId, null);
    await createChapter(staleId, 404);
    await syllabuses.insertOne({ ...syllabus, academicYear: classInput.academicYear });
    const draftId = (await readTopics()).syllabus.units[0].draftId;
    assert.match(draftId, /^[a-f\d]{24}$/);
    await createChapter(staleId, 409);
    const firstDraft = await createChapter(draftId, 200);
    const retriedDraft = await createChapter(draftId, 200);
    assert.equal(firstDraft.created, true);
    assert.equal(retriedDraft.created, false);
    assert.equal(retriedDraft.lesson._id, firstDraft.lesson._id);
    fields(await stored("visuallessons", firstDraft.lesson._id), {
      classId: syllabus.classId, subjectId: syllabus.subjectId, topic: chapter.title, status: "draft",
    });
    assert.equal(await connection.db.collection("visuallessons").countDocuments({
      classId: syllabus.classId, subjectId: syllabus.subjectId, topic: chapter.title,
    }), 1);

    const visualLessonInput = { classId, subjectId, unit: "Numbers", topic: "Count to three",
      summary: "Count three objects and choose the matching number.", status: "published", ageBand: "primary",
      language: "english", practice: [], interactive: { symbol: "3", word: "Three", prompt: "How many apples?",
        choices: ["One", "Three", "Five"], correctChoice: "Three",
        additionalQuestions: [{ prompt: "What follows three?", choices: ["Two", "Four"], correctChoice: "Four" }] } };
    const lessonResponse = await request("/api/learning/visual-lessons", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(visualLessonInput),
    });
    assert.equal(lessonResponse.status, 200, `POST /api/learning/visual-lessons: ${(await lessonResponse.clone().json()).error ?? ""}`);
    const { lesson } = await lessonResponse.json();
    assert.ok(lesson?._id, "Interactive lesson ID missing.");
    fields(await stored("visuallessons", lesson._id), { topic: visualLessonInput.topic, status: "published",
      interactive: visualLessonInput.interactive, classId: new mongoose.Types.ObjectId(classId), subjectId: new mongoose.Types.ObjectId(subjectId) });
    const editedLesson = await request("/api/learning/visual-lessons", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ ...visualLessonInput, id: lesson._id, topic: "$Edited lesson" }),
    });
    assert.equal(editedLesson.status, 200, await editedLesson.clone().text());
    fields(await stored("visuallessons", lesson._id), {
      topic: "$Edited lesson", classId: new mongoose.Types.ObjectId(classId), subjectId: new mongoose.Types.ObjectId(subjectId),
    });
    const lessonQuery = `/api/learning/visual-lessons?classId=${classId}&subjectId=${subjectId}`;
    const lessonList = await request(lessonQuery, { headers: { cookie } });
    assert.ok((await lessonList.json()).lessons.some(item => item._id === lesson._id), "Updated lesson disappeared from its class.");
    const restoredLesson = await request("/api/learning/visual-lessons", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ restoreId: lesson._id, revisionIndex: 0, classId, subjectId }),
    });
    assert.equal(restoredLesson.status, 200, await restoredLesson.clone().text());
    const restoredDocument = await stored("visuallessons", lesson._id);
    assert.equal(restoredDocument.topic, visualLessonInput.topic);
    assert.equal(restoredDocument.revisions.length, 2, "Restoring must preserve undo history.");

    const teacher = { firstName: "Audit", lastName: "Teacher", email: "teacher@audit.example",
      phone: "000000001", gender: "female", dateOfBirth: "1990-01-02", joinDate: "2020-09-01",
      address: "Audit Address", subjects: [subjectId], classes: [classId], qualification: "MSc",
      fatherName: "Fixture Parent", cnic: "00000-0000000-0", taxNumber: "TEST-1",
      designation: "Subject Teacher", department: "Science", experienceYears: 8, maritalStatus: "single",
      bloodGroup: "A+", city: "Audit City", emergencyName: "Emergency Contact", emergencyPhone: "000000002",
      basicSalary: 35000, employmentType: "permanent", paymentMethod: "bank", bankName: "Audit Bank",
      bankAccount: "00001", status: "active", salaryHeads: [{ head: "Transport", kind: "earning", amount: 1500 }] };
    const { teacher: { _id: teacherId } } = await save("/api/teachers", teacher);
    await save(`/api/teachers/${teacherId}`, { ...teacher, qualification: "MPhil" }, "PUT");
    fields(await stored("teachers", teacherId), { ...teacher, qualification: "MPhil", allowances: 1500,
      dateOfBirth: "1990-01-02T00:00:00.000Z", joinDate: "2020-09-01T00:00:00.000Z" });
    const { phone: _teacherPhone, bankAccount: _bank, ...teacherDetails } = teacher;
    void _teacherPhone;
    void _bank;
    await save(`/api/teachers/${teacherId}`, { ...teacherDetails, qualification: "MPhil",
      clearFields: ["phone", "bankAccount"] }, "PUT");
    fields(await stored("teachers", teacherId), { phone: null, bankAccount: null, email: teacher.email, qualification: "MPhil" });
    const invalidClear = await request(`/api/teachers/${teacherId}`, {
      method: "PUT", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ ...teacherDetails, clearFields: ["email"] }),
    });
    assert.equal(invalidClear.status, 400, "Required teacher fields cannot be cleared.");

    const courseInput = { code: "AUD-ONLINE", title: "Audit Online Course", mode: "online", level: "short",
      teacherId, durationWeeks: 4, fee: 1200, maxSeats: 10, status: "open", outline: [{ week: 1, title: "Introduction", type: "lecture" }] };
    const { course } = await save("/api/elearning?kind=course", courseInput);
    const storedCourse = await stored("courses", course._id);
    const { outline: expectedOutline, ...expectedCourseFields } = courseInput;
    fields(storedCourse, expectedCourseFields);
    assert.equal(storedCourse.outline?.length, 1, "MongoDB field outline length");
    assert.equal(storedCourse.outline[0].week, expectedOutline[0].week, "MongoDB field outline week");
    assert.equal(storedCourse.outline[0].title, expectedOutline[0].title, "MongoDB field outline title");
    assert.equal(storedCourse.outline[0].type, expectedOutline[0].type, "MongoDB field outline type");
    assert.match(storedCourse.outline[0].id, /^[A-Za-z0-9_-]{1,80}$/, "MongoDB field outline stable id");
    assert.deepEqual(storedCourse.outline[0].topics, [], "MongoDB field outline topics");
    const lectureInput = { courseId: course._id, title: "First live class", type: "live", teacherId,
      scheduledAt: "2026-12-10T10:00:00.000Z", durationMin: 40, meetingUrl: "https://example.com/audit-room",
      status: "scheduled", order: 1, notes: "Audit smoke lesson" };
    const { lecture } = await save("/api/elearning?kind=lecture", lectureInput);
    fields(await stored("lectures", lecture._id), { ...lectureInput, scheduledAt: "2026-12-10T10:00:00.000Z" });

    const timetableCreate = await save("/api/timetable", { classId, academicYear: "2026", days: ["Mon", "Tue"], periodsPerDay: 4 });
    assert.equal(timetableCreate.classId, classId);
    const timetableSlot = { day: "Mon", period: 1, subject: subjectId, teacher: teacherId,
      room: "R-12", startTime: "08:00", endTime: "08:45" };
    const slotResult = await save(`/api/timetable/${classId}`, {
      action: "setSlot", academicYear: "2026", slot: timetableSlot,
    }, "PUT");
    assert.equal(slotResult.timetable.slots[0].subjectName, subject.name);
    assert.equal(slotResult.timetable.slots[0].teacherName, "Audit Teacher");
    const savedTimetable = await stored("timetables", timetableCreate._id);
    fields(savedTimetable, { academicYear: "2026", days: ["Mon", "Tue"], periodsPerDay: 4 });
    fields(savedTimetable.slots[0], { day: "Mon", period: 1, subject: new mongoose.Types.ObjectId(subjectId),
      teacher: new mongoose.Types.ObjectId(teacherId), room: "R-12", startTime: "08:00", endTime: "08:45" });
    const timetableRead = await request(`/api/timetable/${classId}?academicYear=2026`, { headers: { cookie } });
    assert.equal(timetableRead.status, 200);
    assert.equal((await timetableRead.json()).slots[0].room, "R-12", "Timetable slot did not round-trip through the read API.");

    const staff = { firstName: "Audit", lastName: "Staff", email: "staff@audit.example", phone: "000000003",
      cnic: "00000-0000000-1", address: "Audit Address", department: "Office", designation: "Assistant",
      joinDate: "2021-03-04", basicSalary: 24000, salaryHeads: [{ head: "Lunch", kind: "earning", amount: 500 }],
      employmentType: "contract", paymentMethod: "cash", taxNumber: "TEST-2", status: "active" };
    const { staff: { _id: staffId } } = await save("/api/staff", staff);
    await save(`/api/staff/${staffId}`, { ...staff, designation: "Office Assistant" }, "PUT");
    fields(await stored("staffs", staffId), { ...staff, designation: "Office Assistant", joinDate: "2021-03-04T00:00:00.000Z" });
    const { taxNumber: _taxNumber, ...staffDetails } = staff;
    void _taxNumber;
    await save(`/api/staff/${staffId}`, { ...staffDetails, clearFields: ["taxNumber"] }, "PUT");
    fields(await stored("staffs", staffId), { taxNumber: null, phone: staff.phone, email: staff.email });

    const student = { firstName: "Audit", lastName: "Student", email: "student@audit.example", phone: "000000004",
      gender: "male", dateOfBirth: "2014-02-03", address: "Student Address", classId,
      rollNumber: "14", parentName: "Audit Parent", parentPhone: "000000005", parentEmail: "parent@audit.example",
      admissionDate: "2026-01-12", status: "active", branchCode: "audit", discountType: "teacher_child",
      discountPercent: 15, linkedTeacherId: teacherId, cnic: "00000-0000000-2", nationality: "Pakistani",
      religion: "Fixture Value", previousSchool: "Previous School", custom: { transport: "Route 2" } };
    const { student: { _id: studentId } } = await save("/api/students", student);
    fields(await stored("students", studentId), { ...student, branchCode: "AUDIT",
      dateOfBirth: "2014-02-03T00:00:00.000Z", admissionDate: "2026-01-12T00:00:00.000Z" });
    const duplicateRoll = await request("/api/students", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ ...student, firstName: "Duplicate", email: "duplicate.roll@audit.example" }),
    });
    assert.equal(duplicateRoll.status, 409, "A manual roll number already used in the class must be rejected.");

    // Keep the role-journey fixtures in their own class so the following attendance
    // checks still cover exactly the records they are designed to exercise.
    const { class: { _id: learningClassId } } = await save("/api/classes", {
      name: "Audit Learning Class", section: "A", academicYear: "2026", room: "L-1",
      capacity: 12, stage: "middle", stream: "General", level: 6, subjects: [subjectId],
    });
    const learningStudent = { firstName: "Learning", lastName: "Student", email: "learning.student@audit.example",
      classId: learningClassId, rollNumberMode: "auto", parentName: "Learning Parent", parentPhone: "000000006",
      parentEmail: "learning.parent@audit.example", status: "active" };
    const rollPreview = await responseJson(`/api/numbers?kind=roll&classId=${learningClassId}`, { headers: { cookie } }, 200, "next class roll preview");
    assert.equal(rollPreview.next, "1", "Empty class should preview roll number 1.");
    const { student: { _id: learningStudentId } } = await save("/api/students", learningStudent);
    assert.equal((await stored("students", learningStudentId)).rollNumber, "1", "Automatic roll number should be saved for new students.");
    const secondLearningStudent = { ...learningStudent, firstName: "Second Learning", email: "learning.student2@audit.example",
      parentEmail: "learning.parent2@audit.example" };
    const { student: { _id: secondLearningStudentId } } = await save("/api/students", secondLearningStudent);
    assert.equal((await stored("students", secondLearningStudentId)).rollNumber, "2", "Automatic roll sequence should advance within its class.");

    const teacherPassword = "AuditTeacher!1234";
    const studentPassword = "AuditStudent!1234";
    const parentPassword = "AuditParent!1234";
    for (const access of [
      { kind: "teacher", recordId: teacherId, password: teacherPassword },
      { kind: "student", recordId: learningStudentId, email: learningStudent.email, password: studentPassword },
      { kind: "parent", recordId: learningStudentId, email: learningStudent.parentEmail, password: parentPassword },
    ]) {
      await responseJson("/api/access", {
        method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(access),
      }, 201, `grant ${access.kind} portal access`);
    }
    const teacherCookie = await login(teacher.email, teacherPassword, "teacher");
    const studentCookie = await login(learningStudent.email, studentPassword, "student");
    const parentCookie = await login(learningStudent.parentEmail, parentPassword, "parent");

    const paidCourseInput = { code: "AUD-PAID", title: "Audit Paid Course", mode: "online", level: "short",
      teacherId, durationWeeks: 2, fee: 2500, maxSeats: 10, status: "open" };
    const { course: paidCourse } = await save("/api/elearning?kind=course", paidCourseInput);
    const paidJoin = await responseJson("/api/elearning?kind=catalogue", {
      method: "POST", headers: { cookie: studentCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ courseId: paidCourse._id }),
    }, 201, "student requests a paid distance course");
    assert.equal(paidJoin.status, "pending", "A paid course must await office fee confirmation.");
    fields(await stored("enrollments", paidJoin.enrollment._id), {
      courseId: new mongoose.Types.ObjectId(paidCourse._id), studentId: new mongoose.Types.ObjectId(learningStudentId),
      status: "pending", feePaid: 0,
    });
    const unpaidCourseVoucher = await connection.db.collection("fees").findOne({ notes: `EL-${paidJoin.enrollment._id}` });
    assert.ok(unpaidCourseVoucher, "A pending paid-course request must create a fee voucher for the office.");
    fields(unpaidCourseVoucher, { studentId: new mongoose.Types.ObjectId(learningStudentId), title: "Distance: AUD-PAID — Audit Paid Course",
      amount: 2500, status: "pending", paidAmount: 0, paymentDate: null, method: null });
    assert.equal((unpaidCourseVoucher.payments || []).length, 0, "Joining a course must not record a payment.");

    const courseEnroll = await responseJson("/api/elearning?kind=enrollment", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ courseId: course._id, studentId: learningStudentId, status: "active", progress: 0, feePaid: 0 }),
    }, 201, "admin enrolls student in the distance course");
    const enrollment = courseEnroll.enrollment;
    const teacherCourses = await responseJson("/api/elearning?kind=course", { headers: { cookie: teacherCookie } }, 200, "teacher course view");
    assert.ok(teacherCourses.courses.some((item) => item._id === course._id), "Assigned teacher cannot see their course.");

    const pdfBytes = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
    const pdf = await upload(teacherCookie, "material", "audit-study-guide.pdf", "application/pdf", pdfBytes);
    const videoBytes = Buffer.from([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0]);
    const video = await upload(teacherCookie, "lecture", "audit-lesson.mp4", "video/mp4", videoBytes);
    const { lecture: learningLecture } = await responseJson("/api/elearning?kind=lecture", {
      method: "POST", headers: { cookie: teacherCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ courseId: course._id, title: "Audit recorded lesson", type: "recorded",
        recordingUrl: video.url, durationMin: 5, status: "completed", order: 2 }),
    }, 201, "teacher creates recorded lecture");
    const { material: learningMaterial } = await responseJson("/api/elearning?kind=material", {
      method: "POST", headers: { cookie: teacherCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ courseId: course._id, lectureId: learningLecture._id, title: "Audit study guide",
        source: "file", url: pdf.url, fileName: pdf.name, fileType: "pdf", size: pdf.size }),
    }, 201, "teacher links uploaded PDF to course");

    const quizQuestion = { prompt: "Choose four", options: ["Three", "Four"], correctIndex: 1 };
    const { quiz } = await responseJson("/api/elearning?kind=quiz", {
      method: "POST", headers: { cookie: teacherCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ courseId: course._id, title: "Audit mock test", passPercent: 50,
        attemptLimit: 2, durationMin: 10, questions: [quizQuestion], active: true }),
    }, 201, "teacher creates mock test");
    const studentCourses = await responseJson("/api/elearning?kind=course", { headers: { cookie: studentCookie } }, 200, "student course dashboard");
    assert.ok(studentCourses.courses.some((item) => item._id === course._id), "Enrolled student cannot see the assigned course.");
    const studentLectures = await responseJson(`/api/elearning?kind=lecture&courseId=${course._id}`, { headers: { cookie: studentCookie } }, 200, "student lecture list");
    assert.ok(studentLectures.lectures.some((item) => item._id === learningLecture._id), "Student cannot see the recorded lecture.");
    const studentMaterials = await responseJson(`/api/elearning?kind=material&courseId=${course._id}`, { headers: { cookie: studentCookie } }, 200, "student course materials");
    assert.ok(studentMaterials.materials.some((item) => item._id === learningMaterial._id), "Student cannot see the uploaded PDF.");
    for (const file of [pdf, video]) {
      const download = await request(file.url, { headers: { cookie: studentCookie } });
      assert.equal(download.status, 200, `Enrolled student could not download ${file.name}.`);
      assert.deepEqual(Buffer.from(await download.arrayBuffer()), file === pdf ? pdfBytes : videoBytes,
        `Downloaded bytes for ${file.name} changed.`);
    }
    const studentQuizList = await responseJson(`/api/elearning?kind=quiz&courseId=${course._id}`, { headers: { cookie: studentCookie } }, 200, "student mock test list");
    const publicQuiz = studentQuizList.quizzes.find((item) => item._id === quiz._id);
    assert.ok(publicQuiz, "Enrolled student cannot see the mock test.");
    assert.equal(publicQuiz.questions?.[0]?.correctIndex, undefined, "Student response exposed the answer key before submission.");
    const { attempt: startedAttempt } = await responseJson("/api/elearning?kind=quiz-attempt", {
      method: "POST", headers: { cookie: studentCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "start", quizId: quiz._id }),
    }, 201, "student starts mock test");
    const { attempt: submittedAttempt } = await responseJson("/api/elearning?kind=quiz-attempt", {
      method: "POST", headers: { cookie: studentCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "submit", attemptId: startedAttempt._id, answers: [1] }),
    }, 201, "student submits mock test");
    assert.equal(submittedAttempt.score, 1);
    assert.equal(submittedAttempt.passed, true);
    const progress = await responseJson(`/api/elearning/${enrollment._id}?kind=enrollment`, {
      method: "PUT", headers: { cookie: studentCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "markLecture", lectureId: learningLecture._id, completed: true }),
    }, 200, "student marks recorded lesson complete");
    assert.ok(progress.enrollment.completedLectureIds.some((id) => String(id) === learningLecture._id), "Lesson progress was not saved.");
    const teacherAttempts = await responseJson(`/api/elearning?kind=quiz-attempt&quizId=${quiz._id}`, { headers: { cookie: teacherCookie } }, 200, "teacher mock test results");
    assert.ok(teacherAttempts.attempts.some((attempt) => attempt._id === submittedAttempt._id), "Teacher cannot review the student's test.");

    const dueDate = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    const { item: homework } = await responseJson("/api/homework", {
      method: "POST", headers: { cookie: teacherCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "homework", title: "Audit lesson reflection", details: "Write one sentence.",
        classId: learningClassId, subjectId, courseId: course._id, lectureId: learningLecture._id, dueDate }),
    }, 201, "teacher assigns course homework");
    const queueUrl = `/api/homework?courseId=${course._id}&kind=homework&reviewCounts=1`;
    const learningUrl = `/api/portal/learning?child=${learningStudentId}`;
    const assignmentUrl = `/api/homework?assignment=${homework._id}`;
    async function learningFor(sessionCookie, url = learningUrl, status = 200) {
      return responseJson(url, { headers: { cookie: sessionCookie } }, status, "My Learning assignments");
    }
    for (const sessionCookie of [studentCookie, parentCookie]) {
      const { assignments } = await learningFor(sessionCookie);
      assert.ok(assignments.some(item => item._id === homework._id), "Pending course work must appear in My Learning.");
      const { items } = await responseJson(assignmentUrl, { headers: { cookie: sessionCookie } }, 200, "Open exact assignment from the portal");
      assert.deepEqual(items.map(item => item._id), [homework._id]);
    }
    await learningFor(parentCookie, `/api/portal/learning?child=${secondLearningStudentId}`, 404);
    async function teacherReviewCount() {
      const { items } = await responseJson(queueUrl, { headers: { cookie: teacherCookie } }, 200, "teacher grading queue");
      return items.find((entry) => entry._id === homework._id)?.pendingReview;
    }
    assert.equal(await teacherReviewCount(), 0);
    const assignmentUpload = await upload(studentCookie, "submission", "audit-homework.pdf", "application/pdf", pdfBytes, homework._id);
    const { submission } = await responseJson(`/api/homework/${homework._id}/submissions`, {
      method: "POST", headers: { cookie: studentCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: randomUUID(), responseText: "I completed the lesson.",
        attachments: [{ url: assignmentUpload.url, name: assignmentUpload.name, size: assignmentUpload.size }] }),
    }, 201, "student submits text and a PDF");
    const teacherSubmissions = await responseJson(`/api/homework/${homework._id}/submissions`, { headers: { cookie: teacherCookie } }, 200, "teacher assignment review list");
    assert.ok(teacherSubmissions.submissions.some((item) => item._id === submission._id), "Teacher cannot see the student submission.");
    assert.equal(await teacherReviewCount(), 1);
    for (const sessionCookie of [studentCookie, parentCookie]) {
      const { assignments } = await learningFor(sessionCookie);
      assert.ok(!assignments.some(item => item._id === homework._id), "Submitted work must disappear from My Learning's due list.");
    }
    const grading = await responseJson(`/api/homework/submissions/${submission._id}`, {
      method: "PUT", headers: { cookie: teacherCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ grade: "A", feedback: "Good work." }),
    }, 200, "teacher grades course homework");
    assert.equal(grading.submission.status, "graded");
    assert.equal(await teacherReviewCount(), 0);
    const studentHomework = await responseJson(`/api/homework?courseId=${course._id}`, { headers: { cookie: studentCookie } }, 200, "student feedback view");
    assert.equal(studentHomework.items.find((item) => item._id === homework._id)?.mySubmission?.grade, "A");
    const parentCourses = await responseJson("/api/elearning?kind=course", { headers: { cookie: parentCookie } }, 200, "linked parent's course view");
    assert.ok(parentCourses.courses.some((item) => item._id === course._id), "Linked parent cannot see the child's course.");
    const parentHomework = await responseJson(queueUrl, { headers: { cookie: parentCookie } }, 200, "linked parent's feedback view");
    const parentEntry = parentHomework.items.find((item) => item._id === homework._id);
    assert.equal(parentEntry?.mySubmission?.grade, "A");
    assert.equal(parentEntry?.pendingReview, undefined, "Parent must not see class-level grading counts.");
    const studentFile = await request(assignmentUpload.url, { headers: { cookie: studentCookie } });
    assert.equal(studentFile.status, 200, "Student could not read their own submitted PDF.");
    const parentFile = await request(assignmentUpload.url, { headers: { cookie: parentCookie } });
    assert.equal(parentFile.status, 200, "Linked parent could not read their child's submitted PDF.");
    const resubmit = await responseJson(`/api/homework/${homework._id}/submissions`, {
      method: "POST", headers: { cookie: studentCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: randomUUID(), responseText: "My revised assignment." }),
    }, 201, "student submits a revision for grading");
    assert.equal(resubmit.submission._id, submission._id);
    assert.equal(resubmit.submission.grade, undefined);
    assert.equal(resubmit.submission.feedback, undefined);
    assert.equal(resubmit.submission.attempts.length, 2);
    assert.equal(resubmit.submission.attempts[0].grade, "A");
    assert.equal(await teacherReviewCount(), 1);

    const unrelated = await save("/api/students", { firstName: "Unrelated", lastName: "Learner",
      email: "unrelated@audit.example", classId: learningClassId, rollNumber: "99", status: "active" });
    const unrelatedPassword = "UnrelatedStudent!1234";
    await responseJson("/api/access", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "student", recordId: unrelated.student._id, password: unrelatedPassword }),
    }, 201, "grant unrelated student portal access");
    const unrelatedCookie = await login("unrelated@audit.example", unrelatedPassword, "student");
    await learningFor(unrelatedCookie, learningUrl, 404);
    const unrelatedAssignment = await responseJson(assignmentUrl, { headers: { cookie: unrelatedCookie } }, 200, "Unrelated student assignment link");
    assert.deepEqual(unrelatedAssignment.items, [], "A direct assignment link must keep the course enrollment check.");
    const unrelatedCourses = await responseJson("/api/elearning?kind=course", { headers: { cookie: unrelatedCookie } }, 200, "unrelated student course scope");
    assert.equal(unrelatedCourses.courses.length, 0, "An unrelated learner can see another student's course.");
    const deniedFile = await request(pdf.url, { headers: { cookie: unrelatedCookie } });
    assert.equal(deniedFile.status, 404, "An unrelated learner can read a course PDF outside their enrollment.");
    const deniedSubmission = await request(assignmentUpload.url, { headers: { cookie: unrelatedCookie } });
    assert.equal(deniedSubmission.status, 404, "An unrelated learner can read another student's homework upload.");
    const removeMaterial = await request(`/api/elearning/${learningMaterial._id}?kind=material`, {
      method: "DELETE", headers: { cookie: teacherCookie },
    });
    assert.equal(removeMaterial.status, 200, "Assigned teacher could not remove their material.");
    const removedFile = await request(pdf.url, { headers: { cookie } });
    assert.equal(removedFile.status, 404, "Removing study material did not remove its private file.");
    console.log("PASS Admin→Teacher→Student→Parent learning journey: course, lecture/video, PDF, mock test, progress, homework submission/grading, parent visibility and unauthorized file denial.");

    const updated = { ...student, email: "", parentEmail: "", gender: "", dateOfBirth: "", branchCode: "",
      discountType: "none", linkedTeacherId: null, rollNumber: "19" };
    await save(`/api/students/${studentId}`, updated, "PUT");
    fields(await stored("students", studentId), { rollNumber: "19", email: null, parentEmail: null,
      gender: null, dateOfBirth: null, branchCode: null, linkedTeacherId: null, discountPercent: 0,
      classId, status: "active", custom: student.custom });
    const noGenderStudent = await save("/api/students", { firstName: "No Gender", classId, gender: "" });

    const classmate = await save("/api/students", {
      firstName: "Audit Classmate", lastName: "Student", classId, rollNumber: "15", status: "active",
    });
    const records = [
      { studentId, status: "late", note: "Audit late arrival" },
      { studentId: classmate.student._id, status: "present", note: "" },
      { studentId: noGenderStudent.student._id, status: "excused", note: "" },
    ];
    const attendanceInput = { classId, date: "2026-12-03", records };
    const incompleteAttendance = await request("/api/attendance", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ ...attendanceInput, records: [records[0]] }),
    });
    assert.equal(incompleteAttendance.status, 400, "A new sheet must include every active student.");
    assert.equal(await connection.db.collection("attendances").countDocuments({
      classId: new mongoose.Types.ObjectId(classId), date: new Date("2026-12-03T00:00:00.000Z"),
    }), 0, "An incomplete new sheet must not be created.");
    const { attendance } = await save("/api/attendance", attendanceInput);
    const sheet = await stored("attendances", attendance._id);
    fields(sheet, { classId, date: "2026-12-03T00:00:00.000Z" });
    fields(sheet.records[0], records[0]);
    fields(sheet.records[1], records[1]);
    fields(sheet.records[2], records[2]);
    const partialUpdate = await request("/api/attendance", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ ...attendanceInput, records: [{ ...records[0], status: "absent" }] }),
    });
    assert.equal(partialUpdate.status, 201, "Partial updates should preserve saved students that were not submitted.");
    const afterPartialUpdate = await stored("attendances", attendance._id);
    assert.equal(afterPartialUpdate.records.length, 3, "Partial update removed a previously saved student.");
    fields(afterPartialUpdate.records.find(record => String(record.studentId) === studentId), {
      ...records[0], status: "absent",
    });
    fields(afterPartialUpdate.records.find(record => String(record.studentId) === classmate.student._id), records[1]);
    fields(afterPartialUpdate.records.find(record => String(record.studentId) === noGenderStudent.student._id), records[2]);
    const emptyAttendance = await request("/api/attendance", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ classId, date: "2026-12-03", records: [] }),
    });
    assert.equal(emptyAttendance.status, 400, "An empty sheet must not overwrite saved attendance.");
    const afterEmptyUpdate = await stored("attendances", attendance._id);
    assert.equal(afterEmptyUpdate.records.length, 3, "Empty update removed saved students.");
    fields(afterEmptyUpdate.records.find(record => String(record.studentId) === studentId), {
      ...records[0], status: "absent",
    });
    fields(afterEmptyUpdate.records.find(record => String(record.studentId) === classmate.student._id), records[1]);
    fields(afterEmptyUpdate.records.find(record => String(record.studentId) === noGenderStudent.student._id), records[2]);
    const registers = await request("/api/attendance?view=day&date=2026-12-03", { headers: { cookie } });
    assert.equal(registers.status, 200);
    const dailyClass = (await registers.json()).classes.find(entry => entry.classId === classId);
    fields(dailyClass, { marked: true, total: 3, absent: 1 });

    const noticeInput = { title: "Audit Notice", body: "Parent meeting at 10 AM.", audience: "class",
      classId, priority: "high", publishDate: "2026-12-03", expiryDate: "2026-12-07" };
    const { notice } = await save("/api/notices", noticeInput);
    fields(await stored("notices", notice._id), { ...noticeInput, publishDate: "2026-12-03T00:00:00.000Z",
      expiryDate: "2026-12-07T00:00:00.000Z" });

    const feeInput = { studentId, title: "Audit Tuition", lines: [{ head: "Audit Tuition", amount: 700 }],
      dueDate: "2026-12-25", notes: "Audit fee note", status: "pending", paidAmount: 0 };
    const { fee } = await save("/api/fees", feeInput);
    const feeRecord = await stored("fees", fee._id);
    fields(feeRecord, { studentId, title: feeInput.title, dueDate: "2026-12-25T00:00:00.000Z",
      notes: feeInput.notes, status: "pending", paidAmount: 0, amount: 700 });
    fields(feeRecord.lines[0], feeInput.lines[0]);
    const payment = await save(`/api/fees/${fee._id}/collect`, { amount: 200, method: "cash", date: "2026-12-03" });
    assert.equal(payment.ledgerSyncPending, false);
    const collectionsUrl = "/api/fees/collections?from=2026-12-03&to=2026-12-03";
    const collections = await request(collectionsUrl, { headers: { cookie } });
    assert.equal(collections.status, 200);
    assert.deepEqual((await collections.json()).reconciliation, []);
    const removedLedger = await connection.db.collection("ledgerentries").deleteOne({
      sourceType: "fee", sourceId: `${fee._id}:${payment.receiptNo}`,
    });
    assert.equal(removedLedger.deletedCount, 1);
    const report = await request(collectionsUrl, { headers: { cookie } });
    assert.equal(report.status, 200);
    const issue = (await report.json()).reconciliation.find(row => row.feeId === fee._id);
    fields(issue, { receiptNo: payment.receiptNo, expected: 200, posted: null, issue: "Missing ledger entry" });

    const inventoryInput = { sku: "AUD-INV", name: "Audit Marker", category: "Stationery", unit: "pcs",
      quantity: 0, reorderLevel: 3, unitCost: 18, salePrice: 22, location: "Shelf 2", supplier: "Audit Vendor",
      notes: "Audit stock note", branchCode: "MAIN" };
    const { item } = await save("/api/inventory", inventoryInput);
    fields(await stored("inventoryitems", item._id), inventoryInput);

    const settingsInput = { schoolName: "Audit School", academicYear: "2026", registrationNo: "AUD-REG",
      address: "Audit School Address", phone: "000000030", email: "office@audit.example",
      currency: "PKR", feeDueDay: 12, smsFeeReminders: false, whatsappAttendance: false, emailResults: true };
    const { settings } = await save("/api/settings", settingsInput, "PUT");
    fields(await stored("settings", settings._id), settingsInput);
    await save("/api/settings", { ...settingsInput, email: "" }, "PUT");
    fields(await stored("settings", settings._id), { email: null, schoolName: settingsInput.schoolName });

    const applicantToken = "isolated-audit-applicant-session-token";
    const applicantEmail = "applicant@audit.example";
    const applicantId = new mongoose.Types.ObjectId();
    const activeSession = await connection.db.collection("academicsessions").findOne({ status: "active" });
    const admissionYear = activeSession?.name || settingsInput.academicYear;
    await connection.db.collection("classes").updateOne(
      { _id: new mongoose.Types.ObjectId(classId) }, { $set: { academicYear: admissionYear, branchCode: "MAIN" } },
    );
    const auditClass = await connection.db.collection("classes").findOne({ _id: new mongoose.Types.ObjectId(classId) });
    assert.equal(auditClass.academicYear, admissionYear, "Admission test class year did not match the active school session.");
    assert.ok(await connection.db.collection("classes").findOne({
      _id: new mongoose.Types.ObjectId(classId), academicYear: admissionYear,
      $or: [{ branchCode: "MAIN" }, { branchCode: { $exists: false } }],
    }), `Admission test class is unavailable for year ${admissionYear}: ${JSON.stringify(auditClass)}`);
    await connection.db.collection("admissionapplicants").insertOne({
      _id: applicantId, email: applicantEmail, phone: "03000000001", passwordHash: "unused-in-smoke-test",
      verifiedAt: new Date(), codeAttempts: 0,
      sessionHash: createHash("sha256").update(applicantToken).digest("hex"),
      sessionExpiresAt: new Date(Date.now() + 60_000), createdAt: new Date(), updatedAt: new Date(),
    });
    const admissionInput = {
      applicantName: "Audit Applicant", gender: "female", dateOfBirth: "2013-05-06", placeOfBirth: "Audit City",
      nationality: "Pakistani", religion: "Test", bloodGroup: "B+", studentCnic: "00000-0000000-0",
      previousSchool: "Audit Previous School", previousClass: "5", lastResult: "A", hasPreviousEducation: true,
      photoData: "data:image/png;base64,YQ==", guardianName: "Audit Guardian", guardianRelation: "father",
      guardianCnic: "11111-1111111-1", guardianPhone: "03000000002", guardianEmail: "guardian@audit.example",
      guardianOccupation: "Teacher", motherName: "Audit Mother", motherCnic: "22222-2222222-2",
      motherPhone: "03000000003", motherOccupation: "Nurse", email: applicantEmail, phone: "03000000001",
      whatsapp: "03000000004", address: "123 Audit Road", city: "Audit City", province: "Audit Province",
      postalCode: "75000", emergencyName: "Audit Emergency", emergencyPhone: "03000000005",
      emergencyRelation: "Uncle", branchCode: "MAIN", academicYear: admissionYear, interest: "school",
      classApplied: auditClass.stream ? `${auditClass.name} (${auditClass.stream})` : auditClass.name,
      transportRequired: true, medicalNotes: "No known issues", howHeard: "Audit fixture",
      message: "Audit admission form", declaration: true,
    };
    const admissionResponse = await request("/api/site/admissions", {
      method: "POST", headers: { cookie: `school_applicant=${applicantToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(admissionInput),
    });
    assert.equal(admissionResponse.status, 201, `POST /api/site/admissions: ${(await admissionResponse.clone().json()).error ?? ""}`);
    const { applicationId } = await admissionResponse.json();
    assert.ok(applicationId, "Admission application ID missing.");
    fields(await stored("admissions", applicationId), { applicantId: String(applicantId), applicantName: "Audit Applicant", gender: "female",
      dateOfBirth: "2013-05-06T00:00:00.000Z", studentCnic: "00000-0000000-0", guardianName: "Audit Guardian",
      guardianCnic: "11111-1111111-1", guardianPhone: "03000000002", motherName: "Audit Mother",
      phone: "03000000001", address: "123 Audit Road", city: "Audit City", branchCode: "MAIN",
      academicYear: "2026", previousSchool: "Audit Previous School",
      previousClass: "5", transportRequired: true, medicalNotes: "No known issues", message: "Audit admission form",
      declaration: true, status: "new" });
    const admissionUpdate = await request(`/api/site/admissions/${applicationId}`, {
      method: "PUT", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify({ status: "contacted" }),
    });
    assert.equal(admissionUpdate.status, 200, `PUT /api/site/admissions/${applicationId}: ${(await admissionUpdate.clone().json()).error ?? ""}`);
    assert.equal((await connection.db.collection("admissions").findOne({ _id: new mongoose.Types.ObjectId(applicationId) })).status,
      "contacted", "Admission status edit did not persist.");
    const { student: existingApplicant } = await save("/api/students", {
      firstName: "Existing Applicant", classId, cnic: "0000000000000",
    });
    await save(`/api/site/admissions/${applicationId}`, { status: "offered" }, "PUT");
    const duplicateEnrollment = await request(`/api/site/admissions/${applicationId}/complete-enrollment`, {
      method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify({ classId }),
    });
    assert.equal(duplicateEnrollment.status, 409, "Matching identity needs reviewed enrollment.");
    const linkedResponse = await request(`/api/site/admissions/${applicationId}/complete-enrollment`, {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ classId, existingAdmissionNo: existingApplicant.admissionNo }),
    });
    const linked = await linkedResponse.json();
    assert.equal(linkedResponse.status, 200, linked.error ?? "Could not link the reviewed student.");
    assert.equal(linked.studentId, existingApplicant._id, "Enrollment must reuse the reviewed student record.");

    const termInput = { name: "Audit Term", academicYear: "2026", status: "active",
      startDate: "2026-12-01", endDate: "2026-12-31", remarks: "Audit term" };
    const termResponse = await request("/api/exams/terms", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(termInput),
    });
    assert.equal(termResponse.status, 201, `POST /api/exams/terms: ${(await termResponse.clone().json()).error ?? ""}`);
    const { term } = await termResponse.json();
    assert.ok(term?._id, "Exam term ID missing.");
    await responseJson("/api/exams/terms", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(termInput),
    }, 409, "duplicate term in the same academic year");
    fields(await stored("examterms", term._id), { ...termInput, startDate: "2026-12-01T00:00:00.000Z",
      endDate: "2026-12-31T00:00:00.000Z", institutionCode: "MAIN" });

    const datesheetInput = { termId: term._id, status: "published", schedules: [{ classId, rows: [{
      subjectId, examDate: "2026-12-15", startTime: "09:00", endTime: "10:00", totalMarks: 70,
      passingMarks: 28, room: "Audit Hall", instructions: "Audit paper", status: "published",
      components: [{ key: "written", label: "Written", maxMarks: 70 }],
    }] }] };
    const missingDate = structuredClone(datesheetInput);
    missingDate.schedules[0].rows[0].examDate = null;
    const invalidSchedule = await request("/api/exams/center/datesheets", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(missingDate),
    });
    assert.equal(invalidSchedule.status, 400, "Publishing a paper without its date must fail.");
    const datesheetResponse = await request("/api/exams/center/datesheets", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(datesheetInput),
    });
    assert.equal(datesheetResponse.status, 200, `POST /api/exams/center/datesheets: ${(await datesheetResponse.clone().json()).error ?? ""}`);
    const schedule = await connection.db.collection("examschedules").findOne({ termId: new mongoose.Types.ObjectId(term._id), classId: new mongoose.Types.ObjectId(classId) });
    assert.ok(schedule, "Date sheet missing from MongoDB.");
    fields(schedule.rows[0], { subjectId: new mongoose.Types.ObjectId(subjectId), examDate: new Date("2026-12-15T00:00:00.000Z"),
      startTime: "09:00", endTime: "10:00", totalMarks: 70, passingMarks: 28, room: "Audit Hall",
      instructions: "Audit paper", status: "published", components: [{ key: "written", label: "Written", maxMarks: 70 }] });

    const marksInput = { termId: term._id, classId, subjectId,
      entries: [{ studentId, marks: { written: 63 }, absent: false, remarks: "Audit mark" }] };
    const marksResponse = await request("/api/exams/center/marks", {
      method: "PUT", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(marksInput),
    });
    assert.equal(marksResponse.status, 200, `PUT /api/exams/center/marks: ${(await marksResponse.clone().json()).error ?? ""}`);
    const marksDoc = await connection.db.collection("exammarks").findOne({ scheduleId: schedule._id, subjectId: new mongoose.Types.ObjectId(subjectId), studentId: new mongoose.Types.ObjectId(studentId) });
    assert.ok(marksDoc, "Exam marks missing from MongoDB.");
    fields(marksDoc, { termId: new mongoose.Types.ObjectId(term._id), classId: new mongoose.Types.ObjectId(classId),
      marks: [{ key: "written", obtained: 63 }], total: 63, absent: false, remarks: "Audit mark" });
    const marksRead = await request(`/api/exams/center/marks?termId=${term._id}&classId=${classId}&subjectId=${subjectId}`, { headers: { cookie } });
    assert.equal(marksRead.status, 200);
    assert.equal((await marksRead.json()).students.find((entry) => entry._id === studentId)?.marks.written, 63,
      "Saved exam mark did not round-trip through the read API.");
    const termResult = await connection.db.collection("exams").findOne({
      sourceKey: `term:${term._id}:${classId}:${subjectId}`,
    });
    assert.ok(termResult, "The standalone register is missing the term result.");
    const deleteResult = await request(`/api/exams/${termResult._id}`, { method: "DELETE", headers: { cookie } });
    assert.equal(deleteResult.status, 404, "The standalone register must not delete an Exam Center result.");
    assert.ok(await stored("exams", termResult._id), "The term result was deleted.");

    const learningPaper = {
      ...datesheetInput.schedules[0].rows[0],
      totalMarks: 30, passingMarks: 12,
      components: [{ key: "quiz", label: "Quiz", maxMarks: 20 }, { key: "assignment", label: "Assignment", maxMarks: 10 }],
    };
    await responseJson("/api/exams/center/datesheets", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ ...datesheetInput, schedules: [{ classId: learningClassId, rows: [learningPaper] }] }),
    }, 200, "create official quiz component");
    await connection.db.collection("teachers").updateOne({ _id: new mongoose.Types.ObjectId(teacherId) }, {
      $addToSet: { classes: new mongoose.Types.ObjectId(learningClassId) },
    });
    const attempts = connection.db.collection("quizattempts");
    await attempts.updateOne({ _id: new mongoose.Types.ObjectId(submittedAttempt._id) }, {
      $set: { submittedAt: new Date("2026-12-04T09:00:00Z") },
    });
    await attempts.insertOne({
      quizId: new mongoose.Types.ObjectId(quiz._id), studentId: new mongoose.Types.ObjectId(learningStudentId),
      status: "submitted", answers: [0], score: 0, percent: 0, submittedAt: new Date("2027-01-03T09:00:00Z"),
    });
    const marksTarget = { termId: term._id, classId: learningClassId, subjectId };
    const quizPreviewUrl = `/api/exams/center/marks?${new URLSearchParams({ ...marksTarget, quizId: quiz._id, component: "quiz" })}`;
    const marksKey = { termId: new mongoose.Types.ObjectId(term._id), classId: new mongoose.Types.ObjectId(learningClassId) };
    assert.equal(await connection.db.collection("exammarks").countDocuments(marksKey), 0);
    await responseJson(quizPreviewUrl, { headers: { cookie: studentCookie } }, 403, "student cannot access official marks preview");
    const preview = await responseJson(quizPreviewUrl, { headers: { cookie: teacherCookie } }, 200, "teacher previews quiz component marks");
    assert.deepEqual(preview.entries.map(entry => [entry.studentId, entry.attemptId, entry.marks]), [[learningStudentId, submittedAttempt._id, 20]]);
    const assignmentPreviewUrl = sourceMax => `/api/exams/center/marks?${new URLSearchParams({
      ...marksTarget, assignmentId: homework._id, component: "assignment", sourceMax: String(sourceMax),
    })}`;
    async function previewAssignment(sourceMax) {
      return responseJson(assignmentPreviewUrl(sourceMax), { headers: { cookie: teacherCookie } }, 200, "preview graded assignment marks");
    }
    await responseJson(assignmentPreviewUrl(20), { headers: { cookie: parentCookie } }, 403, "parent cannot preview official assignment marks");
    const wrongAssignmentSubject = new URL(assignmentPreviewUrl(20), "http://localhost");
    wrongAssignmentSubject.searchParams.set("subjectId", new mongoose.Types.ObjectId().toString());
    await responseJson(wrongAssignmentSubject.pathname + wrongAssignmentSubject.search, { headers: { cookie } }, 400, "assignment must match the official subject");
    const homeworkSubmissions = connection.db.collection("homeworksubmissions");
    await homeworkSubmissions.updateOne({ _id: new mongoose.Types.ObjectId(submission._id) }, {
      $set: { "attempts.1.submittedAt": new Date("2026-12-04T09:00:00Z") },
    });
    assert.equal((await previewAssignment(20)).entries.length, 0, "A revision must be graded before its mark can transfer.");
    async function gradeRevisedAssignment(grade) {
      await responseJson(`/api/homework/submissions/${submission._id}`, {
        method: "PUT", headers: { cookie: teacherCookie, "Content-Type": "application/json" },
        body: JSON.stringify({ grade, feedback: "Reviewed revision." }),
      }, 200, "grade revised assignment");
    }
    await gradeRevisedAssignment("B");
    const letterPreview = await previewAssignment(20);
    assert.equal(letterPreview.entries.length, 0);
    assert.equal(letterPreview.unmapped, 1, "Letter grades require a numeric mark.");
    await gradeRevisedAssignment("15/20");
    const incorrectScale = await previewAssignment(10);
    assert.equal(incorrectScale.entries.length, 0);
    assert.equal(incorrectScale.unmapped, 1, "A mismatched source maximum must not rescale a stored grade.");
    const proposedAssignment = await previewAssignment(20);
    assert.deepEqual(proposedAssignment.entries.map(entry => [entry.studentId, entry.marks]), [[learningStudentId, 7.5]]);
    assert.equal(await connection.db.collection("exammarks").countDocuments(marksKey), 0, "The preview must not post official marks.");
    const reviewedMarks = { ...marksTarget, entries: [{ studentId: learningStudentId, marks: { quiz: 20, assignment: 7.5 } }] };
    for (let retry = 0; retry < 2; retry++) {
      await responseJson("/api/exams/center/marks", {
        method: "PUT", headers: { cookie: teacherCookie, "Content-Type": "application/json" },
        body: JSON.stringify(reviewedMarks),
      }, 200, "teacher saves reviewed quiz marks");
    }
    assert.equal(await connection.db.collection("exammarks").countDocuments(marksKey), 1);
    assert.equal((await connection.db.collection("exammarks").findOne(marksKey)).total, 27.5);
    assert.equal(await connection.db.collection("exams").countDocuments({ sourceKey: `term:${term._id}:${learningClassId}:${subjectId}` }), 1);
    const afterPosting = await responseJson(quizPreviewUrl, { headers: { cookie: teacherCookie } }, 200, "already entered quiz marks are left intact");
    assert.equal(afterPosting.entries.length, 0);
    assert.equal((await previewAssignment(20)).entries.length, 0);

    const payslipInput = { teacherId, month: "2026-12", basic: 35000, allowances: 1500, deductions: 200,
      earnings: [{ head: "Transport", amount: 1500 }], deductionItems: [{ head: "Tax", amount: 200 }],
      workingDays: 26, unpaidDays: 0, paymentMethod: "bank", exemptAllowance: 0, incomeTax: 0,
      status: "pending", notes: "Audit payslip", branchCode: "audit" };
    const payslipResponse = await request("/api/hr/payslips", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(payslipInput),
    });
    assert.equal(payslipResponse.status, 201, `POST /api/hr/payslips: ${(await payslipResponse.clone().json()).error ?? ""}`);
    const { payslip } = await payslipResponse.json();
    assert.ok(payslip?._id, "Payslip ID missing.");
    fields(await stored("payslips", payslip._id), { teacherId: new mongoose.Types.ObjectId(teacherId), employeeModel: "Teacher",
      month: "2026-12", basic: 35000, allowances: 1500, deductions: 200, net: 36300,
      earnings: payslipInput.earnings, deductionItems: payslipInput.deductionItems, workingDays: 26,
      unpaidDays: 0, paymentMethod: "bank", exemptAllowance: 0, incomeTax: 0,
      taxableIncome: 36500, status: "pending", notes: "Audit payslip", branchCode: "AUDIT" });
    const payslipsRead = await request("/api/hr", { headers: { cookie } });
    assert.equal(payslipsRead.status, 200, "HR read API failed after saving payslip.");

    await connection.db.collection("settings").updateOne({ _id: new mongoose.Types.ObjectId(settings._id) }, {
      $addToSet: { branches: { code: "EAST", name: "Audit East Campus" } },
    });
    const accountCode = "11010101";
    const openingAccount = await connection.db.collection("accounts").updateOne({ code: accountCode }, {
      $set: { openingBalance: 75, openingBalanceSide: "debit" },
    });
    assert.equal(openingAccount.matchedCount, 1, "The seeded cash account is required for opening balance checks.");
    const setOpening = (branchCode, amount, moveLegacy, expectedStatus = 200) => responseJson("/api/accounting", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "branch-opening", branchCode, accountCode, amount, moveLegacy, side: "debit",
        reason: "Isolated opening balance test",
      }),
    }, expectedStatus, "Set branch opening balance");
    async function checkOpening(branchCode, amount) {
      const query = new URLSearchParams({ view: "trial-balance" });
      if (branchCode) query.set("branch", branchCode);
      const report = await responseJson(`/api/accounting?${query}`, { headers: { cookie } }, 200, "Read branch trial balance");
      assert.equal(report.rows.find(row => row.code === accountCode)?.openingDebit ?? 0, amount, branchCode || "All campuses");
      assert.equal(report.openingDebit, report.openingCredit, "Opening trial balance must reconcile.");
    }
    await setOpening("MAIN", 25, false);
    await checkOpening("MAIN", 25);
    await checkOpening("EAST", 0);
    await checkOpening(null, 100);
    await setOpening("EAST", 0, true);
    await setOpening("EAST", 0, true, 409);
    await checkOpening("MAIN", 25);
    await checkOpening("EAST", 75);
    await checkOpening(null, 100);

    const fixedBillInput = {
      name: "Audit Rent",
      billKind: "fixed",
      branchCode: "MAIN",
      dueDay: 5,
      amount: 125000,
      expenseAccountCode: "53010101",
    };
    const fixedBill = await responseJson("/api/accounting/fixed-bills", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(fixedBillInput),
    }, 201, "Create recurring fixed bill");
    const fixedBillId = fixedBill.bill._id;
    assert.ok(fixedBillId, "Recurring fixed-bill ID missing.");
    fields(await stored("fixedbilldrafts", fixedBillId), {
      name: "Audit Rent", billKind: "fixed", branchCode: "MAIN", dueDay: 5,
      amount: 125000, expenseAccountCode: "53010101", status: "draft",
    });
    await responseJson(`/api/accounting/fixed-bills/${fixedBillId}`, {
      method: "PUT", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve" }),
    }, 200, "Approve recurring fixed bill");
    const generated = await responseJson(`/api/accounting/fixed-bills/${fixedBillId}`, {
      method: "PUT", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "generate", month: "2026-12" }),
    }, 201, "Generate fixed-bill draft");
    assert.equal(generated.repeated, false);
    assert.equal(generated.voucher.status, "draft");
    assert.equal(generated.voucher.grandTotal, 125000);
    const repeated = await responseJson(`/api/accounting/fixed-bills/${fixedBillId}`, {
      method: "PUT", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "generate", month: "2026-12" }),
    }, 201, "Repeat fixed-bill generation");
    assert.equal(repeated.repeated, true);
    assert.equal(repeated.voucher._id, generated.voucher._id);

    const variableBillInput = { ...fixedBillInput, name: "Audit Electricity", billKind: "variable", amount: 0 };
    const variableBill = await responseJson("/api/accounting/fixed-bills", {
      method: "POST", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify(variableBillInput),
    }, 201, "Create variable utility bill");
    await responseJson(`/api/accounting/fixed-bills/${variableBill.bill._id}`, {
      method: "PUT", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve" }),
    }, 400, "Reject variable bill without amount");
    await responseJson(`/api/accounting/fixed-bills/${variableBill.bill._id}`, {
      method: "PUT", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ ...variableBillInput, amount: 9500 }),
    }, 200, "Enter variable utility amount");
    await responseJson(`/api/accounting/fixed-bills/${variableBill.bill._id}`, {
      method: "PUT", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve" }),
    }, 200, "Approve variable utility bill");
    await responseJson(`/api/accounting/fixed-bills/${variableBill.bill._id}`, {
      method: "PUT", headers: { cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "generate", month: "2026-12", variableAmount: 9500 }),
    }, 201, "Generate variable bill with entered amount");

    await connection.db.collection("classes").updateOne({ _id: new mongoose.Types.ObjectId(learningClassId) }, {
      $set: { branchCode: "EAST" },
    });
    for (const type of ["students", "classes"]) {
      const report = async (branch) => responseJson(`/api/reports?type=${type}&branch=${branch}`, { headers: { cookie } }, 200, "class campus report");
      const east = await report("EAST");
      const main = await report("MAIN");
      const all = await report("");
      assert.equal(east.school.campus, "Audit East Campus");
      assert.deepEqual(east.rows.map(row => row._id), [learningClassId]);
      assert.ok(main.rows.some(row => row._id === classId));
      assert.ok(!main.rows.some(row => row._id === learningClassId));
      assert.ok(all.rows.some(row => row._id === learningClassId));
      assert.equal(east.rows[0][type === "students" ? "count" : "enrolled"], 3);
    }

    console.log("PASS MongoDB field and readback checks for timetable, interactive lessons, distance courses/lectures, subjects, classes, teachers, staff, students, attendance, notices, fees, inventory, settings, exam terms, date sheets, marks and payroll.");
  } finally {
    if (appRoot) for (const url of uploadedFiles) {
      const parts = new URL(url, "http://localhost").pathname.split("/").filter(Boolean).slice(3);
      if (parts.length && ["materials", "lectures", "submissions"].includes(parts[0])) {
        await unlink(path.join(appRoot, "storage", "uploads", ...parts)).catch(() => undefined);
      }
    }
    await connection.close();
  }
}
