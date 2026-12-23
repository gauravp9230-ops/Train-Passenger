import {
  AlertOctagon,
  ArrowRightCircle,
  Clock,
  Hand,
  ShieldCheck,
  TrainFront,
} from 'lucide-react';
import type { SignalTone } from '../engine/rules';

interface SignalDisplayProps {
  tone: SignalTone;
  headline: string;
  subline: string;
  exitingRemaining?: number;
  compact?: boolean;
}

const TONE_STYLES: Record<
  SignalTone,
  {
    container: string;
    iconWrap: string;
    text: string;
    subtext: string;
    Icon: typeof Hand;
    ruleLabel: string;
  }
> = {
  wait: {
    container: 'bg-[#B91C1C] text-white border-[#7F1D1D]',
    iconWrap: 'bg-white/15 text-white',
    text: 'text-white',
    subtext: 'text-red-50',
    Icon: Hand,
    ruleLabel: 'Stop · Exit first',
  },
  check: {
    container: 'bg-[#FEF3C7] text-[#451A03] border-[#D97706]',
    iconWrap: 'bg-[#D97706] text-white',
    text: 'text-[#451A03]',
    subtext: 'text-[#78350F]',
    Icon: ShieldCheck,
    ruleLabel: 'Stand by · Staff check',
  },
  board: {
    container: 'bg-[#15803D] text-white border-[#14532D]',
    iconWrap: 'bg-white/15 text-white',
    text: 'text-white',
    subtext: 'text-emerald-50',
    Icon: ArrowRightCircle,
    ruleLabel: 'Clear · Proceed calmly',
  },
  approach: {
    container: 'bg-[#1D4ED8] text-white border-[#1E3A8A]',
    iconWrap: 'bg-white/15 text-white',
    text: 'text-white',
    subtext: 'text-blue-50',
    Icon: TrainFront,
    ruleLabel: 'Stand in side zones',
  },
  closing: {
    container: 'bg-[#334155] text-white border-[#0F172A]',
    iconWrap: 'bg-white/15 text-white',
    text: 'text-white',
    subtext: 'text-slate-100',
    Icon: AlertOctagon,
    ruleLabel: 'Stand back from edge',
  },
  hold: {
    container: 'bg-[#B45309] text-white border-[#78350F]',
    iconWrap: 'bg-white/15 text-white',
    text: 'text-white',
    subtext: 'text-amber-50',
    Icon: Clock,
    ruleLabel: 'Held by control',
  },
};

export function SignalDisplay({
  tone,
  headline,
  subline,
  exitingRemaining,
  compact = false,
}: SignalDisplayProps) {
  const style = TONE_STYLES[tone];
  const Icon = style.Icon;

  return (
    <section
      role="status"
      aria-live="polite"
      className={`rounded-xl border-2 ${style.container} ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`shrink-0 rounded-xl flex items-center justify-center ${
              compact ? 'w-11 h-11' : 'w-14 h-14'
            } ${style.iconWrap}`}
            aria-hidden="true"
          >
            <Icon className={compact ? 'w-6 h-6' : 'w-8 h-8'} strokeWidth={2.5} />
          </div>
          <div className="min-w-0">
            <div
              className={`text-xs font-semibold tracking-wide ${style.subtext}`}
            >
              {style.ruleLabel}
            </div>
            <h2
              className={`font-display font-extrabold tracking-tight leading-tight mt-0.5 ${
                compact ? 'text-2xl' : 'text-3xl sm:text-4xl'
              } ${style.text}`}
            >
              {headline}
            </h2>
          </div>
        </div>

        {typeof exitingRemaining === 'number' && exitingRemaining > 0 && (
          <div className="shrink-0 text-right bg-black/20 rounded-lg px-3 py-2">
            <div className="text-[11px] font-medium text-red-50 leading-none">
              Still exiting
            </div>
            <div className="font-mono-num text-2xl sm:text-3xl font-semibold leading-tight mt-1">
              {exitingRemaining}
            </div>
          </div>
        )}
      </div>

      <p
        className={`mt-3 text-sm sm:text-base font-medium leading-snug ${style.subtext}`}
      >
        {subline}
      </p>
    </section>
  );
}
