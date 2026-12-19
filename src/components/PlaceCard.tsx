import { ExternalLink, BookmarkPlus, Check } from 'lucide-react';
import type { GroundedPlace } from '../types/concierge';
import { CATEGORY_LABELS } from '../utils/concierge';

interface PlaceCardProps {
  place: GroundedPlace;
  isSaved: boolean;
  onSave: (place: GroundedPlace, day: 'saturday' | 'sunday') => void;
  compact?: boolean;
}

export function PlaceCard({ place, isSaved, onSave, compact = false }: PlaceCardProps) {
  return (
    <article className="bg-white border border-[#E0E5E1] rounded-xl p-4 transition-colors hover:border-[#CBD3CD]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] text-[#6E7B73] leading-none mb-1.5">
            <span>{CATEGORY_LABELS[place.category]}</span>
            <span aria-hidden="true"> · </span>
            <span>Google Maps</span>
          </p>
          <a
            href={place.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-baseline gap-1.5 text-[15px] font-semibold text-[#17211C] hover:text-[#1B5E43] transition-colors leading-snug"
          >
            <span className="break-words">{place.name}</span>
            <ExternalLink
              className="w-3.5 h-3.5 shrink-0 text-[#6E7B73] group-hover:text-[#1B5E43] translate-y-[1px]"
              aria-hidden="true"
            />
          </a>
        </div>
      </div>

      {!compact && place.reviewSnippets.length > 0 && (
        <div className="mt-2.5 space-y-1.5">
          {place.reviewSnippets.slice(0, 1).map((snippet, idx) => (
            <p
              key={idx}
              className="text-[13px] text-[#526058] leading-relaxed line-clamp-3"
            >
              “{snippet.text}”
              {snippet.author ? (
                <span className="text-[#6E7B73]"> — {snippet.author}</span>
              ) : null}
            </p>
          ))}
        </div>
      )}

      <div className="mt-3 pt-3 border-t border-[#EEF2EE] flex items-center justify-between gap-2">
        <a
          href={place.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[12px] font-medium text-[#526058] hover:text-[#17211C] transition-colors whitespace-nowrap shrink-0"
        >
          Open in Maps
        </a>

        {isSaved ? (
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1B5E43] whitespace-nowrap shrink-0">
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            Saved
          </span>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSave(place, 'saturday')}
              aria-label={`Save ${place.name} to Saturday`}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium text-[#1B5E43] bg-[#EBF3EE] hover:bg-[#DCE9E1] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Sat
            </button>
            <button
              type="button"
              onClick={() => onSave(place, 'sunday')}
              aria-label={`Save ${place.name} to Sunday`}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium text-[#39463E] bg-[#EEF2EE] hover:bg-[#E0E6E1] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
              Sun
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
