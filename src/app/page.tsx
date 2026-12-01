'use client';

import { useState } from 'react';
import { Coach } from '@/types/gym';
import PinLogin from '@/components/PinLogin';
import Dashboard from '@/components/Dashboard';

export default function Home() {
  const [loggedCoach, setLoggedCoach] = useState<Coach | null>(null);

  if (!loggedCoach) {
    return <PinLogin onLoginSuccess={(coach) => setLoggedCoach(coach)} />;
  }

  return <Dashboard coach={loggedCoach} onLogout={() => setLoggedCoach(null)} />;
}