import { Notice } from '@/components/ui/feedback'
import { TextPage } from './PublicPages'

const Draft = () => (
  <Notice tone="warning">
    Draft of 23 December 2026. It describes how the software works, but a lawyer has not reviewed it
    yet.
  </Notice>
)

export function PrivacyPage() {
  return (
    <TextPage
      title="Privacy policy"
      intro="What ShikkhaSetu stores, why, who receives it, and how you can remove it."
    >
      <Draft />
      <h2>What we store</h2>
      <ul>
        <li>
          Account: your name, email address and sign-in details. If you use Google, we receive your
          name, email and profile picture address.
        </li>
        <li>
          Password: only a one-way, salted hash of it, made by our sign-in provider. Nobody can read
          your password back from it, including us.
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
        <li>AI usage: the time, size and calculated cost of each request, without its text.</li>
      </ul>
      <p className="mt-4">
        We do not use advertising or tracking cookies. Your browser keeps your sign-in and unsent
        quiz answers on your own device.
      </p>
      <h2>Who receives it</h2>
      <ul>
        <li>Supabase stores the database and files. Vercel serves the website.</li>
        <li>
          Groq, our current AI provider, receives your question, recent messages, the relevant
          syllabus text and, if you switched memory on, your weak topics and short learning notes.
          We do not send your name or email. Do not type personal information into a question. The
          provider may keep requests for a limited time under its own policy.
        </li>
        <li>
          Have I Been Pwned helps us refuse leaked passwords. When you choose a password, your
          browser sends it the first five characters of a one-way fingerprint, never the password.
        </li>
        <li>
          If you join a class, its teacher sees your name and your work for that class. They do not
          see your conversations or own practice.
        </li>
        <li>Administrators see your name, email, roles and any text that is reported to them.</li>
      </ul>
      <p className="mt-4">
        These companies may process data outside India. We do not sell your data.
      </p>
      <h2>Learning memory</h2>
      <p>
        Memory is off unless you switch it on. You can read and delete it, or switch it off, in
        Settings. Short notes are still made inside a long conversation so that it can continue, but
        they are not used in other conversations while memory is off.
      </p>
      <h2>How long we keep it</h2>
      <p>
        We keep your data until you delete it. You can delete single conversations, notes, pictures
        and quizzes, or your whole account. Deleting your account removes your data from the live
        system at once. Usage records stay without your identity. Backups, if any, expire later.
      </p>
      <h2>Your choices</h2>
      <p>
        In Settings you can download your data, correct your profile, withdraw consent for memory,
        and delete your account.
      </p>
      <h2>Age</h2>
      <p>
        ShikkhaSetu is for people aged 18 or over. If you are younger, please do not create an
        account.
      </p>
    </TextPage>
  )
}

export function TermsPage() {
  return (
    <TextPage title="Terms" intro="The rules for using ShikkhaSetu, in plain language.">
      <Draft />
      <h2>Who can use it</h2>
      <p>
        You must be 18 or over and give correct information about yourself. Teacher accounts need
        approval.
      </p>
      <h2>What the AI can and cannot do</h2>
      <p>
        Answers, questions and marks made by AI can be wrong or incomplete. Check important facts
        with your teacher, your books or the university. ShikkhaSetu does not give official marks,
        and it is not an official source for syllabi, exam dates or rules.
      </p>
      <h2>Please do not</h2>
      <ul>
        <li>Use it to cheat in an examination or assessment.</li>
        <li>
          Upload material that you have no right to share, or other people’s personal information.
        </li>
        <li>Try to get around limits, access someone else’s data, or disrupt the service.</li>
        <li>Create harmful, illegal or abusive content.</li>
      </ul>
      <h2>Your content</h2>
      <p>
        What you write and upload stays yours. You allow us to store and process it only to provide
        the service.
      </p>
      <h2>Limits and changes</h2>
      <p>
        The service is free during the pilot and has daily limits. It may be unavailable at times.
        We can suspend an account that breaks these rules. If these terms change in an important
        way, we will show a notice.
      </p>
      <h2>Independence</h2>
      <p>
        ShikkhaSetu is an independent student project and is not connected with MAKAUT or any other
        university.
      </p>
    </TextPage>
  )
}
