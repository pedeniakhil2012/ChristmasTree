import React, { useState } from 'react';
import FaceLoginGate from './components/FaceLoginGate';
import PhoneCameraBroadcaster from './components/PhoneCameraBroadcaster';
import SecurityDashboard from './components/SecurityDashboard';

export default function App() {
  const [appMode, setAppMode] = useState('viewer'); // 'viewer' | 'camera'
  const [authUser, setAuthUser] = useState(null);

  if (appMode === 'camera') {
    return <PhoneCameraBroadcaster onBackToViewer={() => setAppMode('viewer')} />;
  }

  if (!authUser) {
    return (
      <FaceLoginGate
        onAuthenticated={(user) => setAuthUser(user)}
        onSwitchToCameraMode={() => setAppMode('camera')}
      />
    );
  }

  return (
    <SecurityDashboard
      userName={authUser.name}
      onLogout={() => setAuthUser(null)}
      onSwitchToCameraMode={() => setAppMode('camera')}
    />
  );
}
