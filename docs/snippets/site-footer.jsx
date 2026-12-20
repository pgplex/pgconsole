export const SiteFooter = ({ backToBlog = false }) => {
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
  }, [])

  return (
    <footer className="not-prose pg-footer">
      {backToBlog ? (
        <a href="/blog"><span aria-hidden="true">←</span> All posts</a>
      ) : (
        <>
          <span>© {new Date().getFullYear()} pgconsole</span>
          <a href="https://github.com/pgplex/pgconsole">GitHub</a>
        </>
      )}
      <div ref={themeSlot} />
    </footer>
  )
}
