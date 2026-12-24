# Adding documents and questions

## Before you add anything

Ask two questions: **may we use it**, and **is it right for this syllabus?** Being able to download something is not permission. Do not upload textbooks or paid notes without written permission. For Kaggle and similar sites, read the licence on the dataset's page and check where the data really came from.

## Documents (Admin > Documents)

1. Choose a PDF, text or Markdown file of at most 25 MB and 400 pages. Enter its source and licence.
2. The text is extracted in your browser. For scanned pages, tick **Read scanned pages with AI** (at most 40 pages at once, about one AI request per page).
3. The text is cleaned, repeated headers are removed, and it is split into parts of about 1,200 characters that never cross a page.
4. Vectors are made in batches of 10. **Keep the page open.** If you leave, open it again to continue.
5. Compare the text with the original, correct mistakes, then **approve or reject** it.

The same file cannot be added twice to a subject. A file with the same title becomes a new version; approving it is a separate decision. After five failures in a row, processing stops and shows the reason, with a button to try again. Deleting a document also deletes its file and passages.

## Important questions (Admin > Important questions)

A **set** covers one topic area, such as Data structures, and is used by every paper that needs it. Open a set to correct, add or delete questions, and to choose its papers. After a teacher has read all of it, press **Mark as checked**. Any later change removes the mark.

The first 404 sets came from the text files in `content/`. `node scripts/build-content.mjs` checks these files and reports papers without questions. They show how the first version was made: the database is now the only current copy, so make changes in the admin area.

The paper lists come from the course structures on https://makautexam.net/aicte_details/. Another 156 sets for arts, science, commerce, management and health came with the syllabi of the other universities. They are in `content/syllabi`, whose [README](../content/syllabi/README.md) explains the format, and `scripts/build-syllabi.mjs` checks them. All questions were written for this project with AI help. They are not past papers.

## Question datasets (Admin > Question bank > Import)

Use a CSV file with at most 500 questions. Download the template on that page. Columns: `type` (mcq, short, long, code), `topic` (must match a topic name, or be empty), `difficulty` (1 to 3), `question`, `option_a` to `option_d`, `correct` (a to d), `answer`, `explanation`, `hint`, `points`.

Every line is checked. Lines with a problem are listed and skipped. Repeated questions are ignored. Imported questions are **drafts**: students see them only after an administrator has reviewed each one.

## Not included yet

No outside dataset has been imported. The 18 starting questions were written with AI for this project and are drafts that need review.
