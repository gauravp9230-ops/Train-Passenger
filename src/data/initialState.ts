import type { CoachState, SystemState, TicketClass, TrainState } from '../types';
import { deriveCrowdLevel } from '../engine/rules';

const COACH_ZONES: TicketClass[] = [
  'First Class',
  'Reserved',
  'Standard',
  'Standard',
  'Standard',
  'Standard',
  'Quiet',
  'Standard',
];

function makeCoach(
  index: number,
  config: Partial<CoachState> & { exitingInitial: number; occupancyPct: number }
): CoachState {
  const id = `C${index}`;
  const ticketZone = config.ticketZone ?? COACH_ZONES[index - 1];
  const doorCount: 1 | 2 = index === 1 || index === 7 ? 1 : 2;
  const exitingInitial = config.exitingInitial;
  const exitingRemaining = config.exitingRemaining ?? exitingInitial;
  const occupancyPct = config.occupancyPct;
  return {
    id,
    index,
    ticketZone,
    doorCount,
    doorMode: config.doorMode ?? 'standard',
    phase: config.phase ?? 'approaching',
    exitingRemaining,
    exitingInitial,
    staffClearConfirmed: config.staffClearConfirmed ?? false,
    blocked: config.blocked ?? false,
    blockReason: config.blockReason ?? null,
    crowdLevel: deriveCrowdLevel(occupancyPct),
    occupancyPct,
    waitingByGroup: config.waitingByGroup ?? {
      priority: 2 + (index % 2),
      standardA: 4 + (index % 4),
      standardB: 5 + ((index * 2) % 4),
    },
    currentBoardingGroup: config.currentBoardingGroup ?? 'none',
    earlyBoardingCount: config.earlyBoardingCount ?? 0,
    alightingStartedAt: config.alightingStartedAt ?? null,
    alightingCompletedAt: config.alightingCompletedAt ?? null,
    alightingDurationSec: config.alightingDurationSec ?? null,
  };
}

function buildInitialTrains(): TrainState[] {
  // Train T-101: Platform 1 — Normal arrival scenario (starts approaching)
  const t101: TrainState = {
    id: 'T-101',
    name: 'Northbound Local',
    destination: 'Oakridge',
    platformId: 'P1',
    originalPlatformId: 'P1',
    status: 'approaching',
    heldByController: false,
    delayMin: 0,
    scheduledDeparture: '09:18',
    departureInSec: 120,
    note: null,
    coaches: [
      makeCoach(1, { exitingInitial: 4, occupancyPct: 38 }),
      makeCoach(2, { exitingInitial: 6, occupancyPct: 50 }),
      makeCoach(3, { exitingInitial: 5, occupancyPct: 48 }),
      makeCoach(4, { exitingInitial: 7, occupancyPct: 56 }),
      makeCoach(5, { exitingInitial: 4, occupancyPct: 40 }),
      makeCoach(6, { exitingInitial: 3, occupancyPct: 32 }),
      makeCoach(7, { exitingInitial: 4, occupancyPct: 28 }),
      makeCoach(8, { exitingInitial: 3, occupancyPct: 30 }),
    ],
  };

  // Train T-104: Platform 2 — Overcrowded coach scenario (starts alighting)
  const t104: TrainState = {
    id: 'T-104',
    name: 'Harbor Express',
    destination: 'Harborview',
    platformId: 'P2',
    originalPlatformId: 'P2',
    status: 'docked',
    heldByController: false,
    delayMin: 2,
    scheduledDeparture: '09:14',
    departureInSec: 70,
    note: '2 min delay due to heavy boarding volume at previous stop.',
    coaches: [
      makeCoach(1, {
        phase: 'alighting',
        exitingInitial: 5,
        exitingRemaining: 3,
        occupancyPct: 52,
        alightingStartedAt: 0,
      }),
      makeCoach(2, {
        phase: 'alighting',
        exitingInitial: 8,
        exitingRemaining: 4,
        occupancyPct: 68,
        alightingStartedAt: 0,
      }),
      makeCoach(3, {
        phase: 'alighting',
        exitingInitial: 14,
        exitingRemaining: 10,
        occupancyPct: 92,
        alightingStartedAt: 0,
        waitingByGroup: { priority: 5, standardA: 9, standardB: 10 },
      }),
      makeCoach(4, {
        phase: 'alighting',
        exitingInitial: 12,
        exitingRemaining: 8,
        occupancyPct: 86,
        alightingStartedAt: 0,
        waitingByGroup: { priority: 4, standardA: 8, standardB: 9 },
      }),
      makeCoach(5, {
        phase: 'alighting',
        exitingInitial: 7,
        exitingRemaining: 3,
        occupancyPct: 58,
        alightingStartedAt: 0,
      }),
      makeCoach(6, {
        phase: 'clear_check',
        exitingInitial: 4,
        exitingRemaining: 0,
        occupancyPct: 31,
        alightingStartedAt: 0,
        alightingCompletedAt: 0,
        waitingByGroup: { priority: 2, standardA: 3, standardB: 3 },
      }),
      makeCoach(7, {
        phase: 'clear_check',
        exitingInitial: 3,
        exitingRemaining: 0,
        occupancyPct: 24,
        alightingStartedAt: 0,
        alightingCompletedAt: 0,
        waitingByGroup: { priority: 1, standardA: 2, standardB: 2 },
      }),
      makeCoach(8, {
        phase: 'alighting',
        exitingInitial: 5,
        exitingRemaining: 2,
        occupancyPct: 36,
        alightingStartedAt: 0,
        waitingByGroup: { priority: 2, standardA: 3, standardB: 3 },
      }),
    ],
  };

  // Train T-208: Platform 3 — Early-boarding incident scenario (starts alighting)
  const t208: TrainState = {
    id: 'T-208',
    name: 'Central Commuter',
    destination: 'Midtown West',
    platformId: 'P3',
    originalPlatformId: 'P3',
    status: 'docked',
    heldByController: false,
    delayMin: 0,
    scheduledDeparture: '09:16',
    departureInSec: 95,
    note: null,
    coaches: [
      makeCoach(1, {
        phase: 'clear_check',
        exitingInitial: 4,
        exitingRemaining: 0,
        occupancyPct: 34,
        alightingStartedAt: 0,
      }),
      makeCoach(2, {
        phase: 'alighting',
        exitingInitial: 11,
        exitingRemaining: 8,
        occupancyPct: 79,
        alightingStartedAt: 0,
        waitingByGroup: { priority: 3, standardA: 8, standardB: 7 },
      }),
      makeCoach(3, {
        phase: 'alighting',
        exitingInitial: 7,
        exitingRemaining: 4,
        occupancyPct: 60,
        alightingStartedAt: 0,
      }),
      makeCoach(4, {
        phase: 'alighting',
        exitingInitial: 6,
        exitingRemaining: 2,
        occupancyPct: 51,
        alightingStartedAt: 0,
      }),
      makeCoach(5, {
        phase: 'alighting',
        exitingInitial: 5,
        exitingRemaining: 3,
        occupancyPct: 42,
        alightingStartedAt: 0,
      }),
      makeCoach(6, {
        phase: 'boarding',
        exitingInitial: 3,
        exitingRemaining: 0,
        staffClearConfirmed: true,
        occupancyPct: 35,
        currentBoardingGroup: 'priority',
        alightingStartedAt: 0,
        alightingCompletedAt: 0,
        alightingDurationSec: 22,
      }),
      makeCoach(7, {
        phase: 'alighting',
        exitingInitial: 4,
        exitingRemaining: 2,
        occupancyPct: 29,
        alightingStartedAt: 0,
      }),
      makeCoach(8, {
        phase: 'alighting',
        exitingInitial: 4,
        exitingRemaining: 3,
        occupancyPct: 33,
        alightingStartedAt: 0,
      }),
    ],
  };

  // Train T-312: Scheduled behind T-101 on Platform 1
  const t312: TrainState = {
    id: 'T-312',
    name: 'Airport Shuttle',
    destination: 'Terminal 2',
    platformId: 'P1',
    originalPlatformId: 'P1',
    status: 'scheduled',
    heldByController: false,
    delayMin: 0,
    scheduledDeparture: '09:32',
    departureInSec: 240,
    note: 'Queued for Platform 1 after Train T-101 departs.',
    coaches: [
      makeCoach(1, { exitingInitial: 3, occupancyPct: 25 }),
      makeCoach(2, { exitingInitial: 5, occupancyPct: 38 }),
      makeCoach(3, { exitingInitial: 6, occupancyPct: 46 }),
      makeCoach(4, { exitingInitial: 6, occupancyPct: 52 }),
      makeCoach(5, { exitingInitial: 5, occupancyPct: 40 }),
      makeCoach(6, { exitingInitial: 4, occupancyPct: 33 }),
      makeCoach(7, { exitingInitial: 3, occupancyPct: 24 }),
      makeCoach(8, { exitingInitial: 3, occupancyPct: 27 }),
    ],
  };

  return [t101, t104, t208, t312];
}

export function createInitialState(): SystemState {
  return {
    simSec: 0,
    simRunning: false,
    simSpeed: 1,
    scriptedFlags: {
      t101Docked: false,
      t104OvercrowdAlert: false,
      t208EarlyBoardingTriggered: false,
      t104TightDepartureAlert: false,
      t101DepartedAndQueuedPromoted: false,
    },
    platforms: [
      {
        id: 'P1',
        label: 'Platform 1',
        activeTrainId: 'T-101',
        queuedTrainId: 'T-312',
        trackNote: 'Northbound track · Step-free lift near C4',
      },
      {
        id: 'P2',
        label: 'Platform 2',
        activeTrainId: 'T-104',
        queuedTrainId: null,
        trackNote: 'Express track · Extra side waiting lines near C3–C4',
      },
      {
        id: 'P3',
        label: 'Platform 3',
        activeTrainId: 'T-208',
        queuedTrainId: null,
        trackNote: 'Central track · Tactile ramp near C2 and C6',
      },
    ],
    trains: buildInitialTrains(),
    passengers: [
      {
        id: 'P-014',
        label: 'Passenger P-014',
        trainId: 'T-104',
        coachId: 'C3',
        ticketClass: 'Standard',
        boardingGroup: 'standardA',
        priorityReason: null,
      },
      {
        id: 'P-028',
        label: 'Passenger P-028',
        trainId: 'T-104',
        coachId: 'C4',
        ticketClass: 'Standard',
        boardingGroup: 'priority',
        priorityReason: 'Elderly passenger',
      },
      {
        id: 'P-107',
        label: 'Passenger P-107',
        trainId: 'T-208',
        coachId: 'C2',
        ticketClass: 'Reserved',
        boardingGroup: 'priority',
        priorityReason: 'Travelling with infant',
      },
      {
        id: 'P-203',
        label: 'Passenger P-203',
        trainId: 'T-101',
        coachId: 'C5',
        ticketClass: 'Standard',
        boardingGroup: 'standardB',
        priorityReason: null,
      },
    ],
    selectedPassengerId: 'P-014',
    selectedStaffPlatformId: 'P2',
    selectedControlTrainId: 'T-104',
    selectedControlCoachId: 'C3',
    alerts: [
      {
        id: 'alert-init-c3',
        kind: 'overcrowded',
        severity: 'warning',
        platformId: 'P2',
        trainId: 'T-104',
        coachId: 'C3',
        title: 'High crowding at T-104 Coach C3',
        detail: '10 passengers still exiting while 24 wait beside the doors.',
        suggestedAction:
          'Switch C3 to "one door exit, one door entry" and direct Standard tickets toward C6.',
        actionType: 'enable_split_door',
        resolved: false,
        createdAtSec: 0,
      },
    ],
    announcements: [
      {
        id: 'ann-init-1',
        platformId: 'all',
        message:
          'Please stand in the marked zones beside the doors and let exiting passengers off first. Priority passengers board first when the green signal appears.',
        author: 'Controller K-01',
        sentAtSec: 0,
        sentAtLabel: '00:00',
      },
    ],
    activityLog: [
      {
        id: 'log-0',
        simSec: 0,
        message:
          'Prototype ready. Press "Run simulation" to watch a normal arrival (T-101), overcrowded coach (T-104 C3), and early-boarding incident (T-208 C2).',
        trainId: null,
        coachId: null,
        kind: 'normal',
      },
    ],
    metrics: {
      alightingDurationsSec: [22, 26, 19],
      earlyBoardingIncidents: 0,
      blockagesReported: 0,
      trainsHeldCount: 0,
    },
    lastToast: null,
  };
}
