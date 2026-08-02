import { FileRecovery } from './components/FileRecovery';
import { Onboarding } from './components/Onboarding';
import { AppProvider, useApp } from './state/AppContext';

function Router() {
  const { state } = useApp();

  switch (state.status) {
    case 'bootstrapping':
      return <main className="screen screen-centered">Loading…</main>;
    case 'onboarding':
      return <Onboarding />;
    case 'needs-permission':
    case 'recovery-choice':
      return <FileRecovery />;
    case 'error':
      return <Onboarding />;
    default:
      // 'ready' — replaced by the main screen in Task 19.
      return <main className="screen">Ready</main>;
  }
}

export default function App() {
  return (
    <AppProvider>
      <Router />
    </AppProvider>
  );
}
