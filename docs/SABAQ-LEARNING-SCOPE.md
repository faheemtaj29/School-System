# Sabaq School and Learning System — Integrated Scope

**Original planning baseline:** v0.3.9, confirmed live on 5 December 2026. Class chapter packs and branch-opening changes were local candidates at that point.
**Current deployed baseline:** v0.4.0, published on 5 December 2026 and shown as installed in Settings on the 3002 server. The acceptance work below remains open; publication did not establish full-scope acceptance.
**Planning input:** Sabaq AI Learning Plan (AIMS), 5 December 2026, and the owner's request for one integrated scope and release.

## Aim

Run school teaching, home study and assessment as one workflow. Students see what to study, what is due and what to improve. Teachers plan, publish, assess and submit approved marks. Parents see each linked child's progress. Campus leads see outcomes for their own branch. Sabaq uses its existing classes, subjects, terms, students, attendance, exams, accounts and permissions across this workflow.

## Module-by-module benchmark

[Detailed workflow reverse map and acceptance fixtures](SABAQ-LEARNING-WORKFLOW-AUDIT.md)

This compares documented workflows and Sabaq source/test evidence. It does not estimate commercial platform internals or count live school content.

| Module | Khan Academy | Virtual University | Sabaq today and the gap to close |
| --- | --- | --- | --- |
| Setup and catalogue | Teacher classes, assignments and standards-aligned content search. | Semester course pages and learning schedule. | Searchable catalogue and enrolment exist. Add class, subject, level, language and term filters, and make required school classes distinct from optional courses. |
| Student dashboard | Assigned learning and skill/unit practice. | Course to-do list, schedule, announcements and gradebook. | Continue Learning exists. Make one My Learning view for next lesson, due work, notices, scores and suggested practice. |
| Lectures and resources | Explanations, videos and practice resources. | Recorded lectures and handouts in course pages. | Video and PDF read/download passed an isolated journey. Combine lectures, notes and practice in one chapter reader. Verify mobile playback, resume, missing files and device permissions on recorder. |
| Interactive chapter packs | Standards-aligned units and exercises. | Structured lessons and handouts per course. | v0.3.9 bundles eight English packs and 40 lessons. A local candidate makes chapter drafts from a class syllabus and question bank. Ship reviewed content for each active class, coverage counts, language variants and safe repeat installs. |
| Practice and mastery | Skill levels, mastery practice and recommendations; Reimagined uses Unit Missions. | Quizzes and continuous assessment. | Sabaq has timed quizzes, attempts, quiz-level mastery and a heat map. Map items to explicit skills/topics, explain mistakes and suggest related approved practice. |
| Assignments | Teachers assign work and see completion and scores. | Students submit work online and receive grades. | Submissions, grading, resubmission and linked-parent feedback passed. Add a clear chapter/deadline view and teacher queue for missing or ungraded work. |
| Discussion, live teaching and notices | Use teacher assignments and lesson experience as the benchmark here. | Course announcements, moderated discussions and graded discussions. | Live lectures and notices exist. Add chapter Q&A with teacher moderation and a calendar entry plus a missed-class recording link. Attendance follows the existing school rules. |
| Official results | Assignment scores and mastery reports. | Continuous assessment, exams and gradebook. | Existing Exam Center owns official marks. Online-paper review already posts to results; Distance Learning quizzes lack an equivalent verified mapping. Add approved posting to the existing class, subject, term and mark component. Practice scores stay outside official results by default. |
| Teacher, parent and campus reports | Teacher activity, skill and assignment reports. | Course results and student gradebook. | Sabaq has course and quiz data, parent weekly summary and a grade/results module. Bring through class and topic reports, a parent summary per linked child and campus filters that carry through export. |
| Teacher AI | Khanmigo access and reporting depend on the plan/partnership. | Benchmark the institutional approval and delivery workflow. | Sabaq school assistant exists. Add teacher-only, syllabus-grounded lesson/quiz drafts, review and approval. Default off; core learning works with AI disabled. |
| School operations | A learning benchmark. | VULMS also exposes selected student services and account book. | Sabaq owns attendance, fees, HR, accounting and inventory. Reuse those modules and fix branch/report links that fail the acceptance checks. |

Official sources:

- [Khan Academy: Course and Unit Mastery](https://support.khanacademy.org/hc/en-us/articles/115002552631-What-are-Course-and-Unit-Mastery)
- [Khan Academy: Teacher experience and Unit Missions](https://support.khanacademy.org/hc/en-us/articles/46056253778061-What-s-changing-for-teachers-in-the-reimagined-Khan-Academy-experience)
- [Khan Academy: Teacher reports](https://support.khanacademy.org/hc/en-us/articles/360031052391-How-do-I-use-reports-to-view-my-student-s-Mastery-and-Assignment-scores)
- [Khan Academy Districts](https://support.khanacademy.org/hc/en-us/articles/360030592112-What-is-Khan-Academy-Districts)
- [VU: Getting Started in VULMS](https://handbook.vu.edu.pk/HandBook_Pages/GettingStarted.htm)
- [VU: Academic Rules and Regulations](https://handbook.vu.edu.pk/HandBook_Pages/Academic%20Rules%20and%20Regulations.htm)
- [VU: How VU Works](https://www.vu.edu.pk/pages/HowVuWorks)

## One combined release: expanded commitments

The release covers a school term from setup through teaching, study, grading, parent follow-up and campus reconciliation. Teams can develop and verify sections in parallel, but the rollout remains one signed release.

| Workstream | Required deliverable |
| --- | --- |
| **1. Academic setup and term planning** | Use the existing branch, session, class, section, subject and teacher assignments to set up learning. Map units to weeks and show coverage planned, ready, published and taught. Class transfers and new terms retain historical enrolment, attendance, progress and results. Admin sees missing subjects, assignments and content on one setup checklist. |
| **2. Teacher workbench** | One daily view for timetable, class agenda, draft chapters, submissions waiting for review and students needing follow-up. From a chapter, attach notes, video or practice, preview the actual student view, schedule publication, assign to a section or selected students and set a deadline. Keep changes and prior versions traceable. Reuse the existing homework, timetable and attendance workflows. |
| **3. Course and chapter content** | Inventory actual active classes and subjects, mark compulsory/core subjects with the school curriculum owner, and name a reviewer for each pack. Provide one complete reviewed unit for every active class and its agreed core subjects, plus one complete term of content for a representative course selected from that inventory. A complete unit includes objectives, an explanation, worked examples, notes, video or a short demonstration where useful, interactive practice, an assessment and an answer key. Show missing chapters explicitly. Build original content from approved syllabus outlines; translate and review real text for Urdu/bilingual packs. Reinstallation preserves teacher edits and creates no duplicate lessons. |
| **4. Student My Learning and classroom continuity** | One queue for today's lessons, overdue work, upcoming deadlines, saved progress and recommended practice. One chapter reader for video, PDF notes and activities. Show next actionable work on return, low-bandwidth video/notes options, live class schedule and missed-session recording. Keep homework and quiz data on the server when connection interruptions can be recovered; an unsent action must show retry status. Joining a class or playing a video does not mark attendance automatically. |
| **5. Assessments and skill evidence** | Support practice, marked assignments, timed quizzes, chapter and term assessments using existing question and attempt records. Tag items to syllabus skills, give approved explanations, show evidence for skill status and recommend the next targeted practice. Preserve past attempts and scores if questions are edited. Reuse Homework for practical and coding task submissions; provide at least one supervised practical starter unit with approved example files and a marking guide. |
| **6. Gradebook, exam centre and progression** | Collect teacher-reviewed quiz/assignment marks in a gradebook. Use explicit class, subject, term and mark-component mapping before posting official marks. Repost idempotently, log correction reason, and retain the published result history. Link date sheets, result cards and class/selected-student promotion through the current Exam Center and Classes workflows. Practice scores remain separate unless explicitly mapped. |
| **7. Parent and student support** | Parent sees separate cards for each linked child with attendance, upcoming work, feedback, strengths, published results and notices. Add teacher-moderated chapter Q&A and an overdue/weak-topic follow-up queue. Let teachers preview the message and recipient list. Verify existing date-sheet, result card and challan PDF flows across download, email and configured WhatsApp. Individual records must reach only the authorized recipient. |
| **8. Campus reports and office links** | Carry one consistent branch/date filter through students, class strength, attendance, exams, staff, fees, accounting and inventory reports, including export and print. Finance must reconcile branch opening balances, posted vouchers and consolidation. Keep shared historical openings unallocated unless intentionally moved. Verify family dues/advance and Cash/Bank fee receipt links, and payroll draft/history. Recurring **fixed bills** are implemented in v0.4.0 as editable drafts in the existing Accounting workflow, with due dates, approval, generation history and retry protection; complete their branch/role acceptance. For variable utilities, the draft leaves the amount for staff to enter. Generation does not record a payment. |
| **9. Content tools, responsible AI and interface** | Add optional syllabus-grounded teacher AI drafts, disabled by default, with draft review, provenance and approval history. The core works with AI off. Reuse shared UI controls and theme tokens across the touched screens; support keyboard navigation, narrow screens and reduced motion. Add clear loading, empty, offline/error and permission states, and show export/print scope. |
| **10. Data, permissions and updates** | One class/subject/term/chapter identity across Course/Lecture, VisualLesson, Quiz, Question, Homework and LearningProgress through adapters. Preserve historical IDs. Recheck AIMS findings about duplicate models, custom roles and old upload paths. Enforce class, campus, enrollment and linked-child scope on direct API/file requests. Verify signed upgrade, backup/rollback and interrupted download recovery from the existing Windows release. |

**Content boundary:** The active class/core-subject matrix and representative full-term course determine the required pack count. This release does not claim full textbook coverage for every subject, every grade and every board. School-approved grading weights, syllabus language and institutional deadlines come from the agreed academic setup, with gaps shown explicitly.

## Remaining work for the combined release

**Resume here.** v0.4.0 is published and installed, but this integrated scope is not complete. A read-only check of the authenticated 2026–27 Main Campus session found 54 class options with assigned subject choices, plus 181 saved syllabuses across 38 populated classes and 40 subjects. Two syllabus class refs are missing. The 1,036 units are all `pending`; one syllabus is explicitly published, 180 omit the published field, and no approval/reviewer data is present. This caused `GET /api/academics?kind=coverage` to return HTTP 500 when the service dereferenced a missing class. A backend fix now returns "Unknown class" and preserves those rows; focused and isolated endpoint tests pass, but v0.4.0 remains installed and still has the issue. The system-derived matrix is not curriculum-owner approval, and the eight starter packs/40 lessons in source are not evidence of approved school coverage. Get core-subject, reviewer and approval confirmation from the curriculum owner, then verify one complete chapter before expanding coverage. Preserve the user's explicit no-UI-change constraint. Do not select or publish the next version until feature acceptance is complete.

| Area | Open work |
| --- | --- |
| Curriculum | Confirm the active classes and core subjects, approve the syllabus outlines and reviewers, publish the first reviewed units and the representative full-term course. |
| Teaching and study | Complete term planning, the teacher workbench, chapter reader, course continuity, skill-based practice and optional teacher-reviewed AI drafts. |
| Assessment and support | Complete remaining gradebook and history scenarios, parent support and chapter Q&A, and confirm PDF delivery on the configured channels. |
| Campus and office | Complete outstanding branch/date report acceptance and reconcile the office workflows. Recurring bill drafts shipped in v0.4.0; finish their branch/role acceptance. |
| Release verification | Finish integrated role, permission, accessibility and AI-off checks, then verify the signed Windows upgrade and rollback, installer, source ZIP, GitHub and D: copies. |

**Outside this release:** Full adaptive student AI tutor, automatic MP4 generation, executing arbitrary learner code on the school server, gamification, and university degree or proctoring administration. New ideas go into the backlog unless needed to pass an existing workstream.

## Enhancement rule for every module

Use Khan Academy and Virtual University as workflow evidence. Judge each item against Sabaq's school requirements, existing behavior and acceptance checks. This rule applies to the already-built ERP features as well as the learning candidate.

| Decision | Evidence to record | Action |
| --- | --- | --- |
| Preserve a verified flow | The expected role can complete it, saved data is correct, and normal, failure and retry cases pass. | Keep the current module and record the verification. Reuse it where another screen needs the same action. |
| Improve a real gap | A task is incomplete, confusing, disconnected, unreliable, or missing a validation/reporting step. | Fix the identified step in the owning module. Verify its callers, historical records and edge cases. |
| Extend beyond the benchmark | Sabaq's school case includes an additional actor, record, campus boundary, recovery requirement or financial/academic integration. | Define and implement the complete Sabaq workflow. Make its outcome measurable in the acceptance matrix. |

Examples applied to the agreed scope:

- **Fees and family advance:** Preserve the tested Cash/Bank → Family Payment → combined receipt → child challan and ledger workflow. Audit allocation after a correction, sibling registration, mixed branches and partial advances where the school uses them. Only gaps demonstrated by the scenario need a source change.
- **Learning resources:** Preserve the tested video playback, private PDF download and assignment submission. Extend the same features into one chapter reader, one student queue and linked parent follow-up. A visible tab or a saved draft without usable content is incomplete.
- **Assessment:** Preserve timed attempts, grading and the existing Exam Center. Build the approved mapping from study activities to official marks, with repeat protection, correction history and historical term visibility.
- **Reporting:** Preserve branch-aware reports that reconcile. Extend coverage to each agreed central report, with identical filters through on-screen totals, export, print and role access.
- **School-specific features:** Evaluate parent access, bilingual content, weak-internet recovery, family fees, attendance, campus controls and term rollover on their own merits even when a benchmark has a different remit or no comparable feature.

For each module the audit records current state, benchmark evidence when relevant, Sabaq's target behavior, the decision, a test scenario and result. Acceptance stays tied to one integrated release.

## Acceptance before publication

| Gate | Evidence required |
| --- | --- |
| Live coverage and content quality | Owner-verified active class/core-subject matrix. Every agreed class/subject has its first reviewed unit and the nominated full-term course is complete. Track coverage by chapters actually published, not placeholders. |
| Full role journey | Synthetic Admin → Teacher → Student → Parent → Campus Lead/Keeper of records walkthrough. Capture desktop and narrow-width screens for each relevant role. Prove assigned chapter preview matches student view and creates no learner attempt. |
| Resources and recovery | Play video, download notes, complete practice, interrupt and resume a quiz, retry a homework upload and recover from a failed resource. An expired session shows sign-in and no private data. |
| Assessments and history | Correct a published question and verify old attempts and marks. Grade and resubmit homework, approve and post once, repeat and correct the posting, and verify the student's historical result after class transfer or term rollover. |
| Support and delivery | Parent dashboard shows the right linked child, teacher Q&A moderation works, and PDF delivery is checked with synthetic recipients and configured channels. |
| Branches and office | Two campuses, separate and combined opening balances, collections, staff, attendance, results and inventory; compare screen, print and CSV. Verify fixed-bill drafts repeat safely and variable bills require a real amount before approval. Check Family Payment receipt links and that draft payroll/bills do not make a payment. |
| Security, design and AI | Check cross-class, cross-branch and sibling-denial paths at the API; private files stay scoped. Validate light/dark theme, keyboard and reduced motion. With AI off, normal operations pass; with AI on, no draft becomes visible before approval. |
| Release | Production build, tests, isolated upgrade and rollback/data preservation, signed ZIP and matching installer/source hashes, verified GitHub and D: artifacts. Record clean Windows service install status explicitly if it could not be exercised. |

## Work order and current status

Build in this order inside one candidate: academic inventory and identity → teacher workbench and representative chapter → student and parent journey → gradebook and official marks → campus/office reconciliation → optional AI and integrated verification. Publish once, after acceptance, with one release note and a rollback path.

- Verified before v0.3.9 publication: isolated course enrolment, lecture/video, PDF, mock test, homework grading, linked-parent visibility and denied unauthorized files. This establishes a working baseline for reuse.
- Local candidates: class-wise syllabus drafts; Fee Collections and Defaulters branch controls; branch opening balances in Chart of Accounts and reports. No claim that they are live yet.
- Local standalone build and isolated MongoDB smoke passed on 5 December 2026. Coverage included 30 module reads, the existing four-role learning journey, current-year chapter draft creation and retry, rejection of stale or historical selections, and two-campus opening balances that reconcile with the consolidated trial balance. Chromium confirmed that Admin search and expanded navigation respect reduced motion. The active school content matrix and the remaining workstreams above still determine release readiness.
- The local Homework candidate adds a teacher grading queue, a student due-and-overdue filter and an editable individual rainfall project brief with sample data and a marking guide. Standalone, isolated MongoDB and Chromium checks passed for the filters, brief, role-scoped grading counts and resubmission history. My Learning now links the selected learner's first six unsubmitted items with deadlines directly to Homework. Checks covered student and linked-parent access, removal from the due list after submission, and denied access to an unrelated child or course. The wider chapter reader and approval of curriculum-specific practical projects remain in scope.
- The local exam candidate removes the second term-entry form and shares the working term across Exam Center steps. It also adds quiz-mark preview and review through the existing Marks Entry save. Browser and isolated MongoDB checks verified term navigation, rejection of repeat term creation, read-only preview, one official row after repeated saves, and the migration's full archive of older duplicate result copies. The wider gradebook remains in scope.
- The shared preview now supports numeric assignment and project grades with an explicit source maximum. Standalone and isolated MongoDB checks verified proportionate conversion, skipped letter and mismatched grades, permission boundaries, and one official record after repeated saves. Chromium verified preview, apply and save of quiz and assignment marks through the teacher's Marks Entry screen.
- Reports & Print now filters Students by Class and Class Strength by the class campus. The standalone smoke verified Main, East and all-campus API results using isolated data. Chromium verified matching East campus rows on both screens and in CSV and both print actions. Class Strength uses its dedicated table so class names and enrolled counts appear in the outputs.
- Actual production content completeness has not been measured. The AIMS note's six mostly empty preview courses applied to that preview. Replace the old percentage estimate with class coverage and passing acceptance evidence.
