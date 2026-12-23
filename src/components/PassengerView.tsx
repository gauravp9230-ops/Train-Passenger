import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Columns2,
  Megaphone,
  Users,
} from 'lucide-react';
import {
  boardingGroupLabel,
  formatCountdown,
  getPassengerSignal,
  getRecommendedCoach,
  isGroupReleased,
  isTicketCompatible,
} from '../engine/rules';
import type { AppAction, SystemState } from '../types';
import { CoachStrip } from './CoachStrip';
import { DoorZoneDiagram } from './DoorZoneDiagram';
import { SignalDisplay } from './SignalDisplay';

interface PassengerViewProps {
  state: SystemState;
  dispatch: (action: AppAction) => void;
}

export function PassengerView({ state, dispatch }: PassengerViewProps) {
  const [ticketNotice, setTicketNotice] = useState<string | null>(null);
  const passenger =
    state.passengers.find((p) => p.id === state.selectedPassengerId) ??
    state.passengers[0];
  const train =
    state.trains.find((t) => t.id === passenger.trainId) ?? state.trains[0];
  const platform =
    state.platforms.find((p) => p.id === train.platformId) ?? state.platforms[0];
  const coach =
    train.coaches.find((c) => c.id === passenger.coachId) ?? train.coaches[0];

  const signal = getPassengerSignal(train, coach, passenger);
  const recommendation = getRecommendedCoach(
    train,
    coach,
    passenger.ticketClass
  );
  const groupOpen = isGroupReleased(coach, passenger.boardingGroup);

  const platformChanged = train.platformId !== train.originalPlatformId;
  const latestAnnouncements = state.announcements.filter(
    (a) => a.platformId === 'all' || a.platformId === train.platformId
  );

  return (
    <div className="space-y-5">
      {/* Anonymous passenger switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-[#D6DCE2] rounded-xl p-4">
        <div>
          <h2 className="text-base font-bold text-[#0F1B26]">
            Passenger boarding guide
          </h2>
          <p className="text-xs text-[#415161] mt-0.5">
            Select a sample ticket ID to test different coaches, ticket types, and priority groups.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sample passenger tickets">
          {state.passengers.map((p) => {
            const active = p.id === passenger.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setTicketNotice(null);
                  dispatch({ type: 'SELECT_PASSENGER', passengerId: p.id });
                }}
                className={`min-h-[44px] px-3.5 py-2 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                  active
                    ? 'bg-[#0F1B26] text-white'
                    : 'bg-[#EEF2F6] text-[#0F1B26] hover:bg-[#DFE6EE]'
                }`}
              >
                {p.id}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main layout: single column on phones, balanced 2-column on laptops */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Primary left column: Ticket header + Big Signal + Where to stand */}
        <div className="lg:col-span-7 space-y-4">
          {/* Train / Platform / Coach summary */}
          <div className="bg-white border border-[#D6DCE2] rounded-xl p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-[#415161]">
                  {passenger.label} · {passenger.ticketClass} ticket
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F1B26] tracking-tight mt-0.5">
                  {platform.label} · Train {train.id}
                </h1>
                <div className="text-sm text-[#415161] mt-1">
                  {train.name} to {train.destination} · Departure {train.scheduledDeparture}
                  {train.delayMin > 0 && ` (+${train.delayMin} min)`}
                </div>
              </div>

              <div className="text-left sm:text-right">
                <div className="text-xs font-medium text-[#415161]">My coach</div>
                <div className="font-mono-num text-3xl font-semibold text-[#0F1B26]">
                  {coach.id}
                </div>
              </div>
            </div>

            {/* Platform change / Delay / Hold notice */}
            {(platformChanged || train.delayMin > 0 || train.heldByController) && (
              <div className="mt-4 pt-3.5 border-t border-[#E2E7EC] space-y-2">
                {platformChanged && (
                  <div className="flex items-start gap-2.5 text-sm font-semibold text-[#92400E] bg-[#FEF3C7] border border-[#F59E0B] rounded-lg p-3">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Platform changed to {platform.label} (was{' '}
                      {state.platforms.find((p) => p.id === train.originalPlatformId)?.label ??
                        train.originalPlatformId}
                      ). Walk calmly to {platform.label}.
                    </span>
                  </div>
                )}
                {train.heldByController && (
                  <div className="flex items-start gap-2.5 text-sm font-medium text-[#1E3A8A] bg-[#EFF6FF] border border-[#93C5FD] rounded-lg p-3">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Train held briefly by control room so everyone can exit and board safely. There is no need to rush.
                    </span>
                  </div>
                )}
                {train.delayMin > 0 && !train.heldByController && (
                  <div className="text-sm font-medium text-[#7C2D12] bg-[#FFEDD5] border border-[#FDBA74] rounded-lg px-3 py-2.5">
                    Delay notice: +{train.delayMin} min · Est. departure in{' '}
                    <span className="font-mono-num font-semibold">
                      {formatCountdown(train.departureInSec)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Dominant high-contrast WAIT / BOARD NOW signal */}
          <SignalDisplay
            tone={signal.tone}
            headline={signal.headline}
            subline={signal.subline}
            exitingRemaining={
              coach.phase === 'alighting' ? coach.exitingRemaining : undefined
            }
          />

          {/* Boarding group & priority callout */}
          <div className="bg-white border border-[#D6DCE2] rounded-xl p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0F1B26]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#0F1B26]">
                  My boarding group
                </h3>
              </div>
              <span
                className={`text-xs font-bold ${
                  groupOpen ? 'text-[#15803D]' : 'text-[#415161]'
                }`}
              >
                {groupOpen ? 'Open now' : 'Waiting to be called'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['priority', 'standardA', 'standardB'] as const).map((groupKey) => {
                const isMine = passenger.boardingGroup === groupKey;
                const isCurrent = coach.currentBoardingGroup === groupKey;
                const label = boardingGroupLabel(groupKey);
                return (
                  <div
                    key={groupKey}
                    className={`rounded-lg border p-3 text-left ${
                      isMine
                        ? 'border-[#0F1B26] bg-[#F8FAFC]'
                        : 'border-[#E2E7EC] bg-white'
                    }`}
                  >
                    <div className="text-xs font-bold text-[#0F1B26]">
                      {label}
                    </div>
                    <div className="text-[11px] text-[#415161] mt-1">
                      {isMine
                        ? passenger.priorityReason
                          ? `You · ${passenger.priorityReason}`
                          : 'Your group'
                        : isCurrent
                        ? 'Boarding now'
                        : groupKey === 'priority'
                        ? 'Boards first'
                        : 'After previous'}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-[#415161] mt-3 leading-relaxed">
              Priority passengers include elderly travellers, disabled passengers, pregnant passengers, and anyone travelling with infants.
            </p>
          </div>

          {/* Where to stand diagram */}
          <DoorZoneDiagram coach={coach} instruction={signal.standInstruction} />
        </div>

        {/* Secondary right column: Congestion tip + Train coach positions + Announcements */}
        <div className="lg:col-span-5 space-y-4">
          {/* Crowd level & ticket-aware guidance */}
          <div className="bg-white border border-[#D6DCE2] rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F1B26]">
                Crowd level at {coach.id}
              </h3>
              <span
                className={`font-mono-num text-sm font-bold ${
                  coach.crowdLevel === 'High'
                    ? 'text-[#B91C1C]'
                    : coach.crowdLevel === 'Medium'
                    ? 'text-[#B45309]'
                    : 'text-[#15803D]'
                }`}
              >
                {coach.crowdLevel} ({coach.occupancyPct}%)
              </span>
            </div>

            {/* Clean static horizontal meter */}
            <div className="w-full h-3 bg-[#E2E7EC] rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  coach.crowdLevel === 'High'
                    ? 'bg-[#B91C1C]'
                    : coach.crowdLevel === 'Medium'
                    ? 'bg-[#D97706]'
                    : 'bg-[#15803D]'
                }`}
                style={{ width: `${coach.occupancyPct}%` }}
              />
            </div>

            {coach.doorCount === 2 && coach.doorMode === 'split' && (
              <div className="flex items-start gap-2.5 bg-[#EFF6FF] border border-[#93C5FD] rounded-lg p-3 text-sm text-[#1E3A8A]">
                <Columns2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>One door exit, one door entry:</strong> Door A is exit only. Door B opens for boarding only after exiting finishes and staff confirm clear.
                </span>
              </div>
            )}

            {recommendation ? (
              <div className="bg-[#F0FDF4] border border-[#86EFAC] rounded-lg p-3.5 space-y-2.5">
                <div className="text-sm font-bold text-[#14532D]">
                  Quieter coach available for your ticket
                </div>
                <p className="text-xs text-[#166534] leading-relaxed">
                  {recommendation.reason} {recommendation.directionText}.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'MOVE_PASSENGER_COACH',
                      passengerId: passenger.id,
                      coachId: recommendation.coach.id,
                    })
                  }
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Move waiting zone to {recommendation.coach.id}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : coach.crowdLevel === 'High' ? (
              <p className="text-xs text-[#415161] leading-relaxed">
                No quieter coach matches your {passenger.ticketClass} ticket right now. Stand in the marked side zones and let arriving passengers exit first.
              </p>
            ) : (
              <p className="text-xs text-[#415161] leading-relaxed">
                This coach has comfortable space. Keep the centre doorway path open while passengers exit.
              </p>
            )}
          </div>

          {/* All 8 coaches quick selector (respects ticket rules) */}
          <div className="bg-white border border-[#D6DCE2] rounded-xl p-4 sm:p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F1B26]">
                Train {train.id} coach positions
              </h3>
              <p className="text-xs text-[#415161] mt-0.5">
                Tap a coach allowed by your {passenger.ticketClass} ticket to switch waiting zone.
              </p>
            </div>

            <CoachStrip
              train={train}
              selectedCoachId={coach.id}
              highlightedCoachId={recommendation?.coach.id}
              onSelectCoach={(coachId) => {
                const target = train.coaches.find((c) => c.id === coachId);
                if (!target) return;
                if (!isTicketCompatible(passenger.ticketClass, target.ticketZone)) {
                  setTicketNotice(
                    `Your ${passenger.ticketClass} ticket is not valid in ${target.id} (${target.ticketZone}). Please choose one of the valid zones listed below.`
                  );
                  return;
                }
                setTicketNotice(null);
                dispatch({
                  type: 'MOVE_PASSENGER_COACH',
                  passengerId: passenger.id,
                  coachId,
                });
              }}
              compact
            />

            {ticketNotice && (
              <div
                role="alert"
                className="text-xs font-medium text-[#92400E] bg-[#FEF3C7] border border-[#F59E0B] rounded-lg px-3 py-2"
              >
                {ticketNotice}
              </div>
            )}

            <div className="text-xs text-[#415161] pt-1">
              Valid zones for {passenger.ticketClass} ticket:{' '}
              <span className="font-semibold text-[#0F1B26]">
                {train.coaches
                  .filter((c) => isTicketCompatible(passenger.ticketClass, c.ticketZone))
                  .map((c) => c.id)
                  .join(', ')}
              </span>
            </div>
          </div>

          {/* Platform announcements */}
          <div className="bg-white border border-[#D6DCE2] rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#0F1B26]" aria-hidden="true" />
              <h3 className="text-sm font-bold text-[#0F1B26]">
                Station announcements
              </h3>
            </div>
            <div className="divide-y divide-[#E2E7EC]">
              {latestAnnouncements.slice(0, 4).map((ann) => (
                <div key={ann.id} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-sm text-[#0F1B26] leading-snug">
                    {ann.message}
                  </p>
                  <div className="text-xs text-[#5A6B7C] mt-1 font-mono-num">
                    {ann.sentAtLabel} ·{' '}
                    {ann.platformId === 'all'
                      ? 'All platforms'
                      : state.platforms.find((p) => p.id === ann.platformId)?.label ??
                        ann.platformId}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
