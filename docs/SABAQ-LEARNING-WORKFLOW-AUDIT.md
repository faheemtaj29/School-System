# Sabaq — Khan Academy and Virtual University Workflow Gap Audit

**Date:** 5 December 2026 (Pakistan time)  
**Baseline:** Sabaq v0.3.9 production and explicitly identified local candidates.  
**Fixed release scope:** [Integrated Sabaq Learning Scope](SABAQ-LEARNING-SCOPE.md).

## Evidence boundaries

This is a functional reverse map. It uses public course pages, official role walkthroughs and VU's academic handbook, then traces the comparable Sabaq screens, API calls and saved records. Private instructor dashboards were not accessed. Internal vendor schemas, algorithms and unpublished policies are unknown. The data and acceptance rules below are a design for Sabaq.

## 1. What each platform actually does

### Khan Academy: turn assigned work into a practice loop

1. Teacher chooses a class, opens content by course/unit or selects a Unit Mission, sets the assignment details and due date, and previews the learner queue.
2. Learner opens assigned work through a daily, weekly or unit view. A single activity contributes across relevant views. Start/Continue opens the next assignment while the unit view shows skill progress.
3. The public Grade 6 maths course shows the content structure: unit → skill/topic → explanation/practice → quiz → unit assessment. Its ratio unit is a usable benchmark for how to split a chapter into skills.
4. Teachers see assignment completion, answers by question and skill progress. The useful outcome is identifying the next support a student needs.

Evidence: [Public Grade 6 Maths](https://www.khanacademy.org/math/cc-sixth-grade-math), [Assignment creation](https://support.khanacademy.org/hc/en-us/articles/38554589793293-How-do-I-make-assignments-for-my-students-in-Khan-Academy-Reimagined), [Student preview](https://support.khanacademy.org/hc/en-us/articles/38505982479117-How-can-I-preview-my-students-experience-in-Khan-Academy-Reimagined), [Learner queue](https://support.khanacademy.org/hc/en-us/articles/46938861004685-Where-can-I-find-my-assignments-in-Khan-Academy-Reimagined), [Teacher reports](https://support.khanacademy.org/hc/en-us/articles/38554738905997-What-teacher-reports-are-available-on-Khan-Academy-Reimagined). Reimagined is the documented comparison variant; the classic experience differs.

### Virtual University: connect course delivery with institutional assessment

1. Student sees enrolled courses and the course schedule. Public Open Courseware shows course and lecture organisation. The handbook describes the authenticated learner workflow.
2. Student plays lectures, reads or downloads handouts, asks course questions, takes quizzes and submits assignments inside the course.
3. Teachers grade submissions and graded discussions during the term. Continuous assessment and official exams feed the course gradebook under assessment rules.
4. Students can see the gradebook, course communications and account information from the same LMS.

Evidence: [VU public CS101 course](https://ocw.vu.edu.pk/CourseDetails.aspx?cat=Computer+Science%2FInformation+Technology+&course=CS101), [VU student LMS handbook](https://handbook.vu.edu.pk/HandBook_Pages/GettingStarted.htm), [VU academic assessment rules](https://handbook.vu.edu.pk/HandBook_Pages/Academic%20Rules%20and%20Regulations.htm). University-specific semester policies and proctoring are outside Sabaq's school workflow.

## 2. Sabaq workflow gaps and required behavior

P0 blocks a coherent student-to-results journey. P1 completes the release's reporting and teacher experience. Both are work groups inside the agreed integrated release.

| Stage | Evidence in Sabaq | Gap | Requirement and proof |
| --- | --- | --- | --- |
| **P0. Define who learns what** | Syllabus is class/subject-based; Distance Learning catalogue and enrolments are course-based; interactive lesson drafts use the class syllabus locally. | A teacher and student encounter two routes to content; acknowledgement of a chapter plan cannot prove a published lesson exists. | A stable class/subject/term/chapter reference identifies the activity across the school plan and course view. One original record is displayed in both. A different class cannot fetch it. |
| **P0. Plan, preview and assign** | Interactive Lesson editor previews an activity; Distance Learning can publish lectures, materials and quizzes; Homework has a class and course link. | No verified combined student-view preview showing all items and deadline order before the teacher assigns a chapter. Publishing content and assigning a deadline are distinct actions. | Teacher opens a chapter, views its assembled learner experience without recording an attempt, selects the assigned section and deadline, then publishes. Student sees one copy and the correct due date. |
| **P0. Start and resume** | Continue Learning opens the enrolled course lesson list; students can resume a timed quiz. | Resume currently has different meanings in different modules. There is no verified server-built queue merging overdue, today, upcoming and current activity through a single activity identity. | My Learning groups the same assigned activity by context using one record. Resume opens the last actionable activity. Completion updates each view automatically. |
| **P0. Read, watch, practise** | Private video/PDF access was tested. Student interactive progress is stored against a resource ID; completion and quiz answers use existing guarded routes. | Lectures, notes and interactive lessons are still in separate paths. A full chapter has no single read/watch/practice flow for every active class. | A mobile-friendly chapter reader includes explanation, video, notes, activity and quiz with actionable errors. Draft/private files remain inaccessible by direct URL. Only complete, reviewed chapters count in coverage. |
| **P0. Learn from mistakes** | Mastery service calculates from course QuizAttempt records. Interactive lesson progress stores correctness against the lesson revision, not common topic evidence or full history. | A quiz-level score cannot identify which individual skill to practise across different activity types. | Map bank questions and graded activities to syllabus skills. Keep attempts tied to the resource revision, show feedback at the approved time, and point a missed skill to the next approved exercise. A practice result cannot appear in official marks automatically. |
| **P0. Submit, review, post marks** | Course homework stores submission attempts and feedback. Online-paper review can already post an Exam record with a stable source key. Distance Learning quiz attempts persist separately. | No equivalent verified route from a reviewed online course activity into a specific official mark component using the existing Exam Center rules. | Teacher reviews evidence and proposed marks; authorized staff approves class, subject, term and component mapping. Progress shows assessed/approved/posted separately. Repeated posting updates the same mapped result once, and the earlier audit remains available. |
| **P1. Class questions and calendar** | Live lectures and notices exist; course tasks and files are separated across screens. | Course-specific moderated questions, lesson schedule and missed-session follow-up are not one verified flow. | Student can ask under a chapter; teacher moderates and replies. The class sees the right thread, due dates and replay. Class attendance follows existing school rules. |
| **P1. Reports that lead to action** | Quiz results and course heat map, interactive question incorrect counts, parent weekly summary; Accounting and Fees branch changes are local. | Teacher sees partial views, and a parent/campus lead cannot reconcile all outcomes from one scoped report. | Teacher can filter class, topic and date, drill into an attempt, then assign practice. Parent sees only linked children. Campus prints, CSV and UI totals use the same scope. |
| **P1. Teacher AI draft** | Existing school assistant and syllabus tools are present. | AIMS requires a teacher approval flow for generated learning content connected to the same syllabus operation. The local chapter generator uses existing syllabus and question bank; it is not AI-generated. | With the option off, all core workflows pass. With it on, draft suggestions reference approved sources, stay hidden from students, and log edit/approval. |

### Traceable Sabaq anchors

- Student and teacher learning workspace: [Distance Learning](src/app/(app)/distance-learning/page.tsx), [Catalogue and Continue Learning](src/components/elearning/Catalogue.tsx).
- Student resource progress and permissions: [Learning progress API](src/app/api/portal/learning/progress/route.ts).
- Course enrolment, lectures and timed quiz attempts: [E-learning service](src/backend/services/elearning.service.ts).
- Homework attempts and review: [Homework service](src/backend/services/homework.service.ts).
- Current mastery and weekly reporting: [Mastery service](src/backend/services/mastery.service.ts).
- Existing reviewed online-paper result posting: [Academic artifact API](src/app/api/academics/artifacts/route.ts).
- Local candidate: [Syllabus chapter drafts](src/app/api/learning/topics/route.ts) and [Class Packs](src/components/learning/SyllabusPacks.tsx).

## 3. One vertical slice to reveal the real gaps

Use one school-approved chapter, for example Class 6 Maths if that class and subject are active. Create original content aligned to the school's syllabus: explanation, worked example, notes or video, two distinct measured skills, practice, one graded assignment and review.

| Step | Role | Evidence to capture |
| --- | --- | --- |
| Select class, subject, term and teacher | Admin | Exact scope appears the same everywhere. No parallel class or course copy. |
| Preview, publish, assign with due date | Teacher | Preview matches the actual student, creates no activity history, and an unassigned class receives nothing. |
| Watch/read, practise and submit | Student | One queue, resume after login, document access, stored attempts and revision. Deliberately miss one skill to verify feedback and recommendation. |
| Review work and approve official mapping | Teacher/Admin | Practice remains separate. Approved mark posts once with its source and remains visible after retry. |
| See the result and next step | Student/Parent | Linked child only; parent report agrees with the learner and approved result. |
| Compare two campuses | Admin | Only the intended campus appears; UI, export and underlying totals agree. |

Use the same acceptance fixture for new modules. Check actual active class and subject counts separately; public platform examples and seeded templates cannot establish production content coverage. This audit refines the agreed scope. It does not add another release or require a second lesson, quiz, attendance or results module.
