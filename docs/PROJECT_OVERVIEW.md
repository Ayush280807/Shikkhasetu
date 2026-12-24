# Project overview

ShikkhaSetu ("bridge of learning") gives university students of West Bengal, starting with B.Tech at MAKAUT, important questions, an analysis of old question papers, official news, and a patient tutor that explains, gives hints, sets practice and, if they allow it, remembers what they find hard. Teachers get tools for classes, quizzes, worksheets and assignments. Administrators control content, people and AI spending.

> Every student deserves a teacher who never gives up.

## Scope of the pilot

| Area       | Decision                                                                                                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| University | All 62 universities of West Bengal are listed. Only MAKAUT has syllabi so far. Others are added in the admin area without new code. See [coverage](WEST_BENGAL_ACADEMIC_COVERAGE.md) |
| Programmes | All 36 B.Tech streams in MAKAUT's published course lists, by admission year                                                                                                          |
| Subjects   | Important questions for 2,490 papers. Unit-by-unit syllabus text for three: Data Structure & Algorithms, Discrete Mathematics, Design & Analysis of Algorithms                       |
| Languages  | The tutor answers in English, Bengali and Hindi, and understands mixed messages. Menus are in English                                                                                |
| Age        | 18 or over. This is a starting policy, not a permanent limit                                                                                                                         |

## Principles

1. **Teach, don't just answer.** Offer a hint before a solution.
2. **Be honest about sources.** Cite reviewed documents, and say so when there is none.
3. **Never invent syllabus information.** Every syllabus names its source and shows if a person has verified it.
4. **Never fake a feature or a number.** Progress comes only from marked quizzes.
5. **Collect little.** Learning memory is optional, visible and deletable.
6. **Security lives in the database**, not in hidden buttons.

## Younger students, later

Serving people under 18 needs verified parental consent, age-appropriate filtering and a check of the AI provider's rules. Age confirmation is stored separately (`profiles.adult_confirmed_at`), so a parental consent record can be added without a redesign.
