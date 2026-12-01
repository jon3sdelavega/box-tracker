'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Coach } from '@/types/gym';
import { Delete, Dumbbell, Lock } from 'lucide-react';

interface PinLoginProps {
  onLoginSuccess: (coach: Coach) => void;
}

export default function PinLogin({ onLoginSuccess }: PinLoginProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleDigit = async (digit: string) => {
    if (pin.length >= 4 || loading) return;
    setError('');
    const nextPin = pin + digit;
    setPin(nextPin);

    if (nextPin.length === 4) {
      setLoading(true);
      const { data, error: dbError } = await supabase
        .from('coaches')
        .select('*')
        .eq('pin', nextPin)
        .single();

      setLoading(false);

      if (dbError || !data) {
        setError('PIN incorrecto. Intentá de nuevo.');
        setTimeout(() => setPin(''), 400);
        return;
      }

      onLoginSuccess(data as Coach);
    }
  };

  const handleDelete = () => {
    if (loading) return;
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-3xl p-8 shadow-2xl">
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mb-3">
            <Dumbbell className="w-7 h-7 text-amber-400" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">BOX TRACKER</h1>
          <p className="text-sm text-zinc-400 mt-1 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" /> Acceso exclusivo Coaches
          </p>
        </div>

        {/* Indicadores de los 4 dígitos */}
        <div className="flex justify-center gap-4 my-6">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full transition-all duration-150 ${
                idx < pin.length
                  ? 'bg-amber-400 scale-110 shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                  : 'bg-zinc-800 border border-zinc-700'
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-center text-red-400 text-sm mb-4 font-medium">
            {error}
          </p>
        )}

        {/* Panel numérico */}
        <div className="grid grid-cols-3 gap-3">
          {digits.map((digit) => (
            <button
              key={digit}
              onClick={() => handleDigit(digit)}
              disabled={loading}
              className="h-16 rounded-2xl bg-zinc-800/80 hover:bg-zinc-700 active:scale-95 text-2xl font-semibold transition flex items-center justify-center border border-zinc-700/50"
            >
              {digit}
            </button>
          ))}
          <div />
          <button
            onClick={() => handleDigit('0')}
            disabled={loading}
            className="h-16 rounded-2xl bg-zinc-800/80 hover:bg-zinc-700 active:scale-95 text-2xl font-semibold transition flex items-center justify-center border border-zinc-700/50"
          >
            0
          </button>
          <button
            onClick={handleDelete}
            disabled={loading}
            aria-label="Borrar"
            className="h-16 rounded-2xl bg-zinc-800/40 hover:bg-zinc-800 active:scale-95 text-zinc-400 hover:text-zinc-100 transition flex items-center justify-center"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
}