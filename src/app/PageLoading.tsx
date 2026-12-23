/** Placeholder shown while a page's code is downloading on first visit. */
export function PageLoading() {
  return (
    <div
      role="status"
      data-loading
      className="mx-auto w-full max-w-(--page-width,64rem) px-4 pt-6 pb-12 sm:px-8 sm:pt-10"
    >
      <span className="sr-only">Loading page</span>
      <div aria-hidden="true" className="space-y-4">
        <div className="h-10 w-2/3 rounded-lg shimmer" />
        <div className="h-5 w-full max-w-xl rounded shimmer" />
        <div className="h-5 w-4/5 max-w-lg rounded shimmer" />
      </div>
    </div>
  )
}
