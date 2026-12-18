export type BuiltInPuzzleCategory = 'All' | 'Hayop' | 'Bagay' | 'Lugar' | 'Artista';

export interface BuiltInPuzzleItem {
  id: string;
  name: string;
  category: Exclude<BuiltInPuzzleCategory, 'All'>;
  clueLabel: string;
  wikimediaUrl?: string;
}

export const BUILT_IN_PUZZLE_CATEGORIES: { id: BuiltInPuzzleCategory; label: string }[] = [
  { id: 'All', label: 'All Categories (Random Mix)' },
  { id: 'Hayop', label: 'Hayop (Animals)' },
  { id: 'Bagay', label: 'Bagay (Objects)' },
  { id: 'Lugar', label: 'Lugar (Famous Places)' },
  { id: 'Artista', label: 'Artista / Sikat na Tao' },
];

export const BUILT_IN_PUZZLE_BANK: BuiltInPuzzleItem[] = [
  // ==================== HAYOP (15) ====================
  { id: 'hayop-tamaraw', name: 'Tamaraw', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-kalabaw', name: 'Kalabaw', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-tarsier', name: 'Tarsier', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-agila', name: 'Philippine Eagle (Agila)', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-pawikan', name: 'Pawikan', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-butanding', name: 'Butanding (Whale Shark)', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-buwaya', name: 'Buwaya', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-leon', name: 'Leon', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-elepante', name: 'Elepante', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-giraffe', name: 'Giraffe', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-panda', name: 'Panda', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-pating', name: 'Pating (Shark)', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-tigre', name: 'Tigre', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-zebra', name: 'Zebra', category: 'Hayop', clueLabel: 'Category: Hayop' },
  { id: 'hayop-kuwago', name: 'Kuwago (Owl)', category: 'Hayop', clueLabel: 'Category: Hayop' },

  // ==================== BAGAY (15) ====================
  { id: 'bagay-jeepney', name: 'Jeepney', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-bahay-kubo', name: 'Bahay Kubo', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-gitara', name: 'Gitara', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-kamera', name: 'Kamera', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-bisikleta', name: 'Bisikleta', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-eroplano', name: 'Eroplano', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-barko', name: 'Barko', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-relo', name: 'Relo', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-salamin', name: 'Salamin', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-payong', name: 'Payong', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-sapatos', name: 'Sapatos', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-telepono', name: 'Telepono', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-korona', name: 'Korona', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-tropeo', name: 'Tropeo', category: 'Bagay', clueLabel: 'Category: Bagay' },
  { id: 'bagay-bulkan', name: 'Bulkan', category: 'Bagay', clueLabel: 'Category: Bagay' },

  // ==================== LUGAR (15) ====================
  { id: 'lugar-mayon', name: 'Mayon Volcano', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-chocolate-hills', name: 'Chocolate Hills', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-banaue', name: 'Banaue Rice Terraces', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-eiffel', name: 'Eiffel Tower', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-taj-mahal', name: 'Taj Mahal', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-liberty', name: 'Statue of Liberty', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-great-wall', name: 'Great Wall of China', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-pyramids', name: 'Pyramids of Giza', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-fuji', name: 'Mount Fuji', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-boracay', name: 'Boracay Beach', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-luneta', name: 'Luneta Park', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-sydney', name: 'Sydney Opera House', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-colosseum', name: 'Colosseum', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-pisa', name: 'Leaning Tower of Pisa', category: 'Lugar', clueLabel: 'Category: Lugar' },
  { id: 'lugar-golden-gate', name: 'Golden Gate Bridge', category: 'Lugar', clueLabel: 'Category: Lugar' },

  // ==================== ARTISTA / SIKAT NA TAO (15) ====================
  {
    id: 'artista-pacquiao',
    name: 'Manny Pacquiao',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Manny_Pacquiao_(cropped).jpg?width=900',
  },
  {
    id: 'artista-rizal',
    name: 'Jose Rizal',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Jose_rizal_01.jpg?width=900',
  },
  {
    id: 'artista-bonifacio',
    name: 'Andres Bonifacio',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Andr%C3%A9s_Bonifacio_photo_(cropped).jpg?width=900',
  },
  {
    id: 'artista-mabini',
    name: 'Apolinario Mabini',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Apolinario_mabini_PG.jpg?width=900',
  },
  {
    id: 'artista-lapulapu',
    name: 'Lapu-Lapu',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/LAPU_LAPU_MONUMENT.jpg?width=900',
  },
  {
    id: 'artista-einstein',
    name: 'Albert Einstein',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Albert_Einstein_Head.jpg?width=900',
  },
  {
    id: 'artista-mj',
    name: 'Michael Jackson',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Michael_Jackson_1984.jpg?width=900',
  },
  {
    id: 'artista-elvis',
    name: 'Elvis Presley',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Elvis_Presley_promoting_Jailhouse_Rock.jpg?width=900',
  },
  {
    id: 'artista-bruce-lee',
    name: 'Bruce Lee',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Bruce_Lee_1973.jpg?width=900',
  },
  {
    id: 'artista-marilyn',
    name: 'Marilyn Monroe',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Monroe_in_Niagara_(1953_publicity_photo).jpg?width=900',
  },
  {
    id: 'artista-mona-lisa',
    name: 'Mona Lisa',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Mona_Lisa.jpg?width=900',
  },
  {
    id: 'artista-chaplin',
    name: 'Charlie Chaplin',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Charlie_Chaplin_portrait.jpg?width=900',
  },
  {
    id: 'artista-lincoln',
    name: 'Abraham Lincoln',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Abraham_Lincoln_O-77_by_Gardner,_1863.jpg?width=900',
  },
  {
    id: 'artista-tesla',
    name: 'Nikola Tesla',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Nikola_Tesla.jpg?width=900',
  },
  {
    id: 'artista-shakespeare',
    name: 'William Shakespeare',
    category: 'Artista',
    clueLabel: 'Category: Artista / Sikat na Tao',
    wikimediaUrl:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Shakespeare.jpg?width=900',
  },
];
