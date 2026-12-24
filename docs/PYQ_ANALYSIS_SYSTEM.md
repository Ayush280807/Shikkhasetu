# Previous question papers

How a student's old examination papers (PYQs) become a report, a mock paper and practice.

**State:** implemented and tested with a stand-in for the AI. How well a real model reads scans, Bengali and Hindi papers, or handwriting has never been measured. It needs the AI key.

## What a student does

1. **Question papers > Add papers.** One or more PDFs, or pictures. One PDF can hold several years, because each year gets its own range of pages.
2. The page shows how far the reading has come. The student can close it. The work goes on.
3. The student compares the found questions with the original and corrects them.
4. **Report** compares all chosen papers of the subject. From there the student can practise, make a mock paper, print, or export a file.

## From picture to question

| Step                                           | Who does it                                                                                                                      | What cannot happen                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Text of a PDF from a computer                  | The browser                                                                                                                      | -                                                                              |
| Text of a scan or a photo                      | A model that reads pictures, one page for each request. Unclear places are named                                                 | A file that is no picture is refused                                           |
| Where each question begins and ends            | A model gives only **line numbers**, a kind and a topic. The wording is always cut out of the paper                              | An invented or changed question. A line number outside of the paper is ignored |
| The same without a free model                  | Fixed rules read the printed labels, such as "3. (a)" or "Group B", in three scripts                                             | The student does not have to wait. Topics follow later                         |
| Marks, "answer any three", time and full marks | Read from the print. Missing marks stay empty                                                                                    | A mark that nobody printed                                                     |
| Topics                                         | Chosen from the topics of the student's own syllabus. Without a syllabus from the usual topics of the paper, or a new short name | Topics of another syllabus                                                     |
| Lines that belong to nothing                   | Shown to the student under the paper                                                                                             | Text that disappears without a word                                            |

The student's corrections always win. After a correction the AI may only add missing topics.

## How papers are compared

The report is **counted, not written by an AI**. The rules are in `src/features/papers/analyse.ts`, and `analyse.test.ts` checks them.

**Which papers belong together:** the same university and the same subject code. Without a code, the name decides. Papers of two universities never meet. The report says for every paper whether its batch had the student's own syllabus, another one, or whether that is not known.

**When a question counts as repeated:** at least 80% of its meaningful words agree, the numbers in it are the same, and the spelling agrees by at least 82%. When only the idea agrees, it is listed as "similar" and never counted as a repetition.

**Two uploads of the same examination** are found and counted once.

| Label                           | Rule                                                                 |
| ------------------------------- | -------------------------------------------------------------------- |
| Frequently repeated             | The same question in 3 or more papers                                |
| Strong PYQ evidence             | The same question in 2 papers                                        |
| High-priority preparation topic | Its topic was asked in 3 or more papers, and in at least 60% of them |
| Historically important          | Its topic was asked in 2 or more papers                              |
| Worth practising                | Everything else                                                      |

**Evidence** is strong, medium or limited. With one or two papers it is always limited, and the report says so. Every entry names the examinations in which it was asked.

**Marks** are compared as a share of each paper, because papers have different full marks. The structure of the examination is taken from the papers themselves, or from the official pattern of that course when an administrator has entered it. MAKAUT's pattern is never assumed for others.

The report does not say what will come in the next examination, and it writes that on the page.

## Mock papers and practice

A mock paper consists only of questions that were really asked, each with its year. Its structure follows the official pattern, or else the newest paper. Practice uses the same questions. A previous paper has no model answers, so the AI first solves a question and then marks the answer. A student can also practise when the subject is not in the own list.

## Private, and shared only on request

- A paper, its pictures and its questions are visible only to the person who added them. Administrators do not see them either.
- A student can **offer** a paper. Then a reviewer sees it, corrects it and accepts or rejects it.
- An accepted paper no longer belongs to a person, and it stays when the account is deleted. Other students see its questions, but not the pictures, which could show handwriting.
- Deleting a paper deletes its pictures. Deleting the account deletes everything that was not shared.
- Collecting papers automatically from websites is not done. Whether that is allowed has to be clear for each source first.

## Work in the background

Each page and each paper is a job in the table `background_jobs`:

- There is never more than one open job for the same thing, and only one worker can hold it.
- When a program stops in the middle, another one takes the job over after four minutes and goes on where the first one stopped.
- When all models are busy, the job waits as long as the service says. That does not count as a failure. After five real failures it ends, and the student is told.
- While the page is open, it keeps the work going itself. Otherwise a timer in the database wakes the server once a minute, if there is work.
- **Admin > Background work** shows waiting and failed jobs and the last runs of the timer.

## Limits

| What                      | Default                                   |
| ------------------------- | ----------------------------------------- |
| Papers in a day           | 12, owner's settings                      |
| Pages to be read in a day | 48, owner's settings. Typed PDFs are free |
| Pages of one paper        | 16                                        |
| Questions of one paper    | 150                                       |
| File                      | 40 MB for a PDF, 4 MB for a prepared page |

With the free plan of the AI service, **all students together** can have about 100 pages read in a day. The rest waits for the next day.

## Tests

`tests/ai/paper.test.ts` (dividing), `tests/ai/papers.test.ts` (reading, privacy, sharing), `tests/database/papers.test.ts` (rules, limits, jobs), `src/features/papers/analyse.test.ts` (comparing), and three journeys in a real browser.

**To test after adding the key:** a clear scan, a photo taken at an angle, a two-column paper, one in Bengali and one in Hindi. Compare every question with the original.
