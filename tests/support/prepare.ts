import { prepareSnapshot } from './database'

/** Prepares the test database once, before the test files that need it start side by side. */
export async function setup() {
  await prepareSnapshot()
}
