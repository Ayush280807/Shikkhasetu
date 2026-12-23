/** Lets the next jump to a section of this page move smoothly, instead of every page change. */
export function glide() {
  const root = document.documentElement
  root.dataset.gliding = ''
  setTimeout(() => delete root.dataset.gliding, 1000)
}
