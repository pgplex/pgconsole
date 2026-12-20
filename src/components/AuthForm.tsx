import * as stylex from '@stylexjs/stylex'
import selectors from './AuthForm.module.css'
import { useState, useEffect, type ReactNode } from 'react';
import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { signIn, getProviders, type AuthProvider } from '@/lib/auth-client';
import GoogleIcon from './GoogleIcon';
import OktaIcon from './OktaIcon';

const styles = stylex.create({
  fullWidth: { width: '100%' },
  labelText: { marginLeft: '0.5rem' },
  divider: { position: 'relative' },
  dividerLine: { position: 'absolute', inset: '0', display: 'flex', alignItems: 'center' },
  rule: { width: '100%', borderTopWidth: '1px' },
  dividerLabel: {
    position: 'relative',
    display: 'flex',
    justifyContent: 'center',
    fontSize: '0.75rem',
    lineHeight: 'var(--line-height-xs)',
    textTransform: 'uppercase',
  },
  dividerText: {
    backgroundColor: 'var(--color-white)',
    paddingInline: '0.5rem',
    color: 'var(--muted-foreground)',
  },
  errorBlock: { fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--color-red-600)' },
})

const oauthProviders: Record<string, { icon: ReactNode; label: string; path: string }> = {
  google: { icon: <GoogleIcon />, label: 'Continue with Google', path: '/api/auth/google' },
  keycloak: { icon: <KeyRound size={20} />, label: 'Continue with Keycloak', path: '/api/auth/keycloak' },
  okta: { icon: <OktaIcon />, label: 'Continue with Okta', path: '/api/auth/okta' },
  oidc: { icon: <KeyRound size={20} />, label: 'Continue with SSO', path: '/api/auth/oidc' },
};

interface AuthFormProps {
  onSuccess: () => void;
}

export default function AuthForm({ onSuccess }: AuthFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [providers, setProviders] = useState<AuthProvider[]>([]);

  useEffect(() => {
    getProviders().then(setProviders);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const err = await signIn(email, password);
    setLoading(false);

    if (err) {
      setError(err);
      return;
    }
    onSuccess();
  };

  const hasBasic = providers.some((p) => p.name === 'basic');
  const oauthEntries = providers
    .filter((p) => p.name !== 'basic' && p.name in oauthProviders)
    .map((p) => ({
      key: p.name,
      ...oauthProviders[p.name],
      ...(p.label ? { label: `Continue with ${p.label}` } : {}),
    }));
  const hasOAuth = oauthEntries.length > 0;

  if (providers.length === 0) {
    return null;
  }

  return (
    <div className={selectors.stack}>
      {oauthEntries.map(({ key, icon, label, path }) => (
        <div key={key}>
          <Button
            onClick={() => { window.location.href = path; }}
            variant="outline"
            xstyle={styles.fullWidth}
            size="lg"
          >
            {icon}
            <span {...stylex.props(styles.labelText)}>{label}</span>
          </Button>
        </div>
      ))}

      {hasOAuth && hasBasic && (
        <div {...stylex.props(styles.divider)}>
          <div {...stylex.props(styles.dividerLine)}>
            <span {...stylex.props(styles.rule)} />
          </div>
          <div {...stylex.props(styles.dividerLabel)}>
            <span {...stylex.props(styles.dividerText)}>or</span>
          </div>
        </div>
      )}

      {hasBasic && (
        <form onSubmit={handleSubmit} className={selectors.stack}>
          <div className={selectors.field}>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              autoComplete="username"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className={selectors.field}>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              autoComplete="current-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && <div role="alert" {...stylex.props(styles.errorBlock)}>{error}</div>}
          <Button type="submit" xstyle={styles.fullWidth} size="lg" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>
      )}
    </div>
  );
}
