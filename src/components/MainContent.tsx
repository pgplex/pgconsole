import * as stylex from '@stylexjs/stylex'
import { Card, CardHeader, CardTitle, CardDescription } from './ui/card'

const styles = stylex.create({
  scrollRegion: {
    flex: '1 1 0%',
    backgroundColor: 'var(--color-white)',
    color: 'var(--color-gray-900)',
    overflow: 'auto',
  },
  content: { padding: '2rem' },
  welcomeToYourWorkspaceH1: {
    fontSize: '1.875rem',
    lineHeight: 1.2,
    fontWeight: 700,
    marginBottom: '1rem',
  },
  startBySelectingAP: { color: 'var(--color-gray-600)', marginBottom: '1.5rem' },
  panel: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'repeat(1, minmax(0, 1fr))',
      '@media (width >= 48rem)': 'repeat(2, minmax(0, 1fr))',
    },
    gap: '1rem',
    marginTop: '2rem',
  },
})

export default function MainContent() {
  return (
    <div {...stylex.props(styles.scrollRegion)}>
      <div {...stylex.props(styles.content)}>
        <h1 {...stylex.props(styles.welcomeToYourWorkspaceH1)}>Welcome to Your Workspace</h1>
        <p {...stylex.props(styles.startBySelectingAP)}>
          Start by selecting a file from the explorer or create a new file.
        </p>

        <div {...stylex.props(styles.panel)}>
          <Card>
            <CardHeader>
              <CardTitle>Quick Start</CardTitle>
              <CardDescription>
                Open a file from the explorer to get started with editing.
              </CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Files</CardTitle>
              <CardDescription>
                No recent files yet.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    </div>
  )
}
