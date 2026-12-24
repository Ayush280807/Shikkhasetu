# A syllabus for each batch

Two students of the same course can have different syllabi, because the university changed it between their years. ShikkhaSetu therefore never asks "which syllabus is the newest?" but "which syllabus applied when this student's batch started?"

**State:** implemented and tested. Four universities have syllabi so far. See the [coverage](WEST_BENGAL_ACADEMIC_COVERAGE.md).

## The parts of a syllabus

| Table                    | Holds                                                                                                                                                           |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `programmes`             | A course of one university, such as B.Tech in Computer Science and Engineering                                                                                  |
| `syllabus_versions`      | One syllabus of a course: its name, **first and last admission year**, regulation, official source, date of the check, state of the review, examination pattern |
| `subjects`               | The papers of one syllabus, with semester, code and credits                                                                                                     |
| `units`, `topics`        | The contents of a paper                                                                                                                                         |
| `curriculum_transitions` | Official rules for batches whose syllabus changes while they study                                                                                              |
| `student_enrolments`     | University, college, course, admission year, late entry, semester and **the syllabus that was chosen for this student**                                         |

The same paper in two syllabi is two records. So a change in the new syllabus can never change what an older batch learns.

## How the syllabus of a student is chosen

The student gives the admission year and says whether they joined directly in the second year. From this follows the **batch year**: a student who entered the second year in 2026 studies with the batch of 2025.

The function `private.version_for` then takes the syllabus of that course which

1. had already started when the batch did, and had not ended before it,
2. belongs to the student's own autonomous college, or else to the university,
3. is in use. An imported syllabus that nobody has reviewed comes last, and an archived one is never used.

If several remain, the one that started last wins. A syllabus **for later batches is never chosen**, however new it is. If none fits, the student is told so. No other syllabus is offered as a substitute.

Example: B.Tech in Computer Science and Engineering at MAKAUT

| Admitted in              | Syllabus                        |
| ------------------------ | ------------------------------- |
| 2025                     | AICTE model curriculum, 2020-21 |
| 2026, in the first year  | NEP 2020 curriculum, 2026-27    |
| 2026, in the second year | AICTE model curriculum, 2020-21 |

## What never happens by itself

- **A new syllabus does not move anybody.** The chosen syllabus is stored with the student. It stays when newer versions are added, and also when the student saves the profile again.
- It changes only when the student corrects the university, the college, the course or the admission year, or follows an official rule.
- An official rule, such as "the batch of 2025 continues with the new syllabus from the 5th semester", has no effect until an administrator has compared it with the document and approved it. Then the students concerned see it with its source, and **each one decides**. Papers with the same code stay.

## What students see

- **Subjects** explains which syllabus applies, why, whether it has been checked, and links to the official document.
- When a syllabus for later batches exists, the page says that it does not change the student's own one.
- Rules for old papers (backlog) and extra courses are listed there when they exist and are approved.
- Without a syllabus, the page says that none has been added. The student writes down the papers. Only this student sees them. The tutor answers from general knowledge and says so.

## What the AI may use

The tutor gets the student's university, course, semester, batch and syllabus. Documents come only from papers of the student's own syllabus. The same paper in another branch counts when university, regulation and code are the same. Papers of another university or another version of the syllabus are never mixed in. This is a rule of the database (`private.papers_for`), not a request to the AI.

## The examination pattern

Each syllabus can have an official pattern: full marks, time if the document says it, and the groups with their marks and choices. It needs an official address. It is used for mock papers and shown to the students. **Without it, no pattern is assumed.** MAKAUT's usual pattern is never used for others.

## For administrators

**Admin > Academic structure:** choose the university, the course, and then the syllabus.

1. Add a new syllabus with its first admission year. Give the old one its last admission year, if the university says so.
2. Enter the address of the official document, and the date on which you looked at it.
3. Add papers, units and topics by hand, or import a CSV or JSON file. An import is first tried out and shows every change. It can be undone.
4. Compare everything with the document, and only then press **Mark as verified**.

An edit takes the mark away again. An import changes checked records only when you allow it for that import. Every change is in the activity log.

Never enter from memory, from another website or with the help of an AI what the official document does not say. Leave it empty instead.

## Tests

`tests/database/academic.test.ts`: two batches with two syllabi, newer versions that appear later, unreviewed and archived versions, late entry, autonomous colleges, rules that count only after approval, and documents that never come from another syllabus. `imports.test.ts` checks the imports.
