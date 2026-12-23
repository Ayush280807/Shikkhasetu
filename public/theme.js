// Runs before the page is drawn, so people who chose light colours never see a dark flash.
try {
  if (localStorage.getItem('theme') === 'light') {
    document.documentElement.dataset.theme = 'light'
    document.querySelector('meta[name="theme-color"]').content = '#f2f7fa'
  }
} catch {
  // Storage is blocked. The dark colours are the normal ones.
}
