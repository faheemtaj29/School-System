# Distance Learning course progress and credentials

Implement this in the existing Distance Learning module for both school students and external learners enrolled in a course. Start by reading [RELEASE-HANDOFF.md](RELEASE-HANDOFF.md), [learning models](src/backend/models/ELearning.ts), and the [learning service](src/backend/services/elearning.service.ts). Reuse the existing course outline, enrollment, lecture completion, materials, quizzes, Homework and diploma issuance.

## Required workflow

1. **Admin owns course setup and publication.** From the Admin panel, create the course, set enrollment access for school or external learners, and arrange chapters → topics → videos, PDFs, notes, quizzes, assignments and projects. Give chapters and topics stable IDs so reordering or renaming preserves progress. Admin configures required items, pass and completion rules, credential type and issuance permissions, and previews and publishes the course. An assigned teacher can grade or give feedback through existing permissions.
2. **Learner opens My Course.** Show the contents, next required item, and **Not started**, **In progress**, **Completed** or **Awaiting grading** as appropriate. Open video, notes and activities from their topic. Provide **Continue learning** and restore the last visited topic and video position where the player supports it.
3. **Save and calculate progress on the server.** Scope progress to the learner's enrollment. Report completed required items over total required items for each topic, chapter and course, with both a percentage and counts. Starting a video or opening a file does not by itself mark it complete. Use the configured video completion rule, an explicit learner action for reading, the required quiz threshold, and the configured submission or grading rule for assignments. Optional items do not block completion. Retrying a completion action must leave the count unchanged.
4. **Show progress to authorized staff.** Provide a roster with each learner's completed chapters, remaining required items and last activity. Show chapter progress bars with text counts on learner and staff screens. Use one calculation so the views agree.
5. **Connect certificate and diploma eligibility.** Show what remains before a learner is eligible. When all required conditions pass, let the authorized issuer use the existing credential flow. Enforce eligibility on the server and prevent duplicate issuance for the same enrollment and credential type. Preserve existing awards and progress. Define how a revised course outline affects learners already enrolled. Courses without a credential must still support progress.

## Acceptance checks

- Test a course with two chapters, several topics, video, notes, a required quiz or project and one optional activity. Enroll a school student and an external learner using the existing access flows.
- Stop video playback partway through, reload and verify resume where supported. Confirm incomplete items and an awaiting-grade project do not count as complete under the chosen course rules.
- Complete required items, repeat a completion request, and reopen the course on a second device. Learner and staff counts must match the saved records.
- Verify an unmet requirement blocks issuance. Fulfil the requirement, issue a certificate or diploma, retry, and confirm only one credential exists.
- Reorder a chapter without losing progress. Verify learners cannot view or change another enrollment's progress or download its private files.
- Verify that an enrolled student can view their saved progress, play a lecture, mark permitted reading complete, take quizzes and submit assignments. Direct requests to change course setup, grades, progress totals or credential eligibility must be rejected for learners.
- Capture Admin setup, learner contents and both progress states before and after course completion on desktop and narrow screens. Record the test results in the handoff.
