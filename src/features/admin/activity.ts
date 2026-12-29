/** What the entries of the activity log mean, in plain words. */
const actions: Record<string, string> = {
  'role.grant': 'Gave a role',
  'role.revoke': 'Removed a role',
  'user.active': 'Reactivated an account',
  'user.suspended': 'Suspended an account',
  'user.sign_out': 'Logged an account out everywhere',
  'user.ai_limit': 'Changed the AI limit of an account',
  'user.delete': 'Deleted an account',
  'user.confirm_email': 'Confirmed an email address',
  'user.remove_two_step': 'Removed two-step verification',
  'user.password_changed': 'The password of an account was changed',
  'user.email_changed': 'The email address of an account was changed',
  'user.two_step_on': 'Two-step verification was switched on',
  'user.two_step_off': 'Two-step verification was switched off',
  'limit.reached': 'Reached a limit against overuse',
  'staff.enter': 'Logged in and opened the administration',
  'needs.owner': 'Tried something that only the owner may do',
  'needs.admin': 'Tried something that only administrators may do',
  'needs.reviewer_or_admin': 'Tried to open the administration',
  'needs.teacher_or_admin': 'Tried something that only teachers may do',
  'delete_user.administrator': 'Tried to delete the account of an administrator',
  'confirm_email.administrator': 'Tried to confirm the address of an administrator',
  'remove_two_step.administrator': 'Tried to remove the two-step verification of an administrator',
  'teacher.apply': 'Applied for teacher tools',
  'teacher.approve': 'Approved a teacher',
  'teacher.reject': 'Did not approve a teacher',
  'class.archive': 'Archived a class',
  'class.reopen': 'Reopened a class',
  'syllabus.verify': 'Verified a syllabus',
  'syllabus.unverify': 'Withdrew the check of a syllabus',
  'record.verified': 'Marked a record as verified',
  'record.approved': 'Approved a record',
  'record.unverified': 'Withdrew the check of a record',
  'record.imported': 'Sent a record back to the review',
  'record.archived': 'Archived a record',
  'import.apply': 'Carried out an import',
  'import.undo': 'Undid an import',
  'document.upload': 'Added a document',
  'document.approve': 'Approved a document',
  'document.reject': 'Rejected a document',
  'document.edit_text': 'Corrected the text of a document',
  'questions.import': 'Imported questions',
  'report.resolve': 'Answered a report',
  'paper.approve': 'Shared a question paper',
  'paper.reject': 'Did not share a question paper',
  'paper.delete': 'Deleted a shared question paper',
  'news.verified': 'Verified a notice',
  'news.approved': 'Approved a notice',
  'news.rejected': 'Rejected a notice',
  'news.archived': 'Marked a notice as outdated',
  'news.collected': 'Sent a notice back to the review',
  'news.edit': 'Corrected a notice',
  'question_sets.check': 'Marked important questions as checked',
  'question_sets.uncheck': 'Withdrew the check of important questions',
  'ai_models.update': 'Changed an AI model',
  'ai_limits.update': 'Changed the AI settings',
  'platform_settings.update': 'Changed the platform settings',
  'platform_settings.sign_out_all': 'Logged everyone out',
  'jobs.retry': 'Tried failed background work again',
  'records.export': 'Exported academic records',
}
const things: Record<string, string> = {
  universities: 'a university',
  institutions: 'a college',
  programmes: 'a course',
  institution_programmes: 'a course of a college',
  syllabus_versions: 'a syllabus version',
  curriculum_transitions: 'a rule for a change of syllabus',
  subjects: 'a subject',
  units: 'a unit',
  topics: 'a topic',
  academic_resources: 'a document',
  question_sets: 'a set of important questions',
  important_questions: 'an important question',
  subject_question_sets: 'the papers of a question set',
  exam_answers: 'a saved AI answer',
  news_sources: 'an official page for news',
}
const verbs: Record<string, string> = { insert: 'Added', update: 'Changed', delete: 'Deleted' }

/** Which records belong to each filter of the log. */
export const logKinds: Record<string, string[]> = {
  people: ['user', 'access'],
  classes: ['class'],
  content: [
    ...Object.keys(things),
    'imports',
    'resource',
    'subject',
    'report',
    'past_papers',
    'news_items',
  ],
  settings: ['ai_models', 'ai_limits', 'platform_settings', 'background_jobs'],
}

/** The codes of all entries whose description contains these words. */
export function findActions(words: string) {
  const known = [
    ...Object.keys(actions),
    ...Object.keys(things).flatMap((thing) => Object.keys(verbs).map((verb) => `${thing}.${verb}`)),
  ]
  return known.filter((code) => describeAction(code).toLowerCase().includes(words.toLowerCase()))
}

export function describeAction(action: string) {
  const [thing = '', verb = ''] = action.split('.')
  if (actions[action]) return actions[action]
  if (things[thing] && verbs[verb]) return `${verbs[verb]} ${things[thing]}`
  return action.replace(/[._]/g, ' ')
}

export const describeDetails = (details: Record<string, unknown>) =>
  Object.entries(details)
    .map(([key, value]) => `${key.replaceAll('_', ' ')}: ${String(value)}`)
    .join(', ')
