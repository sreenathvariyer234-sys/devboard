import React, { useState, useContext } from 'react';
import { AuthProvider, AuthContext } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import BoardView from './pages/BoardView';

const AppContent = () => {
  const { user, loading } = useContext(AuthContext);
  const [selectedBoardId, setSelectedBoardId] = useState(null);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#070913', color: 'var(--text-muted)' }}>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.6rem', color: 'white', marginBottom: '0.5rem', fontFamily: 'Outfit' }}>Loading Workspace</h2>
          <p style={{ fontSize: '0.875rem' }}>Setting up secure connections...</p>
        </div>
      </div>
    );
  }

  // Route Flow Orchestrator
  if (!user) {
    return <AuthPage />;
  }

  if (selectedBoardId) {
    return (
      <BoardView
        boardId={selectedBoardId}
        onBack={() => setSelectedBoardId(null)}
      />
    );
  }

  return <Dashboard onSelectBoard={(id) => setSelectedBoardId(id)} />;
};

function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <AppContent />
      </SocketProvider>
    </AuthProvider>
  );
}

export default App;
