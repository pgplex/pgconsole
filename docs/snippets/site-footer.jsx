export const SiteFooter = ({ showTheme = false }) => {
  const themeSlot = useRef(null)

  // Keep Mintlify's theme menu and restore it on client-side navigation.
  useEffect(() => {
    if (!themeSlot.current) return
    const menu = document.querySelector('#navbar #theme-preference-menu-trigger')?.parentElement
    if (!menu) return
    const parent = menu.parentElement
    themeSlot.current.appendChild(menu)
    return () => {
      parent.appendChild(menu)
    }
  }, [showTheme])

  return (
    <footer className="pg-footer">
      <span>© {new Date().getFullYear()} pgconsole</span>
      <a href="https://github.com/pgplex/pgconsole">GitHub</a>
      {showTheme && <div ref={themeSlot} />}
    </footer>
  )
}
