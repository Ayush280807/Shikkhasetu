# Languages

The tutor chooses the language of each answer in this order:

1. **What the student asks for** in the message, such as "explain in Bengali", "বাংলায় বোঝাও" or "Hindi mein samjhao".
2. **The preference** saved in the profile.
3. **The language of the message.** Bengali and Hindi typed in English letters are recognised by common words. Mixed messages count as Bengali or Hindi.

The default preference is "the language I write in", so most students never need to choose.

Formulas, code and standard notation are never translated. Common technical terms such as "stack" stay in English, because exams use them. Practice questions can be written in any of the three languages, and written answers may be given in any of them.

`supabase/functions/_shared/language.ts` holds these rules, with tests in `tests/ai/units.test.ts`. On the website, always mark Bengali and Hindi text with `lang="bn"` or `lang="hi"`: it sets line spacing and helps screen readers.

## Limits

- Menus, buttons and error messages are in English. So are the important questions; their full answers can be written in any of the three languages.
- The free search model for documents understands English only. See [RAG_AND_KNOWLEDGE_BASE](RAG_AND_KNOWLEDGE_BASE.md).
- Detecting romanised Bengali and Hindi is a word list. Unusual spellings can be taken for English. The student can then name the language.
- The quality of real answers has not been checked yet, and neither have the pre-written Bengali and Hindi texts. Both need fluent reviewers.
