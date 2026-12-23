/**
 * After an update of the website, a page that was open before may ask for a file that no
 * longer exists. Loading the page again fetches the new files. It happens at most once a
 * minute and never without a connection, so a real problem still shows its error page.
 */
export function reloadAfterUpdate() {
  window.addEventListener('vite:preloadError', (event) => {
    if (!navigator.onLine) return
    try {
      const last = Number(sessionStorage.getItem('reloaded-at'))
      if (Date.now() - last < 60_000) return
      sessionStorage.setItem('reloaded-at', String(Date.now()))
    } catch {
      return
    }
    event.preventDefault()
    window.location.reload()
  })
}
