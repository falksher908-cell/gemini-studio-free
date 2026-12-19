import { useState } from 'react';
import { LocateFixed, Minus, Plus, MapPin, Loader2, X } from 'lucide-react';
import type { BudgetTier, DaySlot, WeekendBrief } from '../types/concierge';
import {
  BUDGET_LABELS,
  DAY_SLOT_LABELS,
  INTEREST_OPTIONS,
  SUGGESTED_NEIGHBORHOODS,
} from '../utils/concierge';

interface BriefSidebarProps {
  brief: WeekendBrief;
  onChange: (next: WeekendBrief) => void;
  onApplyPresetPrompt?: (prompt: string) => void;
}

const BUDGET_TIERS: BudgetTier[] = ['$', '$$', '$$$', '$$$$'];
const DAY_SLOTS: DaySlot[] = ['saturday', 'sunday', 'either'];

export function BriefSidebar({ brief, onChange }: BriefSidebarProps) {
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        onChange({
          ...brief,
          latitude: lat,
          longitude: lng,
          locationLabel: `${lat.toFixed(3)}, ${lng.toFixed(3)}`,
          neighborhood: brief.neighborhood.trim() ? brief.neighborhood : 'Current location',
        });
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationError('Location access denied. Type a neighborhood instead.');
        } else {
          setLocationError('Could not determine location. Type a neighborhood instead.');
        }
      },
      { timeout: 10000, maximumAge: 60000 },
    );
  };

  const clearCoordinates = () => {
    onChange({
      ...brief,
      latitude: null,
      longitude: null,
      locationLabel: null,
    });
    setLocationError(null);
  };

  const selectSuggestedNeighborhood = (entry: {
    name: string;
    latitude: number;
    longitude: number;
  }) => {
    setLocationError(null);
    onChange({
      ...brief,
      neighborhood: entry.name,
      latitude: entry.latitude,
      longitude: entry.longitude,
      locationLabel: entry.name,
    });
  };

  const toggleInterest = (interest: string) => {
    const exists = brief.interests.includes(interest);
    onChange({
      ...brief,
      interests: exists
        ? brief.interests.filter((i) => i !== interest)
        : [...brief.interests, interest],
    });
  };

  return (
    <aside
      aria-label="Weekend brief preferences"
      className="h-full overflow-y-auto soft-scroll bg-white border-r border-[#E0E5E1] px-5 py-5"
    >
      <div className="mb-4">
        <h2 className="font-display text-[21px] font-medium tracking-tight text-[#17211C] leading-snug">
          Weekend brief
        </h2>
        <p className="mt-1 text-[13px] text-[#526058] leading-snug">
          Set your area, group size, and budget to tailor live recommendations.
        </p>
      </div>

      {/* Neighborhood */}
      <div className="pb-4 border-b border-[#E0E5E1]">
        <label
          htmlFor="neighborhood-input"
          className="block text-[13px] font-semibold text-[#17211C] mb-2"
        >
          Neighborhood or city
        </label>
        <div className="relative">
          <MapPin
            className="w-4 h-4 text-[#6E7B73] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="neighborhood-input"
            type="text"
            value={brief.neighborhood}
            onChange={(e) =>
              onChange({
                ...brief,
                neighborhood: e.target.value,
                locationLabel: null,
              })
            }
            placeholder="e.g. Hayes Valley, San Francisco"
            className="w-full pl-9 pr-3 py-2.5 text-[14px] text-[#17211C] bg-[#F8F9F7] border border-[#E0E5E1] rounded-lg placeholder:text-[#6E7B73] focus:outline-none focus:border-[#1B5E43] focus:ring-2 focus:ring-[#1B5E43]/15 transition-colors"
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleUseLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#1B5E43] hover:text-[#144A34] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {locating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {locating ? 'Locating...' : 'Use my location'}
          </button>

          {brief.latitude != null && brief.longitude != null && (
            <button
              type="button"
              onClick={clearCoordinates}
              aria-label="Clear GPS coordinates"
              className="inline-flex items-center gap-1 text-[12px] font-mono tabular-nums text-[#526058] hover:text-[#17211C] transition-colors whitespace-nowrap shrink-0"
            >
              <span>
                {brief.latitude.toFixed(2)}, {brief.longitude.toFixed(2)}
              </span>
              <X className="w-3 h-3" aria-hidden="true" />
            </button>
          )}
        </div>

        {locationError && (
          <p role="alert" className="mt-2 text-[12px] text-[#9A3412]">
            {locationError}
          </p>
        )}

        <div className="mt-3.5">
          <p className="text-[12px] text-[#6E7B73] mb-2">Quick areas</p>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_NEIGHBORHOODS.map((entry) => {
              const active = brief.neighborhood === entry.name;
              return (
                <button
                  key={entry.name}
                  type="button"
                  onClick={() => selectSuggestedNeighborhood(entry)}
                  aria-pressed={active}
                  className={`px-2.5 py-1.5 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1B5E43] text-white'
                      : 'bg-[#EEF2EE] text-[#39463E] hover:bg-[#E1E7E2]'
                  }`}
                >
                  {entry.name.split(',')[0]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Group Size */}
      <div className="py-4 border-b border-[#E0E5E1]">
        <div className="flex items-center justify-between">
          <div>
            <span className="block text-[13px] font-semibold text-[#17211C]">
              Group size
            </span>
            <span className="text-[12px] text-[#6E7B73]">
              {brief.groupSize === 1
                ? 'Solo outing'
                : brief.groupSize === 2
                  ? 'Couple or duo'
                  : brief.groupSize >= 6
                    ? 'Large group seating'
                    : 'Small group'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...brief,
                  groupSize: Math.max(1, brief.groupSize - 1),
                })
              }
              disabled={brief.groupSize <= 1}
              aria-label="Decrease group size"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E0E5E1] bg-white text-[#17211C] hover:bg-[#EEF2EE] disabled:opacity-40 transition-colors"
            >
              <Minus className="w-4 h-4" aria-hidden="true" />
            </button>
            <span
              data-testid="group-size-value"
              className="w-8 text-center text-[15px] font-semibold tabular-nums text-[#17211C]"
            >
              {brief.groupSize}
            </span>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...brief,
                  groupSize: Math.min(16, brief.groupSize + 1),
                })
              }
              disabled={brief.groupSize >= 16}
              aria-label="Increase group size"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-[#E0E5E1] bg-white text-[#17211C] hover:bg-[#EEF2EE] disabled:opacity-40 transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Budget */}
      <div className="py-4 border-b border-[#E0E5E1]">
        <div className="flex items-baseline justify-between mb-2.5">
          <span className="text-[13px] font-semibold text-[#17211C]">Budget</span>
          <span className="text-[12px] text-[#526058] tabular-nums">
            {BUDGET_LABELS[brief.budget].guide}
          </span>
        </div>
        <div
          role="group"
          aria-label="Budget tier"
          className="grid grid-cols-4 gap-1 p-1 bg-[#EEF2EE] rounded-lg"
        >
          {BUDGET_TIERS.map((tier) => {
            const active = brief.budget === tier;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => onChange({ ...brief, budget: tier })}
                aria-pressed={active}
                className={`py-2 text-[13px] font-semibold font-mono rounded-md transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#17211C] shadow-xs'
                    : 'text-[#526058] hover:text-[#17211C]'
                }`}
              >
                {tier}
              </button>
            );
          })}
        </div>
      </div>

      {/* Timing */}
      <div className="py-4 border-b border-[#E0E5E1]">
        <span className="block text-[13px] font-semibold text-[#17211C] mb-2.5">
          Timing
        </span>
        <div
          role="group"
          aria-label="Weekend timing"
          className="grid grid-cols-3 gap-1 p-1 bg-[#EEF2EE] rounded-lg"
        >
          {DAY_SLOTS.map((slot) => {
            const active = brief.daySlot === slot;
            return (
              <button
                key={slot}
                type="button"
                onClick={() => onChange({ ...brief, daySlot: slot })}
                aria-pressed={active}
                className={`py-2 px-1.5 text-[12px] font-medium rounded-md transition-all whitespace-nowrap ${
                  active
                    ? 'bg-white text-[#17211C] shadow-xs'
                    : 'text-[#526058] hover:text-[#17211C]'
                }`}
              >
                {slot === 'either' ? 'Both' : DAY_SLOT_LABELS[slot]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Preferences */}
      <div className="pt-4">
        <div className="flex items-baseline justify-between mb-2.5">
          <span className="text-[13px] font-semibold text-[#17211C]">
            Preferences
          </span>
          {brief.interests.length > 0 && (
            <button
              type="button"
              onClick={() => onChange({ ...brief, interests: [] })}
              className="text-[12px] text-[#526058] hover:text-[#17211C] transition-colors"
            >
              Clear
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {INTEREST_OPTIONS.map((interest) => {
            const active = brief.interests.includes(interest);
            return (
              <button
                key={interest}
                type="button"
                onClick={() => toggleInterest(interest)}
                aria-pressed={active}
                className={`px-2.5 py-1.5 text-[12px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#EBF3EE] border-[#1B5E43] text-[#144A34]'
                    : 'bg-white border-[#E0E5E1] text-[#526058] hover:border-[#CBD3CD] hover:text-[#17211C]'
                }`}
              >
                {interest}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
