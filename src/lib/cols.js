// Two-column screens scrolling "each side" (tablets, unfolded phones): every column is exactly as tall as
// the space left below its top edge, so its last card always ends above the bottom bar – no need to drag
// the whole page to reach it. Called on page scroll, after a column renders, and on resize.
const COLS = '.card-board.wide:not(.editing) .cb-col, .split-wide > .split-main, .split-wide > .split-side';
let raf = 0;
function fit() {
  raf = 0;
  if (document.documentElement.dataset.colscroll !== 'split' || window.innerWidth < 720) return;
  document.querySelectorAll(COLS).forEach((c) => {
    const top = `${Math.max(0, Math.round(c.getBoundingClientRect().top))}px`;
    if (c.style.getPropertyValue('--col-top') !== top) c.style.setProperty('--col-top', top);
  });
}
export function fitCols() { if (!raf) raf = requestAnimationFrame(fit); }
if (typeof window !== 'undefined') window.addEventListener('resize', fitCols);
