// Runs before the page is drawn, so nobody sees a flash of the wrong colours or letters.
// Without a choice the colours follow the device. src/lib/display.ts does the same later on.
;(function () {
  var root = document.documentElement
  var saved = {}
  try {
    saved = { theme: localStorage.getItem('theme'), text: localStorage.getItem('text-size') }
  } catch {
    // Storage is blocked. The settings of the device are used.
  }
  var isLight = saved.theme
    ? saved.theme === 'light'
    : !window.matchMedia('(prefers-color-scheme: dark)').matches
  if (isLight) {
    root.dataset.theme = 'light'
    document.querySelector('meta[name="theme-color"]').content = '#f4f8fb'
  }
  if (saved.text === 'large' || saved.text === 'largest') root.dataset.text = saved.text
})()
