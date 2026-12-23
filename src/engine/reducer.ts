import { createInitialState } from '../data/initialState';
import type {
  AlertItem,
  AppAction,
  CoachState,
  IncidentLogEntry,
  SystemState,
  TrainState,
} from '../types';
import {
  canOpenBoarding,
  canStaffConfirmClear,
  deriveCrowdLevel,
  formatSimClock,
} from './rules';

let seqCounter = 100;
function nextId(prefix: string): string {
  seqCounter += 1;
  return `${prefix}-${seqCounter}`;
}

function appendLog(
  log: IncidentLogEntry[],
  simSec: number,
  message: string,
  kind: IncidentLogEntry['kind'],
  trainId: string | null = null,
  coachId: string | null = null
): IncidentLogEntry[] {
  return [
    {
      id: nextId('log'),
      simSec,
      message,
      trainId,
      coachId,
      kind,
    },
    ...log,
  ].slice(0, 40);
}

function updateCoachInTrains(
  trains: TrainState[],
  trainId: string,
  coachId: string,
  updater: (coach: CoachState, train: TrainState) => CoachState
): TrainState[] {
  return trains.map((train) => {
    if (train.id !== trainId) return train;
    return {
      ...train,
      coaches: train.coaches.map((coach) =>
        coach.id === coachId ? updater(coach, train) : coach
      ),
    };
  });
}

function withToast(state: SystemState, text: string): SystemState {
  return {
    ...state,
    lastToast: { id: Date.now() + seqCounter++, text },
  };
}

function hasOpenAlert(
  alerts: AlertItem[],
  kind: AlertItem['kind'],
  trainId: string,
  coachId: string | null
): boolean {
  return alerts.some(
    (a) => !a.resolved && a.kind === kind && a.trainId === trainId && a.coachId === coachId
  );
}

function stepCoachSimulation(
  coach: CoachState,
  train: TrainState,
  simSec: number,
  metrics: SystemState['metrics']
): { coach: CoachState; logText: string | null } {
  if (train.status !== 'docked') return { coach, logText: null };

  // Alighting: decrease exiting count gradually
  if (coach.phase === 'alighting' && !coach.blocked) {
    if (coach.exitingRemaining > 0) {
      // Slower exit on overcrowded coaches
      const shouldStep =
        coach.crowdLevel === 'High'
          ? simSec % 3 === 0
          : simSec % 2 === 0;
      if (shouldStep) {
        const nextExit = Math.max(0, coach.exitingRemaining - 1);
        if (nextExit === 0) {
          const started = coach.alightingStartedAt ?? Math.max(0, simSec - 18);
          const duration = Math.max(8, simSec - started);
          metrics.alightingDurationsSec = [
            ...metrics.alightingDurationsSec,
            duration,
          ];
          return {
            coach: {
              ...coach,
              exitingRemaining: 0,
              phase: 'clear_check',
              staffClearConfirmed: false, // NEVER auto-open without clear check confirmation!
              alightingCompletedAt: simSec,
              alightingDurationSec: duration,
              occupancyPct: Math.max(18, coach.occupancyPct - 18),
              crowdLevel: deriveCrowdLevel(Math.max(18, coach.occupancyPct - 18)),
            },
            logText: `${train.id} ${coach.id} finished exiting (${duration}s). Ready for staff clear check.`,
          };
        }
        const newOcc = Math.max(18, coach.occupancyPct - 2);
        return {
          coach: {
            ...coach,
            exitingRemaining: nextExit,
            occupancyPct: newOcc,
            crowdLevel: deriveCrowdLevel(newOcc),
          },
          logText: null,
        };
      }
    } else {
      return {
        coach: { ...coach, phase: 'clear_check', staffClearConfirmed: false },
        logText: null,
      };
    }
  }

  // Clear check: simulated platform staff confirms doorway clear AFTER waiting briefly.
  // Note: A timer alone NEVER opens boarding — staff confirmation explicitly runs here.
  // On overcrowded coach C3, keep waiting slightly longer so user sees Clear Check clearly.
  if (coach.phase === 'clear_check' && !coach.blocked && coach.exitingRemaining === 0) {
    const completedAt = coach.alightingCompletedAt ?? 0;
    const staffDelay = coach.crowdLevel === 'High' ? 9 : 6;
    if (simSec - completedAt >= staffDelay) {
      return {
        coach: {
          ...coach,
          staffClearConfirmed: true,
          phase: 'boarding',
          currentBoardingGroup: 'priority',
        },
        logText: `Staff S-02 confirmed ${train.id} ${coach.id} clear. Priority boarding opened.`,
      };
    }
  }

  // Boarding: release priority -> standardA -> standardB -> complete
  if (coach.phase === 'boarding' && canOpenBoarding(coach)) {
    if (simSec % 5 === 0) {
      if (coach.currentBoardingGroup === 'priority') {
        const boardNow = Math.min(coach.waitingByGroup.priority, 2);
        const remPriority = coach.waitingByGroup.priority - boardNow;
        const newOcc = Math.min(96, coach.occupancyPct + boardNow * 2);
        if (remPriority === 0) {
          return {
            coach: {
              ...coach,
              waitingByGroup: { ...coach.waitingByGroup, priority: 0 },
              currentBoardingGroup: 'standardA',
              occupancyPct: newOcc,
              crowdLevel: deriveCrowdLevel(newOcc),
            },
            logText: `${train.id} ${coach.id}: Priority boarded. Group A released.`,
          };
        }
        return {
          coach: {
            ...coach,
            waitingByGroup: { ...coach.waitingByGroup, priority: remPriority },
            occupancyPct: newOcc,
            crowdLevel: deriveCrowdLevel(newOcc),
          },
          logText: null,
        };
      }
      if (coach.currentBoardingGroup === 'standardA') {
        const boardNow = Math.min(coach.waitingByGroup.standardA, 3);
        const remA = coach.waitingByGroup.standardA - boardNow;
        const newOcc = Math.min(96, coach.occupancyPct + boardNow * 2);
        if (remA === 0) {
          return {
            coach: {
              ...coach,
              waitingByGroup: { ...coach.waitingByGroup, standardA: 0 },
              currentBoardingGroup: 'standardB',
              occupancyPct: newOcc,
              crowdLevel: deriveCrowdLevel(newOcc),
            },
            logText: `${train.id} ${coach.id}: Group A boarded. Group B released.`,
          };
        }
        return {
          coach: {
            ...coach,
            waitingByGroup: { ...coach.waitingByGroup, standardA: remA },
            occupancyPct: newOcc,
            crowdLevel: deriveCrowdLevel(newOcc),
          },
          logText: null,
        };
      }
      if (coach.currentBoardingGroup === 'standardB') {
        const boardNow = Math.min(coach.waitingByGroup.standardB, 3);
        const remB = coach.waitingByGroup.standardB - boardNow;
        const newOcc = Math.min(96, coach.occupancyPct + boardNow * 2);
        if (remB === 0) {
          return {
            coach: {
              ...coach,
              waitingByGroup: { ...coach.waitingByGroup, standardB: 0 },
              currentBoardingGroup: 'complete',
              occupancyPct: newOcc,
              crowdLevel: deriveCrowdLevel(newOcc),
            },
            logText: null,
          };
        }
        return {
          coach: {
            ...coach,
            waitingByGroup: { ...coach.waitingByGroup, standardB: remB },
            occupancyPct: newOcc,
            crowdLevel: deriveCrowdLevel(newOcc),
          },
          logText: null,
        };
      }
    }
  }

  return { coach, logText: null };
}

function handleTick(state: SystemState): SystemState {
  const simSec = state.simSec + 1;
  let alerts = [...state.alerts];
  let activityLog = [...state.activityLog];
  const metrics = {
    ...state.metrics,
    alightingDurationsSec: [...state.metrics.alightingDurationsSec],
  };
  const flags = { ...state.scriptedFlags };
  let platforms = state.platforms.map((p) => ({ ...p }));

  let trains = state.trains.map((train) => {
    if (train.status === 'departed') return train;

    let nextDep = train.heldByController
      ? train.departureInSec
      : Math.max(0, train.departureInSec - 1);

    let nextTrain: TrainState = {
      ...train,
      departureInSec: nextDep,
    };

    // Normal arrival progression for T-101
    if (train.id === 'T-101' && train.status === 'approaching' && simSec >= 6 && !flags.t101Docked) {
      flags.t101Docked = true;
      nextTrain = {
        ...nextTrain,
        status: 'docked',
        coaches: nextTrain.coaches.map((c) => ({
          ...c,
          phase: 'alighting',
          alightingStartedAt: simSec,
        })),
      };
      activityLog = appendLog(
        activityLog,
        simSec,
        'Normal arrival: Train T-101 arrived at Platform 1. Coaches now in Alighting (exit first).',
        'normal',
        'T-101',
        null
      );
    }

    // Step each coach independently
    const nextCoaches = nextTrain.coaches.map((coach) => {
      const result = stepCoachSimulation(coach, nextTrain, simSec, metrics);
      if (result.logText) {
        activityLog = appendLog(
          activityLog,
          simSec,
          result.logText,
          'normal',
          nextTrain.id,
          coach.id
        );
      }
      return result.coach;
    });
    nextTrain.coaches = nextCoaches;

    // Scripted early-boarding incident on T-208 Coach C2
    if (
      train.id === 'T-208' &&
      !flags.t208EarlyBoardingTriggered &&
      simSec >= 8
    ) {
      const c2 = nextTrain.coaches.find((c) => c.id === 'C2');
      if (c2 && (c2.phase === 'alighting' || c2.phase === 'clear_check') && c2.exitingRemaining > 0) {
        flags.t208EarlyBoardingTriggered = true;
        metrics.earlyBoardingIncidents += 1;
        nextTrain.coaches = nextTrain.coaches.map((c) =>
          c.id === 'C2'
            ? {
                ...c,
                earlyBoardingCount: c.earlyBoardingCount + 1,
                staffClearConfirmed: false,
              }
            : c
        );
        if (!hasOpenAlert(alerts, 'early_boarding', 'T-208', 'C2')) {
          alerts = [
            {
              id: nextId('alert'),
              kind: 'early_boarding',
              severity: 'critical',
              platformId: nextTrain.platformId,
              trainId: 'T-208',
              coachId: 'C2',
              title: 'Early boarding attempt at T-208 Coach C2',
              detail: `Waiting passengers stepped forward while ${c2.exitingRemaining} passengers are still exiting.`,
              suggestedAction:
                'Ask waiting passengers to step back behind the yellow line until the exit count hits 0 and staff confirm clear.',
              actionType: 'remind_wait',
              resolved: false,
              createdAtSec: simSec,
            },
            ...alerts,
          ];
        }
        activityLog = appendLog(
          activityLog,
          simSec,
          'Early-boarding incident on T-208 Coach C2 while passengers were still exiting. Signal kept on WAIT.',
          'incident',
          'T-208',
          'C2'
        );
      }
    }

    // Tight departure alert (never tell people to rush — alert controller to hold!)
    const stillExiting = nextTrain.coaches.some(
      (c) => c.phase === 'alighting' || c.phase === 'clear_check' || c.blocked
    );
    if (
      nextTrain.status === 'docked' &&
      !nextTrain.heldByController &&
      nextTrain.departureInSec <= 40 &&
      stillExiting &&
      !hasOpenAlert(alerts, 'tight_departure', nextTrain.id, null)
    ) {
      if (nextTrain.id === 'T-104') flags.t104TightDepartureAlert = true;
      alerts = [
        {
          id: nextId('alert'),
          kind: 'tight_departure',
          severity: 'warning',
          platformId: nextTrain.platformId,
          trainId: nextTrain.id,
          coachId: null,
          title: `Tight departure window on ${nextTrain.id}`,
          detail: `${nextTrain.departureInSec}s remaining while passengers are still exiting or awaiting clear check.`,
          suggestedAction:
            'Hold the train until exits and safe boarding finish. Never ask passengers to rush.',
          actionType: 'hold_train',
          resolved: false,
          createdAtSec: simSec,
        },
        ...alerts,
      ];
      activityLog = appendLog(
        activityLog,
        simSec,
        `Tight departure alert sent to controller for ${nextTrain.id}. Hold recommended instead of rushing.`,
        'control',
        nextTrain.id,
        null
      );
    }

    // Auto-close train only if NOT held, ALL coaches finished boarding, and countdown <= 10
    const allBoardingComplete = nextTrain.coaches.every(
      (c) => c.phase === 'boarding' && c.currentBoardingGroup === 'complete'
    );
    if (
      nextTrain.status === 'docked' &&
      !nextTrain.heldByController &&
      allBoardingComplete &&
      nextTrain.departureInSec <= 12
    ) {
      nextTrain = {
        ...nextTrain,
        status: 'closing',
        coaches: nextTrain.coaches.map((c) => ({ ...c, phase: 'closing' })),
      };
      activityLog = appendLog(
        activityLog,
        simSec,
        `${nextTrain.id} doors closing after all priority and standard groups finished boarding.`,
        'normal',
        nextTrain.id,
        null
      );
    } else if (
      nextTrain.status === 'closing' &&
      !nextTrain.heldByController &&
      nextTrain.departureInSec === 0
    ) {
      nextTrain = {
        ...nextTrain,
        status: 'departed',
        coaches: nextTrain.coaches.map((c) => ({ ...c, phase: 'departed' })),
      };
      activityLog = appendLog(
        activityLog,
        simSec,
        `${nextTrain.id} departed from ${platforms.find((p) => p.id === nextTrain.platformId)?.label ?? nextTrain.platformId}.`,
        'normal',
        nextTrain.id,
        null
      );
    }

    return nextTrain;
  });

  // Promote queued train T-312 if T-101 departed
  const t101 = trains.find((t) => t.id === 'T-101');
  if (t101 && t101.status === 'departed' && !flags.t101DepartedAndQueuedPromoted) {
    flags.t101DepartedAndQueuedPromoted = true;
    trains = trains.map((t) =>
      t.id === 'T-312'
        ? { ...t, status: 'approaching', note: 'Now approaching Platform 1.' }
        : t
    );
    platforms = platforms.map((p) =>
      p.id === 'P1'
        ? { ...p, activeTrainId: 'T-312', queuedTrainId: null }
        : p
    );
    activityLog = appendLog(
      activityLog,
      simSec,
      'Train T-312 promoted from queue and now approaching Platform 1.',
      'normal',
      'T-312',
      null
    );
  }

  return {
    ...state,
    simSec,
    trains,
    platforms,
    alerts,
    activityLog,
    metrics,
    scriptedFlags: flags,
  };
}

export function systemReducer(state: SystemState, action: AppAction): SystemState {
  switch (action.type) {
    case 'SET_SIM_RUNNING':
      return {
        ...state,
        simRunning: action.running,
        activityLog: appendLog(
          state.activityLog,
          state.simSec,
          action.running ? 'Simulation started.' : 'Simulation paused.',
          'normal'
        ),
      };

    case 'SET_SIM_SPEED':
      return { ...state, simSpeed: action.speed };

    case 'TICK_SIM':
      return handleTick(state);

    case 'RESET_SIM':
      return withToast(createInitialState(), 'Simulation reset to starting scenario.');

    case 'SELECT_PASSENGER': {
      const passenger = state.passengers.find((p) => p.id === action.passengerId);
      if (!passenger) return state;
      return { ...state, selectedPassengerId: action.passengerId };
    }

    case 'SELECT_STAFF_PLATFORM':
      return { ...state, selectedStaffPlatformId: action.platformId };

    case 'SELECT_CONTROL_TRAIN': {
      const train = state.trains.find((t) => t.id === action.trainId);
      if (!train) return state;
      return {
        ...state,
        selectedControlTrainId: action.trainId,
        selectedControlCoachId: train.coaches[0].id,
      };
    }

    case 'SELECT_CONTROL_COACH':
      return { ...state, selectedControlCoachId: action.coachId };

    case 'MOVE_PASSENGER_COACH': {
      const passenger = state.passengers.find((p) => p.id === action.passengerId);
      if (!passenger) return state;
      return withToast(
        {
          ...state,
          passengers: state.passengers.map((p) =>
            p.id === action.passengerId ? { ...p, coachId: action.coachId } : p
          ),
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `${passenger.label} moved waiting zone to Coach ${action.coachId} for lower crowding.`,
            'guidance',
            passenger.trainId,
            action.coachId
          ),
        },
        `${passenger.label} moved to Coach ${action.coachId}.`
      );
    }

    case 'START_ALIGHTING': {
      const trains = state.trains.map((t) => {
        if (t.id !== action.trainId) return t;
        return {
          ...t,
          status: 'docked' as const,
          coaches: t.coaches.map((c) => {
            if (action.coachId && c.id !== action.coachId) return c;
            if (c.phase !== 'approaching') return c;
            return {
              ...c,
              phase: 'alighting' as const,
              alightingStartedAt: state.simSec,
              staffClearConfirmed: false,
            };
          }),
        };
      });
      return withToast(
        {
          ...state,
          trains,
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `Train ${action.trainId} arrived — exit first phase started.`,
            'normal',
            action.trainId,
            action.coachId ?? null
          ),
        },
        `Train ${action.trainId} now alighting.`
      );
    }

    case 'DECREMENT_EXIT': {
      let completedDuration: number | null = null;
      const trains = updateCoachInTrains(
        state.trains,
        action.trainId,
        action.coachId,
        (coach) => {
          if (coach.phase !== 'alighting' && coach.phase !== 'clear_check') {
            return coach;
          }
          const nextExit = Math.max(0, coach.exitingRemaining - action.amount);
          const newOcc = Math.max(15, coach.occupancyPct - Math.min(20, action.amount * 2));
          if (nextExit === 0 && coach.exitingRemaining > 0) {
            const started = coach.alightingStartedAt ?? Math.max(0, state.simSec - 15);
            completedDuration = Math.max(5, state.simSec - started);
            return {
              ...coach,
              exitingRemaining: 0,
              phase: 'clear_check',
              staffClearConfirmed: false, // Staff must explicitly confirm clear!
              alightingCompletedAt: state.simSec,
              alightingDurationSec: completedDuration,
              occupancyPct: newOcc,
              crowdLevel: deriveCrowdLevel(newOcc),
            };
          }
          return {
            ...coach,
            exitingRemaining: nextExit,
            occupancyPct: newOcc,
            crowdLevel: deriveCrowdLevel(newOcc),
          };
        }
      );
      const nextMetrics = completedDuration
        ? {
            ...state.metrics,
            alightingDurationsSec: [
              ...state.metrics.alightingDurationsSec,
              completedDuration,
            ],
          }
        : state.metrics;

      return {
        ...state,
        trains,
        metrics: nextMetrics,
        activityLog: completedDuration
          ? appendLog(
              state.activityLog,
              state.simSec,
              `${action.trainId} ${action.coachId}: exit count reached 0 (${completedDuration}s). Awaiting staff doorway clear confirmation.`,
              'normal',
              action.trainId,
              action.coachId
            )
          : state.activityLog,
      };
    }

    case 'CONFIRM_CLEAR': {
      const targetTrain = state.trains.find((t) => t.id === action.trainId);
      const targetCoach = targetTrain?.coaches.find((c) => c.id === action.coachId);
      if (!targetTrain || !targetCoach) return state;

      // HARD GUARD: refuse clear/boarding if anyone still exiting or blocked
      const guard = canStaffConfirmClear(targetCoach);
      if (!guard.allowed) {
        return withToast(state, guard.reason ?? 'Cannot open boarding yet.');
      }

      const trains = updateCoachInTrains(
        state.trains,
        action.trainId,
        action.coachId,
        (coach) => ({
          ...coach,
          staffClearConfirmed: true,
          phase: 'boarding',
          currentBoardingGroup:
            coach.currentBoardingGroup === 'none'
              ? 'priority'
              : coach.currentBoardingGroup,
        })
      );
      return withToast(
        {
          ...state,
          trains,
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `Staff S-02 confirmed ${action.trainId} ${action.coachId} doorway clear. Priority boarding opened.`,
            'normal',
            action.trainId,
            action.coachId
          ),
        },
        `${action.trainId} ${action.coachId} opened for Priority boarding.`
      );
    }

    case 'REPORT_BLOCKAGE': {
      const train = state.trains.find((t) => t.id === action.trainId);
      if (!train) return state;
      const trains = updateCoachInTrains(
        state.trains,
        action.trainId,
        action.coachId,
        (coach) => ({
          ...coach,
          blocked: true,
          blockReason: action.reason,
          staffClearConfirmed: false, // Safety reset: must re-confirm after clearing!
          phase: coach.phase === 'boarding' ? 'clear_check' : coach.phase,
        })
      );
      const alert: AlertItem = {
        id: nextId('alert'),
        kind: 'doorway_blocked',
        severity: 'critical',
        platformId: train.platformId,
        trainId: train.id,
        coachId: action.coachId,
        title: `Doorway blocked at ${train.id} ${action.coachId}`,
        detail: `Reason: ${action.reason}. Boarding paused until cleared and re-confirmed.`,
        suggestedAction:
          'Send platform staff to clear the doorway path, then re-confirm "Doorway clear".',
        actionType: 'clear_blockage',
        resolved: false,
        createdAtSec: state.simSec,
      };
      return withToast(
        {
          ...state,
          trains,
          alerts: [alert, ...state.alerts],
          metrics: {
            ...state.metrics,
            blockagesReported: state.metrics.blockagesReported + 1,
          },
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `Blockage reported on ${train.id} ${action.coachId}: ${action.reason}. Boarding safely paused.`,
            'incident',
            train.id,
            action.coachId
          ),
        },
        `Blockage reported on ${train.id} ${action.coachId}.`
      );
    }

    case 'CLEAR_BLOCKAGE': {
      const trains = updateCoachInTrains(
        state.trains,
        action.trainId,
        action.coachId,
        (coach) => ({
          ...coach,
          blocked: false,
          blockReason: null,
          staffClearConfirmed: false, // Still requires explicit clear check confirmation
        })
      );
      const alerts = state.alerts.map((a) =>
        a.kind === 'doorway_blocked' &&
        a.trainId === action.trainId &&
        a.coachId === action.coachId
          ? { ...a, resolved: true }
          : a
      );
      return withToast(
        {
          ...state,
          trains,
          alerts,
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `Blockage cleared at ${action.trainId} ${action.coachId}. Re-confirm doorway clear before boarding.`,
            'normal',
            action.trainId,
            action.coachId
          ),
        },
        `Blockage cleared on ${action.trainId} ${action.coachId}. Confirm doorway clear next.`
      );
    }

    case 'REPORT_EARLY_BOARDING': {
      const train = state.trains.find((t) => t.id === action.trainId);
      const coach = train?.coaches.find((c) => c.id === action.coachId);
      if (!train || !coach) return state;

      const trains = updateCoachInTrains(
        state.trains,
        action.trainId,
        action.coachId,
        (c) => ({
          ...c,
          earlyBoardingCount: c.earlyBoardingCount + 1,
          staffClearConfirmed: false,
        })
      );
      const alert: AlertItem = {
        id: nextId('alert'),
        kind: 'early_boarding',
        severity: 'critical',
        platformId: train.platformId,
        trainId: train.id,
        coachId: coach.id,
        title: `Early boarding incident at ${train.id} ${coach.id}`,
        detail:
          coach.exitingRemaining > 0
            ? `Passengers pushed forward with ${coach.exitingRemaining} still exiting.`
            : 'Passengers stepped forward before staff confirmed the doorway clear.',
        suggestedAction:
          'Ask waiting passengers to step back behind the yellow line until the green signal appears.',
        actionType: 'remind_wait',
        resolved: false,
        createdAtSec: state.simSec,
      };
      return withToast(
        {
          ...state,
          trains,
          alerts: [alert, ...state.alerts],
          metrics: {
            ...state.metrics,
            earlyBoardingIncidents: state.metrics.earlyBoardingIncidents + 1,
          },
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `Early boarding incident logged on ${train.id} ${coach.id}. Signal remains WAIT.`,
            'incident',
            train.id,
            coach.id
          ),
        },
        `Early boarding incident logged on ${train.id} ${coach.id}.`
      );
    }

    case 'TOGGLE_DOOR_MODE': {
      const train = state.trains.find((t) => t.id === action.trainId);
      const coach = train?.coaches.find((c) => c.id === action.coachId);
      if (!train || !coach || coach.doorCount !== 2) return state;

      const nextMode = coach.doorMode === 'split' ? 'standard' : 'split';
      const trains = updateCoachInTrains(
        state.trains,
        action.trainId,
        action.coachId,
        (c) => ({ ...c, doorMode: nextMode })
      );
      const alerts =
        nextMode === 'split'
          ? state.alerts.map((a) =>
              a.kind === 'overcrowded' &&
              a.trainId === action.trainId &&
              a.coachId === action.coachId
                ? { ...a, resolved: true }
                : a
            )
          : state.alerts;

      return withToast(
        {
          ...state,
          trains,
          alerts,
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `${train.id} ${coach.id} switched to ${
              nextMode === 'split'
                ? '"one door exit, one door entry" mode'
                : 'standard shared doors'
            }.`,
            'guidance',
            train.id,
            coach.id
          ),
        },
        nextMode === 'split'
          ? `${coach.id}: one door exit, one door entry enabled.`
          : `${coach.id}: returned to standard door mode.`
      );
    }

    case 'RELEASE_NEXT_GROUP': {
      const train = state.trains.find((t) => t.id === action.trainId);
      const coach = train?.coaches.find((c) => c.id === action.coachId);
      if (!train || !coach || coach.phase !== 'boarding' || !canOpenBoarding(coach)) {
        return withToast(state, 'Coach must be cleared before releasing groups.');
      }

      const trains = updateCoachInTrains(
        state.trains,
        action.trainId,
        action.coachId,
        (c) => {
          if (c.currentBoardingGroup === 'priority') {
            return {
              ...c,
              waitingByGroup: { ...c.waitingByGroup, priority: 0 },
              currentBoardingGroup: 'standardA',
            };
          }
          if (c.currentBoardingGroup === 'standardA') {
            return {
              ...c,
              waitingByGroup: { ...c.waitingByGroup, standardA: 0 },
              currentBoardingGroup: 'standardB',
            };
          }
          return {
            ...c,
            waitingByGroup: { ...c.waitingByGroup, standardB: 0 },
            currentBoardingGroup: 'complete',
          };
        }
      );

      const nextStage =
        coach.currentBoardingGroup === 'priority'
          ? 'Group A'
          : coach.currentBoardingGroup === 'standardA'
          ? 'Group B'
          : 'All groups boarded';

      return withToast(
        {
          ...state,
          trains,
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `${train.id} ${coach.id}: ${nextStage}.`,
            'normal',
            train.id,
            coach.id
          ),
        },
        `${train.id} ${coach.id}: ${nextStage}.`
      );
    }

    case 'BEGIN_CLOSING': {
      const train = state.trains.find((t) => t.id === action.trainId);
      if (!train) return state;
      const trains = state.trains.map((t) =>
        t.id === action.trainId
          ? {
              ...t,
              status: 'closing' as const,
              heldByController: false,
              coaches: t.coaches.map((c) => ({ ...c, phase: 'closing' as const })),
            }
          : t
      );
      return withToast(
        {
          ...state,
          trains,
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `Train ${train.id} doors closing.`,
            'control',
            train.id,
            null
          ),
        },
        `Train ${train.id} doors closing.`
      );
    }

    case 'DEPART_TRAIN': {
      const train = state.trains.find((t) => t.id === action.trainId);
      if (!train) return state;
      let trains = state.trains.map((t) =>
        t.id === action.trainId
          ? {
              ...t,
              status: 'departed' as const,
              heldByController: false,
              departureInSec: 0,
              coaches: t.coaches.map((c) => ({ ...c, phase: 'departed' as const })),
            }
          : t
      );
      let platforms = state.platforms;
      const plat = state.platforms.find((p) => p.activeTrainId === train.id);
      if (plat && plat.queuedTrainId) {
        const nextTrainId = plat.queuedTrainId;
        trains = trains.map((t) =>
          t.id === nextTrainId
            ? { ...t, status: 'approaching', note: `Now approaching ${plat.label}.` }
            : t
        );
        platforms = state.platforms.map((p) =>
          p.id === plat.id
            ? { ...p, activeTrainId: nextTrainId, queuedTrainId: null }
            : p
        );
      } else if (plat) {
        platforms = state.platforms.map((p) =>
          p.id === plat.id ? { ...p, activeTrainId: null } : p
        );
      }
      return withToast(
        {
          ...state,
          trains,
          platforms,
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `Train ${train.id} departed safely.`,
            'control',
            train.id,
            null
          ),
        },
        `Train ${train.id} departed.`
      );
    }

    case 'TOGGLE_HOLD_TRAIN': {
      const train = state.trains.find((t) => t.id === action.trainId);
      if (!train) return state;
      const nextHeld = !train.heldByController;
      const trains = state.trains.map((t) =>
        t.id === action.trainId
          ? {
              ...t,
              heldByController: nextHeld,
              note: nextHeld
                ? 'Held briefly by control room so everyone can exit and board safely.'
                : null,
            }
          : t
      );
      const alerts = nextHeld
        ? state.alerts.map((a) =>
            a.kind === 'tight_departure' && a.trainId === action.trainId
              ? { ...a, resolved: true }
              : a
          )
        : state.alerts;

      return withToast(
        {
          ...state,
          trains,
          alerts,
          metrics: nextHeld
            ? { ...state.metrics, trainsHeldCount: state.metrics.trainsHeldCount + 1 }
            : state.metrics,
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            nextHeld
              ? `Controller K-01 held Train ${train.id} to allow safe exiting and boarding.`
              : `Controller K-01 released Train ${train.id} from hold.`,
            'control',
            train.id,
            null
          ),
        },
        nextHeld ? `Train ${train.id} held.` : `Train ${train.id} released.`
      );
    }

    case 'ADD_DELAY': {
      const train = state.trains.find((t) => t.id === action.trainId);
      if (!train) return state;
      const nextDelay = train.delayMin + action.minutes;
      const trains = state.trains.map((t) =>
        t.id === action.trainId
          ? {
              ...t,
              delayMin: nextDelay,
              departureInSec: t.departureInSec + action.minutes * 30,
              note: `Delayed by ${nextDelay} min. Please wait calmly beside your coach door.`,
            }
          : t
      );
      return withToast(
        {
          ...state,
          trains,
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `Delay updated on Train ${train.id}: now +${nextDelay} min.`,
            'control',
            train.id,
            null
          ),
        },
        `Train ${train.id} delay set to +${nextDelay} min.`
      );
    }

    case 'CHANGE_PLATFORM': {
      const train = state.trains.find((t) => t.id === action.trainId);
      if (!train || train.platformId === action.newPlatformId) return state;
      const oldPlat = state.platforms.find((p) => p.id === train.platformId);
      const newPlat = state.platforms.find((p) => p.id === action.newPlatformId);
      if (!newPlat) return state;

      const trains = state.trains.map((t) =>
        t.id === action.trainId
          ? {
              ...t,
              platformId: action.newPlatformId,
              note: `Platform changed from ${oldPlat?.label ?? t.platformId} to ${newPlat.label}.`,
            }
          : t
      );
      const alert: AlertItem = {
        id: nextId('alert'),
        kind: 'platform_change',
        severity: 'info',
        platformId: action.newPlatformId,
        trainId: train.id,
        coachId: null,
        title: `Platform change for ${train.id}`,
        detail: `Moved from ${oldPlat?.label ?? train.platformId} to ${newPlat.label}.`,
        suggestedAction: 'Confirm passengers on both platforms see the updated signage.',
        actionType: 'none',
        resolved: false,
        createdAtSec: state.simSec,
      };
      return withToast(
        {
          ...state,
          trains,
          alerts: [alert, ...state.alerts],
          announcements: [
            {
              id: nextId('ann'),
              platformId: 'all',
              message: `Platform update: Train ${train.id} to ${train.destination} now uses ${newPlat.label}. Please walk calmly to ${newPlat.label}.`,
              author: 'Controller K-01',
              sentAtSec: state.simSec,
              sentAtLabel: formatSimClock(state.simSec),
            },
            ...state.announcements,
          ],
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `Train ${train.id} reassigned from ${oldPlat?.label} to ${newPlat.label}.`,
            'control',
            train.id,
            null
          ),
        },
        `Train ${train.id} moved to ${newPlat.label}.`
      );
    }

    case 'RESOLVE_ALERT':
      return {
        ...state,
        alerts: state.alerts.map((a) =>
          a.id === action.alertId ? { ...a, resolved: true } : a
        ),
      };

    case 'APPLY_ALERT_ACTION': {
      const alert = state.alerts.find((a) => a.id === action.alertId);
      if (!alert) return state;

      if (alert.actionType === 'enable_split_door' && alert.coachId) {
        return systemReducer(state, {
          type: 'TOGGLE_DOOR_MODE',
          trainId: alert.trainId,
          coachId: alert.coachId,
        });
      }
      if (alert.actionType === 'hold_train') {
        return systemReducer(state, {
          type: 'TOGGLE_HOLD_TRAIN',
          trainId: alert.trainId,
        });
      }
      if (alert.actionType === 'clear_blockage' && alert.coachId) {
        return systemReducer(state, {
          type: 'CLEAR_BLOCKAGE',
          trainId: alert.trainId,
          coachId: alert.coachId,
        });
      }
      if (alert.actionType === 'remind_wait') {
        const platLabel =
          state.platforms.find((p) => p.id === alert.platformId)?.label ?? alert.platformId;
        return systemReducer(
          {
            ...state,
            alerts: state.alerts.map((a) =>
              a.id === alert.id ? { ...a, resolved: true } : a
            ),
          },
          {
            type: 'SEND_ANNOUNCEMENT',
            platformId: alert.platformId,
            message: `${platLabel}: Please step back beside the doors on Train ${alert.trainId}${
              alert.coachId ? ` Coach ${alert.coachId}` : ''
            }. Let all arriving passengers exit first.`,
          }
        );
      }

      return systemReducer(state, { type: 'RESOLVE_ALERT', alertId: alert.id });
    }

    case 'SEND_ANNOUNCEMENT': {
      const trimmed = action.message.trim();
      if (!trimmed) return state;
      return withToast(
        {
          ...state,
          announcements: [
            {
              id: nextId('ann'),
              platformId: action.platformId,
              message: trimmed,
              author: 'Controller K-01',
              sentAtSec: state.simSec,
              sentAtLabel: formatSimClock(state.simSec),
            },
            ...state.announcements,
          ].slice(0, 12),
          activityLog: appendLog(
            state.activityLog,
            state.simSec,
            `Announcement broadcast (${
              action.platformId === 'all'
                ? 'All platforms'
                : state.platforms.find((p) => p.id === action.platformId)?.label ??
                  action.platformId
            }).`,
            'control'
          ),
        },
        'Announcement sent to passengers.'
      );
    }

    case 'DISMISS_TOAST':
      return { ...state, lastToast: null };

    default:
      return state;
  }
}
