import { FileRecovery } from './components/FileRecovery';
import { MainScreen } from './components/MainScreen';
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
      return <MainScreen />;
  }
}

export default function App() {
  return (
    <AppProvider>
      <Router />
    </AppProvider>
  );
}
