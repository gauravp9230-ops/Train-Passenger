import type {
  BoardingGroup,
  CoachPhase,
  CoachState,
  CrowdLevel,
  PassengerProfile,
  TicketClass,
  TrainState,
} from '../types';

/**
 * IRONCLAD BOARDING RULE:
 * A coach can open for boarding ONLY when:
 * 1) Exiting count is strictly 0
 * 2) Platform staff explicitly confirmed doorway is clear
 * 3) No doorway blockage is currently active
 * A timer alone must NEVER open boarding.
 */
export function canOpenBoarding(coach: CoachState): boolean {
  return (
    coach.exitingRemaining === 0 &&
    coach.staffClearConfirmed &&
    !coach.blocked
  );
}

export function canStaffConfirmClear(coach: CoachState): {
  allowed: boolean;
  reason: string | null;
} {
  if (coach.phase === 'approaching') {
    return { allowed: false, reason: 'Train is still arriving.' };
  }
  if (coach.phase === 'closing' || coach.phase === 'departed') {
    return { allowed: false, reason: 'Doors are closing or departed.' };
  }
  if (coach.blocked) {
    return { allowed: false, reason: 'Clear the doorway blockage first.' };
  }
  if (coach.exitingRemaining > 0) {
    return {
      allowed: false,
      reason: `Wait: ${coach.exitingRemaining} passenger${coach.exitingRemaining === 1 ? '' : 's'} still exiting.`,
    };
  }
  if (coach.staffClearConfirmed && coach.phase === 'boarding') {
    return { allowed: false, reason: 'Doorway already confirmed clear.' };
  }
  return { allowed: true, reason: null };
}

export function isTicketCompatible(
  ticket: TicketClass,
  coachZone: TicketClass
): boolean {
  if (ticket === 'First Class') {
    return true;
  }
  if (ticket === 'Reserved') {
    return coachZone === 'Reserved' || coachZone === 'Standard';
  }
  if (ticket === 'Quiet') {
    return coachZone === 'Quiet' || coachZone === 'Standard';
  }
  return coachZone === 'Standard';
}

export function crowdRank(level: CrowdLevel): number {
  if (level === 'Low') return 0;
  if (level === 'Medium') return 1;
  return 2;
}

export function deriveCrowdLevel(occupancyPct: number): CrowdLevel {
  if (occupancyPct >= 75) return 'High';
  if (occupancyPct >= 45) return 'Medium';
  return 'Low';
}

export interface CoachRecommendation {
  coach: CoachState;
  directionText: string;
  reason: string;
}

export function getRecommendedCoach(
  train: TrainState,
  currentCoach: CoachState,
  ticketClass: TicketClass
): CoachRecommendation | null {
  if (currentCoach.crowdLevel === 'Low') return null;

  const eligible = train.coaches.filter(
    (c) =>
      c.id !== currentCoach.id &&
      isTicketCompatible(ticketClass, c.ticketZone) &&
      crowdRank(c.crowdLevel) < crowdRank(currentCoach.crowdLevel) &&
      c.phase !== 'closing' &&
      c.phase !== 'departed'
  );

  if (eligible.length === 0) return null;

  eligible.sort((a, b) => {
    const rankDiff = crowdRank(a.crowdLevel) - crowdRank(b.crowdLevel);
    if (rankDiff !== 0) return rankDiff;
    const occDiff = a.occupancyPct - b.occupancyPct;
    if (occDiff !== 0) return occDiff;
    return Math.abs(a.index - currentCoach.index) - Math.abs(b.index - currentCoach.index);
  });

  const best = eligible[0];
  const distance = Math.abs(best.index - currentCoach.index);
  const direction = best.index > currentCoach.index ? 'toward the rear' : 'toward the front';
  return {
    coach: best,
    directionText: `Walk ${distance} coach${distance === 1 ? '' : 'es'} ${direction}`,
    reason: `${best.id} (${best.ticketZone}) has ${best.crowdLevel} crowding and matches your ${ticketClass} ticket.`,
  };
}

export function formatSimClock(simSec: number): string {
  const mins = Math.floor(simSec / 60);
  const secs = simSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCountdown(sec: number): string {
  if (sec <= 0) return 'Due now';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function phaseLabel(phase: CoachPhase): string {
  switch (phase) {
    case 'approaching':
      return 'Approaching';
    case 'alighting':
      return 'Alighting';
    case 'clear_check':
      return 'Clear check';
    case 'boarding':
      return 'Boarding';
    case 'closing':
      return 'Closing';
    case 'departed':
      return 'Departed';
  }
}

export function boardingGroupLabel(group: BoardingGroup | 'none' | 'complete'): string {
  switch (group) {
    case 'priority':
      return 'Priority group';
    case 'standardA':
      return 'Group A';
    case 'standardB':
      return 'Group B';
    case 'complete':
      return 'All groups boarded';
    case 'none':
      return 'Waiting to open';
  }
}

export function isGroupReleased(
  coach: CoachState,
  passengerGroup: BoardingGroup
): boolean {
  if (coach.phase !== 'boarding' || !canOpenBoarding(coach)) return false;
  if (coach.currentBoardingGroup === 'complete') return true;
  if (passengerGroup === 'priority') {
    return (
      coach.currentBoardingGroup === 'priority' ||
      coach.currentBoardingGroup === 'standardA' ||
      coach.currentBoardingGroup === 'standardB'
    );
  }
  if (passengerGroup === 'standardA') {
    return (
      coach.currentBoardingGroup === 'standardA' ||
      coach.currentBoardingGroup === 'standardB'
    );
  }
  return coach.currentBoardingGroup === 'standardB';
}

export type SignalTone = 'wait' | 'check' | 'board' | 'approach' | 'closing' | 'hold';

export interface PassengerSignal {
  tone: SignalTone;
  headline: string;
  subline: string;
  standInstruction: string;
}

export function getPassengerSignal(
  train: TrainState,
  coach: CoachState,
  passenger: PassengerProfile
): PassengerSignal {
  if (train.status === 'departed' || coach.phase === 'departed') {
    return {
      tone: 'closing',
      headline: 'DEPARTED',
      subline: `Train ${train.id} has left the platform.`,
      standInstruction: 'Please check the departures board for the next service.',
    };
  }

  if (coach.phase === 'closing' || train.status === 'closing') {
    return {
      tone: 'closing',
      headline: 'DOORS CLOSING',
      subline: 'Do not step onto the train. Another service arrives soon.',
      standInstruction: 'Stand safely behind the yellow line while doors close.',
    };
  }

  if (train.status === 'scheduled') {
    return {
      tone: 'approach',
      headline: 'SCHEDULED',
      subline: `Next train at this platform. Estimated departure ${train.scheduledDeparture}.`,
      standInstruction: `Wait near marker ${coach.id} in the side waiting zone.`,
    };
  }

  if (coach.phase === 'approaching' || train.status === 'approaching') {
    return {
      tone: 'approach',
      headline: 'WAIT — ARRIVING',
      subline: `Train ${train.id} is entering the platform. Line up at ${coach.id}.`,
      standInstruction: `Stand in the marked side zone beside ${coach.id}'s door. Keep the centre clear.`,
    };
  }

  // Strictly block BOARD NOW whenever anyone is still exiting, blocked, or not confirmed clear
  if (coach.blocked) {
    return {
      tone: 'wait',
      headline: 'WAIT',
      subline: `Doorway blocked (${coach.blockReason ?? 'obstruction'}). Staff are clearing the path.`,
      standInstruction: 'Stay back behind the yellow line and keep the doorway clear.',
    };
  }

  if (coach.exitingRemaining > 0) {
    return {
      tone: 'wait',
      headline: 'WAIT',
      subline: `Let passengers exit first. ${coach.exitingRemaining} still exiting ${coach.id}.`,
      standInstruction:
        coach.doorCount === 2 && coach.doorMode === 'split'
          ? 'Door A is exit only. Wait beside Door B — it opens after exits finish and staff confirm clear.'
          : 'Stand on either side of the doorway so exiting passengers have a clear path.',
    };
  }

  if (!coach.staffClearConfirmed || coach.phase === 'clear_check') {
    return {
      tone: 'check',
      headline: 'WAIT — CLEAR CHECK',
      subline: 'All passengers have exited. Waiting for platform staff to confirm the doorway is clear.',
      standInstruction: 'Hold your position beside the door until the green BOARD NOW signal shows.',
    };
  }

  // Coach is in boarding state AND passed invariant checks
  if (canOpenBoarding(coach) && coach.phase === 'boarding') {
    const released = isGroupReleased(coach, passenger.boardingGroup);
    if (released) {
      return {
        tone: 'board',
        headline: 'BOARD NOW',
        subline: train.heldByController
          ? `Your ${boardingGroupLabel(passenger.boardingGroup)} is open. Take your time — train is held briefly.`
          : `Your ${boardingGroupLabel(passenger.boardingGroup)} may board calmly now.`,
        standInstruction:
          coach.doorCount === 2 && coach.doorMode === 'split'
            ? 'Enter through Door B (Entry only). Watch the gap as you step aboard.'
            : 'Walk calmly through the doorway. Step inside to make space behind you.',
      };
    }

    return {
      tone: 'check',
      headline: 'WAIT FOR YOUR GROUP',
      subline: `Currently boarding: ${boardingGroupLabel(coach.currentBoardingGroup)}. You are in ${boardingGroupLabel(passenger.boardingGroup)}.`,
      standInstruction: 'Priority passengers (elderly, disabled, pregnant, with infants) board first. Please stay in your side zone.',
    };
  }

  return {
    tone: 'wait',
    headline: 'WAIT',
    subline: 'Follow platform staff directions before boarding.',
    standInstruction: 'Stand beside the doorway, leaving the centre path open.',
  };
}

export function getTotalWaiting(coach: CoachState): number {
  return (
    coach.waitingByGroup.priority +
    coach.waitingByGroup.standardA +
    coach.waitingByGroup.standardB
  );
}

export function getAverageAlightingTime(durations: number[]): number | null {
  if (durations.length === 0) return null;
  const sum = durations.reduce((acc, v) => acc + v, 0);
  return Math.round(sum / durations.length);
}
