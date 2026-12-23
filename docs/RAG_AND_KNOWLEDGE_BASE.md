# Search over documents

The tutor can quote only documents that an administrator has approved.

1. The question becomes a vector. The database finds the 24 closest passages **by meaning** and the 24 best **by words**, only in approved documents of the subject.
2. Both lists are merged (reciprocal rank fusion). The best 5 are kept, and passages that are not similar enough are dropped.
3. The passages are given to the model with numbers. It must cite like [1], and only for what the passage says.
4. Numbers that match no passage are removed before the answer is saved.
5. The student sees the title, page, kind of source and the passage itself.

Without a suitable passage the tutor answers from general knowledge, cites nothing, and does not claim that something is official.

## Kinds of source

| Kind                         | Meaning                                     |
| ---------------------------- | ------------------------------------------- |
| Official university document | Published by the university. Give the link  |
| Teacher-approved material    | Written or checked by a teacher             |
| Openly licensed resource     | The licence allows this use. Write its name |

## To tune later

**Least similarity** decides what is similar enough: 0.8 for the free search model and 0.3 for OpenAI's, because each model has its own scale. Both are guesses until real documents are loaded. Ask about 30 questions with known answers, and look at which passages are found. Raise the number if unrelated passages appear, and lower it if good ones are missing. It is in **Admin > AI settings**, under the search model.

The free search model understands **English only**. A question in Bengali or Hindi finds a passage only when they share words, such as an English technical term. OpenAI's search model handles all three languages.
