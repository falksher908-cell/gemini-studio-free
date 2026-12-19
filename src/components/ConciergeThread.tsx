import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowRight,
  Compass,
  RotateCcw,
  Trees,
  UtensilsCrossed,
  Loader2,
} from 'lucide-react';
import type { ChatMessage, GroundedPlace, WeekendBrief } from '../types/concierge';
import { BUDGET_LABELS, DAY_SLOT_LABELS } from '../utils/concierge';
import { PlaceCard } from './PlaceCard';

const HERO_IMAGE = '/src/assets/images/hero_neighborhood_weekend_1797645925874.jpg';
const PARK_IMAGE = '/src/assets/images/card_park_afternoon_1797645925950.jpg';
const BISTRO_IMAGE = '/src/assets/images/card_bistro_dinner_1797645925897.jpg';

interface ConciergeThreadProps {
  messages: ChatMessage[];
  brief: WeekendBrief;
  isLoading: boolean;
  savedUrls: Set<string>;
  onSendPrompt: (text: string) => void;
  onSavePlace: (place: GroundedPlace, day: 'saturday' | 'sunday') => void;
  onRetryLast: () => void;
}

function EditorialImage({
  src,
  alt,
  fallbackIcon,
  className,
}: {
  src: string;
  alt: string;
  fallbackIcon: 'compass' | 'park' | 'dining';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#DCE7DF] via-[#EEF2EE] to-[#E6ECE7] text-[#1B5E43]/60 ${className ?? ''}`}
      >
        {fallbackIcon === 'park' ? (
          <Trees className="w-8 h-8" aria-hidden="true" />
        ) : fallbackIcon === 'dining' ? (
          <UtensilsCrossed className="w-8 h-8" aria-hidden="true" />
        ) : (
          <Compass className="w-9 h-9" aria-hidden="true" />
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className ?? ''}`}
    />
  );
}

export function ConciergeThread({
  messages,
  brief,
  isLoading,
  savedUrls,
  onSendPrompt,
  onSavePlace,
  onRetryLast,
}: ConciergeThreadProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isLoading]);

  const neighborhoodLabel = brief.neighborhood.trim() || 'your neighborhood';

  const starterCards = [
    {
      id: 'park-walk',
      kicker: 'Outdoors',
      title: 'Sunny park stroll & casual lunch',
      description: `Scenic green space, easy coffee stop, and relaxed ${brief.budget} lunch nearby.`,
      image: PARK_IMAGE,
      imageAlt: 'Sunlit city park lawn with walking paths and oak trees',
      fallback: 'park' as const,
      prompt: `Plan a relaxed afternoon in ${neighborhoodLabel} for ${brief.groupSize} ${brief.groupSize === 1 ? 'person' : 'people'} on a ${brief.budget} budget starting at a great park, followed by a casual lunch and coffee spot nearby.`,
    },
    {
      id: 'bistro-evening',
      kicker: 'Dining',
      title: 'Dinner & evening outing',
      description: `Group-friendly dining plus a walkable nightcap or live activity for ${brief.groupSize}.`,
      image: BISTRO_IMAGE,
      imageAlt: 'Neighborhood bistro table with flatbread and evening lighting',
      fallback: 'dining' as const,
      prompt: `Recommend 3 great dinner spots in ${neighborhoodLabel} suited for ${brief.groupSize} ${brief.groupSize === 1 ? 'person' : 'people'} at the ${brief.budget} budget tier, plus one walkable activity or cocktail bar afterwards.`,
    },
  ];

  const dayPhrase =
    brief.daySlot === 'either' ? 'weekend' : DAY_SLOT_LABELS[brief.daySlot];

  const quickPrompts = [
    `Build a full ${dayPhrase} itinerary in ${neighborhoodLabel} from morning coffee to dinner.`,
    `What are the best hidden-gem parks and outdoor walks in ${neighborhoodLabel}?`,
    `Find a rainy-day afternoon plan with indoor activities and cozy food under ${BUDGET_LABELS[brief.budget].guide}.`,
  ];

  if (messages.length === 0) {
    return (
      <div className="flex-1 overflow-y-auto soft-scroll px-5 md:px-9 py-6">
        <div className="max-w-3xl mx-auto">
          {/* Editorial Hero Card */}
          <div className="relative overflow-hidden rounded-2xl border border-[#E0E5E1] bg-[#17211C]">
            <EditorialImage
              src={HERO_IMAGE}
              alt="Sunny weekend morning along a tree-lined neighborhood street with sidewalk cafes"
              fallbackIcon="compass"
              className="absolute inset-0 w-full h-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D1511]/94 via-[#0D1511]/66 to-[#0D1511]/25" />
            <div className="relative min-h-[260px] sm:min-h-[255px] flex flex-col justify-end p-5 sm:p-6 md:p-7 text-white">
              <p className="text-[12px] font-medium text-white/90 mb-2 drop-shadow-xs">
                {brief.neighborhood.trim() || 'Choose a neighborhood'}
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">
                  {brief.groupSize} {brief.groupSize === 1 ? 'guest' : 'guests'}
                </span>
                <span aria-hidden="true"> · </span>
                <span>{brief.budget}</span>
              </p>
              <h1 className="font-display text-[clamp(1.65rem,2.75vw,2.35rem)] font-medium leading-[1.12] tracking-tight max-w-xl">
                Plan a weekend worth remembering.
              </h1>
              <p className="mt-2 text-[14px] text-white/90 max-w-lg leading-relaxed">
                Ask for restaurants, parks, coffee stops, and local activities backed by live Google Maps recommendations.
              </p>
            </div>
          </div>

          {/* Curated Visual Starter Cards */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
            {starterCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onSendPrompt(card.prompt)}
                className="group text-left bg-white border border-[#E0E5E1] hover:border-[#1B5E43]/40 rounded-xl overflow-hidden flex flex-col transition-colors"
              >
                <div className="aspect-[16/8.2] w-full overflow-hidden bg-[#EEF2EE]">
                  <EditorialImage
                    src={card.image}
                    alt={card.imageAlt}
                    fallbackIcon={card.fallback}
                    className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-[12px] text-[#6E7B73] mb-0.5">{card.kicker}</p>
                    <h3 className="text-[15px] font-semibold text-[#17211C] group-hover:text-[#1B5E43] transition-colors">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-[13px] text-[#526058] leading-snug">
                      {card.description}
                    </p>
                  </div>
                  <div className="mt-2.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1B5E43]">
                    <span>Ask concierge</span>
                    <ArrowRight
                      className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Concise Follow-on Prompt List */}
          <div className="mt-5 pt-4 border-t border-[#E0E5E1]">
            <p className="text-[12px] font-semibold text-[#526058] mb-2.5">
              Or start with a quick question
            </p>
            <div className="space-y-2">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSendPrompt(prompt)}
                  className="w-full text-left px-4 py-2.5 bg-white border border-[#E0E5E1] hover:border-[#1B5E43]/40 hover:bg-[#F3F7F4] rounded-lg flex items-center justify-between gap-4 transition-colors"
                >
                  <span className="text-[13.5px] text-[#17211C] leading-snug">
                    {prompt}
                  </span>
                  <ArrowRight
                    className="w-4 h-4 shrink-0 text-[#6E7B73]"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="conversation-thread"
      className="flex-1 overflow-y-auto soft-scroll px-5 md:px-10 py-6"
    >
      <div className="max-w-3xl mx-auto space-y-8">
        {messages.map((msg) => {
          if (msg.role === 'user') {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] md:max-w-[75%]">
                  <div className="bg-[#1B5E43] text-white px-4 py-3 rounded-2xl rounded-br-sm text-[15px] leading-relaxed">
                    {msg.content}
                  </div>
                  {msg.briefSnapshot && (
                    <p className="mt-1.5 text-right text-[12px] text-[#6E7B73] tabular-nums">
                      {msg.briefSnapshot.neighborhood || 'Local area'}
                      <span aria-hidden="true"> · </span>
                      {msg.briefSnapshot.groupSize}{' '}
                      {msg.briefSnapshot.groupSize === 1 ? 'guest' : 'guests'}
                      <span aria-hidden="true"> · </span>
                      {msg.briefSnapshot.budget}
                      <span aria-hidden="true"> · </span>
                      {DAY_SLOT_LABELS[msg.briefSnapshot.daySlot]}
                    </p>
                  )}
                </div>
              </div>
            );
          }

          if (msg.isError) {
            return (
              <div
                key={msg.id}
                role="alert"
                className="bg-[#FDF4F1] border border-[#F0CFC4] rounded-xl p-4 text-[#7C2D12]"
              >
                <p className="text-[14px] font-semibold">Could not load recommendations</p>
                <p className="mt-1 text-[14px] leading-relaxed text-[#9A3412]">
                  {msg.content}
                </p>
                <button
                  type="button"
                  onClick={onRetryLast}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-semibold bg-white border border-[#E5B8A8] text-[#7C2D12] rounded-md hover:bg-[#FEF8F6] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Try again
                </button>
              </div>
            );
          }

          return (
            <div key={msg.id} className="space-y-4">
              <div className="bg-white border border-[#E0E5E1] rounded-2xl px-5 md:px-6 py-5">
                <p className="text-[12px] text-[#6E7B73] mb-3">
                  Daytripper Concierge
                  <span aria-hidden="true"> · </span>
                  Grounded in Google Maps
                </p>
                <div className="text-[15px] leading-[1.68] text-[#17211C] space-y-3">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      h1: ({ children }) => (
                        <h3 className="font-display text-[21px] font-medium text-[#17211C] mt-4 mb-2 first:mt-0">
                          {children}
                        </h3>
                      ),
                      h2: ({ children }) => (
                        <h3 className="font-display text-[19px] font-medium text-[#17211C] mt-4 mb-2 first:mt-0">
                          {children}
                        </h3>
                      ),
                      h3: ({ children }) => (
                        <h4 className="font-display text-[17px] font-medium text-[#17211C] mt-4 mb-1.5 first:mt-0">
                          {children}
                        </h4>
                      ),
                      p: ({ children }) => (
                        <p className="text-[15px] leading-[1.68] text-[#24302A]">
                          {children}
                        </p>
                      ),
                      ul: ({ children }) => (
                        <ul className="list-disc pl-5 space-y-1.5 text-[15px] text-[#24302A]">
                          {children}
                        </ul>
                      ),
                      ol: ({ children }) => (
                        <ol className="list-decimal pl-5 space-y-1.5 text-[15px] text-[#24302A]">
                          {children}
                        </ol>
                      ),
                      li: ({ children }) => <li className="leading-[1.6]">{children}</li>,
                      strong: ({ children }) => (
                        <strong className="font-semibold text-[#17211C]">{children}</strong>
                      ),
                      a: ({ href, children }) => (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#1B5E43] font-medium underline decoration-[#1B5E43]/35 underline-offset-2 hover:decoration-[#1B5E43] transition-colors"
                        >
                          {children}
                        </a>
                      ),
                      hr: () => <hr className="border-[#E0E5E1] my-4" />,
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                </div>
              </div>

              {msg.places && msg.places.length > 0 && (
                <div>
                  <p className="text-[12px] font-semibold text-[#526058] mb-2.5">
                    Places from Google Maps
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums font-normal">
                      {msg.places.length}
                    </span>
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {msg.places.map((place) => (
                      <PlaceCard
                        key={place.id}
                        place={place}
                        isSaved={savedUrls.has(place.url)}
                        onSave={onSavePlace}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="bg-white border border-[#E0E5E1] rounded-2xl px-6 py-5"
          >
            <div className="flex items-center gap-2.5 text-[14px] text-[#526058]">
              <Loader2 className="w-4 h-4 animate-spin text-[#1B5E43]" aria-hidden="true" />
              <span>Checking Google Maps for open spots in {neighborhoodLabel}...</span>
            </div>
            <div className="mt-4 space-y-2.5 animate-pulse">
              <div className="h-3.5 bg-[#EEF2EE] rounded w-3/4" />
              <div className="h-3.5 bg-[#EEF2EE] rounded w-full" />
              <div className="h-3.5 bg-[#EEF2EE] rounded w-5/6" />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
