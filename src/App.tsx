import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { SendHorizontal, SlidersHorizontal, MessageSquare, MapPin, CalendarCheck2 } from 'lucide-react';
import type {
  ChatMessage,
  GroundedPlace,
  ItineraryItem,
  WeekendBrief,
} from './types/concierge';
import { BriefSidebar } from './components/BriefSidebar';
import { ConciergeThread } from './components/ConciergeThread';
import { ItineraryPanel } from './components/ItineraryPanel';
import { reorderItineraryItem } from './utils/concierge';

const STORAGE_KEYS = {
  brief: 'daytripper_brief_v1',
  messages: 'daytripper_messages_v1',
  itinerary: 'daytripper_itinerary_v1',
};

const DEFAULT_BRIEF: WeekendBrief = {
  neighborhood: 'Williamsburg, Brooklyn',
  groupSize: 4,
  budget: '$$',
  daySlot: 'saturday',
  interests: ['Outdoor seating', 'Scenic walks'],
  latitude: 40.7081,
  longitude: -73.9571,
  locationLabel: 'Williamsburg, Brooklyn',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

type MobileTab = 'concierge' | 'brief' | 'places' | 'plan';

export default function App() {
  const [brief, setBrief] = useState<WeekendBrief>(() =>
    loadFromStorage(STORAGE_KEYS.brief, DEFAULT_BRIEF),
  );
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadFromStorage(STORAGE_KEYS.messages, []),
  );
  const [itinerary, setItinerary] = useState<ItineraryItem[]>(() =>
    loadFromStorage(STORAGE_KEYS.itinerary, []),
  );

  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [panelMode, setPanelMode] = useState<'places' | 'itinerary'>('places');
  const [mobileTab, setMobileTab] = useState<MobileTab>('concierge');
  const lastUserPromptRef = useRef<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.brief, JSON.stringify(brief));
    } catch {
      // Ignore storage quota errors
    }
  }, [brief]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.itinerary, JSON.stringify(itinerary));
    } catch {
      // Ignore storage quota errors
    }
  }, [itinerary]);

  const allPlaces = useMemo(() => {
    const seen = new Map<string, GroundedPlace>();
    for (const msg of messages) {
      if (msg.role === 'assistant' && msg.places) {
        for (const place of msg.places) {
          if (!seen.has(place.url)) {
            seen.set(place.url, place);
          }
        }
      }
    }
    return Array.from(seen.values());
  }, [messages]);

  const savedUrls = useMemo(
    () => new Set(itinerary.map((item) => item.url)),
    [itinerary],
  );

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    lastUserPromptRef.current = trimmed;
    setInputValue('');
    setMobileTab('concierge');

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: Date.now(),
      briefSnapshot: {
        neighborhood: brief.neighborhood,
        groupSize: brief.groupSize,
        budget: brief.budget,
        daySlot: brief.daySlot,
      },
    };

    const historyPayload = messages
      .filter((m) => !m.isError)
      .slice(-12)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);

    try {
      const response = await fetch('/api/concierge/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          brief,
          history: historyPayload,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        text?: string;
        places?: GroundedPlace[];
        error?: string;
      };

      if (!response.ok || !data.text) {
        throw new Error(
          data.error || 'Unable to fetch recommendations right now. Please try again.',
        );
      }

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.text,
        timestamp: Date.now(),
        places: Array.isArray(data.places) ? data.places : [],
      };

      setMessages((prev) => [...prev, assistantMessage]);
      if (assistantMessage.places && assistantMessage.places.length > 0) {
        setPanelMode('places');
      }
    } catch (err: unknown) {
      const errorText =
        err instanceof Error
          ? err.message
          : 'Network error while contacting the concierge.';
      setMessages((prev) => [
        ...prev,
        {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: errorText,
          timestamp: Date.now(),
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(inputValue);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(inputValue);
    }
  };

  const handleRetryLast = () => {
    if (!lastUserPromptRef.current || isLoading) return;
    // Remove trailing error card before retrying
    setMessages((prev) => {
      const next = [...prev];
      if (next.length > 0 && next[next.length - 1].isError) {
        next.pop();
      }
      if (next.length > 0 && next[next.length - 1].role === 'user') {
        next.pop();
      }
      return next;
    });
    void sendMessage(lastUserPromptRef.current);
  };

  const handleSavePlace = (place: GroundedPlace, day: 'saturday' | 'sunday') => {
    setItinerary((prev) => {
      if (prev.some((item) => item.url === place.url)) {
        return prev;
      }
      const defaultSlot =
        place.category === 'cafe'
          ? 'Morning'
          : place.category === 'park'
            ? 'Afternoon'
            : place.category === 'restaurant'
              ? 'Evening'
              : 'Afternoon';
      return [
        ...prev,
        {
          id: `stop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          placeName: place.name,
          url: place.url,
          category: place.category,
          day,
          timeSlot: defaultSlot,
          note: '',
          addedAt: Date.now(),
        },
      ];
    });
    setPanelMode('itinerary');
  };

  const handleUpdateItineraryItem = (
    id: string,
    patch: Partial<Pick<ItineraryItem, 'day' | 'timeSlot' | 'note'>>,
  ) => {
    setItinerary((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const handleMoveItineraryItem = (id: string, direction: 'up' | 'down') => {
    setItinerary((prev) => reorderItineraryItem(prev, id, direction));
  };

  const handleRemoveItineraryItem = (id: string) => {
    setItinerary((prev) => prev.filter((item) => item.id !== id));
  };

  const handleNewPlan = () => {
    setMessages([]);
    setInputValue('');
    setMobileTab('concierge');
    textareaRef.current?.focus();
  };

  return (
    <div className="h-dvh flex flex-col bg-[#F8F9F7] text-[#17211C] overflow-hidden">
      {/* Three-Zone Top Bar */}
      <header className="h-15 shrink-0 bg-white border-b border-[#E0E5E1] px-5 lg:px-7 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={handleNewPlan}
          className="font-display text-[21px] font-medium tracking-tight text-[#17211C] whitespace-nowrap shrink-0"
        >
          Daytripper
        </button>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-[14px] font-medium text-[#526058]"
        >
          <button
            type="button"
            onClick={() => setMobileTab('concierge')}
            className="hover:text-[#17211C] hover:underline underline-offset-4 decoration-[#CBD3CD] transition-colors whitespace-nowrap shrink-0"
          >
            Concierge
          </button>
          <button
            type="button"
            onClick={() => {
              setPanelMode('places');
              setMobileTab('places');
            }}
            className="hover:text-[#17211C] hover:underline underline-offset-4 decoration-[#CBD3CD] transition-colors whitespace-nowrap shrink-0"
          >
            Places
          </button>
          <button
            type="button"
            onClick={() => {
              setPanelMode('itinerary');
              setMobileTab('plan');
            }}
            className="hover:text-[#17211C] hover:underline underline-offset-4 decoration-[#CBD3CD] transition-colors whitespace-nowrap shrink-0"
          >
            Itinerary
          </button>
        </nav>

        <button
          type="button"
          onClick={handleNewPlan}
          className="px-4 py-2 text-[13px] font-semibold text-white bg-[#1B5E43] hover:bg-[#144A34] rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          New plan
        </button>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Left Brief Rail (desktop persistent, mobile tab) */}
        <div
          className={`${
            mobileTab === 'brief' ? 'flex w-full' : 'hidden'
          } lg:flex lg:w-[300px] xl:w-[320px] shrink-0 h-full flex-col`}
        >
          <BriefSidebar brief={brief} onChange={setBrief} />
        </div>

        {/* Center Conversation Pane */}
        <section
          aria-label="Weekend concierge chat"
          className={`${
            mobileTab === 'concierge' ? 'flex' : 'hidden'
          } lg:flex flex-1 min-w-0 h-full flex-col bg-[#F8F9F7]`}
        >
          <ConciergeThread
            messages={messages}
            brief={brief}
            isLoading={isLoading}
            savedUrls={savedUrls}
            onSendPrompt={(prompt) => void sendMessage(prompt)}
            onSavePlace={handleSavePlace}
            onRetryLast={handleRetryLast}
          />

          {/* Composer */}
          <div className="shrink-0 border-t border-[#E0E5E1] bg-white px-4 md:px-10 py-3.5">
            <form
              onSubmit={handleSubmit}
              className="max-w-3xl mx-auto flex items-end gap-2.5"
            >
              <label htmlFor="concierge-prompt" className="sr-only">
                Ask for restaurant, park, or activity recommendations
              </label>
              <textarea
                id="concierge-prompt"
                ref={textareaRef}
                rows={1}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask for restaurants, parks, or plans..."
                className="flex-1 min-h-[44px] max-h-32 resize-none px-4 py-2.5 text-[15px] text-[#17211C] bg-[#F8F9F7] border border-[#E0E5E1] rounded-xl placeholder:text-[#6E7B73] focus:outline-none focus:border-[#1B5E43] focus:ring-2 focus:ring-[#1B5E43]/15 transition-colors"
              />
              <button
                type="submit"
                disabled={isLoading || !inputValue.trim()}
                aria-label="Send message"
                className="h-[44px] px-4 inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold text-white bg-[#1B5E43] hover:bg-[#144A34] disabled:bg-[#CBD3CD] disabled:text-[#6E7B73] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <span className="hidden sm:inline">Send</span>
                <SendHorizontal className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
            <p className="max-w-3xl mx-auto mt-1.5 text-[12px] text-[#6E7B73] truncate">
              {brief.neighborhood.trim() || 'Area not set'}
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">
                {brief.groupSize} {brief.groupSize === 1 ? 'person' : 'people'}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{brief.budget}</span>
              <span aria-hidden="true"> · </span>
              <span>Google Maps grounding</span>
            </p>
          </div>
        </section>

        {/* Right Places & Itinerary Panel */}
        <div
          className={`${
            mobileTab === 'places' || mobileTab === 'plan' ? 'flex w-full' : 'hidden'
          } xl:flex xl:w-[356px] shrink-0 h-full flex-col`}
        >
          <ItineraryPanel
            mode={
              mobileTab === 'places'
                ? 'places'
                : mobileTab === 'plan'
                  ? 'itinerary'
                  : panelMode
            }
            onChangeMode={(next) => {
              setPanelMode(next);
              if (mobileTab === 'places' || mobileTab === 'plan') {
                setMobileTab(next === 'places' ? 'places' : 'plan');
              }
            }}
            places={allPlaces}
            itinerary={itinerary}
            brief={brief}
            savedUrls={savedUrls}
            onSavePlace={handleSavePlace}
            onUpdateItineraryItem={handleUpdateItineraryItem}
            onMoveItineraryItem={handleMoveItineraryItem}
            onRemoveItineraryItem={handleRemoveItineraryItem}
          />
        </div>
      </main>

      {/* Mobile Tab Bar */}
      <nav
        aria-label="Mobile workspace tabs"
        className="xl:hidden shrink-0 h-14 bg-white border-t border-[#E0E5E1] grid grid-cols-4 lg:grid-cols-3"
      >
        <button
          type="button"
          onClick={() => setMobileTab('brief')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors lg:hidden ${
            mobileTab === 'brief' ? 'text-[#1B5E43]' : 'text-[#6E7B73]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
          <span>Brief</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('concierge')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            mobileTab === 'concierge' ? 'text-[#1B5E43]' : 'text-[#6E7B73]'
          }`}
        >
          <MessageSquare className="w-4 h-4" aria-hidden="true" />
          <span>Chat</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setPanelMode('places');
            setMobileTab('places');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            mobileTab === 'places' ? 'text-[#1B5E43]' : 'text-[#6E7B73]'
          }`}
        >
          <MapPin className="w-4 h-4" aria-hidden="true" />
          <span className="tabular-nums">Places ({allPlaces.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setPanelMode('itinerary');
            setMobileTab('plan');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            mobileTab === 'plan' ? 'text-[#1B5E43]' : 'text-[#6E7B73]'
          }`}
        >
          <CalendarCheck2 className="w-4 h-4" aria-hidden="true" />
          <span className="tabular-nums">Plan ({itinerary.length})</span>
        </button>
      </nav>
    </div>
  );
}
