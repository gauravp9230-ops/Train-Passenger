export type ViewMode = 'passenger' | 'staff' | 'control';

export type CoachPhase =
  | 'approaching'
  | 'alighting'
  | 'clear_check'
  | 'boarding'
  | 'closing'
  | 'departed';

export type CrowdLevel = 'Low' | 'Medium' | 'High';

export type TicketClass = 'First Class' | 'Reserved' | 'Standard' | 'Quiet';

export type BoardingGroup = 'priority' | 'standardA' | 'standardB';

export type CoachBoardingStage = 'none' | BoardingGroup | 'complete';

export type DoorMode = 'standard' | 'split';

export type AlertSeverity = 'critical' | 'warning' | 'info';

export type AlertKind =
  | 'early_boarding'
  | 'doorway_blocked'
  | 'overcrowded'
  | 'tight_departure'
  | 'platform_change';

export interface WaitingByGroup {
  priority: number;
  standardA: number;
  standardB: number;
}

export interface CoachState {
  id: string; // 'C1' .. 'C8'
  index: number; // 1..8
  ticketZone: TicketClass;
  doorCount: 1 | 2;
  doorMode: DoorMode; // 'split' = one door exit, one door entry
  phase: CoachPhase;
  exitingRemaining: number;
  exitingInitial: number;
  staffClearConfirmed: boolean;
  blocked: boolean;
  blockReason: string | null;
  crowdLevel: CrowdLevel;
  occupancyPct: number; // 0..100
  waitingByGroup: WaitingByGroup;
  currentBoardingGroup: CoachBoardingStage;
  earlyBoardingCount: number;
  alightingStartedAt: number | null;
  alightingCompletedAt: number | null;
  alightingDurationSec: number | null;
}

export interface TrainState {
  id: string; // 'T-101', 'T-104', 'T-208', 'T-312'
  name: string;
  destination: string;
  platformId: string; // 'P1' | 'P2' | 'P3'
  originalPlatformId: string;
  status: 'scheduled' | 'approaching' | 'docked' | 'closing' | 'departed';
  heldByController: boolean;
  delayMin: number;
  scheduledDeparture: string; // HH:MM
  departureInSec: number; // countdown seconds in simulation
  coaches: CoachState[];
  note: string | null;
}

export interface PlatformState {
  id: string; // 'P1' | 'P2' | 'P3'
  label: string; // 'Platform 1'
  activeTrainId: string | null;
  queuedTrainId: string | null;
  trackNote: string;
}

export interface PassengerProfile {
  id: string; // 'P-014'
  label: string; // 'Passenger P-014'
  trainId: string;
  coachId: string;
  ticketClass: TicketClass;
  boardingGroup: BoardingGroup;
  priorityReason: string | null; // e.g., 'Elderly passenger', 'Wheelchair access', null
}

export interface AlertItem {
  id: string;
  kind: AlertKind;
  severity: AlertSeverity;
  platformId: string;
  trainId: string;
  coachId: string | null;
  title: string;
  detail: string;
  suggestedAction: string;
  actionType?:
    | 'enable_split_door'
    | 'hold_train'
    | 'clear_blockage'
    | 'remind_wait'
    | 'none';
  resolved: boolean;
  createdAtSec: number;
}

export interface Announcement {
  id: string;
  platformId: 'all' | string;
  message: string;
  author: string; // e.g., 'Controller K-01'
  sentAtSec: number;
  sentAtLabel: string;
}

export interface IncidentLogEntry {
  id: string;
  simSec: number;
  message: string;
  trainId: string | null;
  coachId: string | null;
  kind: 'normal' | 'incident' | 'control' | 'guidance';
}

export interface MetricsState {
  alightingDurationsSec: number[];
  earlyBoardingIncidents: number;
  blockagesReported: number;
  trainsHeldCount: number;
}

export interface SystemState {
  simSec: number;
  simRunning: boolean;
  simSpeed: 1 | 2;
  scriptedFlags: {
    t101Docked: boolean;
    t104OvercrowdAlert: boolean;
    t208EarlyBoardingTriggered: boolean;
    t104TightDepartureAlert: boolean;
    t101DepartedAndQueuedPromoted: boolean;
  };
  platforms: PlatformState[];
  trains: TrainState[];
  passengers: PassengerProfile[];
  selectedPassengerId: string;
  selectedStaffPlatformId: string;
  selectedControlTrainId: string;
  selectedControlCoachId: string;
  alerts: AlertItem[];
  announcements: Announcement[];
  activityLog: IncidentLogEntry[];
  metrics: MetricsState;
  lastToast: { id: number; text: string } | null;
}

export type AppAction =
  | { type: 'SET_SIM_RUNNING'; running: boolean }
  | { type: 'SET_SIM_SPEED'; speed: 1 | 2 }
  | { type: 'TICK_SIM' }
  | { type: 'RESET_SIM' }
  | { type: 'SELECT_PASSENGER'; passengerId: string }
  | { type: 'SELECT_STAFF_PLATFORM'; platformId: string }
  | { type: 'SELECT_CONTROL_TRAIN'; trainId: string }
  | { type: 'SELECT_CONTROL_COACH'; coachId: string }
  | { type: 'MOVE_PASSENGER_COACH'; passengerId: string; coachId: string }
  | { type: 'START_ALIGHTING'; trainId: string; coachId?: string }
  | { type: 'DECREMENT_EXIT'; trainId: string; coachId: string; amount: number }
  | { type: 'CONFIRM_CLEAR'; trainId: string; coachId: string }
  | { type: 'REPORT_BLOCKAGE'; trainId: string; coachId: string; reason: string }
  | { type: 'CLEAR_BLOCKAGE'; trainId: string; coachId: string }
  | { type: 'REPORT_EARLY_BOARDING'; trainId: string; coachId: string }
  | { type: 'TOGGLE_DOOR_MODE'; trainId: string; coachId: string }
  | { type: 'RELEASE_NEXT_GROUP'; trainId: string; coachId: string }
  | { type: 'BEGIN_CLOSING'; trainId: string }
  | { type: 'DEPART_TRAIN'; trainId: string }
  | { type: 'TOGGLE_HOLD_TRAIN'; trainId: string }
  | { type: 'ADD_DELAY'; trainId: string; minutes: number }
  | { type: 'CHANGE_PLATFORM'; trainId: string; newPlatformId: string }
  | { type: 'RESOLVE_ALERT'; alertId: string }
  | { type: 'APPLY_ALERT_ACTION'; alertId: string }
  | { type: 'SEND_ANNOUNCEMENT'; platformId: 'all' | string; message: string }
  | { type: 'DISMISS_TOAST' };
