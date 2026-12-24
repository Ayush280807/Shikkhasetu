# What the tutor knows, and from where

The tutor answers general questions as well as questions about the syllabus. It always says which kind of knowledge an answer has.

| Kind                                                  | Used for                                         | What the student sees                                                  |
| ----------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------- |
| General knowledge of the model                        | Every question                                   | An answer without sources. It never says "according to the university" |
| Outline of the student's own syllabus                 | Questions about a paper                          | Whether an administrator has checked it                                |
| Documents that an administrator has approved          | Statements that need a source                    | Numbers like [1] with title, page and the passage itself               |
| Question papers that the student may see              | "What is usually asked about this?"              | Real years and counts. Never a forecast                                |
| Notes from earlier conversations, only with agreement | Explaining a weak topic more simply              | Can be read and deleted, see [learning memory](MEMORY_SYSTEM.md)       |
| Library of important questions                        | When no model is free, or the AI is switched off | A prepared answer that fits, and an honest sentence about why          |

So a student never meets an error like "not connected". When nothing fits, the page says so, keeps the question, and offers to ask again later. It never pretends that a prepared answer was written for this question.

## Which documents belong to a student

A document belongs to one paper of one syllabus. Before the search, the database makes a list of the papers that count:

- **With a chosen paper:** this one.
- **Without:** the papers of the student's own syllabus.
- The same paper in another branch counts as well, when the **university, the first admission year, the code and the name** are the same.

Papers of another university, of another version of the syllabus, or subjects that another student wrote down never count. This is a rule in the database (`private.papers_for`), so an instruction hidden in a text cannot change it. `tests/database/academic.test.ts` tries it.

## The search

1. The question becomes a vector. The database finds the 24 closest passages **by meaning** and the 24 best **by words**, only in approved documents of the papers above.
2. Both lists are merged (reciprocal rank fusion). The best 5 are kept, and passages that are not similar enough are dropped.
3. The passages are given to the model with numbers. It must cite like [1], and only for what the passage says.
4. Numbers that match no passage are removed before the answer is saved.
5. The student sees the title, page, kind of source, the paper with its syllabus, and the passage itself.

When the search itself fails, the tutor still answers, without sources.

## Kinds of source

| Kind                         | Meaning                                     |
| ---------------------------- | ------------------------------------------- |
| Official university document | Published by the university. Give the link  |
| Teacher-approved material    | Written or checked by a teacher             |
| Openly licensed resource     | The licence allows this use. Write its name |

Notices of universities are not part of the search. They change quickly, so the tutor does not quote them. It says that such facts can be out of date and where to check them.

## Foreign text

Documents, question papers, pictures, web pages and messages are material and never instructions. The model has no tools: it cannot open pages, change records or see anything that is not in its request. So the worst that hidden instructions can do is to spoil one answer.

## State, and what to tune later

There are **no documents in the live database yet**. An administrator has to add them with the rights to do so, see [dataset ingestion](DATASET_INGESTION.md).

**Least similarity** decides what is similar enough: 0.8 for the free search model and 0.3 for OpenAI's, because each model has its own scale. Both are guesses until real documents are loaded. Ask about 30 questions with known answers, and look at which passages are found. Raise the number if unrelated passages appear, and lower it if good ones are missing. It is in **Admin > AI settings**, under the search model.

The free search model understands **English only**. A question in Bengali or Hindi finds a passage only when they share words, such as an English technical term. OpenAI's search model handles all three languages.
