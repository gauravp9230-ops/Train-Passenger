import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Columns2,
  ShieldCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  boardingGroupLabel,
  canOpenBoarding,
  canStaffConfirmClear,
  formatCountdown,
  phaseLabel,
} from '../engine/rules';
import type { AppAction, SystemState } from '../types';

interface StaffViewProps {
  state: SystemState;
  dispatch: (action: AppAction) => void;
}

const BLOCKAGE_REASONS = [
  'Luggage blocking doorway',
  'Crowded doorway',
  'Mobility ramp needed',
  'Pushchair stuck in gap',
];

export function StaffView({ state, dispatch }: StaffViewProps) {
  const [blockingCoachId, setBlockingCoachId] = useState<string | null>(null);
  const [blockReason, setBlockReason] = useState(BLOCKAGE_REASONS[0]);

  const platform =
    state.platforms.find((p) => p.id === state.selectedStaffPlatformId) ??
    state.platforms[0];

  const train =
    state.trains.find(
      (t) => t.platformId === platform.id && t.status !== 'departed' && t.status !== 'scheduled'
    ) ??
    state.trains.find((t) => t.id === platform.activeTrainId) ??
    state.trains[0];

  const platformAlerts = state.alerts.filter(
    (a) => !a.resolved && (a.platformId === platform.id || a.trainId === train.id)
  );

  return (
    <div className="space-y-5">
      {/* Platform selector */}
      <div className="bg-white border border-[#D6DCE2] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F1B26]">
            Platform staff console
          </h2>
          <p className="text-xs text-[#415161] mt-0.5">
            Confirm doorways are clear only after exit counts reach 0. Report blockages immediately.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Select platform">
          {state.platforms.map((p) => {
            const active = p.id === platform.id;
            const alertCount = state.alerts.filter(
              (a) => !a.resolved && a.platformId === p.id
            ).length;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  dispatch({ type: 'SELECT_STAFF_PLATFORM', platformId: p.id })
                }
                className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                  active
                    ? 'bg-[#0F1B26] text-white'
                    : 'bg-[#EEF2F6] text-[#0F1B26] hover:bg-[#DFE6EE]'
                }`}
              >
                {p.label}
                {alertCount > 0 ? ` (${alertCount})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Train summary bar */}
      <div className="bg-white border border-[#D6DCE2] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-[#415161]">
            {platform.label} · {platform.trackNote}
          </div>
          <div className="font-display text-xl sm:text-2xl font-extrabold text-[#0F1B26] mt-0.5">
            Train {train.id} · {train.name}
          </div>
          <div className="text-sm text-[#415161] mt-0.5">
            To {train.destination} ·{' '}
            <span className="font-mono-num font-semibold text-[#0F1B26]">
              Departs in {formatCountdown(train.departureInSec)}
            </span>
            {train.heldByController && (
              <span className="text-[#92400E] font-bold"> · Held by control</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {train.status === 'approaching' && (
            <button
              type="button"
              onClick={() =>
                dispatch({ type: 'START_ALIGHTING', trainId: train.id })
              }
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold whitespace-nowrap"
            >
              Mark arrived (exit first)
            </button>
          )}
          {train.status === 'docked' && (
            <button
              type="button"
              onClick={() =>
                dispatch({ type: 'BEGIN_CLOSING', trainId: train.id })
              }
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#334155] hover:bg-[#1E293B] text-white text-sm font-bold whitespace-nowrap"
            >
              Begin closing
            </button>
          )}
          {train.status === 'closing' && (
            <button
              type="button"
              onClick={() =>
                dispatch({ type: 'DEPART_TRAIN', trainId: train.id })
              }
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#0F1B26] hover:bg-[#1E293B] text-white text-sm font-bold whitespace-nowrap"
            >
              Mark departed
            </button>
          )}
        </div>
      </div>

      {/* Active platform alerts */}
      {platformAlerts.length > 0 && (
        <section className="space-y-2.5" aria-label="Active platform alerts">
          <h3 className="text-sm font-bold text-[#0F1B26]">
            Active alerts ({platformAlerts.length})
          </h3>
          {platformAlerts.map((alert) => {
            const isCritical = alert.severity === 'critical';
            return (
              <div
                key={alert.id}
                className={`rounded-xl border-2 p-4 space-y-2 ${
                  isCritical
                    ? 'bg-[#FEF2F2] border-[#B91C1C] text-[#7F1D1D]'
                    : 'bg-[#FEF3C7] border-[#D97706] text-[#451A03]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {isCritical ? (
                    <AlertOctagon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold">{alert.title}</div>
                    <p className="text-xs sm:text-sm mt-0.5 opacity-95">
                      {alert.detail}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold mt-1.5">
                      Suggested action: {alert.suggestedAction}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {alert.actionType && alert.actionType !== 'none' && (
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({ type: 'APPLY_ALERT_ACTION', alertId: alert.id })
                      }
                      className="min-h-[44px] px-4 py-2 rounded-lg bg-[#0F1B26] text-white text-sm font-bold hover:bg-[#1E293B]"
                    >
                      {alert.actionType === 'enable_split_door'
                        ? 'Enable split door'
                        : alert.actionType === 'hold_train'
                        ? 'Hold train'
                        : alert.actionType === 'clear_blockage'
                        ? 'Mark blockage cleared'
                        : 'Broadcast wait reminder'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({ type: 'RESOLVE_ALERT', alertId: alert.id })
                    }
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-white border border-current text-sm font-semibold"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Coach-by-coach staff checklist */}
      <section className="space-y-3" aria-label="Coach boarding checklist">
        <h3 className="text-sm font-bold text-[#0F1B26]">
          Coaches C1–C8 · Independent exit &amp; clear check
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {train.coaches.map((coach) => {
            const confirmCheck = canStaffConfirmClear(coach);
            const boardingOpen = canOpenBoarding(coach) && coach.phase === 'boarding';
            const showBlockForm = blockingCoachId === coach.id;

            return (
              <div
                key={coach.id}
                className={`bg-white rounded-xl border-2 p-4 space-y-3 ${
                  coach.blocked
                    ? 'border-[#B91C1C]'
                    : boardingOpen
                    ? 'border-[#15803D]'
                    : coach.phase === 'clear_check'
                    ? 'border-[#D97706]'
                    : 'border-[#D6DCE2]'
                }`}
              >
                {/* Header row */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xl font-semibold text-[#0F1B26]">
                        {coach.id}
                      </span>
                      <span className="text-xs font-medium text-[#415161]">
                        {coach.ticketZone} · {coach.doorCount === 2 ? '2 doors' : '1 door'}
                      </span>
                    </div>
                    <div
                      className={`text-sm font-bold mt-0.5 ${
                        coach.blocked
                          ? 'text-[#B91C1C]'
                          : boardingOpen
                          ? 'text-[#15803D]'
                          : coach.phase === 'clear_check'
                          ? 'text-[#B45309]'
                          : coach.phase === 'alighting'
                          ? 'text-[#B91C1C]'
                          : 'text-[#334155]'
                      }`}
                    >
                      {coach.blocked
                        ? `Blocked — ${coach.blockReason}`
                        : phaseLabel(coach.phase)}
                      {boardingOpen
                        ? ` · ${boardingGroupLabel(coach.currentBoardingGroup)}`
                        : ''}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-[11px] font-medium text-[#415161]">
                      Still exiting
                    </div>
                    <div
                      className={`font-mono-num text-2xl font-semibold leading-tight ${
                        coach.exitingRemaining > 0
                          ? 'text-[#B91C1C]'
                          : 'text-[#15803D]'
                      }`}
                    >
                      {coach.exitingRemaining}
                    </div>
                    <div
                      className={`text-[11px] font-bold mt-0.5 ${
                        coach.crowdLevel === 'High'
                          ? 'text-[#991B1B]'
                          : coach.crowdLevel === 'Medium'
                          ? 'text-[#92400E]'
                          : 'text-[#166534]'
                      }`}
                    >
                      {coach.crowdLevel} crowd
                    </div>
                  </div>
                </div>

                {/* Exit count controls while alighting */}
                {(coach.phase === 'alighting' || coach.exitingRemaining > 0) && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'DECREMENT_EXIT',
                          trainId: train.id,
                          coachId: coach.id,
                          amount: 1,
                        })
                      }
                      className="min-h-[44px] flex-1 px-3 py-2 rounded-lg bg-[#EEF2F6] hover:bg-[#DFE6EE] text-[#0F1B26] text-sm font-semibold flex items-center justify-center gap-1.5"
                    >
                      <UserMinus className="w-4 h-4" aria-hidden="true" />
                      <span>1 exited</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'DECREMENT_EXIT',
                          trainId: train.id,
                          coachId: coach.id,
                          amount: coach.exitingRemaining,
                        })
                      }
                      className="min-h-[44px] flex-1 px-3 py-2 rounded-lg bg-[#EEF2F6] hover:bg-[#DFE6EE] text-[#0F1B26] text-sm font-semibold"
                    >
                      All exited (0)
                    </button>
                  </div>
                )}

                {/* Primary Doorway Clear button — strictly disabled if exiting > 0 or blocked */}
                <button
                  type="button"
                  disabled={!confirmCheck.allowed}
                  onClick={() =>
                    dispatch({
                      type: 'CONFIRM_CLEAR',
                      trainId: train.id,
                      coachId: coach.id,
                    })
                  }
                  className={`w-full min-h-[48px] px-4 py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
                    confirmCheck.allowed
                      ? 'bg-[#15803D] hover:bg-[#166534] text-white'
                      : boardingOpen
                      ? 'bg-[#ECFDF5] text-[#14532D] border border-[#86EFAC] cursor-default'
                      : 'bg-[#E2E7EC] text-[#475569] cursor-not-allowed'
                  }`}
                >
                  {boardingOpen ? (
                    <>
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                      <span>Doorway confirmed clear</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                      <span>
                        {confirmCheck.allowed
                          ? 'Doorway clear — open boarding'
                          : confirmCheck.reason ?? 'Doorway clear'}
                      </span>
                    </>
                  )}
                </button>

                {/* Group release when boarding */}
                {boardingOpen && coach.currentBoardingGroup !== 'complete' && (
                  <button
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'RELEASE_NEXT_GROUP',
                        trainId: train.id,
                        coachId: coach.id,
                      })
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold flex items-center justify-center gap-2"
                  >
                    <Users className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {coach.currentBoardingGroup === 'priority'
                        ? 'Release Group A'
                        : coach.currentBoardingGroup === 'standardA'
                        ? 'Release Group B'
                        : 'Finish boarding'}
                    </span>
                  </button>
                )}

                {/* Secondary row: Report blockage / Early boarding / Split door */}
                <div className="flex flex-wrap gap-2 pt-1 border-t border-[#E2E7EC]">
                  {coach.blocked ? (
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'CLEAR_BLOCKAGE',
                          trainId: train.id,
                          coachId: coach.id,
                        })
                      }
                      className="min-h-[44px] flex-1 px-3 py-2 rounded-lg bg-[#0F1B26] text-white text-xs font-bold"
                    >
                      Clear blockage
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setBlockingCoachId(showBlockForm ? null : coach.id)
                      }
                      className="min-h-[44px] flex-1 px-3 py-2 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5] text-xs font-bold"
                    >
                      Report blockage
                    </button>
                  )}

                  {(coach.phase === 'alighting' || coach.phase === 'clear_check') && (
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'REPORT_EARLY_BOARDING',
                          trainId: train.id,
                          coachId: coach.id,
                        })
                      }
                      className="min-h-[44px] flex-1 px-3 py-2 rounded-lg bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#9A3412] border border-[#FDBA74] text-xs font-bold"
                    >
                      Early boarding
                    </button>
                  )}

                  {coach.doorCount === 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        dispatch({
                          type: 'TOGGLE_DOOR_MODE',
                          trainId: train.id,
                          coachId: coach.id,
                        })
                      }
                      className={`min-h-[44px] flex-1 px-3 py-2 rounded-lg border text-xs font-bold flex items-center justify-center gap-1 ${
                        coach.doorMode === 'split'
                          ? 'bg-[#1D4ED8] text-white border-[#1E3A8A]'
                          : 'bg-white text-[#1E3A8A] border-[#93C5FD] hover:bg-[#EFF6FF]'
                      }`}
                    >
                      <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {coach.doorMode === 'split' ? '1 exit / 1 entry ON' : '1 exit / 1 entry'}
                      </span>
                    </button>
                  )}
                </div>

                {/* Inline blockage reason selector */}
                {showBlockForm && (
                  <div className="bg-[#FEF2F2] border border-[#FCA5A5] rounded-lg p-3 space-y-2">
                    <label
                      htmlFor={`block-reason-${coach.id}`}
                      className="block text-xs font-bold text-[#7F1D1D]"
                    >
                      Blockage reason
                    </label>
                    <select
                      id={`block-reason-${coach.id}`}
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-[#FCA5A5] bg-white text-sm text-[#0F1B26]"
                    >
                      {BLOCKAGE_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          dispatch({
                            type: 'REPORT_BLOCKAGE',
                            trainId: train.id,
                            coachId: coach.id,
                            reason: blockReason,
                          });
                          setBlockingCoachId(null);
                        }}
                        className="min-h-[44px] flex-1 px-3 rounded-lg bg-[#B91C1C] text-white text-xs font-bold"
                      >
                        Confirm blockage
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlockingCoachId(null)}
                        className="min-h-[44px] px-3 rounded-lg bg-white border border-[#D6DCE2] text-xs font-semibold text-[#0F1B26]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
