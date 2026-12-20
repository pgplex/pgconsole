import { useEffect, useMemo, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import SignIn from './components/SignIn';
import Header from './components/Header';
import { ConsoleControls } from './components/ConsoleControls';
import { DeploymentSwitcher } from './components/DeploymentSwitcher';
import { useSession } from './lib/auth-client';
import { SQLEditorLayout } from './components/sql-editor';
import AuditLog from './pages/AuditLog';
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
      <div className="flex h-screen w-screen items-center justify-center bg-white">
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  // Show error screen when server is unreachable
  if (serverError) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-white">
        <div className="text-center space-y-4 max-w-md px-4">
          <AlertCircle className="mx-auto text-red-500" size={48} />
          <h1 className="text-xl font-semibold text-gray-900">Cannot connect to server</h1>
          <p className="text-gray-600">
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
  const hasDeploymentSwitcher = !!deployments?.length;
  // Reserve the footer placement while the editor loads to avoid a flash in the header.
  const controlsInSidebar = hasDeploymentSwitcher && isEditorRoute && (editorLoading || validTarget);
  const controls = (
    <ConsoleControls
      user={user}
      isOwner={isOwner}
      branding={branding}
      inSidebar={controlsInSidebar}
      auditTarget={isEditorRoute && validTarget ? { connectionId: selectedConnectionId, database: multi ? database : undefined } : undefined}
    />
  );

  return (
    <ToastProvider>
      <div className="fixed inset-0 flex flex-col overflow-hidden bg-white">
        {!isSignInRoute && demo && <DemoBanner />}
        {!isSignInRoute && banner?.text && (
          <Banner text={banner.text} link={banner.link} color={banner.color} />
        )}
        {!isSignInRoute && (
          <Header selectedConnectionId={selectedConnectionId} database={isEditorRoute ? database : undefined}>
            {hasDeploymentSwitcher && <DeploymentSwitcher deployments={deployments} />}
            {!controlsInSidebar && controls}
          </Header>
        )}
        <div className="flex flex-1 overflow-hidden">
          <Routes>
            <Route path="/" element={
              editorLoading || !connection ? (
                <div className="m-auto text-sm text-muted-foreground">{connections?.length === 0 ? 'No connections' : 'Loading…'}</div>
              ) : !validTarget ? (
                <div className="m-auto w-80 max-w-full space-y-3 p-4 text-sm">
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
                  sidebarFooter={controlsInSidebar ? controls : null}
                  databases={multi ? databases : undefined}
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
              <AuditLog connectionId={selectedConnectionId} />
            } />
            <Route path="/signin" element={
              <div className="flex flex-1 items-center justify-center">
                <SignIn />
              </div>
            } />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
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
