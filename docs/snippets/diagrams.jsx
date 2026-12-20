const DiagramNode = ({ x, y, icon, label, above = false }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-22" y="-22" width="44" height="44" rx="5" fill="var(--surface)" stroke="var(--line)" />
    <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
      {icon === 'pgconsole' && <path fill="var(--accent)" stroke="none" d="M-5-5H5v-8ZM5-5V5h8ZM5 5H-5v8ZM-5 5V-5h-8Z" />}
      {icon === 'database' && (
        <>
          <ellipse cy="-8" rx="10" ry="4" />
          <path d="M-10-8V8a10 4 0 0 0 20 0V-8M-10 0a10 4 0 0 0 20 0" />
        </>
      )}
      {icon === 'team' && (
        <>
          <circle cx="-4" cy="-5" r="4" />
          <path d="M-12 9V7a8 6 0 0 1 16 0v2M5-9a4 4 0 0 1 0 8M8 2q4 1 4 7" />
        </>
      )}
      {icon === 'agent' && (
        <>
          <rect x="-10" y="-7" width="20" height="16" rx="3" />
          <path d="M0-7v-5M-4-1v3M4-1v3M-13 0v3M13 0v3" />
        </>
      )}
      {icon === 'browser' && (
        <>
          <rect x="-11" y="-9" width="22" height="18" rx="2" />
          <path d="M-11-3h22M-7-6h1" />
        </>
      )}
      {icon === 'user' && (
        <>
          <circle cy="-6" r="5" />
          <path d="M-10 10v-2a10 7 0 0 1 20 0v2" />
        </>
      )}
      {icon === 'file' && <path d="M-9-12H3l6 6v18H-9ZM3-12v6h6M-4 0h8M-4 5h6" />}
      {icon === 'shield' && <path d="M0-12l10 4v6q0 9-10 14Q-10 7-10-2v-6ZM-4 0l3 3 5-6" />}
      {icon === 'proxy' && <path d="M-11-5h22l-5-5M11 5h-22l5 5" />}
      {icon === 'reject' && <path stroke="var(--denied)" d="M-8-8 8 8M8-8-8 8" />}
    </g>
    {label && <text y={above ? -33 : 41}>{label}</text>}
  </g>
)

const Server = ({ y, network }) => (
  <g>
    <DiagramNode icon="pgconsole" x={174} y={y} label={network ? null : 'pgconsole'} />
    <path d={`M196 ${y}h71`} stroke="var(--accent)" strokeWidth="1.5" />
    <path d={`M269 ${y}l-7-4v8Z`} fill="var(--accent)" />
    <DiagramNode icon="database" x={292} y={y} label={network ? null : 'Postgres'} />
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
          <DiagramNode icon="team" x={52} y={44} label="Team" />
          <DiagramNode icon="agent" x={52} y={142} label="Agent" />
        </>
      ) : (
        <DiagramNode icon="browser" x={52} y={93} label="Browser" />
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

// Horizontal connections run between the edges of the two icons.
const Arrow = ({ from, to, y, label, below, denied, dashed }) => {
  const direction = from < to ? 1 : -1
  return (
    <g className={denied ? 'pg-denied' : 'pg-flow'}>
      <path d={`M${from + 22 * direction} ${y}H${to - 29 * direction}`} stroke="currentColor" strokeWidth="1.5" strokeDasharray={dashed ? '4 3' : undefined} />
      <path d={`M${to - 22 * direction} ${y}l${-7 * direction} -4v8Z`} fill="currentColor" />
      {label && <text x={(from + to) / 2} y={y + (below ? 19 : -9)}>{label}</text>}
    </g>
  )
}

const Overview = ({ width }) => {
  const mid = width / 2
  const roles = [
    ['Developer', 'read, write', 'user'],
    ['Analyst', 'read', 'user'],
    ['DBA', 'admin', 'user'],
    ['AI agent', 'MCP · read', 'agent'],
  ]
  const config = width * .16
  return (
    <>
      {roles.map(([label, grant, icon], i) => {
        const x = (i + .5) * width / 4
        return (
          <g key={label}>
            <DiagramNode x={x} y={44} icon={icon} label={label} />
            <text x={x} y="105" className="pg-flow">{grant}</text>
            <path d={`M${x} 116V132`} stroke="var(--accent)" strokeWidth="1.5" />
          </g>
        )
      })}
      <path d={`M${width / 8} 132H${width * 7 / 8}M${mid} 132v23m0 47v36`} stroke="var(--accent)" strokeWidth="1.5" />
      <path d={`M${mid} 158l-4-7h8Z`} fill="var(--accent)" />
      <DiagramNode x={config} y={180} icon="file" label="pgconsole.toml" />
      <Arrow from={config} to={mid} y={180} dashed />
      <DiagramNode x={mid} y={180} icon="pgconsole" />
      <text x={mid + 34} y="185" textAnchor="start">pgconsole</text>
      <text x={mid + 25} y="226" className="pg-flow">SQL</text>
      {['Dev', 'Staging', 'Prod'].map((label, i) => {
        const x = mid + (i - 1) * width * .32
        return (
          <g key={label}>
            <path d={`M${mid} 237H${x}v18`} fill="none" stroke="var(--accent)" strokeWidth="1.5" />
            <path d={`M${x} 259l-4-7h8Z`} fill="var(--accent)" />
            <DiagramNode x={x} y={281} icon="database" label={label} />
          </g>
        )
      })}
    </>
  )
}

const Networks = ({ compact }) => {
  const browser = compact ? 72 : 96
  const fork = compact ? 146 : 220
  const server = compact ? 212 : 332
  const database = compact ? 302 : 482
  return (
    <>
      <rect className="pg-network" x={compact ? 8 : 16} y="84" width={compact ? 128 : 160} height="126" rx="6" />
      <text x={browser} y="110">Corporate network</text>
      <DiagramNode x={browser} y={153} icon="browser" label="Browser" />
      <path d={`M${browser + 22} 153H${fork}M${fork} 82V224`} stroke="var(--accent)" strokeWidth="1.5" />
      {['Staging', 'Production'].map((name, i) => (
        <g key={name} transform={`translate(0 ${i * 142})`}>
          <rect className="pg-network" x={compact ? 170 : 276} y="12" width={compact ? 174 : 262} height="128" rx="6" />
          <text x={(server + database) / 2} y="38">{name} network</text>
          <path d={`M${fork} 82H${server - 28}`} stroke="var(--accent)" strokeWidth="1.5" />
          <path d={`M${server - 22} 82l-7-4v8Z`} fill="var(--accent)" />
          <text className="pg-flow" x={compact ? fork : 248} y={i === 0 ? 72 : 102}>HTTPS</text>
          <DiagramNode x={server} y={82} icon="pgconsole" label="pgconsole" />
          <Arrow from={server} to={database} y={82} label="SQL" />
          <DiagramNode x={database} y={82} icon="database" label="PostgreSQL" />
        </g>
      ))}
    </>
  )
}

const Permissions = ({ width }) => {
  const mid = width / 2
  const right = width - 54
  return (
    <>
      <DiagramNode x={54} y={63} icon="user" label="User" above />
      <Arrow from={54} to={mid} y={63} label="SQL" />
      <DiagramNode x={mid} y={63} icon="pgconsole" label="pgconsole" above />
      <Arrow from={mid} to={right} y={63} label="Execute" />
      <DiagramNode x={right} y={63} icon="database" label="PostgreSQL" above />
      <g transform={`translate(${mid} 85)`} className="pg-flow">
        <path d="M-10 0v75M10 6v75" stroke="var(--accent)" strokeWidth="1.5" />
        <path d="M-10 81l-4-7h8ZM10 0l-4 7h8Z" fill="var(--accent)" />
        <text x="-20" y="45" textAnchor="end">Check</text>
        <text x="20" y="45" textAnchor="start">Allowed</text>
      </g>
      <DiagramNode x={mid} y={188} icon="shield" label="IAM rules" />
      <Arrow from={mid} to={right} y={188} label="Denied" denied dashed />
      <DiagramNode x={right} y={188} icon="reject" label="Reject" />
    </>
  )
}

const ExternalAccess = ({ type, width, compact }) => {
  const left = compact ? 44 : 76
  const right = width - left
  const mid = width / 2
  if (type === 'direct') return (
    <>
      <DiagramNode x={width * .25} y={50} icon="browser" label="Browser" />
      <Arrow from={width * .25} to={width * .75} y={50} label="Port 9876" />
      <DiagramNode x={width * .75} y={50} icon="pgconsole" label="pgconsole" />
    </>
  )
  if (type === 'proxy') return (
    <>
      <DiagramNode x={left} y={50} icon="browser" label="Browser" />
      <Arrow from={left} to={mid} y={50} label="external_url" />
      <DiagramNode x={mid} y={50} icon="proxy" label="Reverse proxy" />
      <Arrow from={mid} to={right} y={50} label="Internal URL" />
      <DiagramNode x={right} y={50} icon="pgconsole" label="pgconsole" />
    </>
  )
  return (
    <>
      <DiagramNode x={left} y={62} icon="pgconsole" label="pgconsole" />
      <Arrow from={left} to={right - 16} y={50} label="1. Redirect" />
      <Arrow from={right - 16} to={left} y={74} label="2. Callback via external_url" below />
      <DiagramNode x={right - 16} y={62} icon="shield" label="OAuth provider" />
    </>
  )
}

const diagrams = {
  overview: [342, Overview, 'pgconsole.toml configures access for a developer (read and write), analyst (read), DBA (admin) and AI agent (read over MCP). pgconsole sends SQL to development, staging and production.'],
  networks: [294, Networks, 'A browser on the corporate network reaches staging and production over HTTPS. Each pgconsole instance connects only to its own PostgreSQL server over SQL.'],
  permissions: [252, Permissions, 'pgconsole checks user SQL against IAM rules. Allowed queries run on PostgreSQL. Denied queries are rejected before execution.'],
  direct: [116, ExternalAccess, 'The browser connects directly to pgconsole on port 9876.'],
  proxy: [116, ExternalAccess, 'The browser uses external_url to reach a reverse proxy, which forwards requests to the internal pgconsole URL.'],
  oauth: [132, ExternalAccess, 'pgconsole redirects the browser to the OAuth provider. The provider redirects it back to the callback at external_url.'],
}

export const GuideDiagram = ({ type }) => {
  const [height, Layout, description] = diagrams[type]
  return (
    <div className="not-prose pg-guide-diagram" role="img" aria-label={description}>
      {[560, 352].map(width => (
        <svg key={width} className="pg-topology" viewBox={`0 0 ${width} ${height}`} textAnchor="middle" aria-hidden="true">
          <Layout type={type} width={width} compact={width === 352} />
        </svg>
      ))}
    </div>
  )
}
