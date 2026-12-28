// Keep basic navigation usable while the live menu loads.
window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments) }
const theme = document.documentElement
try {
  const saved = localStorage.getItem('softyen-theme')
  if (saved === 'dark' || saved === 'light') theme.dataset.theme = saved
} catch {}
document.addEventListener('DOMContentLoaded', () => {
  const year = document.querySelector('footer [data-year]')
  if (year) year.textContent = new Date().toLocaleDateString('en-IN', {year:'numeric', timeZone:'Asia/Kolkata'})
  const button = document.getElementById('navbtn')
  const links = document.getElementById('nav')
  function expand(open) {
    button.setAttribute('aria-expanded', String(open))
    button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
    links.classList.toggle('open', open)
  }
  button.onclick = () => {
    const open = !links.classList.contains('open')
    expand(open)
    if (open) links.querySelector('a').focus()
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && links.classList.contains('open')) {
      expand(false)
      button.focus()
    }
  })
  document.addEventListener('focusin', e => {
    if (!links.contains(e.target) && !button.contains(e.target)) expand(false)
  })
  document.getElementById('themebtn').onclick = () => {
    const dark = theme.dataset.theme ? theme.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches
    theme.dataset.theme = dark ? 'light' : 'dark'
    try { localStorage.setItem('softyen-theme', theme.dataset.theme) } catch {}
  }
})
