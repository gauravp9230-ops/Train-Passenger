import {
  AlertTriangle,
  ArrowRightCircle,
  Columns2,
  Hand,
  ShieldCheck,
  TrainFront,
  XCircle,
} from 'lucide-react';
import { phaseLabel } from '../engine/rules';
import type { CoachState, CrowdLevel, TrainState } from '../types';

interface CoachStripProps {
  train: TrainState;
  selectedCoachId?: string;
  onSelectCoach?: (coachId: string) => void;
  highlightedCoachId?: string;
  compact?: boolean;
}

function getCrowdClasses(level: CrowdLevel): string {
  switch (level) {
    case 'High':
      return 'text-[#991B1B] font-bold';
    case 'Medium':
      return 'text-[#92400E] font-semibold';
    case 'Low':
      return 'text-[#166534] font-semibold';
  }
}

function getPhaseStyle(coach: CoachState): {
  bg: string;
  border: string;
  text: string;
  Icon: typeof Hand;
} {
  if (coach.blocked) {
    return {
      bg: 'bg-[#FEE2E2]',
      border: 'border-[#B91C1C]',
      text: 'text-[#7F1D1D]',
      Icon: AlertTriangle,
    };
  }
  switch (coach.phase) {
    case 'alighting':
      return {
        bg: 'bg-[#FEF2F2]',
        border: 'border-[#DC2626]',
        text: 'text-[#991B1B]',
        Icon: Hand,
      };
    case 'clear_check':
      return {
        bg: 'bg-[#FEF3C7]',
        border: 'border-[#D97706]',
        text: 'text-[#78350F]',
        Icon: ShieldCheck,
      };
    case 'boarding':
      return {
        bg: 'bg-[#ECFDF5]',
        border: 'border-[#15803D]',
        text: 'text-[#14532D]',
        Icon: ArrowRightCircle,
      };
    case 'approaching':
      return {
        bg: 'bg-[#EFF6FF]',
        border: 'border-[#1D4ED8]',
        text: 'text-[#1E3A8A]',
        Icon: TrainFront,
      };
    case 'closing':
    case 'departed':
      return {
        bg: 'bg-[#F1F5F9]',
        border: 'border-[#64748B]',
        text: 'text-[#334155]',
        Icon: XCircle,
      };
  }
}

export function CoachStrip({
  train,
  selectedCoachId,
  onSelectCoach,
  highlightedCoachId,
  compact = false,
}: CoachStripProps) {
  return (
    <div
      className={`grid gap-2 ${
        compact
          ? 'grid-cols-4 sm:grid-cols-8'
          : 'grid-cols-2 sm:grid-cols-4 lg:grid-cols-8'
      }`}
    >
      {train.coaches.map((coach) => {
        const style = getPhaseStyle(coach);
        const Icon = style.Icon;
        const isSelected = selectedCoachId === coach.id;
        const isHighlighted = highlightedCoachId === coach.id;

        return (
          <button
            key={coach.id}
            type="button"
            onClick={() => onSelectCoach?.(coach.id)}
            disabled={!onSelectCoach}
            className={`text-left rounded-lg border-2 transition-colors min-h-[72px] p-2.5 flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-1 ${
              style.bg
            } ${style.border} ${
              isSelected
                ? 'ring-2 ring-[#0F1B26] ring-offset-1'
                : isHighlighted
                ? 'ring-2 ring-[#1D4ED8] ring-offset-1'
                : ''
            } ${onSelectCoach ? 'hover:brightness-[0.97]' : 'cursor-default'}`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-mono-num text-sm font-semibold text-[#0F1B26]">
                {coach.id}
              </span>
              <Icon className={`w-4 h-4 shrink-0 ${style.text}`} aria-hidden="true" />
            </div>

            <div className="mt-1.5 space-y-0.5">
              <div className={`text-[11px] font-bold leading-tight ${style.text}`}>
                {coach.blocked ? 'Blocked' : phaseLabel(coach.phase)}
              </div>
              {coach.phase === 'alighting' ? (
                <div className="font-mono-num text-[11px] text-[#7F1D1D]">
                  Exit: {coach.exitingRemaining}
                </div>
              ) : coach.phase === 'boarding' ? (
                <div className="text-[11px] text-[#14532D] truncate">
                  {coach.currentBoardingGroup === 'priority'
                    ? 'Priority'
                    : coach.currentBoardingGroup === 'standardA'
                    ? 'Group A'
                    : coach.currentBoardingGroup === 'standardB'
                    ? 'Group B'
                    : 'Boarded'}
                </div>
              ) : (
                <div className="text-[11px] text-[#475569] truncate">
                  {coach.ticketZone}
                </div>
              )}
              <div className="flex items-center justify-between gap-1 pt-0.5">
                <span className={`text-[11px] ${getCrowdClasses(coach.crowdLevel)}`}>
                  {coach.crowdLevel}
                </span>
                {coach.doorCount === 2 && coach.doorMode === 'split' && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#1E3A8A]"
                    title="One door exit, one door entry"
                  >
                    <Columns2 className="w-3 h-3" aria-hidden="true" />
                    1/1
                  </span>
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
