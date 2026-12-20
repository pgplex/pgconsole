import * as stylex from '@stylexjs/stylex'
import selectors from './OrgSettings.module.css'
import { useParams } from 'react-router-dom'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'

const styles = stylex.create({
  scrollRegion: {
    flex: '1 1 0%',
    backgroundColor: 'var(--color-white)',
    color: 'var(--color-gray-900)',
    overflow: 'auto',
  },
  container: { maxWidth: '56rem', marginInline: 'auto', padding: '2rem' },
  organizationSettingsH1: {
    fontSize: '1.875rem',
    lineHeight: 1.2,
    fontWeight: 700,
    marginBottom: '0.5rem',
  },
  summary: { color: 'var(--color-gray-600)', marginBottom: '2rem' },
  slugHelp: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--muted-foreground)' },
  description: {
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
    color: 'var(--muted-foreground)',
    marginBottom: '1rem',
  },
  dangerZoneCardTitle: { color: 'var(--destructive)' },
  deleteOrganizationH4: { fontWeight: 500, marginBottom: '0.5rem' },
})

export default function OrgSettings() {
  const { orgSlug } = useParams<{ orgSlug: string }>()

  return (
    <div {...stylex.props(styles.scrollRegion)}>
      <div {...stylex.props(styles.container)}>
        <h1 {...stylex.props(styles.organizationSettingsH1)}>Organization Settings</h1>
        <p {...stylex.props(styles.summary)}>
          Manage organization settings and preferences
        </p>

        <div className={selectors.section}>
          {/* General Settings */}
          <Card>
            <CardHeader>
              <CardTitle>General</CardTitle>
            </CardHeader>
            <CardContent xstyle={selectors.section}>
              <div className={selectors.field}>
                <Label htmlFor="org-name">Organization Name</Label>
                <Input
                  id="org-name"
                  placeholder="Enter organization name"
                  defaultValue={orgSlug}
                />
              </div>

              <div className={selectors.field}>
                <Label htmlFor="org-slug">Organization Slug</Label>
                <Input
                  id="org-slug"
                  placeholder="organization-slug"
                  defaultValue={orgSlug}
                  disabled
                />
                <p {...stylex.props(styles.slugHelp)}>
                  The slug cannot be changed after creation
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Members */}
          <Card>
            <CardHeader>
              <CardTitle>Members</CardTitle>
            </CardHeader>
            <CardContent>
              <p {...stylex.props(styles.description)}>
                Manage organization members and their roles
              </p>
              <Button variant="outline">Manage Members</Button>
            </CardContent>
          </Card>

          {/* Danger Zone */}
          <Card>
            <CardHeader>
              <CardTitle xstyle={styles.dangerZoneCardTitle}>Danger Zone</CardTitle>
            </CardHeader>
            <CardContent>
              <div className={selectors.dangerZone}>
                <div>
                  <h4 {...stylex.props(styles.deleteOrganizationH4)}>Delete Organization</h4>
                  <p {...stylex.props(styles.description)}>
                    Once you delete an organization, there is no going back. Please be certain.
                  </p>
                  <Button variant="destructive">Delete Organization</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
