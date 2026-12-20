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
    <>
      {backToBlog && (
        <a className="pg-back" href="/blog"><span aria-hidden="true">←</span> All posts</a>
      )}
      <footer className="not-prose pg-footer">
        <span>© {new Date().getFullYear()} pgconsole</span>
        <nav aria-label="More pgplex projects">
          {[
            { name: 'pgschema', href: 'https://www.pgschema.com' },
            { name: 'pgtui', href: 'https://github.com/pgplex/pgtui' },
            { name: 'pgparser', href: 'https://github.com/pgplex/pgparser' },
          ].map(({ name, href }) => (
            <a key={name} href={href} target="_blank" rel="noreferrer">
              <img src={`/images/pgplex/${name}.svg`} alt="" width="24" height="24" />
              {name}
            </a>
          ))}
        </nav>
        <div className="pg-footer-tools">
          <a href="https://github.com/pgplex/pgconsole">GitHub</a>
          <div ref={themeSlot} />
        </div>
      </footer>
    </>
  )
}
