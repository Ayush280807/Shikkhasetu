import { academicYear } from '@/features/student/academics'

/**
 * Names the finished HTML of a page. The year is part of it, because the pages of the streams
 * show another syllabus first when a new academic year begins.
 */
export const pageMark = (path: string) => `${path.replace(/(.)\/$/, '$1')} ${academicYear()}`
