const DiagramNode = ({ x, y, label, children }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-22" y="-22" width="44" height="44" rx="5" fill="var(--surface)" stroke="var(--line)" />
    <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
      {children}
    </g>
    {label && <text y="41">{label}</text>}
  </g>
)

const Server = ({ y, network }) => (
  <g>
    <DiagramNode x={174} y={y} label={network ? null : 'pgconsole'}>
      <path fill="var(--accent)" stroke="none" d="M-5-5H5v-8ZM5-5V5h8ZM5 5H-5v8ZM-5 5V-5h-8Z" />
    </DiagramNode>
    <path d={`M196 ${y}h71`} stroke="var(--accent)" strokeWidth="1.5" />
    <path d={`M269 ${y}l-7-4v8Z`} fill="var(--accent)" />
    <DiagramNode x={292} y={y} label={network ? null : 'Postgres'}>
      <ellipse cy="-8" rx="10" ry="4" />
      <path d="M-10-8V8a10 4 0 0 0 20 0V-8M-10 0a10 4 0 0 0 20 0" />
    </DiagramNode>
    {network && <text x="233" y={y + 34}>{network}</text>}
  </g>
)

export const DeploymentDiagram = ({ mode }) => {
  const shared = mode === 'shared'
  const isolated = mode === 'isolated'
  const descriptions = {
    local: 'The browser, pgconsole and Postgres run on one laptop.',
    shared: 'People and agents connect to one pgconsole instance that reaches Postgres.',
    isolated: 'A browser reaches staging and production independently. Each network has its own pgconsole instance and Postgres server.',
  }

  return (
    <svg className="pg-topology" viewBox="0 0 352 204" role="img" aria-label={descriptions[mode]} textAnchor="middle">
      <g fill="none" stroke="var(--accent)" strokeOpacity=".55" strokeDasharray="4 4">
        {isolated ? (
          <>
            <rect x="128" y="11" width="210" height="84" rx="6" />
            <rect x="128" y="109" width="210" height="84" rx="6" />
          </>
        ) : (
          <rect x={shared ? 128 : 14} y="34" width={shared ? 210 : 324} height="136" rx="6" />
        )}
      </g>
      <g fill="none" stroke="var(--accent)" strokeWidth="1.5">
        {shared && <path d="M74 44h25q8 0 8 8v82q0 8-8 8H74M107 93h42" />}
        {isolated && <path d="M74 93h33M149 44h-34q-8 0-8 8v82q0 8 8 8h34" />}
        {mode === 'local' && <path d="M74 93h75" />}
      </g>
      <path fill="var(--accent)" d={isolated ? 'M151 44l-7-4v8ZM151 142l-7-4v8Z' : 'M151 93l-7-4v8Z'} />
      {shared ? (
        <>
          <DiagramNode x={52} y={44} label="Team">
            <circle cx="-4" cy="-5" r="4" />
            <path d="M-12 9V7a8 6 0 0 1 16 0v2M5-9a4 4 0 0 1 0 8M8 2q4 1 4 7" />
          </DiagramNode>
          <DiagramNode x={52} y={142} label="Agent">
            <rect x="-10" y="-7" width="20" height="16" rx="3" />
            <path d="M0-7v-5M-4-1v3M4-1v3M-13 0v3M13 0v3" />
          </DiagramNode>
        </>
      ) : (
        <DiagramNode x={52} y={93} label="Browser">
          <rect x="-11" y="-9" width="22" height="18" rx="2" />
          <path d="M-11-3h22M-7-6h1" />
        </DiagramNode>
      )}
      {isolated ? (
        <>
          <Server y={44} network="Staging" />
          <Server y={142} network="Production" />
        </>
      ) : <Server y={93} />}
    </svg>
  )
}
