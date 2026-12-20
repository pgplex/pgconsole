import * as stylex from '@stylexjs/stylex'
import selectors from './App.module.css'
import { cn } from '@/lib/utils'
import { useEffect, useMemo, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import SignIn from './components/SignIn';
import Header from './components/Header';
import { ConsoleControls } from './components/ConsoleControls';
import { useSession } from './lib/auth-client';
import { SQLEditorLayout } from './components/sql-editor';
import AuditLog from './pages/AuditLog';
import { buildEditorSearchParams } from './lib/url';
import { databaseKey } from './lib/database-target';
import { DatabaseSelector } from './components/sql-editor/DatabaseSelector';
import { useConnections, useDatabases } from './hooks/useQuery';
import { ToastProvider, toastManager } from './components/ui/toast';
import { useEditorTabs } from './components/sql-editor/hooks/useEditorTabs';
import { useEditorNavigation } from './hooks/useEditorNavigation';
import { Button } from './components/ui/button';
import { Banner } from './components/Banner';
import { useSetting } from './hooks/useSetting';
import { DemoBanner } from './components/DemoBanner';

const styles = stylex.create({
  statusScreen: {
    display: 'flex',
    height: '100vh',
    width: '100vw',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--color-white)',
  },
  subtleText: { color: 'var(--color-gray-600)' },
  serverError: { textAlign: 'center', maxWidth: '28rem', paddingInline: '1rem' },
  alertCircle: { marginInline: 'auto', color: 'var(--color-red-500)' },
  errorHeading: {
    fontSize: '1.25rem',
    lineHeight: 1.4,
    fontWeight: 600,
    color: 'var(--color-gray-900)',
  },
  shell: {
    position: 'fixed',
    inset: '0',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    backgroundColor: 'var(--color-white)',
  },
  workspace: { display: 'flex', flex: '1 1 0%', overflow: 'hidden' },
  loading: { margin: 'auto', fontSize: '0.875rem', lineHeight: 'var(--line-height-sm)', color: 'var(--muted-foreground)' },
  databaseError: {
    margin: 'auto',
    width: '20rem',
    maxWidth: '100%',
    padding: '1rem',
    fontSize: '0.875rem',
    lineHeight: 'var(--line-height-sm)',
  },
  signIn: { display: 'flex', flex: '1 1 0%', overflowY: 'auto', backgroundColor: 'var(--sidebar)' },
})

function AppLayout() {
  const { user, isPending: sessionPending, serverError, authEnabled, deployments, isOwner } = useSession();
  const { data: connections, isLoading: loadingConnections } = useConnections();
  const { banner, demo, branding } = useSetting();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const hasShownInvalidToast = useRef(false);

  const connectionIdFromUrl = searchParams.get('connectionId');
  const isEditorRoute = location.pathname === '/';
  const isAuditLogRoute = location.pathname === '/audit-log';
  const isSignInRoute = location.pathname === '/signin';
  // Routes that are scoped to a connection via the connectionId query param.
  const isConnectionScopedRoute = isEditorRoute || isAuditLogRoute;

  const selectedConnectionId = (() => {
    if (!connections || connections.length === 0) return '';
    if (connectionIdFromUrl && connections.some(c => c.id === connectionIdFromUrl)) {
      return connectionIdFromUrl;
    }
    return connections[0].id;
  })();

  const connection = connections?.find(c => c.id === selectedConnectionId);
  const multi = !!connection?.multiDatabase;
  const database = searchParams.get('database') ?? connection?.database ?? '';
  const target = useMemo(() => ({ connectionId: selectedConnectionId, database }), [selectedConnectionId, database]);
  const databases = useDatabases(selectedConnectionId, multi && isEditorRoute);
  const validTarget = !!connection && connectionIdFromUrl === selectedConnectionId &&
    (multi ? !!databases.data?.includes(database) : database === connection.database);
  const navigation = useEditorNavigation(target, isEditorRoute && validTarget);
  const workspace = databaseKey(target);
  const editorTabs = useEditorTabs(workspace, !!connections?.length);

  // Validate connection ID and redirect if invalid
  useEffect(() => {
    if (!connections || connections.length === 0 || !isConnectionScopedRoute) return;

    const isValidConnection = connectionIdFromUrl && connections.some(c => c.id === connectionIdFromUrl);

    // Reset the once-per-invalid guard whenever we land on a valid connection,
    // so a later invalid connectionId (on any scoped route) surfaces its toast.
    if (isValidConnection) {
      if (isEditorRoute && multi && !searchParams.has('database')) {
        const params = new URLSearchParams(searchParams);
        params.set('database', database);
        navigate(`/?${params}`, { replace: true });
      }
      hasShownInvalidToast.current = false;
      return;
    }

    if (!connectionIdFromUrl) {
      navigate(`${location.pathname}?connectionId=${encodeURIComponent(connections[0].id)}`, { replace: true });
    } else {
      if (!hasShownInvalidToast.current) {
        hasShownInvalidToast.current = true;
        toastManager.add({
          title: 'Connection not found',
          description: `Connection "${connectionIdFromUrl}" does not exist`,
          type: 'error',
        });
      }
      navigate(`${location.pathname}?connectionId=${encodeURIComponent(connections[0].id)}`, { replace: true });
    }
  }, [connections, connectionIdFromUrl, isConnectionScopedRoute, location.pathname, navigate, isEditorRoute, multi, database, searchParams]);

  if (sessionPending) {
    return (
      <div {...stylex.props(styles.statusScreen)}>
        <div {...stylex.props(styles.subtleText)}>Loading...</div>
      </div>
    );
  }

  // Show error screen when server is unreachable
  if (serverError) {
    return (
      <div {...stylex.props(styles.statusScreen)}>
        <div className={cn(styles.serverError, selectors.serverError)}>
          <AlertCircle {...stylex.props(styles.alertCircle)} size={48} />
          <h1 {...stylex.props(styles.errorHeading)}>Cannot connect to server</h1>
          <p {...stylex.props(styles.subtleText)}>
            The backend server is not responding. Please make sure the server is running.
          </p>
          <Button onClick={() => window.location.reload()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const needsAuth = authEnabled && !user;

  // Redirect to signin if auth is required but user not logged in
  if (needsAuth && !isSignInRoute) {
    return <Navigate to="/signin" replace />;
  }

  // Redirect away from signin if already logged in
  if (user && isSignInRoute) {
    return <Navigate to="/" replace />;
  }

  const editorLoading = loadingConnections || (!!connection && connectionIdFromUrl !== selectedConnectionId) || (multi && databases.isLoading);
  const controlsInSidebar = isEditorRoute && (editorLoading || validTarget);
  const targetSearch = selectedConnectionId
    ? `?${buildEditorSearchParams({ connectionId: selectedConnectionId, database: multi ? database : undefined })}`
    : '';
  const editorUrl = isEditorRoute ? `/${location.search}` : location.state?.editorUrl ?? `/${targetSearch}`;
  const controls = (
    <ConsoleControls
      user={user}
      isOwner={isOwner}
      inSidebar={controlsInSidebar}
      auditUrl={isEditorRoute ? `/audit-log${targetSearch}` : undefined}
    />
  );

  return (
    <ToastProvider>
      <div {...stylex.props(styles.shell)}>
        {!isSignInRoute && demo && <DemoBanner />}
        {!isSignInRoute && banner?.text && (
          <Banner text={banner.text} link={banner.link} color={banner.color} />
        )}
        {!isSignInRoute && (
          <Header
            editorUrl={editorUrl}
            selectedConnectionId={selectedConnectionId}
            database={multi ? database : undefined}
            branding={branding}
            deployments={deployments}
          >
            {!controlsInSidebar && controls}
          </Header>
        )}
        <main {...stylex.props(styles.workspace)}>
          <Routes>
            <Route path="/" element={
              editorLoading || !connection ? (
                <div {...stylex.props(styles.loading)}>{connections?.length === 0 ? 'No connections' : 'Loading…'}</div>
              ) : !validTarget ? (
                <div className={cn(styles.databaseError, selectors.databaseError)}>
                  <p role="alert">{databases.error?.message ?? (databases.data?.length === 0
                    ? 'No databases available.'
                    : `Database “${database}” is unavailable.`)}</p>
                  {multi && !!databases.data?.length && <DatabaseSelector target={target} databases={databases.data} />}
                  {multi
                    ? <Button size="sm" variant="outline" disabled={databases.isFetching} onClick={() => databases.refetch()}>Retry</Button>
                    : <Button size="sm" onClick={() => navigate(`/?connectionId=${encodeURIComponent(selectedConnectionId)}`)}>Open {connection.database}</Button>}
                </div>
              ) : (
                <SQLEditorLayout
                  key={workspace}
                  target={target}
                  databases={multi ? databases : undefined}
                  sidebarFooter={controls}
                  editorTabs={editorTabs}
                  selectedSchema={navigation.schema}
                  selectedObject={navigation.object}
                  onSchemaChange={navigation.setSchema}
                  onObjectSelect={navigation.setObject}
                  schemas={navigation.schemas}
                  tables={navigation.tables}
                  isSchemasLoading={navigation.isSchemasLoading}
                  isTablesLoading={navigation.isTablesLoading}
                  isSchemasRefetching={navigation.isSchemasRefetching}
                  isTablesRefetching={navigation.isTablesRefetching}
                  schemasError={navigation.schemasError}
                  tablesError={navigation.tablesError}
                />
              )} />
            <Route path="/audit-log" element={
              <AuditLog connectionId={selectedConnectionId} editorUrl={editorUrl} />
            } />
            <Route path="/signin" element={
              <div {...stylex.props(styles.signIn)}>
                <SignIn />
              </div>
            } />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </ToastProvider>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}

export default App;
