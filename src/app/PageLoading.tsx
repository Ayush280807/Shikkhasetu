/** Placeholder shown while a page's code is downloading on first visit. */
export function PageLoading() {
  return (
    <div role="status" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <span className="sr-only">Loading page</span>
      <div aria-hidden="true" className="animate-pulse space-y-4">
        <div className="h-10 w-2/3 rounded-lg bg-line" />
        <div className="h-5 w-full max-w-xl rounded bg-line" />
        <div className="h-5 w-4/5 max-w-lg rounded bg-line" />
      </div>
    </div>
  )
}
