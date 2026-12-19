import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  MapPin,
  MessageSquare,
  Trash2,
} from 'lucide-react';
import {
  buildGoogleMapsSearchUrl,
  CATEGORY_META,
  groupItineraryByDay,
  ITINERARY_DAYS,
} from '../lib/concierge';
import type { ItineraryDay, ItineraryItem } from '../types';

const EMPTY_PLAN_IMAGE = '/src/assets/images/plan_empty_stroll_1797645559562.jpg';

interface WeekendPlanViewProps {
  items: ItineraryItem[];
  neighborhood: string;
  onUpdateDay: (id: string, day: ItineraryDay) => void;
  onUpdateNote: (id: string, note: string) => void;
  onMoveItem: (id: string, direction: 'up' | 'down') => void;
  onRemoveItem: (id: string) => void;
  onFocusPlace: (item: ItineraryItem) => void;
  onBalancePlan: () => void;
  onGoToConcierge: () => void;
}

export function WeekendPlanView({
  items,
  neighborhood,
  onUpdateDay,
  onUpdateNote,
  onMoveItem,
  onRemoveItem,
  onFocusPlace,
  onBalancePlan,
  onGoToConcierge,
}: WeekendPlanViewProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (items.length === 0) {
    return (
      <div className="pane-scroll flex-1 overflow-y-auto px-5 py-6 sm:px-6">
        <div className="mx-auto max-w-xl">
          <div className="overflow-hidden rounded-xl border border-[var(--color-hairline)] bg-[var(--color-mist)]">
            {!imgFailed ? (
              <img
                src={EMPTY_PLAN_IMAGE}
                alt="Peaceful botanical park promenade dappled in sunlight"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="aspect-[16/9] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[16/9] w-full items-center justify-center bg-gradient-to-br from-[#eaf2ee] via-[#f6f8f7] to-[#e4ebe8]">
                <MapPin className="h-6 w-6 text-[var(--color-pine)]" />
              </div>
            )}
          </div>

          <h2 className="mt-5 font-display text-2xl font-medium tracking-[-0.02em] text-[var(--color-ink)] text-balance">
            Your weekend plan is open.
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--color-ink-muted)]">
            Save restaurants, parks, and activities from the concierge conversation or directly
            from pins on the map to build your itinerary.
          </p>

          <button
            type="button"
            onClick={onGoToConcierge}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[var(--color-pine)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--color-pine-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            Ask the concierge
          </button>
        </div>
      </div>
    );
  }

  const grouped = groupItineraryByDay(items);

  return (
    <div className="pane-scroll flex-1 overflow-y-auto px-5 py-5 sm:px-6">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--color-hairline)] pb-4">
          <div>
            <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-[var(--color-ink)]">
              Saved weekend plan
            </h2>
            <p className="mt-1 text-xs text-[var(--color-ink-subtle)] tabular-nums">
              {items.length} {items.length === 1 ? 'stop' : 'stops'} saved
              {neighborhood.trim() ? ` · ${neighborhood.trim()}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onBalancePlan}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-pine)] px-3.5 py-2 text-xs font-medium text-white hover:bg-[var(--color-pine-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Optimize schedule
          </button>
        </div>

        {ITINERARY_DAYS.map((day) => {
          const dayItems = grouped[day];
          if (dayItems.length === 0) return null;

          return (
            <section key={day} aria-label={`${day} stops`} className="space-y-2.5">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display text-lg font-medium text-[var(--color-ink)]">{day}</h3>
                <span className="font-mono text-xs text-[var(--color-ink-subtle)] tabular-nums">
                  {dayItems.length}
                </span>
              </div>

              <ul className="divide-y divide-[var(--color-hairline)] rounded-xl border border-[var(--color-hairline)] bg-white">
                {dayItems.map((item, idx) => {
                  const meta = CATEGORY_META[item.category];
                  const mapsHref =
                    item.mapsUrl || buildGoogleMapsSearchUrl(item.name, neighborhood);

                  return (
                    <li key={item.id} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h4 className="text-[15px] font-medium text-[var(--color-ink)]">
                            {item.name}
                          </h4>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--color-ink-subtle)] tabular-nums">
                            <span style={{ color: meta.color }} className="font-medium">
                              {meta.label}
                            </span>
                            {typeof item.rating === 'number' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.rating.toFixed(1)} rating</span>
                              </>
                            )}
                            {item.priceLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">{item.priceLabel}</span>
                              </>
                            )}
                          </p>
                          {item.address && (
                            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                              {item.address}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onMoveItem(item.id, 'up')}
                            disabled={idx === 0}
                            aria-label={`Move ${item.name} up`}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--color-ink-subtle)] hover:bg-[var(--color-mist)] hover:text-[var(--color-ink)] disabled:opacity-30 transition-colors"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveItem(item.id, 'down')}
                            disabled={idx === dayItems.length - 1}
                            aria-label={`Move ${item.name} down`}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--color-ink-subtle)] hover:bg-[var(--color-mist)] hover:text-[var(--color-ink)] disabled:opacity-30 transition-colors"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label={`Remove ${item.name} from plan`}
                            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--color-ink-subtle)] hover:bg-[#fdf2f2] hover:text-[#9b2c2c] transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                        <label htmlFor={`day-${item.id}`} className="sr-only">
                          Day for {item.name}
                        </label>
                        <select
                          id={`day-${item.id}`}
                          value={item.day}
                          onChange={(e) => onUpdateDay(item.id, e.target.value as ItineraryDay)}
                          className="h-8 rounded-md border border-[var(--color-hairline)] bg-[var(--color-mist)] px-2 text-xs font-medium text-[var(--color-ink)] sm:w-28"
                        >
                          {ITINERARY_DAYS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>

                        <label htmlFor={`note-${item.id}`} className="sr-only">
                          Notes for {item.name}
                        </label>
                        <input
                          id={`note-${item.id}`}
                          type="text"
                          value={item.note}
                          onChange={(e) => onUpdateNote(item.id, e.target.value)}
                          placeholder="Add timing or booking note…"
                          className="h-8 flex-1 rounded-md border border-[var(--color-hairline)] bg-white px-2.5 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)]"
                        />
                      </div>

                      <div className="mt-2.5 flex items-center gap-3 text-xs font-medium">
                        <button
                          type="button"
                          onClick={() => onFocusPlace(item)}
                          className="inline-flex items-center gap-1 text-[var(--color-pine)] hover:underline whitespace-nowrap shrink-0"
                        >
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          Show on map
                        </button>
                        <a
                          href={mapsHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:underline whitespace-nowrap shrink-0"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          Google Maps
                        </a>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
