import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { LandingPage } from './components/LandingPage';
import { DashboardShell } from './components/DashboardShell';
import { AuthModal } from './components/AuthModal';
import { DemoGuideModal } from './components/DemoGuideModal';
import { ToastContainer } from './components/ToastContainer';

function AppContent() {
  const { view, passwordRecovery } = useApp();
  const [authOpen, setAuthOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);

  return (
    <>
      {view === 'landing' ? (
        <LandingPage
          onOpenAuth={() => setAuthOpen(true)}
          onOpenDemoGuide={() => setDemoOpen(true)}
        />
      ) : (
        <DashboardShell
          onOpenAuth={() => setAuthOpen(true)}
          onOpenDemoGuide={() => setDemoOpen(true)}
        />
      )}
      <AuthModal
        open={authOpen || passwordRecovery}
        onClose={() => setAuthOpen(false)}
      />
      <DemoGuideModal open={demoOpen} onClose={() => setDemoOpen(false)} />
      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
