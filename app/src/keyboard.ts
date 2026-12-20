export function watchKeyboard() {
  const viewport = window.visualViewport
  if (!viewport) return
  const tallest = new Map<number, number>()
  const update = () => {
    const width = Math.round(viewport.width)
    const full = Math.max(tallest.get(width) ?? 0, viewport.height)
    tallest.set(width, full)
    const typing = document.activeElement?.matches('input, textarea') ?? false
    document.documentElement.toggleAttribute('data-keyboard', typing && full - viewport.height > 150)
  }
  update()
  viewport.addEventListener('resize', update)
}
