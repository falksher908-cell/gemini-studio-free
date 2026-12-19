export type BudgetTier = '$' | '$$' | '$$$' | '$$$$';

export type DaySlot = 'saturday' | 'sunday' | 'either';

export type PlaceCategory = 'restaurant' | 'park' | 'cafe' | 'activity' | 'other';

export interface WeekendBrief {
  neighborhood: string;
  groupSize: number;
  budget: BudgetTier;
  daySlot: DaySlot;
  interests: string[];
  latitude?: number | null;
  longitude?: number | null;
  locationLabel?: string | null;
}

export interface ReviewSnippet {
  text: string;
  author?: string;
}

export interface GroundedPlace {
  id: string;
  name: string;
  url: string;
  category: PlaceCategory;
  reviewSnippets: ReviewSnippet[];
  sourceTurnId?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  places?: GroundedPlace[];
  isError?: boolean;
  briefSnapshot?: {
    neighborhood: string;
    groupSize: number;
    budget: BudgetTier;
    daySlot: DaySlot;
  };
}

export interface ItineraryItem {
  id: string;
  placeName: string;
  url: string;
  category: PlaceCategory;
  day: 'saturday' | 'sunday';
  timeSlot: 'Morning' | 'Afternoon' | 'Evening';
  note: string;
  addedAt: number;
}

export interface StarterScenario {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
  category: PlaceCategory | 'mixed';
  image?: string;
  imageAlt?: string;
}
