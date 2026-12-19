import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { isQuotaError, useAutocompleteSuggestions } from '../hooks/useAutocompleteSuggestions';
import type { LatLngPoint } from '../types';

interface NeighborhoodAutocompleteProps {
  value: string;
  onSelectNeighborhood: (name: string, coords: LatLngPoint | null) => void;
  onUseCurrentLocation: () => void;
  isLocating: boolean;
  locationNotice: string | null;
}

export function NeighborhoodAutocomplete({
  value,
  onSelectNeighborhood,
  onUseCurrentLocation,
  isLocating,
  locationNotice,
}: NeighborhoodAutocompleteProps) {
  const placesLib = useMapsLibrary('places');
  const [draft, setDraft] = useState(value);
  const [isOpen, setIsOpen] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isFocused) {
      setDraft(value);
    }
  }, [value, isFocused]);

  const shouldQuery = isFocused && draft.trim() !== value.trim();
  const { suggestions, isLoading, error, retry, resetSession } = useAutocompleteSuggestions(
    shouldQuery ? draft : '',
    ''
  );

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      const prediction = suggestion.placePrediction;
      if (!placesLib || !prediction) return;

      const label = prediction.text?.text || '';
      const place = prediction.toPlace();

      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const loc = place.location;
        const coords: LatLngPoint | null = loc
          ? { lat: loc.lat(), lng: loc.lng() }
          : null;
        const chosenName =
          label ||
          place.displayName ||
          place.formattedAddress ||
          draft.trim();

        setDraft(chosenName);
        setIsOpen(false);
        setIsFocused(false);
        onSelectNeighborhood(chosenName, coords);
        resetSession();
      } catch (err) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Failed to fetch neighborhood details:', err);
        setDraft(label);
        setIsOpen(false);
        onSelectNeighborhood(label, null);
        resetSession();
      }
    },
    [placesLib, draft, onSelectNeighborhood, resetSession]
  );

  const handleSubmitDraft = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const cleaned = draft.trim();
      setIsOpen(false);
      setIsFocused(false);
      if (cleaned) {
        onSelectNeighborhood(cleaned, null);
      }
      resetSession();
    },
    [draft, onSelectNeighborhood, resetSession]
  );

  const handleClear = () => {
    setDraft('');
    setIsOpen(false);
    resetSession();
    onSelectNeighborhood('', null);
  };

  return (
    <div ref={containerRef} className="relative flex-1 min-w-[200px]">
      <form onSubmit={handleSubmitDraft} className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-3 h-4 w-4 text-[var(--color-ink-subtle)]"
          aria-hidden="true"
        />
        <label htmlFor="neighborhood-input" className="sr-only">
          Neighborhood or city
        </label>
        <input
          id="neighborhood-input"
          type="text"
          value={draft}
          onFocus={() => {
            setIsFocused(true);
            setIsOpen(true);
          }}
          onChange={(e) => {
            setDraft(e.target.value);
            setIsOpen(true);
          }}
          placeholder="Neighborhood or city"
          autoComplete="off"
          className="h-9 w-full rounded-lg border border-[var(--color-hairline)] bg-white pl-9 pr-16 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] transition-colors hover:border-[#c3cdc9] focus:border-[var(--color-pine)] focus:outline-none"
        />
        <div className="absolute right-1.5 flex items-center gap-0.5">
          {draft && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear neighborhood"
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--color-ink-subtle)] hover:bg-[var(--color-mist)] hover:text-[var(--color-ink)] transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onUseCurrentLocation}
            disabled={isLocating}
            aria-label="Use my current location"
            title="Use my current location"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--color-ink-muted)] hover:bg-[var(--color-pine-soft)] hover:text-[var(--color-pine)] disabled:opacity-50 transition-colors"
          >
            <LocateFixed className={`h-3.5 w-3.5 ${isLocating ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </form>

      {locationNotice && (
        <p className="mt-1 text-xs text-[var(--color-ink-muted)]" role="status">
          {locationNotice}
        </p>
      )}

      {isOpen && isFocused && shouldQuery && (suggestions.length > 0 || isLoading || error) && (
        <div
          role="listbox"
          aria-label="Neighborhood suggestions"
          className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-64 overflow-y-auto rounded-lg border border-[var(--color-hairline)] bg-white py-1 shadow-lg"
        >
          {isLoading && suggestions.length === 0 && (
            <div className="px-3 py-2 text-xs text-[var(--color-ink-subtle)]">
              Searching places…
            </div>
          )}

          {error && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-[#9b2c2c]">
              <span>Could not load suggestions.</span>
              <button
                type="button"
                onClick={retry}
                className="font-medium underline hover:no-underline whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {suggestions.map((suggestion) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            return (
              <button
                key={pred.placeId || pred.text?.text}
                type="button"
                role="option"
                aria-selected="false"
                onMouseDown={(e) => {
                  e.preventDefault();
                  void handleSelectSuggestion(suggestion);
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-[var(--color-ink)] hover:bg-[var(--color-mist)] transition-colors"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--color-ink-subtle)]" />
                <span className="truncate">{pred.text?.text}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
