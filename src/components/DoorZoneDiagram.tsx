import { ArrowDown, ArrowUp, ShieldAlert } from 'lucide-react';
import type { CoachState } from '../types';

interface DoorZoneDiagramProps {
  coach: CoachState;
  instruction: string;
}

/**
 * Overhead visual diagram showing where waiting passengers stand beside the
 * coach doors so exiting passengers always have an unobstructed centre path.
 */
export function DoorZoneDiagram({ coach, instruction }: DoorZoneDiagramProps) {
  const isSplit = coach.doorCount === 2 && coach.doorMode === 'split';
  const exitActive = coach.exitingRemaining > 0 || coach.phase === 'alighting';

  return (
    <div className="bg-white border border-[#D6DCE2] rounded-xl p-4">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="text-sm font-bold text-[#0F1B26]">
          Where to stand · {coach.id}
        </h3>
        <span className="text-xs font-medium text-[#415161]">
          {coach.doorCount === 2
            ? isSplit
              ? 'One door exit, one door entry'
              : '2 doors · shared'
            : '1 door'}
        </span>
      </div>

      {/* Train body */}
      <div className="border-2 border-[#0F1B26] rounded-lg overflow-hidden bg-[#F8FAFC]">
        <div className="bg-[#0F1B26] text-white px-3 py-1.5 flex items-center justify-between text-xs font-medium">
          <span>Inside Coach {coach.id}</span>
          <span className="font-mono-num">{coach.ticketZone}</span>
        </div>

        {/* Door opening bar */}
        {coach.doorCount === 2 ? (
          <div className="grid grid-cols-2 gap-3 px-3 py-2 bg-[#E2E7EC] border-b border-[#CBD5E1]">
            <div className="bg-white border border-[#94A3B8] rounded px-2 py-1 text-center text-xs font-bold text-[#0F1B26] flex items-center justify-center gap-1">
              {isSplit ? (
                <>
                  <ArrowDown className="w-3.5 h-3.5 text-[#B91C1C]" aria-hidden="true" />
                  <span>Door A · Exit</span>
                </>
              ) : (
                <span>Door A</span>
              )}
            </div>
            <div className="bg-white border border-[#94A3B8] rounded px-2 py-1 text-center text-xs font-bold text-[#0F1B26] flex items-center justify-center gap-1">
              {isSplit ? (
                <>
                  <ArrowUp className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                  <span>Door B · Entry</span>
                </>
              ) : (
                <span>Door B</span>
              )}
            </div>
          </div>
        ) : (
          <div className="px-10 py-2 bg-[#E2E7EC] border-b border-[#CBD5E1]">
            <div className="bg-white border border-[#94A3B8] rounded px-2 py-1 text-center text-xs font-bold text-[#0F1B26]">
              Single Door
            </div>
          </div>
        )}

        {/* Yellow safety line */}
        <div
          className="h-1.5 bg-[#EAB308]"
          aria-hidden="true"
          title="Yellow safety line"
        />

        {/* Platform zones */}
        <div className="p-3">
          {coach.doorCount === 2 ? (
            <div className="grid grid-cols-2 gap-3">
              {/* Left Door A lane */}
              <div className="grid grid-cols-[1fr_auto_1fr] gap-1 items-center min-h-[68px]">
                <div className="h-full rounded bg-[#DBEAFE] border border-[#93C5FD] flex items-center justify-center text-[11px] font-semibold text-[#1E3A8A] text-center px-1">
                  {isSplit ? 'Keep clear' : 'Wait zone'}
                </div>
                <div
                  className={`h-full px-1.5 rounded flex flex-col items-center justify-center text-[11px] font-bold ${
                    exitActive || isSplit
                      ? 'bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]'
                      : 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]'
                  }`}
                >
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  <span>{isSplit ? 'Exit' : 'Path'}</span>
                </div>
                <div className="h-full rounded bg-[#DBEAFE] border border-[#93C5FD] flex items-center justify-center text-[11px] font-semibold text-[#1E3A8A] text-center px-1">
                  {isSplit ? 'Keep clear' : 'Wait zone'}
                </div>
              </div>

              {/* Right Door B lane */}
              <div className="grid grid-cols-[1fr_auto_1fr] gap-1 items-center min-h-[68px]">
                <div className="h-full rounded bg-[#DBEAFE] border border-[#93C5FD] flex items-center justify-center text-[11px] font-semibold text-[#1E3A8A] text-center px-1">
                  Wait zone
                </div>
                <div
                  className={`h-full px-1.5 rounded flex flex-col items-center justify-center text-[11px] font-bold ${
                    isSplit && coach.phase === 'boarding' && coach.exitingRemaining === 0 && !coach.blocked
                      ? 'bg-[#DCFCE7] text-[#14532D] border border-[#86EFAC]'
                      : exitActive
                      ? 'bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]'
                      : 'bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]'
                  }`}
                >
                  {isSplit ? (
                    <ArrowUp className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ArrowDown className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{isSplit ? 'Entry' : 'Path'}</span>
                </div>
                <div className="h-full rounded bg-[#DBEAFE] border border-[#93C5FD] flex items-center justify-center text-[11px] font-semibold text-[#1E3A8A] text-center px-1">
                  Wait zone
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-[1fr_92px_1fr] gap-2 items-center min-h-[68px]">
              <div className="h-full rounded bg-[#DBEAFE] border border-[#93C5FD] flex items-center justify-center text-xs font-semibold text-[#1E3A8A] text-center px-2">
                Stand here
              </div>
              <div
                className={`h-full rounded flex flex-col items-center justify-center text-xs font-bold text-center px-1 ${
                  coach.blocked
                    ? 'bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]'
                    : exitActive
                    ? 'bg-[#FEE2E2] text-[#991B1B] border border-[#FCA5A5]'
                    : coach.phase === 'boarding'
                    ? 'bg-[#DCFCE7] text-[#14532D] border border-[#86EFAC]'
                    : 'bg-[#FEF3C7] text-[#78350F] border border-[#FCD34D]'
                }`}
              >
                {coach.blocked ? (
                  <>
                    <ShieldAlert className="w-4 h-4 mb-0.5" aria-hidden="true" />
                    <span>Blocked</span>
                  </>
                ) : exitActive ? (
                  <>
                    <ArrowDown className="w-4 h-4 mb-0.5" aria-hidden="true" />
                    <span>Exit path</span>
                  </>
                ) : (
                  <>
                    <ArrowUp className="w-4 h-4 mb-0.5" aria-hidden="true" />
                    <span>Door path</span>
                  </>
                )}
              </div>
              <div className="h-full rounded bg-[#DBEAFE] border border-[#93C5FD] flex items-center justify-center text-xs font-semibold text-[#1E3A8A] text-center px-2">
                Stand here
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="text-sm text-[#334155] mt-3 leading-snug">{instruction}</p>
    </div>
  );
}
