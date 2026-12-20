import * as stylex from '@stylexjs/stylex'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import AuthForm from './AuthForm';

const styles = stylex.create({
  container: { width: '100%', maxWidth: '28rem', padding: '1rem' },
  cardHeader: { textAlign: 'center' },
  titleCardTitle: { fontSize: '1.5rem', lineHeight: 'var(--line-height-xs)' },
})

interface AuthLayoutProps {
  title: string;
  description: string;
}

export default function AuthLayout({ title, description }: AuthLayoutProps) {
  return (
    <div {...stylex.props(styles.container)}>
      <Card>
        <CardHeader xstyle={styles.cardHeader}>
          <CardTitle xstyle={styles.titleCardTitle}>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <AuthForm onSuccess={() => { window.location.href = '/' }} />
        </CardContent>
      </Card>
    </div>
  );
}
