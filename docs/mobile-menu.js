// Mintlify keeps the mobile menu open across client-side page changes.
document.addEventListener("click", (event) => {
  const link = event.target.closest('nav[aria-label="Mobile menu"] a[href^="/"]')
  if (!link) return

  link.closest('[role="dialog"]')?.querySelector(":scope > button")?.click()
})
