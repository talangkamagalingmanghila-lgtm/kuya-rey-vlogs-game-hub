import { WordCategory } from '../types';

export interface WordItem {
  word: string;
  category: Exclude<WordCategory, 'All'>;
  hint: string;
}

export const PINOY_WORD_BANK: WordItem[] = [
  // Pagkain (Tagalog & English Pinoy Mix)
  { word: 'LECHON', category: 'Pagkain', hint: 'Crispy roasted fiesta pig' },
  { word: 'HALO-HALO', category: 'Pagkain', hint: 'Colorful shaved ice summer dessert' },
  { word: 'ADOBO', category: 'Pagkain', hint: 'Classic soy sauce and vinegar dish' },
  { word: 'SINIGANG', category: 'Pagkain', hint: 'Sour tamarind soup' },
  { word: 'LUMPIA', category: 'Pagkain', hint: 'Crispy Filipino spring roll' },
  { word: 'BALUT', category: 'Pagkain', hint: 'Famous Filipino street food egg' },
  { word: 'TAHO', category: 'Pagkain', hint: 'Warm morning silken tofu with arnibal' },
  { word: 'KWEK-KWEK', category: 'Pagkain', hint: 'Orange battered quail eggs' },
  { word: 'PANCIT', category: 'Pagkain', hint: 'Noodles for long life at birthdays' },
  { word: 'SISIG', category: 'Pagkain', hint: 'Sizzling plate favorite from Pampanga' },
  { word: 'BIBINGKA', category: 'Pagkain', hint: 'Warm rice cake baked in banana leaf' },
  { word: 'CHICHARON', category: 'Pagkain', hint: 'Crunchy fried pork rinds' },
  { word: 'HAMBURGER', category: 'Pagkain', hint: 'Juicy grilled patty in a bun' },
  { word: 'PIZZA', category: 'Pagkain', hint: 'Cheesy sliced party favorite' },
  { word: 'ICE CREAM', category: 'Pagkain', hint: 'Cold scoopable sweet treat' },
  { word: 'SPAGHETTI', category: 'Pagkain', hint: 'Sweet-style Pinoy party pasta' },

  // Hayop (Tagalog & English Pinoy Mix)
  { word: 'KALABAW', category: 'Hayop', hint: 'Philippine water buffalo' },
  { word: 'TARSIER', category: 'Hayop', hint: 'Tiny big-eyed primate from Bohol' },
  { word: 'AGILA', category: 'Hayop', hint: 'King of Philippine birds' },
  { word: 'BUTANDING', category: 'Hayop', hint: 'Gentle giant whale shark in Donsol' },
  { word: 'PAWIKAN', category: 'Hayop', hint: 'Sea turtle swimming in tropical waters' },
  { word: 'PARUPARO', category: 'Hayop', hint: 'Colorful winged butterfly' },
  { word: 'ASO', category: 'Hayop', hint: 'Loyal barking pet' },
  { word: 'PUSA', category: 'Hayop', hint: 'Purring whiskered pet' },
  { word: 'BIBE', category: 'Hayop', hint: 'Quacking star of the Duck Race' },
  { word: 'ELEPHANT', category: 'Hayop', hint: 'Giant animal with a long trunk' },
  { word: 'PENGUIN', category: 'Hayop', hint: 'Tuxedo-wearing flightless swimmer' },
  { word: 'DOLPHIN', category: 'Hayop', hint: 'Playful jumping ocean mammal' },
  { word: 'KANGAROO', category: 'Hayop', hint: 'Hopping animal with a pouch' },
  { word: 'GIRAFFE', category: 'Hayop', hint: 'Tallest spotted animal on land' },

  // Bagay (Tagalog & English Pinoy Mix)
  { word: 'JEEPNEY', category: 'Bagay', hint: 'Iconic colorful Pinoy commuter ride' },
  { word: 'TSINELAS', category: 'Bagay', hint: 'Everyday rubber flip-flops' },
  { word: 'TABO', category: 'Bagay', hint: 'Essential Pinoy bathroom dipper' },
  { word: 'KARAOKE', category: 'Bagay', hint: 'Microphone sing-along machine' },
  { word: 'WALIS', category: 'Bagay', hint: 'Broom used for sweeping the floor' },
  { word: 'PAYONG', category: 'Bagay', hint: 'Shield against rain or sun' },
  { word: 'SUNGKA', category: 'Bagay', hint: 'Traditional wooden shell game board' },
  { word: 'GITARA', category: 'Bagay', hint: 'Six-stringed acoustic instrument' },
  { word: 'CAMERA', category: 'Bagay', hint: 'Every vlogger uses this to shoot' },
  { word: 'MICROPHONE', category: 'Bagay', hint: 'Captures clear livestream audio' },
  { word: 'HEADPHONES', category: 'Bagay', hint: 'Worn over the ears to monitor sound' },
  { word: 'BACKPACK', category: 'Bagay', hint: 'Carried on two shoulders for travel' },
  { word: 'SUNGLASSES', category: 'Bagay', hint: 'Shades worn on sunny days' },
  { word: 'RING LIGHT', category: 'Bagay', hint: 'Glowing circle used by streamers' },

  // Artista (Pinoy Icons & Legends)
  { word: 'VICE GANDA', category: 'Artista', hint: 'Unkabogable comedian and host' },
  { word: 'COCO MARTIN', category: 'Artista', hint: 'Action star from Batang Quiapo' },
  { word: 'PACQUIAO', category: 'Artista', hint: 'Eight-division boxing legend' },
  { word: 'ANNE CURTIS', category: 'Artista', hint: 'Noontime show host and actress' },
  { word: 'SARAH G', category: 'Artista', hint: 'Popstar Royalty singer' },
  { word: 'MICHAEL V', category: 'Artista', hint: 'Master of Pinoy comedy parodies' },
  { word: 'KATHRYN', category: 'Artista', hint: 'Box-office queen actress' },
  { word: 'DINGDONG', category: 'Artista', hint: 'Family Feud Philippines host' },
  { word: 'PIOLO', category: 'Artista', hint: 'Ultimate heartthrob actor' },
  { word: 'LEA SALONGA', category: 'Artista', hint: 'Broadway & Disney singing legend' },
  { word: 'KUYA REY', category: 'Artista', hint: 'San Francisco vlogger and stream host' },
  { word: 'MR BEAST', category: 'Artista', hint: 'Global YouTube challenge creator' },

  // Lugar (Tagalog & English Places)
  { word: 'BORACAY', category: 'Lugar', hint: 'World-famous white sand beach island' },
  { word: 'PALAWAN', category: 'Lugar', hint: 'El Nido lagoons and underground river' },
  { word: 'BAGUIO', category: 'Lugar', hint: 'Summer capital with pine trees' },
  { word: 'MAYON', category: 'Lugar', hint: 'Perfect-cone volcano in Albay' },
  { word: 'LUNETA', category: 'Lugar', hint: 'Historic park in Manila' },
  { word: 'SIARGAO', category: 'Lugar', hint: 'Surfing capital of the Philippines' },
  { word: 'TAGAYTAY', category: 'Lugar', hint: 'Cool ridge overlooking Taal Lake' },
  { word: 'INTRAMUROS', category: 'Lugar', hint: 'Historic walled city of Manila' },
  { word: 'GOLDEN GATE', category: 'Lugar', hint: 'Famous red suspension bridge in SF' },
  { word: 'SAN FRANCISCO', category: 'Lugar', hint: 'City by the bay with cable cars' },
  { word: 'WATERFALL', category: 'Lugar', hint: 'Cascading river over a cliff' },
  { word: 'LIGHTHOUSE', category: 'Lugar', hint: 'Coastal tower guiding ships at night' },
];

export const DEFAULT_PARTICIPANTS: string[] = [
  'Ate Beng',
  'Kuya Jun',
  'Marites PH',
  'Bossing Boy',
  'Tita Baby',
  'Cardo Dalisay',
  'Inday Badiday',
  'Mang Tomas',
  'Nene Vlog',
  'Bay Area Pinoy',
  'Team Utas',
  'Dodong Plays',
];
