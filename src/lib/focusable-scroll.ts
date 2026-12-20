// React ref for a scroll viewport with a single table or diagram inside.
// Only add a tab stop when the content actually needs keyboard scrolling.
export function focusableScroll(viewport: HTMLElement | null) {
  if (!viewport) return

  const observer = new ResizeObserver(() => {
    const overflows = viewport.scrollWidth > viewport.clientWidth || viewport.scrollHeight > viewport.clientHeight
    if (overflows) viewport.tabIndex = 0
    else viewport.removeAttribute('tabindex')
  })
  observer.observe(viewport)
  if (viewport.firstElementChild) observer.observe(viewport.firstElementChild)
  return () => observer.disconnect()
}
