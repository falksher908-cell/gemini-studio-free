import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import type {
  GroundedPlace,
  ItineraryItem,
  PlaceCategory,
  WeekendBrief,
} from '../types/concierge';
import {
  CATEGORY_LABELS,
  filterPlacesByCategory,
  formatItineraryText,
} from '../utils/concierge';
import { PlaceCard } from './PlaceCard';

interface ItineraryPanelProps {
  mode: 'places' | 'itinerary';
  onChangeMode: (mode: 'places' | 'itinerary') => void;
  places: GroundedPlace[];
  itinerary: ItineraryItem[];
  brief: WeekendBrief;
  savedUrls: Set<string>;
  onSavePlace: (place: GroundedPlace, day: 'saturday' | 'sunday') => void;
  onUpdateItineraryItem: (
    id: string,
    patch: Partial<Pick<ItineraryItem, 'day' | 'timeSlot' | 'note'>>,
  ) => void;
  onMoveItineraryItem: (id: string, direction: 'up' | 'down') => void;
  onRemoveItineraryItem: (id: string) => void;
}

const FILTER_OPTIONS: Array<{ value: PlaceCategory | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'restaurant', label: 'Dining' },
  { value: 'park', label: 'Parks' },
  { value: 'cafe', label: 'Drinks' },
  { value: 'activity', label: 'Activities' },
];

const TIME_SLOTS: Array<'Morning' | 'Afternoon' | 'Evening'> = [
  'Morning',
  'Afternoon',
  'Evening',
];

export function ItineraryPanel({
  mode,
  onChangeMode,
  places,
  itinerary,
  brief,
  savedUrls,
  onSavePlace,
  onUpdateItineraryItem,
  onMoveItineraryItem,
  onRemoveItineraryItem,
}: ItineraryPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<PlaceCategory | 'all'>('all');
  const [copied, setCopied] = useState(false);

  const filteredPlaces = filterPlacesByCategory(places, categoryFilter);

  const handleCopy = async () => {
    const text = formatItineraryText(brief, itinerary);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Silently ignore clipboard failures in restricted environments
    }
  };

  const renderDaySection = (day: 'saturday' | 'sunday', label: string) => {
    const items = itinerary.filter((item) => item.day === day);
    return (
      <div>
        <div className="flex items-baseline justify-between mb-3">
          <h3 className="font-display text-[17px] font-medium text-[#17211C]">
            {label}
          </h3>
          <span className="text-[12px] text-[#6E7B73] tabular-nums">
            {items.length} {items.length === 1 ? 'stop' : 'stops'}
          </span>
        </div>

        {items.length === 0 ? (
          <p className="text-[13px] text-[#6E7B73] py-4 border border-dashed border-[#CBD3CD] rounded-xl text-center">
            No {label.toLowerCase()} stops yet.
          </p>
        ) : (
          <div className="space-y-3">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="bg-white border border-[#E0E5E1] rounded-xl p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[12px] text-[#6E7B73]">
                      <span className="font-mono tabular-nums">{idx + 1}.</span>{' '}
                      {CATEGORY_LABELS[item.category]}
                    </p>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-baseline gap-1 text-[14px] font-semibold text-[#17211C] hover:text-[#1B5E43] transition-colors mt-0.5"
                    >
                      <span className="break-words">{item.placeName}</span>
                      <ExternalLink
                        className="w-3 h-3 shrink-0 text-[#6E7B73]"
                        aria-hidden="true"
                      />
                    </a>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onMoveItineraryItem(item.id, 'up')}
                      disabled={idx === 0}
                      aria-label={`Move ${item.placeName} earlier`}
                      className="p-1.5 text-[#6E7B73] hover:text-[#17211C] hover:bg-[#EEF2EE] rounded disabled:opacity-30 transition-colors"
                    >
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveItineraryItem(item.id, 'down')}
                      disabled={idx === items.length - 1}
                      aria-label={`Move ${item.placeName} later`}
                      className="p-1.5 text-[#6E7B73] hover:text-[#17211C] hover:bg-[#EEF2EE] rounded disabled:opacity-30 transition-colors"
                    >
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveItineraryItem(item.id)}
                      aria-label={`Remove ${item.placeName} from itinerary`}
                      className="p-1.5 text-[#6E7B73] hover:text-[#9A3412] hover:bg-[#FDF4F1] rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <select
                    aria-label={`Time slot for ${item.placeName}`}
                    value={item.timeSlot}
                    onChange={(e) =>
                      onUpdateItineraryItem(item.id, {
                        timeSlot: e.target.value as 'Morning' | 'Afternoon' | 'Evening',
                      })
                    }
                    className="text-[12px] font-medium text-[#17211C] bg-[#F8F9F7] border border-[#E0E5E1] rounded-md px-2 py-1 focus:outline-none focus:border-[#1B5E43]"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`Day for ${item.placeName}`}
                    value={item.day}
                    onChange={(e) =>
                      onUpdateItineraryItem(item.id, {
                        day: e.target.value as 'saturday' | 'sunday',
                      })
                    }
                    className="text-[12px] font-medium text-[#17211C] bg-[#F8F9F7] border border-[#E0E5E1] rounded-md px-2 py-1 focus:outline-none focus:border-[#1B5E43]"
                  >
                    <option value="saturday">Saturday</option>
                    <option value="sunday">Sunday</option>
                  </select>
                </div>

                <input
                  type="text"
                  value={item.note}
                  onChange={(e) =>
                    onUpdateItineraryItem(item.id, { note: e.target.value })
                  }
                  placeholder="Add note (reservation time, dish to order...)"
                  aria-label={`Note for ${item.placeName}`}
                  className="mt-2.5 w-full px-2.5 py-1.5 text-[12px] text-[#17211C] bg-[#F8F9F7] border border-[#E0E5E1] rounded-md placeholder:text-[#6E7B73] focus:outline-none focus:border-[#1B5E43]"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      aria-label="Discovered places and weekend itinerary"
      className="h-full flex flex-col bg-[#F8F9F7] border-l border-[#E0E5E1]"
    >
      <div className="px-4 pt-5 pb-3 border-b border-[#E0E5E1] bg-white">
        <div
          role="tablist"
          aria-label="Side panel view"
          className="grid grid-cols-2 gap-1 p-1 bg-[#EEF2EE] rounded-lg"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'places'}
            onClick={() => onChangeMode('places')}
            className={`py-2 text-[13px] font-medium rounded-md transition-all whitespace-nowrap ${
              mode === 'places'
                ? 'bg-white text-[#17211C] shadow-xs'
                : 'text-[#526058] hover:text-[#17211C]'
            }`}
          >
            Places <span className="font-mono tabular-nums text-[12px]">{places.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'itinerary'}
            onClick={() => onChangeMode('itinerary')}
            className={`py-2 text-[13px] font-medium rounded-md transition-all whitespace-nowrap ${
              mode === 'itinerary'
                ? 'bg-white text-[#17211C] shadow-xs'
                : 'text-[#526058] hover:text-[#17211C]'
            }`}
          >
            Plan <span className="font-mono tabular-nums text-[12px]">{itinerary.length}</span>
          </button>
        </div>

        {mode === 'places' && (
          <div className="mt-3 flex items-center gap-1 overflow-x-auto pb-0.5">
            {FILTER_OPTIONS.map((opt) => {
              const active = categoryFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setCategoryFilter(opt.value)}
                  aria-pressed={active}
                  className={`px-2.5 py-1 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#17211C] text-white'
                      : 'text-[#526058] hover:bg-[#EEF2EE] hover:text-[#17211C]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {mode === 'itinerary' && itinerary.length > 0 && (
          <div className="mt-3 flex items-center justify-between">
            <span className="text-[12px] text-[#526058] tabular-nums">
              {itinerary.length} saved {itinerary.length === 1 ? 'spot' : 'spots'}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-medium text-[#1B5E43] hover:bg-[#EBF3EE] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy plan
                </>
              )}
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto soft-scroll px-4 py-4">
        {mode === 'places' ? (
          filteredPlaces.length === 0 ? (
            <div className="py-12 px-4 text-center">
              <p className="font-display text-[17px] text-[#17211C]">
                {places.length === 0 ? 'No places yet' : 'No matching places'}
              </p>
              <p className="mt-1.5 text-[13px] text-[#6E7B73] leading-relaxed">
                {places.length === 0
                  ? 'Ask the concierge for restaurants, parks, or things to do. Real Google Maps picks will appear here.'
                  : 'Switch the category filter above to see all discovered places.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredPlaces.map((place) => (
                <PlaceCard
                  key={place.id}
                  place={place}
                  isSaved={savedUrls.has(place.url)}
                  onSave={onSavePlace}
                />
              ))}
            </div>
          )
        ) : (
          <div className="space-y-6">
            {renderDaySection('saturday', 'Saturday')}
            {renderDaySection('sunday', 'Sunday')}
          </div>
        )}
      </div>
    </aside>
  );
}
