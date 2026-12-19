export type PlaceCategory = 'all' | 'restaurant' | 'park' | 'activity';
export type VenueCategory = Exclude<PlaceCategory, 'all'>;

export type BudgetTier = '$' | '$$' | '$$$' | '$$$$';

export type GroupSizeOption = 'solo' | '2' | '3-4' | '5-6' | '7+';

export type ItineraryDay = 'Saturday' | 'Sunday' | 'Flexible';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface ConciergePreferences {
  neighborhood: string;
  groupSize: GroupSizeOption;
  budget: BudgetTier;
  activeCategory: PlaceCategory;
  coordinates: LatLngPoint | null;
}

export interface ReviewSnippet {
  text: string;
  author?: string;
}

export interface GroundedPlace {
  name: string;
  url: string;
  category: VenueCategory;
  reviewSnippets: string[];
}

export interface MapPlace {
  id: string;
  name: string;
  category: VenueCategory;
  address: string;
  location: LatLngPoint;
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  openNow?: boolean | null;
  mapsUrl?: string;
  websiteUrl?: string;
  types?: string[];
  source: 'places-search' | 'chat-pin';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  places?: GroundedPlace[];
  error?: string;
}

export interface ItineraryItem {
  id: string;
  name: string;
  category: VenueCategory;
  day: ItineraryDay;
  address?: string;
  mapsUrl?: string;
  rating?: number;
  priceLabel?: string;
  location?: LatLngPoint;
  note: string;
  savedAt: string;
}
