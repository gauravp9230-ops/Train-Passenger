import { useEffect, useReducer, useState } from 'react';
import {
  Info,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  User,
} from 'lucide-react';
import { createInitialState } from './data/initialState';
import { systemReducer } from './engine/reducer';
import { formatSimClock } from './engine/rules';
import type { ViewMode } from './types';
import { ControlRoomView } from './components/ControlRoomView';
import { PassengerView } from './components/PassengerView';
import { StaffView } from './components/StaffView';

export default function App() {
  const [state, dispatch] = useReducer(systemReducer, undefined, createInitialState);
  const [view, setView] = useState<ViewMode>('passenger');

  // Run simulation timer (ticks every 1000ms at 1x, 500ms at 2x)
  useEffect(() => {
    if (!state.simRunning) return;
    const intervalMs = state.simSpeed === 2 ? 500 : 1000;
    const timer = window.setInterval(() => {
      dispatch({ type: 'TICK_SIM' });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [state.simRunning, state.simSpeed]);

  // Auto-dismiss transient feedback toast
  useEffect(() => {
    if (!state.lastToast) return;
    const timer = window.setTimeout(() => {
      dispatch({ type: 'DISMISS_TOAST' });
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [state.lastToast]);

  const openAlertsCount = state.alerts.filter((a) => !a.resolved).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6F8] text-[#0F1B26]">
      {/* Clean single-row top header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#D6DCE2]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0F1B26] whitespace-nowrap shrink-0">
              ClearBoard
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs font-medium text-[#415161] shrink-0">
            <span className="hidden sm:inline whitespace-nowrap">
              Exit first, then board
            </span>
            <span className="hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-num text-[#0F1B26] font-semibold whitespace-nowrap">
              Sim {formatSimClock(state.simSec)}
            </span>
          </div>
        </div>
      </header>

      {/* Workspace toolbar: View switch + Simulation controls */}
      <div className="bg-white border-b border-[#E2E7EC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          {/* Simple 3-view switcher */}
          <nav
            aria-label="Switch view"
            className="grid grid-cols-3 sm:inline-flex gap-1 p-1 bg-[#EEF2F6] rounded-lg"
          >
            <button
              type="button"
              onClick={() => setView('passenger')}
              aria-pressed={view === 'passenger'}
              className={`min-h-[42px] px-3 sm:px-4 py-2 rounded-md text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                view === 'passenger'
                  ? 'bg-white text-[#0F1B26] shadow-sm'
                  : 'text-[#415161] hover:text-[#0F1B26]'
              }`}
            >
              <User className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Passenger</span>
            </button>

            <button
              type="button"
              onClick={() => setView('staff')}
              aria-pressed={view === 'staff'}
              className={`min-h-[42px] px-3 sm:px-4 py-2 rounded-md text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                view === 'staff'
                  ? 'bg-white text-[#0F1B26] shadow-sm'
                  : 'text-[#415161] hover:text-[#0F1B26]'
              }`}
            >
              <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Staff</span>
            </button>

            <button
              type="button"
              onClick={() => setView('control')}
              aria-pressed={view === 'control'}
              className={`min-h-[42px] px-3 sm:px-4 py-2 rounded-md text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                view === 'control'
                  ? 'bg-white text-[#0F1B26] shadow-sm'
                  : 'text-[#415161] hover:text-[#0F1B26]'
              }`}
            >
              <Monitor className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Control{openAlertsCount > 0 ? ` (${openAlertsCount})` : ''}
              </span>
            </button>
          </nav>

          {/* Run / Pause / Reset simulation controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                dispatch({
                  type: 'SET_SIM_RUNNING',
                  running: !state.simRunning,
                })
              }
              className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
                state.simRunning
                  ? 'bg-[#B45309] hover:bg-[#92400E] text-white'
                  : 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white'
              }`}
            >
              {state.simRunning ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pause simulation</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Run simulation</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                dispatch({
                  type: 'SET_SIM_SPEED',
                  speed: state.simSpeed === 1 ? 2 : 1,
                })
              }
              aria-label={`Simulation speed ${state.simSpeed}x. Click to toggle.`}
              className="min-h-[44px] px-3 py-2 rounded-lg bg-[#EEF2F6] hover:bg-[#DFE6EE] text-[#0F1B26] font-mono-num text-sm font-semibold whitespace-nowrap"
            >
              {state.simSpeed}x
            </button>

            <button
              type="button"
              onClick={() => dispatch({ type: 'RESET_SIM' })}
              className="min-h-[44px] px-3.5 py-2 rounded-lg bg-white hover:bg-[#EEF2F6] border border-[#CBD5E1] text-[#0F1B26] text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Transient cross-view confirmation banner */}
      {state.lastToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-40 bg-[#0F1B26] text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium"
        >
          <ShieldCheck className="w-4 h-4 text-[#86EFAC] shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1">{state.lastToast.text}</span>
          <button
            type="button"
            onClick={() => dispatch({ type: 'DISMISS_TOAST' })}
            className="text-xs font-semibold text-slate-300 hover:text-white px-2 py-1"
          >
            OK
          </button>
        </div>
      )}

      {/* Main content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5">
        {view === 'passenger' && (
          <PassengerView state={state} dispatch={dispatch} />
        )}
        {view === 'staff' && <StaffView state={state} dispatch={dispatch} />}
        {view === 'control' && (
          <ControlRoomView state={state} dispatch={dispatch} />
        )}
      </main>

      {/* Prototype notice footer */}
      <footer className="bg-white border-t border-[#D6DCE2] mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#415161]">
          <div className="flex items-start sm:items-center gap-2">
            <Info className="w-4 h-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
            <span>
              <strong>Prototype only:</strong> Uses invented in-memory sample data (3 platforms, 4 trains, 8 coaches each). Does not control real doors or signals.
            </span>
          </div>
          <span className="whitespace-nowrap">No login · No personal data</span>
        </div>
      </footer>
    </div>
  );
}
