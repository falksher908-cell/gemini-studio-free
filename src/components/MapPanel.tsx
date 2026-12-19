import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bookmark,
  BookmarkCheck,
  Compass,
  ExternalLink,
  MessageSquare,
  Search,
  Trees,
  Utensils,
} from 'lucide-react';
import { isQuotaError } from '../hooks/useAutocompleteSuggestions';
import {
  buildGoogleMapsSearchUrl,
  buildSearchQuery,
  CATEGORY_META,
  CATEGORY_OPTIONS,
  formatPriceLevel,
} from '../lib/concierge';
import { inferPlaceCategory } from '../lib/grounding';
import type {
  ConciergePreferences,
  LatLngPoint,
  MapPlace,
  PlaceCategory,
  VenueCategory,
} from '../types';

const DEFAULT_CENTER: LatLngPoint = { lat: 37.7749, lng: -122.4194 };

function CategoryGlyph({ category, className }: { category: VenueCategory; className?: string }) {
  if (category === 'park') return <Trees className={className} aria-hidden="true" />;
  if (category === 'restaurant') return <Utensils className={className} aria-hidden="true" />;
  return <Compass className={className} aria-hidden="true" />;
}

function mapSdkPlaceToMapPlace(
  place: google.maps.places.Place,
  source: 'places-search' | 'chat-pin',
  fallbackCategory?: VenueCategory
): MapPlace | null {
  const loc = place.location;
  if (!loc) return null;

  const displayName = place.displayName || 'Unnamed place';
  const types = place.types ?? undefined;
  const category = fallbackCategory ?? inferPlaceCategory(displayName, types);
  const priceLabel = formatPriceLevel(place.priceLevel as unknown as string) ?? undefined;

  return {
    id: place.id || `${displayName}-${loc.lat().toFixed(4)}-${loc.lng().toFixed(4)}`,
    name: displayName,
    category,
    address: place.formattedAddress || '',
    location: { lat: loc.lat(), lng: loc.lng() },
    rating: typeof place.rating === 'number' ? place.rating : undefined,
    userRatingCount:
      typeof place.userRatingCount === 'number' ? place.userRatingCount : undefined,
    priceLevel: priceLabel,
    openNow: null,
    mapsUrl: place.googleMapsURI || buildGoogleMapsSearchUrl(displayName, place.formattedAddress || undefined),
    websiteUrl: place.websiteURI || undefined,
    types,
    source,
  };
}

interface ActiveMarkerProps {
  place: MapPlace;
  isSelected: boolean;
  isSaved: boolean;
  onSelect: (placeId: string) => void;
  onClose: () => void;
  onSavePlace: (place: MapPlace) => void;
  onAskAboutPlace: (place: MapPlace) => void;
}

function PlaceMarker({
  place,
  isSelected,
  isSaved,
  onSelect,
  onClose,
  onSavePlace,
  onAskAboutPlace,
}: ActiveMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const meta = CATEGORY_META[place.category];

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={place.location}
        title={place.name}
        zIndex={isSelected ? 50 : 10}
        onClick={() => onSelect(place.id)}
      >
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-full border-2 border-white shadow-md transition-transform ${
            isSelected ? 'scale-120 ring-4 ring-black/15' : 'hover:scale-110'
          }`}
          style={{ backgroundColor: meta.color }}
        >
          <CategoryGlyph category={place.category} className="h-4 w-4 text-white" />
        </div>
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={290} onCloseClick={onClose}>
          <div className="min-w-[220px] pr-1 font-sans text-[var(--color-ink)]">
            <h3 className="font-display text-base font-medium leading-snug text-[var(--color-ink)]">
              {place.name}
            </h3>

            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--color-ink-muted)] tabular-nums">
              <span style={{ color: meta.color }} className="font-medium">
                {meta.label}
              </span>
              {typeof place.rating === 'number' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {place.rating.toFixed(1)}
                    {typeof place.userRatingCount === 'number'
                      ? ` (${place.userRatingCount.toLocaleString()})`
                      : ''}
                  </span>
                </>
              )}
              {place.priceLevel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{place.priceLevel}</span>
                </>
              )}
              {place.openNow === true && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#14533d] font-medium">Open now</span>
                </>
              )}
              {place.openNow === false && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#9b2c2c]">Closed</span>
                </>
              )}
            </p>

            {place.address && (
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-ink-muted)]">
                {place.address}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSavePlace(place)}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isSaved
                    ? 'border-[#14533d] bg-[#eaf2ee] text-[#14533d]'
                    : 'border-[#dfe5e2] bg-white text-[#141c1a] hover:border-[#14533d]'
                }`}
              >
                {isSaved ? (
                  <BookmarkCheck className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Bookmark className="h-3 w-3" aria-hidden="true" />
                )}
                {isSaved ? 'Saved' : 'Save'}
              </button>

              <button
                type="button"
                onClick={() => onAskAboutPlace(place)}
                className="inline-flex items-center gap-1 rounded-md border border-[#dfe5e2] bg-white px-2.5 py-1 text-xs font-medium text-[#141c1a] hover:border-[#14533d] transition-colors whitespace-nowrap shrink-0"
              >
                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                Ask
              </button>

              {place.mapsUrl && (
                <a
                  href={place.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-[#14533d] hover:underline whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  Open
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export interface PinRequest {
  id: number;
  name: string;
  category: VenueCategory;
  location?: LatLngPoint;
}

interface MapPanelProps {
  hasMapsKey: boolean;
  preferences: ConciergePreferences;
  places: MapPlace[];
  selectedPlaceId: string | null;
  pinRequest: PinRequest | null;
  savedPlaceNames: Set<string>;
  onChangeCategory: (category: PlaceCategory) => void;
  onReplacePlaces: (places: MapPlace[]) => void;
  onUpsertPlace: (place: MapPlace) => void;
  onSelectPlace: (placeId: string | null) => void;
  onSavePlace: (place: MapPlace) => void;
  onAskAboutPlace: (place: MapPlace) => void;
}

export function MapPanel(props: MapPanelProps) {
  const {
    hasMapsKey,
    preferences,
    places,
    selectedPlaceId,
    pinRequest,
    savedPlaceNames,
    onChangeCategory,
    onReplacePlaces,
    onUpsertPlace,
    onSelectPlace,
    onSavePlace,
    onAskAboutPlace,
  } = props;

  const visiblePlaces =
    preferences.activeCategory === 'all'
      ? places
      : places.filter((p) => p.category === preferences.activeCategory);

  if (!hasMapsKey) {
    return (
      <div className="flex h-full min-h-[420px] w-full flex-col items-center justify-center bg-[var(--color-mist)] p-8 text-center">
        <Compass className="mb-3 h-7 w-7 text-[var(--color-pine)]" aria-hidden="true" />
        <h2 className="font-display text-xl font-medium text-[var(--color-ink)]">
          Interactive map unavailable
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--color-ink-muted)]">
          A Google Maps API key is required to display live pins and neighborhood search. You can
          still ask the concierge for weekend recommendations grounded in Google Maps.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[420px] w-full bg-[var(--color-mist)]" data-testid="map-container">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={preferences.coordinates ?? DEFAULT_CENTER}
        defaultZoom={13}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={false}
        clickableIcons={false}
        className="h-full w-full"
        onClick={() => onSelectPlace(null)}
      >
        {visiblePlaces.map((place) => (
          <PlaceMarker
            key={place.id}
            place={place}
            isSelected={selectedPlaceId === place.id}
            isSaved={savedPlaceNames.has(place.name.toLowerCase())}
            onSelect={(id) => onSelectPlace(id)}
            onClose={() => onSelectPlace(null)}
            onSavePlace={onSavePlace}
            onAskAboutPlace={onAskAboutPlace}
          />
        ))}

        <MapSearchToolbar
          preferences={preferences}
          places={places}
          selectedPlaceId={selectedPlaceId}
          pinRequest={pinRequest}
          onChangeCategory={onChangeCategory}
          onReplacePlaces={onReplacePlaces}
          onUpsertPlace={onUpsertPlace}
          onSelectPlace={onSelectPlace}
        />
      </GoogleMap>
    </div>
  );
}

function MapSearchToolbar({
  preferences,
  places,
  selectedPlaceId,
  pinRequest,
  onChangeCategory,
  onReplacePlaces,
  onUpsertPlace,
  onSelectPlace,
}: Pick<
  MapPanelProps,
  | 'preferences'
  | 'places'
  | 'selectedPlaceId'
  | 'pinRequest'
  | 'onChangeCategory'
  | 'onReplacePlaces'
  | 'onUpsertPlace'
  | 'onSelectPlace'
>) {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [emptyNotice, setEmptyNotice] = useState<string | null>(null);

  const lastCenterKeyRef = useRef<string | null>(null);
  const lastPinRequestIdRef = useRef<number | null>(null);
  const replacePlacesRef = useRef(onReplacePlaces);
  const upsertPlaceRef = useRef(onUpsertPlace);
  const selectPlaceRef = useRef(onSelectPlace);

  useEffect(() => {
    replacePlacesRef.current = onReplacePlaces;
    upsertPlaceRef.current = onUpsertPlace;
    selectPlaceRef.current = onSelectPlace;
  });

  const coordsKey = preferences.coordinates
    ? `${preferences.coordinates.lat.toFixed(4)},${preferences.coordinates.lng.toFixed(4)}`
    : '';

  useEffect(() => {
    if (!map || !preferences.coordinates || !coordsKey) return;
    if (lastCenterKeyRef.current === coordsKey) return;
    lastCenterKeyRef.current = coordsKey;
    map.panTo(preferences.coordinates);
    map.setZoom(14);
  }, [map, coordsKey, preferences.coordinates]);

  useEffect(() => {
    if (!map || !selectedPlaceId) return;
    const found = places.find((p) => p.id === selectedPlaceId);
    if (found) {
      map.panTo(found.location);
    }
  }, [map, selectedPlaceId, places]);

  const handleSearchArea = useCallback(async () => {
    if (!map || !placesLib) return;
    setIsSearching(true);
    setSearchError(null);
    setEmptyNotice(null);

    try {
      const { Place } = placesLib;
      const bounds = map.getBounds();
      const baseFields = [
        'id',
        'displayName',
        'formattedAddress',
        'location',
        'rating',
        'userRatingCount',
        'priceLevel',
        'googleMapsURI',
        'websiteURI',
        'types',
      ];

      let mapped: MapPlace[] = [];

      if (preferences.activeCategory === 'all') {
        const categories: VenueCategory[] = ['restaurant', 'park', 'activity'];
        const results = await Promise.all(
          categories.map(async (cat) => {
            const textQuery = buildSearchQuery(cat, preferences.neighborhood, preferences.budget);
            const res = await Place.searchByText({
              textQuery,
              fields: baseFields,
              maxResultCount: 4,
              language: 'en-US',
              ...(bounds ? { locationBias: bounds } : {}),
            });
            return (res?.places ?? [])
              .map((p) => mapSdkPlaceToMapPlace(p, 'places-search', cat))
              .filter((p): p is MapPlace => p !== null);
          })
        );
        const seen = new Set<string>();
        for (const group of results) {
          for (const place of group) {
            if (!seen.has(place.id)) {
              seen.add(place.id);
              mapped.push(place);
            }
          }
        }
      } else {
        const textQuery = buildSearchQuery(
          preferences.activeCategory,
          preferences.neighborhood,
          preferences.budget
        );
        const { places: foundPlaces } = await Place.searchByText({
          textQuery,
          fields: baseFields,
          maxResultCount: 12,
          language: 'en-US',
          ...(bounds ? { locationBias: bounds } : {}),
        });
        mapped = (foundPlaces ?? [])
          .map((p) => mapSdkPlaceToMapPlace(p, 'places-search', preferences.activeCategory === 'all' ? undefined : preferences.activeCategory))
          .filter((p): p is MapPlace => p !== null);
      }

      replacePlacesRef.current(mapped);

      if (mapped.length === 0) {
        setEmptyNotice('No matching places found in this map area.');
      } else {
        const coreLib = (await google.maps.importLibrary('core')) as google.maps.CoreLibrary;
        const fit = new coreLib.LatLngBounds();
        for (const p of mapped) {
          fit.extend(p.location);
        }
        map.fitBounds(fit, { top: 76, right: 32, bottom: 32, left: 32 });
      }
    } catch (err) {
      if (isQuotaError(err)) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      console.error('Places searchByText failed:', err);
      setSearchError('Unable to load places for this area. Please try again.');
    } finally {
      setIsSearching(false);
    }
  }, [map, placesLib, preferences.activeCategory, preferences.neighborhood, preferences.budget]);

  useEffect(() => {
    if (!map || !placesLib || !pinRequest) return;
    if (lastPinRequestIdRef.current === pinRequest.id) return;
    lastPinRequestIdRef.current = pinRequest.id;

    let cancelled = false;
    setSearchError(null);
    setEmptyNotice(null);

    const resolvePin = async () => {
      try {
        const { Place } = placesLib;
        const area = preferences.neighborhood.trim();
        const textQuery = area ? `${pinRequest.name}, ${area}` : pinRequest.name;
        const request: google.maps.places.SearchByTextRequest = {
          textQuery,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'rating',
            'userRatingCount',
            'priceLevel',
            'googleMapsURI',
            'websiteURI',
            'types',
          ],
          maxResultCount: 1,
          language: 'en-US',
        };
        const { places: results } = await Place.searchByText(request);
        if (cancelled) return;
        const first = results?.[0];
        if (first) {
          const mapped = mapSdkPlaceToMapPlace(first, 'chat-pin', pinRequest.category);
          if (mapped) {
            upsertPlaceRef.current(mapped);
            selectPlaceRef.current(mapped.id);
            map.panTo(mapped.location);
            map.setZoom(15);
            return;
          }
        }
        setEmptyNotice(`Could not locate "${pinRequest.name}" on the map.`);
      } catch (err) {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Failed to resolve pinned place:', err);
        setSearchError(`Unable to locate "${pinRequest.name}" right now.`);
      }
    };

    void resolvePin();
    return () => {
      cancelled = true;
    };
  }, [map, placesLib, pinRequest, preferences.neighborhood]);

  const visiblePlaces =
    preferences.activeCategory === 'all'
      ? places
      : places.filter((p) => p.category === preferences.activeCategory);
  const diningCount = visiblePlaces.filter((p) => p.category === 'restaurant').length;
  const parkCount = visiblePlaces.filter((p) => p.category === 'park').length;
  const activityCount = visiblePlaces.filter((p) => p.category === 'activity').length;

  return (
    <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-col items-start gap-2">
      <div className="pointer-events-auto flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-hairline)] bg-white/95 p-1.5 shadow-sm backdrop-blur-sm">
        <div
          role="tablist"
          aria-label="Filter map places by category"
          className="inline-flex items-center rounded-lg bg-[var(--color-mist)] p-0.5"
        >
          {CATEGORY_OPTIONS.map((opt) => {
            const active = preferences.activeCategory === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeCategory(opt.value)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-white text-[var(--color-ink)] shadow-xs'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void handleSearchArea()}
          disabled={isSearching || !placesLib}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-pine)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--color-pine-hover)] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          {isSearching ? 'Searching…' : 'Search this area'}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {visiblePlaces.length > 0 && (
          <div className="pointer-events-auto rounded-lg border border-[var(--color-hairline)] bg-white/95 px-2.5 py-1 text-xs text-[var(--color-ink-muted)] shadow-sm tabular-nums">
            {visiblePlaces.length} {visiblePlaces.length === 1 ? 'pin' : 'pins'}
            {diningCount > 0 && (
              <>
                {' · '}
                <span style={{ color: CATEGORY_META.restaurant.color }}>{diningCount} dining</span>
              </>
            )}
            {parkCount > 0 && (
              <>
                {' · '}
                <span style={{ color: CATEGORY_META.park.color }}>{parkCount} parks</span>
              </>
            )}
            {activityCount > 0 && (
              <>
                {' · '}
                <span style={{ color: CATEGORY_META.activity.color }}>{activityCount} activities</span>
              </>
            )}
          </div>
        )}

        {(searchError || emptyNotice) && (
          <div
            role={searchError ? 'alert' : 'status'}
            className={`pointer-events-auto rounded-lg border px-3 py-1 text-xs shadow-sm ${
              searchError
                ? 'border-[#e6c3c3] bg-[#fdf6f6] text-[#7f1d1d]'
                : 'border-[var(--color-hairline)] bg-white/95 text-[var(--color-ink-muted)]'
            }`}
          >
            {searchError || emptyNotice}
          </div>
        )}
      </div>
    </div>
  );
}
