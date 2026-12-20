export const InstallCommand = ({ command }) => {
  const [status, setStatus] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(command)
      setStatus('Copied')
    } catch {
      setStatus('Select the command to copy it manually')
    }
    setTimeout(() => setStatus(''), 2000)
  }

  return (
    <div className="pg-command">
      <code>{command}</code>
      <button type="button" aria-label={`Copy ${command}`} onClick={copy}>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
          {status === 'Copied' ? (
            <path d="m2 8 4 4 8-8" strokeWidth="1.5" />
          ) : (
            <>
              <rect x="2" y="2" width="8" height="8" rx="1" />
              <path d="M10 6h3a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-3" />
            </>
          )}
        </svg>
      </button>
      <span role="status">{status}</span>
    </div>
  )
}

export const InstallCommands = () => (
  <div className="pg-commands">
    <InstallCommand command="npx @pgplex/pgconsole@latest" />
    <InstallCommand command="docker run -p 127.0.0.1:9876:9876 pgplex/pgconsole" />
  </div>
)
