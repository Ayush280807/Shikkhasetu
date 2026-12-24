# Syllabi of the universities

One file per university with the papers of its undergraduate courses, one file per course in `units/`
with the units and topics of those papers, and questions for them in `questions/`.
`scripts/build-syllabi.mjs` checks all of it and turns it into database migrations:

```
node scripts/build-syllabi.mjs           check the files and count what is in them
node scripts/build-syllabi.mjs --write   check them and write the migrations
```

A migration that the live database already has is never written again. A correction after that is
made in the admin area, or in a new migration. A new university gets its own file here and a new entry
in `outputs` of the script.

## Rules

- Only what the university itself has published. The address of every document is in `sources.txt`.
- Only facts are taken over: paper codes, names, semesters, unit titles, hours and short topics. The
  texts of the documents (objectives, outcomes, reading lists) are not copied; each syllabus links
  to the official document.
- Everything starts as **not checked**. A teacher or an administrator confirms it on the website.
- A paper without units in `units/` has none in the official document, or they could not be read
  without doubt. Nothing is filled in by guessing.
- The major papers are listed. Minor, multidisciplinary, skill, ability and value-added papers are
  not, because students choose them from pools that differ between colleges. Courses outside the
  four-year frame, such as physiotherapy, are listed in full.

## The lists

```
university AISHE code | short name | page with the documents | name of the curriculum | its full name
new slug; slug

= slug | degree | subject | short name | area | batches | document | length
semester CODE Name; CODE Name; {CODE Name|CODE Name}
```

- `new`: courses that no college of this university reported to the national directory (AISHE). Every
  other course has to be in the database already, so a wrong spelling is noticed.
- `slug`: becomes the address of the course. Two syllabi of one course end with their first year, such as
  `cu-bba-2026`, and share the address without it.
- `degree`: two degrees with the same syllabus are joined with `+`, the one with more colleges first.
  Each gets its own copy. If their subjects have different names, those are joined with `+` too.
- `batches`: `2023` means "admitted in 2023 or later", `2023-2024` only these two.
- `length`: only for a course outside the four-year frame, such as `6 semesters` or `4 years`. In a
  course that counts in years, the lines start with the year.
- Where a document prints no codes, a code only gives the place in the list: `S1-2` is the second paper
  of the first semester and `Y1-2` the second paper of the first year.
- `{A|B}`: the student takes one of these papers.
- A block with empty fields continues the block above it: a syllabus published in several documents.

## The units

```
= CODE
number | title | hours, if printed | topic; topic; topic
```

## The other files

- `sources.txt`: the address of every document and the day it was read.
- `notes.txt`: what a student should know about one syllabus.
- `patterns.txt`: how the written examination is built, only where the document says it for all major
  papers. The marks have to add up.
- `questions/*.txt`: sets of questions in the format of `content/important-questions`. A new file also
  needs an entry in `questionOutputs` of the script. They were written
  for ShikkhaSetu with AI help. They are not past papers.
- `questions/links.txt`: which sets belong to a paper, at most three, the best fitting first. Sets of
  `content/important-questions` can be used too.
