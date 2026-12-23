import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Clock,
  Columns2,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  boardingGroupLabel,
  canStaffConfirmClear,
  formatCountdown,
  formatSimClock,
  getAverageAlightingTime,
  getTotalWaiting,
  phaseLabel,
} from '../engine/rules';
import type { AppAction, SystemState } from '../types';
import { CoachStrip } from './CoachStrip';

interface ControlRoomViewProps {
  state: SystemState;
  dispatch: (action: AppAction) => void;
}

const ANNOUNCEMENT_PRESETS = [
  'Please stand in the marked zones beside the doors and let exiting passengers off first.',
  'Priority passengers (elderly, disabled, pregnant, with infants) board first when the green signal appears.',
  'Thank you for waiting calmly. Trains will hold briefly so everyone can exit and board safely.',
  'Coach C3 is very busy. Standard ticket holders are welcome to use quieter Coach C6.',
];

export function ControlRoomView({ state, dispatch }: ControlRoomViewProps) {
  const [announceTarget, setAnnounceTarget] = useState<'all' | string>('all');
  const [announceText, setAnnounceText] = useState('');

  const avgAlighting = getAverageAlightingTime(state.metrics.alightingDurationsSec);
  const openAlerts = state.alerts.filter((a) => !a.resolved);
  const heldCount = state.trains.filter((t) => t.heldByController).length;

  const selectedTrain =
    state.trains.find((t) => t.id === state.selectedControlTrainId) ??
    state.trains[0];
  const selectedCoach =
    selectedTrain.coaches.find((c) => c.id === state.selectedControlCoachId) ??
    selectedTrain.coaches[0];
  const confirmCheck = canStaffConfirmClear(selectedCoach);

  return (
    <div className="space-y-5">
      {/* Top KPI summary row */}
      <section
        aria-label="Station performance summary"
        className="bg-white border border-[#D6DCE2] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[#E2E7EC]"
      >
        <div className="p-4 sm:p-5">
          <div className="text-xs font-semibold text-[#415161]">
            Avg alighting time
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-semibold text-[#0F1B26] mt-1">
            {avgAlighting !== null ? `${avgAlighting}s` : '—'}
          </div>
          <div className="text-xs text-[#5A6B7C] mt-0.5">
            {state.metrics.alightingDurationsSec.length} coach exits measured
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-semibold text-[#415161]">
            Early-boarding incidents
          </div>
          <div
            className={`font-mono-num text-2xl sm:text-3xl font-semibold mt-1 ${
              state.metrics.earlyBoardingIncidents > 0
                ? 'text-[#B91C1C]'
                : 'text-[#15803D]'
            }`}
          >
            {state.metrics.earlyBoardingIncidents}
          </div>
          <div className="text-xs text-[#5A6B7C] mt-0.5">
            Doorway blockages: {state.metrics.blockagesReported}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-semibold text-[#415161]">
            Open alerts
          </div>
          <div
            className={`font-mono-num text-2xl sm:text-3xl font-semibold mt-1 ${
              openAlerts.some((a) => a.severity === 'critical')
                ? 'text-[#B91C1C]'
                : openAlerts.length > 0
                ? 'text-[#B45309]'
                : 'text-[#15803D]'
            }`}
          >
            {openAlerts.length}
          </div>
          <div className="text-xs text-[#5A6B7C] mt-0.5">
            {openAlerts.filter((a) => a.severity === 'critical').length} critical
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-semibold text-[#415161]">
            Trains held now
          </div>
          <div className="font-mono-num text-2xl sm:text-3xl font-semibold text-[#0F1B26] mt-1">
            {heldCount}
          </div>
          <div className="text-xs text-[#5A6B7C] mt-0.5">
            Total holds today: {state.metrics.trainsHeldCount}
          </div>
        </div>
      </section>

      {/* Main 12-col control room grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 8 cols: All Platforms & Trains + Coach-by-coach detail */}
        <div className="xl:col-span-8 space-y-5">
          {/* All platforms at a glance */}
          <section className="space-y-3" aria-label="All platforms at a glance">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-[#0F1B26]">
                All platforms at a glance (3 platforms · 4 trains · 8 coaches each)
              </h2>
              <span className="text-xs text-[#415161]">
                Tap any coach to inspect or adjust
              </span>
            </div>

            {state.trains.map((train) => {
              const plat =
                state.platforms.find((p) => p.id === train.platformId) ??
                state.platforms[0];
              const isSelectedTrain = train.id === selectedTrain.id;
              const exitingTotal = train.coaches.reduce(
                (sum, c) => sum + c.exitingRemaining,
                0
              );
              const highCrowdCoaches = train.coaches.filter(
                (c) => c.crowdLevel === 'High'
              ).length;

              return (
                <div
                  key={train.id}
                  className={`bg-white rounded-xl border p-4 space-y-3 ${
                    isSelectedTrain
                      ? 'border-[#0F1B26] ring-1 ring-[#0F1B26]'
                      : 'border-[#D6DCE2]'
                  }`}
                >
                  {/* Train header & controls */}
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-[#415161]">
                        <span>{plat.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num text-[#0F1B26]">
                          {train.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{train.destination}</span>
                        {train.delayMin > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#B45309]">
                              +{train.delayMin} min delay
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex flex-wrap items-baseline gap-2 mt-0.5">
                        <h3 className="font-display text-lg font-extrabold text-[#0F1B26]">
                          {train.name}
                        </h3>
                        <span
                          className={`text-xs font-bold ${
                            train.heldByController
                              ? 'text-[#B45309]'
                              : train.status === 'departed'
                              ? 'text-[#475569]'
                              : train.status === 'docked'
                              ? 'text-[#15803D]'
                              : 'text-[#1D4ED8]'
                          }`}
                        >
                          {train.heldByController
                            ? 'Held by controller'
                            : train.status === 'docked'
                            ? 'At platform'
                            : train.status === 'approaching'
                            ? 'Approaching'
                            : train.status === 'closing'
                            ? 'Closing doors'
                            : train.status === 'scheduled'
                            ? 'Scheduled'
                            : 'Departed'}
                        </span>
                      </div>
                      <div className="text-xs text-[#415161] mt-0.5 font-mono-num">
                        Exit remaining: {exitingTotal} · High-crowd coaches:{' '}
                        {highCrowdCoaches} · Departs in{' '}
                        {formatCountdown(train.departureInSec)}
                      </div>
                    </div>

                    {/* Hold / Release / Delay / Platform change */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {train.status !== 'departed' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              dispatch({
                                type: 'TOGGLE_HOLD_TRAIN',
                                trainId: train.id,
                              })
                            }
                            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                              train.heldByController
                                ? 'bg-[#15803D] hover:bg-[#166534] text-white'
                                : 'bg-[#B45309] hover:bg-[#92400E] text-white'
                            }`}
                          >
                            {train.heldByController ? (
                              <>
                                <PlayCircle className="w-4 h-4" aria-hidden="true" />
                                <span>Release hold</span>
                              </>
                            ) : (
                              <>
                                <PauseCircle className="w-4 h-4" aria-hidden="true" />
                                <span>Hold train</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              dispatch({
                                type: 'ADD_DELAY',
                                trainId: train.id,
                                minutes: 2,
                              })
                            }
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#EEF2F6] hover:bg-[#DFE6EE] text-[#0F1B26] text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                          >
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>+2 min</span>
                          </button>

                          <label className="sr-only" htmlFor={`plat-${train.id}`}>
                            Change platform for {train.id}
                          </label>
                          <select
                            id={`plat-${train.id}`}
                            value={train.platformId}
                            onChange={(e) =>
                              dispatch({
                                type: 'CHANGE_PLATFORM',
                                trainId: train.id,
                                newPlatformId: e.target.value,
                              })
                            }
                            className="min-h-[40px] px-2.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F1B26]"
                          >
                            {state.platforms.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        </>
                      )}

                      {train.status === 'closing' && (
                        <button
                          type="button"
                          onClick={() =>
                            dispatch({ type: 'DEPART_TRAIN', trainId: train.id })
                          }
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0F1B26] text-white text-xs font-bold whitespace-nowrap"
                        >
                          Depart now
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Coach-by-coach visual strip */}
                  <CoachStrip
                    train={train}
                    selectedCoachId={
                      isSelectedTrain ? selectedCoach.id : undefined
                    }
                    onSelectCoach={(coachId) => {
                      dispatch({
                        type: 'SELECT_CONTROL_TRAIN',
                        trainId: train.id,
                      });
                      dispatch({ type: 'SELECT_CONTROL_COACH', coachId });
                    }}
                  />
                </div>
              );
            })}
          </section>

          {/* Selected coach quick control drawer (inline, no modal) */}
          <section className="bg-white border border-[#D6DCE2] rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-[#415161]">
                  Selected coach controls
                </div>
                <h3 className="font-display text-xl font-extrabold text-[#0F1B26] mt-0.5">
                  Train {selectedTrain.id} · Coach {selectedCoach.id}
                </h3>
              </div>
              <div className="text-xs font-mono-num text-[#415161]">
                {selectedCoach.ticketZone} · {selectedCoach.doorCount} door
                {selectedCoach.doorCount === 2 ? 's' : ''} · {selectedCoach.occupancyPct}% full
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-[#E2E7EC]">
              <div>
                <div className="text-xs text-[#415161]">State</div>
                <div className="text-sm font-bold text-[#0F1B26] mt-0.5">
                  {selectedCoach.blocked ? 'Blocked' : phaseLabel(selectedCoach.phase)}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#415161]">Still exiting</div>
                <div className="font-mono-num text-sm font-bold text-[#0F1B26] mt-0.5">
                  {selectedCoach.exitingRemaining}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#415161]">Waiting queue</div>
                <div className="font-mono-num text-sm font-bold text-[#0F1B26] mt-0.5">
                  {getTotalWaiting(selectedCoach)} ({selectedCoach.waitingByGroup.priority} priority)
                </div>
              </div>
              <div>
                <div className="text-xs text-[#415161]">Boarding group</div>
                <div className="text-sm font-bold text-[#0F1B26] mt-0.5">
                  {boardingGroupLabel(selectedCoach.currentBoardingGroup)}
                </div>
              </div>
            </div>

            {/* Horizontal bar chart of coach crowd levels for selected train */}
            <div>
              <div className="text-xs font-semibold text-[#415161] mb-2">
                Coach crowding across {selectedTrain.id}
              </div>
              <div className="grid grid-cols-8 gap-2 items-end h-20">
                {selectedTrain.coaches.map((c) => {
                  const barColor =
                    c.crowdLevel === 'High'
                      ? 'bg-[#B91C1C]'
                      : c.crowdLevel === 'Medium'
                      ? 'bg-[#D97706]'
                      : 'bg-[#15803D]';
                  const active = c.id === selectedCoach.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        dispatch({ type: 'SELECT_CONTROL_COACH', coachId: c.id })
                      }
                      className="flex flex-col items-center justify-end h-full group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded"
                      aria-label={`${c.id}: ${c.crowdLevel}, ${c.occupancyPct} percent full`}
                    >
                      <span className="font-mono-num text-[10px] text-[#415161] mb-1">
                        {c.occupancyPct}%
                      </span>
                      <div
                        className={`w-full rounded-t transition-all ${barColor} ${
                          active ? 'ring-2 ring-[#0F1B26] ring-offset-1' : 'opacity-85 group-hover:opacity-100'
                        }`}
                        style={{ height: `${Math.max(12, Math.round(c.occupancyPct * 0.55))}px` }}
                      />
                      <span className="font-mono-num text-[11px] font-semibold text-[#0F1B26] mt-1">
                        {c.id}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Direct controls */}
            <div className="flex flex-wrap gap-2">
              {selectedCoach.doorCount === 2 && (
                <button
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'TOGGLE_DOOR_MODE',
                      trainId: selectedTrain.id,
                      coachId: selectedCoach.id,
                    })
                  }
                  className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 ${
                    selectedCoach.doorMode === 'split'
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-[#EEF2F6] text-[#0F1B26] hover:bg-[#DFE6EE]'
                  }`}
                >
                  <Columns2 className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {selectedCoach.doorMode === 'split'
                      ? 'Disable split doors'
                      : 'One door exit, one door entry'}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={!confirmCheck.allowed}
                onClick={() =>
                  dispatch({
                    type: 'CONFIRM_CLEAR',
                    trainId: selectedTrain.id,
                    coachId: selectedCoach.id,
                  })
                }
                className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 ${
                  confirmCheck.allowed
                    ? 'bg-[#15803D] hover:bg-[#166534] text-white'
                    : 'bg-[#E2E7EC] text-[#475569] cursor-not-allowed'
                }`}
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>
                  {confirmCheck.allowed
                    ? 'Confirm doorway clear'
                    : confirmCheck.reason ?? 'Confirm doorway clear'}
                </span>
              </button>
            </div>
          </section>
        </div>

        {/* Right 4 cols: Alert Queue + Announcements + Activity Log */}
        <div className="xl:col-span-4 space-y-5">
          {/* Alert queue */}
          <section
            className="bg-white border border-[#D6DCE2] rounded-xl p-4 space-y-3"
            aria-label="Alert queue"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#0F1B26]">
                Alert queue ({openAlerts.length})
              </h2>
              <span className="text-xs text-[#5A6B7C]">
                Actionable suggestions
              </span>
            </div>

            {openAlerts.length === 0 ? (
              <div className="py-6 text-center text-sm text-[#415161] border border-dashed border-[#CBD5E1] rounded-lg">
                No active alerts. All doorways operating safely.
              </div>
            ) : (
              <div className="space-y-3">
                {openAlerts.map((alert) => {
                  const isCrit = alert.severity === 'critical';
                  const isWarn = alert.severity === 'warning';
                  return (
                    <div
                      key={alert.id}
                      className={`rounded-lg border p-3.5 space-y-2 ${
                        isCrit
                          ? 'bg-[#FEF2F2] border-[#DC2626]'
                          : isWarn
                          ? 'bg-[#FEF3C7] border-[#D97706]'
                          : 'bg-[#EFF6FF] border-[#93C5FD]'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {isCrit ? (
                          <AlertOctagon
                            className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <AlertTriangle
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isWarn ? 'text-[#B45309]' : 'text-[#1D4ED8]'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#0F1B26]">
                            {alert.title}
                          </div>
                          <p className="text-xs text-[#334155] mt-0.5">
                            {alert.detail}
                          </p>
                          <p className="text-xs font-semibold text-[#0F1B26] mt-1.5">
                            Suggested: {alert.suggestedAction}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {alert.actionType && alert.actionType !== 'none' && (
                          <button
                            type="button"
                            onClick={() =>
                              dispatch({
                                type: 'APPLY_ALERT_ACTION',
                                alertId: alert.id,
                              })
                            }
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#0F1B26] text-white text-xs font-bold hover:bg-[#1E293B]"
                          >
                            {alert.actionType === 'enable_split_door'
                              ? 'Enable split door'
                              : alert.actionType === 'hold_train'
                              ? 'Hold train'
                              : alert.actionType === 'clear_blockage'
                              ? 'Clear blockage'
                              : 'Send wait reminder'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            dispatch({ type: 'RESOLVE_ALERT', alertId: alert.id })
                          }
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0F1B26]"
                        >
                          Resolve
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Announcements composer */}
          <section
            className="bg-white border border-[#D6DCE2] rounded-xl p-4 space-y-3"
            aria-label="Send station announcement"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#0F1B26]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#0F1B26]">
                Announcements
              </h2>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="announce-target"
                className="block text-xs font-semibold text-[#415161]"
              >
                Target platform
              </label>
              <select
                id="announce-target"
                value={announceTarget}
                onChange={(e) => setAnnounceTarget(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-[#CBD5E1] bg-white text-sm text-[#0F1B26]"
              >
                <option value="all">All platforms</option>
                {state.platforms.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#415161]">
                Quick calm templates (never tell passengers to rush)
              </span>
              <div className="grid gap-1.5">
                {ANNOUNCEMENT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAnnounceText(preset)}
                    className="text-left text-xs text-[#334155] bg-[#F8FAFC] hover:bg-[#EEF2F6] border border-[#E2E7EC] rounded-lg px-2.5 py-2 leading-snug"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!announceText.trim()) return;
                dispatch({
                  type: 'SEND_ANNOUNCEMENT',
                  platformId: announceTarget,
                  message: announceText,
                });
                setAnnounceText('');
              }}
              className="space-y-2"
            >
              <label htmlFor="announce-msg" className="sr-only">
                Announcement message
              </label>
              <textarea
                id="announce-msg"
                rows={3}
                value={announceText}
                onChange={(e) => setAnnounceText(e.target.value)}
                placeholder="Write a clear, calm passenger announcement..."
                className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F1B26] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
              />
              <button
                type="submit"
                disabled={!announceText.trim()}
                className="w-full min-h-[44px] px-4 py-2 rounded-lg bg-[#0F1B26] hover:bg-[#1E293B] disabled:bg-[#CBD5E1] disabled:cursor-not-allowed text-white text-sm font-bold flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Broadcast announcement</span>
              </button>
            </form>
          </section>

          {/* Activity log */}
          <section
            className="bg-white border border-[#D6DCE2] rounded-xl p-4 space-y-2.5"
            aria-label="Recent station activity"
          >
            <h2 className="text-sm font-bold text-[#0F1B26]">
              Simulation activity log
            </h2>
            <div className="max-h-64 overflow-y-auto divide-y divide-[#E2E7EC] pr-1">
              {state.activityLog.slice(0, 12).map((entry) => (
                <div key={entry.id} className="py-2 first:pt-0 last:pb-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-mono-num text-[11px] font-semibold text-[#5A6B7C] shrink-0">
                      {formatSimClock(entry.simSec)}
                    </span>
                    <p
                      className={`text-xs leading-snug ${
                        entry.kind === 'incident'
                          ? 'text-[#991B1B] font-semibold'
                          : entry.kind === 'control'
                          ? 'text-[#1E3A8A] font-medium'
                          : 'text-[#334155]'
                      }`}
                    >
                      {entry.message}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
