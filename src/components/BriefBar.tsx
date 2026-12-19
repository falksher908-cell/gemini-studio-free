import { Users } from 'lucide-react';
import { BUDGET_OPTIONS, GROUP_SIZE_OPTIONS } from '../lib/concierge';
import type { BudgetTier, ConciergePreferences, GroupSizeOption, LatLngPoint } from '../types';
import { NeighborhoodAutocomplete } from './NeighborhoodAutocomplete';

interface BriefBarProps {
  preferences: ConciergePreferences;
  onSelectNeighborhood: (name: string, coords: LatLngPoint | null) => void;
  onChangeGroupSize: (groupSize: GroupSizeOption) => void;
  onChangeBudget: (budget: BudgetTier) => void;
  onUseCurrentLocation: () => void;
  isLocating: boolean;
  locationNotice: string | null;
}

export function BriefBar({
  preferences,
  onSelectNeighborhood,
  onChangeGroupSize,
  onChangeBudget,
  onUseCurrentLocation,
  isLocating,
  locationNotice,
}: BriefBarProps) {
  return (
    <section
      aria-label="Weekend preferences"
      className="border-b border-[var(--color-hairline)] bg-[var(--color-mist)] px-4 py-3 sm:px-5"
    >
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <NeighborhoodAutocomplete
            value={preferences.neighborhood}
            onSelectNeighborhood={onSelectNeighborhood}
            onUseCurrentLocation={onUseCurrentLocation}
            isLocating={isLocating}
            locationNotice={locationNotice}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-ink-muted)] whitespace-nowrap shrink-0">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Group
            </span>
            <div
              role="group"
              aria-label="Group size"
              className="inline-flex items-center rounded-lg bg-[#e6ece9] p-0.5"
            >
              {GROUP_SIZE_OPTIONS.map((option) => {
                const active = preferences.groupSize === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeGroupSize(option.value)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-white text-[var(--color-ink)] shadow-xs'
                        : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[var(--color-ink-muted)] whitespace-nowrap shrink-0">
              Budget
            </span>
            <div
              role="group"
              aria-label="Budget tier"
              className="inline-flex items-center rounded-lg bg-[#e6ece9] p-0.5"
            >
              {BUDGET_OPTIONS.map((option) => {
                const active = preferences.budget === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    title={option.hint}
                    onClick={() => onChangeBudget(option.value)}
                    className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                      active
                        ? 'bg-white text-[var(--color-pine)] shadow-xs'
                        : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
