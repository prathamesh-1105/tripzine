/**
 * Destination Category Intelligence & Geography Knowledge Engine
 * Classifies travel destinations into architectural categories.
 */

import { DestinationCategory } from '../../types';

export interface CategoryInferenceResult {
  category: DestinationCategory;
  matchedKeyword?: string;
  confidence: number; // 0.0 to 1.0
  isExactCityMatch: boolean;
}

// Mappings of destination names, islands, mountain ranges, and geographic features
const CATEGORY_KEYWORDS: Record<DestinationCategory, string[]> = {
  coastal: [
    'alibaug', 'amalfi', 'amalfi coast', 'positano', 'capri', 'santorini', 'mykonos',
    'goa', 'mallorca', 'ibiza', 'menorca', 'maldives', 'hawaii', 'maui', 'oahu',
    'bali', 'cassis', 'nice', 'cannes', 'french riviera', 'cote d’azur', 'marina',
    'phuket', 'krabi', 'ko samui', 'boracay', 'zanzibar', 'seychelles', 'fiji',
    'tahiti', 'bora bora', 'cancun', 'tulum', 'puerto rico', 'bahamas', 'barbados',
    'cape town', 'sydney', 'gold coast', 'byron bay', 'monterey', 'big sur', 'laguna',
    'beach', 'coastal', 'coast', 'sea', 'ocean', 'island', 'shore', 'riviera',
    'cliff', 'seaside', 'maritime', 'bay', 'harbor', 'harbour', 'cove'
  ],
  city: [
    'paris', 'france', 'rome', 'italy', 'venice', 'florence', 'vienna', 'prague',
    'bruges', 'budapest', 'verona', 'salzburg', 'edinburgh', 'lisbon', 'seville',
    'tokyo', 'japan', 'kyoto', 'osaka', 'new york', 'manhattan', 'brooklyn',
    'london', 'england', 'uk', 'berlin', 'germany', 'copenhagen', 'denmark',
    'stockholm', 'sweden', 'seoul', 'korea', 'singapore', 'hong kong', 'chicago',
    'toronto', 'san francisco', 'los angeles', 'seattle', 'boston', 'amsterdam',
    'milan', 'madrid', 'barcelona', 'dubai', 'shanghai', 'taipei', 'melbourne',
    'urban', 'metropolis', 'downtown', 'capital', 'architecture'
  ],
  mountain: [
    'manali', 'himachal', 'shimla', 'dharamsala', 'kasol', 'spiti', 'ladakh', 'leh',
    'himalaya', 'himalayas', 'alps', 'swiss alps', 'zermatt', 'st moritz', 'interlaken',
    'matterhorn', 'dolomites', 'cortina', 'chamonix', 'mont blanc', 'aspen', 'vail',
    'banff', 'lake louise', 'whistler', 'rockies', 'rocky mountains', 'patagonia',
    'bariloche', 'torres del paine', 'queenstown', 'mount cook', 'fuji', 'hallstatt',
    'mountain', 'mountains', 'peak', 'ridge', 'pass', 'valley', 'alpine', 'glacier',
    'snow', 'ski', 'trek', 'hiking', 'summit', 'highlands'
  ],
  heritage: [
    'jaipur', 'rajasthan', 'udaipur', 'jodhpur', 'jaisalmer', 'agra', 'varanasi',
    'hampi', 'khajuraho', 'delhi', 'marrakech', 'morocco', 'fez', 'casablanca',
    'cairo', 'egypt', 'luxor', 'giza', 'petra', 'jordan', 'amman', 'jerusalem',
    'athens', 'greece', 'acropolis', 'istanbul', 'turkey', 'cappadocia', 'samarkand',
    'bukhara', 'uzbekistan', 'angkor wat', 'siem reap', 'cambodia', 'bagan',
    'myanmar', 'machu picchu', 'cusco', 'peru', 'granada', 'alhambra', 'cordoba',
    'heritage', 'palace', 'fort', 'citadel', 'bazaar', 'ancient', 'temple',
    'monastery', 'historic', 'monument', 'ruins', 'dynasty', 'royal'
  ],
  countryside: [
    'tuscany', 'florence countryside', 'siena', 'chianti', 'provence', 'luberon',
    'cotswolds', 'bath', 'dorset', 'yorkshire', 'lake district', 'napa valley',
    'sonoma', 'black forest', 'bavaria', 'dordogne', 'loire valley', 'champagne',
    'countryside', 'vineyard', 'pastoral', 'hills', 'orchard', 'meadow', 'cottage',
    'farm', 'estate', 'rustic'
  ],
  tropical: [
    'costa rica', 'arenal', 'manuel antonio', 'amazon', 'rainforest', 'borneo',
    'bali ubud', 'ubud', 'sri lanka', 'kandy', 'ella', 'kerala', 'munnar',
    'alleppey', 'waikato', 'langkawi', 'belize', 'galapagos', 'madagascar',
    'jungle', 'tropical', 'canopy', 'wildlife', 'safari', 'waterfall'
  ],
  desert: [
    'sahara', 'dubai desert', 'wadi rum', 'atacama', 'joshua tree', 'sedona',
    'death valley', 'namib', 'thar desert', 'desert', 'dunes', 'sand dunes', 'oasis'
  ],
  'arctic-glacial': [
    'iceland', 'reykjavik', 'tromso', 'tromsø', 'norway fjords', 'lofoten',
    'svalbard', 'greenland', 'faroe islands', 'antarctica', 'anchorage', 'alaska',
    'lapland', 'rovaniemi', 'arctic', 'fjord', 'fjords', 'polar', 'aurora', 'northern lights'
  ],
  'general-travel': []
};

/**
 * Normalizes a destination string by stripping punctuation, accents, and excessive whitespace.
 */
export function normalizeDestinationString(destination: string): string {
  if (!destination || typeof destination !== 'string') return '';
  return destination
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove accents
    .replace(/[^a-z0-9\s]/g, ' ')   // Replace punctuation with spaces
    .replace(/\s+/g, ' ')            // Collapse multiple spaces
    .trim();
}

/**
 * Infers the destination category from a destination query.
 * Checks for exact city matches first (high confidence 0.95), then keyword matches (0.80),
 * and falls back to general-travel (0.50).
 */
export function inferDestinationCategory(destination: string): CategoryInferenceResult {
  const normalized = normalizeDestinationString(destination);
  if (!normalized) {
    return {
      category: 'general-travel',
      confidence: 0.5,
      isExactCityMatch: false,
    };
  }

  // 1. Direct Category Checks
  const categoriesToCheck: DestinationCategory[] = [
    'coastal',
    'mountain',
    'heritage',
    'arctic-glacial',
    'tropical',
    'desert',
    'countryside',
    'city',
  ];

  for (const cat of categoriesToCheck) {
    const keywords = CATEGORY_KEYWORDS[cat] || [];
    for (const kw of keywords) {
      // Exact word boundary match or inclusion
      if (normalized === kw || normalized.startsWith(`${kw} `) || normalized.endsWith(` ${kw}`) || normalized.includes(` ${kw} `)) {
        return {
          category: cat,
          matchedKeyword: kw,
          confidence: 0.95,
          isExactCityMatch: true,
        };
      }
    }
  }

  // 2. Substring matching for broader multi-word strings
  for (const cat of categoriesToCheck) {
    const keywords = CATEGORY_KEYWORDS[cat] || [];
    for (const kw of keywords) {
      if (normalized.includes(kw)) {
        return {
          category: cat,
          matchedKeyword: kw,
          confidence: 0.85,
          isExactCityMatch: false,
        };
      }
    }
  }

  // 3. Graceful fallback for unknown destinations
  return {
    category: 'general-travel',
    confidence: 0.5,
    isExactCityMatch: false,
  };
}
