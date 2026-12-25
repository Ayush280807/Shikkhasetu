import { Notice } from '@/components/ui/feedback'
import { TextPage } from './PublicPages'

const Draft = () => (
  <Notice tone="warning">
    Draft of 24 December 2026. It describes how the software works, but a lawyer has not reviewed it
    yet.
  </Notice>
)

const privacy = [
  {
    title: 'What we store',
    body: (
      <>
        <ul>
          <li>
            Account: your name, email address and sign-in details. If you use Google, we receive
            your name, email and profile picture address.
          </li>
          <li>
            Password: only a one-way, salted hash of it, made by our sign-in provider. Nobody can
            read your password back from it, including us.
          </li>
          <li>
            Studies: your university, college, programme, semester, admission year, subjects and
            language.
          </li>
          <li>
            Learning: your conversations with the tutor, quiz answers, marks and progress by topic.
          </li>
          <li>
            Pictures you send in Snap & Learn. They are resized first, which also removes hidden
            details such as location.
          </li>
          <li>
            Question papers you add: pictures of the pages, their text, the questions found in them,
            and which questions you saved or finished.
          </li>
          <li>
            News: the notices you saved or read, the universities you follow, your notifications,
            and what you want to be told about.
          </li>
          <li>AI usage: the time, size and calculated cost of each request, without its text.</li>
          <li>
            Protection against misuse: how often you did certain things lately, such as trying class
            codes, and a log of the changes that administrators make to your account.
          </li>
        </ul>
        <p>
          We do not use advertising or tracking cookies. Your browser keeps your sign-in, unsent
          quiz answers, the questions you marked as revised, your voice settings and your choice of
          colours and text size on your own device. If you untick “Keep me logged in”, the sign-in
          is only kept until you close the tab, or for 20 minutes without activity.
        </p>
      </>
    ),
  },
  {
    title: 'Who receives it',
    body: (
      <>
        <ul>
          <li>Supabase stores the database and files. Vercel serves the website.</li>
          <li>
            Groq, our current AI provider, receives your question, recent messages, your university,
            course, semester and admission year, the relevant syllabus text and, if you switched
            memory on, your weak topics and short learning notes. It also receives the text of the
            question papers you add, and the pictures of pages that hold no text. We do not send
            your name or email. Do not type personal information into a question. Groq works in the
            USA. By its own rules it keeps no requests, unless it looks into a fault or misuse. Then
            it can keep them for up to 30 days.
          </li>
          <li>
            If you agree to voice input, Groq also receives your recordings and turns them into
            text. The microphone is on only after you press its button and while the page shows that
            it is recording.
          </li>
          <li>
            Answers are read aloud by voices of your browser. Some of them work over the internet:
            then the text goes to the maker of your browser. You are asked before that happens.
          </li>
          <li>
            Have I Been Pwned helps us refuse leaked passwords. When you choose a password, your
            browser sends it the first five characters of a one-way fingerprint, never the password.
          </li>
          <li>
            If you join a class, its teacher sees your name and your work for that class. They do
            not see your conversations or own practice.
          </li>
          <li>
            When a question paper that you offered is approved, other students see its questions,
            but never its pages or your name.
          </li>
          <li>
            Administrators see your name, email and roles, your course, semester and college, when
            you joined and last logged in, how much you use each part, the classes you teach, and
            any text that is reported to them. Reviewers see only the reported text. Both see a
            question paper with its pages once you ask to share it. The website gives them no way to
            open your conversations, pictures, private question papers or quiz answers. Whoever
            manages the database itself has technical access to what is stored in it.
          </li>
        </ul>
        <p>These companies may process data outside India. We do not sell your data.</p>
      </>
    ),
  },
  {
    title: 'Learning memory',
    body: (
      <>
        <p>
          Memory is off unless you switch it on. You can read and delete it, or switch it off, in
          Settings. Short notes are still made inside a long conversation so that it can continue,
          but they are not used in other conversations while memory is off.
        </p>
      </>
    ),
  },
  {
    title: 'How long we keep it',
    body: (
      <>
        <p>
          Voice recordings are never stored here. They are forgotten as soon as their text is ready.
          Everything else we keep until you delete it. You can delete single conversations, notes,
          pictures, quizzes and question papers, or your whole account. Deleting your account
          removes your data from the live system at once. Usage records stay without your identity,
          and so do question papers that were shared with everyone. Notifications are deleted after
          180 days, and those you have read after 60 days. Backups, if any, expire later.
        </p>
      </>
    ),
  },
  {
    title: 'Your choices',
    body: (
      <>
        <p>
          In Settings you can download your data, correct your profile, withdraw consent for memory
          and voice input, and delete your account.
        </p>
      </>
    ),
  },
  {
    title: 'Age',
    body: (
      <>
        <p>
          ShikkhaSetu is for people aged 18 or over. If you are younger, please do not create an
          account.
        </p>
      </>
    ),
  },
]

export function PrivacyPage() {
  return (
    <TextPage
      title="Privacy policy"
      description="What ShikkhaSetu stores about you, why, which companies receive it, how long it is kept, and how you can download or delete it."
      intro="What ShikkhaSetu stores, why, who receives it, and how you can remove it."
      parts={privacy}
    >
      <Draft />
    </TextPage>
  )
}

const terms = [
  {
    title: 'Who can use it',
    body: (
      <>
        <p>
          You must be 18 or over and give correct information about yourself. Teacher accounts need
          approval.
        </p>
      </>
    ),
  },
  {
    title: 'What the AI can and cannot do',
    body: (
      <>
        <p>
          Answers, questions and marks made by AI can be wrong or incomplete. Check important facts
          with your teacher, your books or the university. ShikkhaSetu does not give official marks,
          and it is not an official source for syllabi, exam dates or rules.
        </p>
      </>
    ),
  },
  {
    title: 'University news',
    body: (
      <>
        <p>
          Notices are collected from official websites and sorted by a program. They can come late,
          be incomplete or be in the wrong place. Only the original on the website of the university
          counts, so open it before you act on a notice.
        </p>
      </>
    ),
  },
  {
    title: 'Please do not',
    body: (
      <>
        <ul>
          <li>Use it to cheat in an examination or assessment.</li>
          <li>
            Upload material that you have no right to share, or other people’s personal information.
          </li>
          <li>Try to get around limits, access someone else’s data, or disrupt the service.</li>
          <li>Create harmful, illegal or abusive content.</li>
        </ul>
      </>
    ),
  },
  {
    title: 'Your content',
    body: (
      <>
        <p>
          What you write and upload stays yours. You allow us to store and process it only to
          provide the service. If you offer a question paper to other students and a reviewer
          approves it, its questions stay available to them, also after you delete your account.
        </p>
      </>
    ),
  },
  {
    title: 'Limits and changes',
    body: (
      <>
        <p>
          The service is free during the pilot and has daily limits. It may be unavailable at times.
          We can suspend an account that breaks these rules. If these terms change in an important
          way, we will show a notice.
        </p>
      </>
    ),
  },
  {
    title: 'Independence',
    body: (
      <>
        <p>
          ShikkhaSetu is an independent student project and is not connected with MAKAUT or any
          other university.
        </p>
      </>
    ),
  },
]

export function TermsPage() {
  return (
    <TextPage
      title="Terms"
      description="The rules for using ShikkhaSetu in plain language: who can use it, what AI answers are worth, what is not allowed, and what happens to your work."
      intro="The rules for using ShikkhaSetu, in plain language."
      parts={terms}
    >
      <Draft />
    </TextPage>
  )
}
