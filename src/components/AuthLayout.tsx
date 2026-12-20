import * as stylex from '@stylexjs/stylex'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import logo from '@/assets/logo-light-full.svg'
import { useSetting } from '@/hooks/useSetting'
import AuthForm from './AuthForm';

const styles = stylex.create({
  container: { width: '100%', maxWidth: '26rem', padding: '1rem', margin: 'auto' },
  logo: { maxWidth: '9rem', height: '2rem', objectFit: 'contain', marginInline: 'auto', marginBottom: '1rem' },
  cardHeader: { textAlign: 'center' },
  titleCardTitle: { fontSize: 'var(--text-title)', letterSpacing: '-0.02em', lineHeight: 'var(--line-height-xs)' },
})

interface AuthLayoutProps {
  title: string;
  description: string;
}

export default function AuthLayout({ title, description }: AuthLayoutProps) {
  const { branding } = useSetting()
  return (
    <div {...stylex.props(styles.container)}>
      <Card>
        <CardHeader xstyle={styles.cardHeader}>
          <img {...stylex.props(styles.logo)} src={branding?.logo || logo} alt={branding?.logo ? 'Logo' : 'pgconsole'} />
          <CardTitle xstyle={styles.titleCardTitle}>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>
          <AuthForm onSuccess={() => { window.location.href = '/' }} />
        </CardContent>
      </Card>
    </div>
  );
}
