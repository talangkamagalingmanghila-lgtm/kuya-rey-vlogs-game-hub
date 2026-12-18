export type GameId = 'roleta' | 'duck' | 'bunotan' | 'gartic' | 'puzzle' | 'ball' | 'zombie' | 'words';

export type BgThemeId = 'neon' | 'river' | 'galaxy' | 'youtube';

export type WordCategory = 'All' | 'Pagkain' | 'Hayop' | 'Bagay' | 'Artista' | 'Lugar';

export type MascotSize = 'small' | 'medium' | 'hidden';
export type MascotCorner = 'bottom-left' | 'bottom-right';

export interface MascotFaceCrop {
  zoom: number;
  x: number;
  y: number;
}

/**
 * Developer Super Admin Override Email.
 * When a verified Google user signs in with this email, the floating
 * Super Admin Control Panel is unlocked with tier gating, announcement,
 * and ownership-reset privileges.
 */
export const SUPER_ADMIN_EMAIL = 'talangkamagalingmanghila@gmail.com';

export const DEFAULT_CHANNEL_NAME = 'KUYA REY VLOGS';
export const DEFAULT_AVATAR_URL = '/assets/kuya_rey_avatar.png';
export const DEFAULT_BANNER_URL = '/assets/kuya_rey_banner.png';
export const DEFAULT_FACE_OVERLAY_URL = '/assets/aistudio/kuya_rey_christmass_photo_53936eee.png';
export const DEFAULT_FACE_OVERLAY_OPACITY = 14;
export const DEFAULT_MASCOT_FACE_URL = '/assets/aistudio/kuya_rey_christmass_photo_53936eee.png';
export const DEFAULT_MASCOT_CROP: MascotFaceCrop = { zoom: 1.55, x: 50, y: 14 };

export interface LockedGamesMap {
  roleta: boolean;
  duck: boolean;
  bunotan: boolean;
  gartic: boolean;
  words: boolean;
  puzzle?: boolean;
  ball?: boolean;
  zombie?: boolean;
}

export interface HubConfig {
  channelName: string;
  avatarUrl: string;
  bannerUrl: string;
  faceOverlayUrl: string;
  faceOverlayOpacity: number;
  mascotFaceUrl: string;
  mascotCrop: MascotFaceCrop;
  welcomeVoiceUrl: string;
  ownerUid: string;
  ownerName: string;
  claimedAt: unknown;
  lockedGames: LockedGamesMap;
  announcement: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  points: number;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface CommandLogItem {
  id: string;
  input: string;
  message: string;
  type: 'info' | 'success' | 'warning';
  timestamp: string;
}

export interface WinnerHistoryItem {
  id: string;
  name: string;
  game: GameId;
  gameLabel: string;
  timestamp: number;
}

export interface GarticCustomWordItem {
  id: string;
  word: string;
  category: string;
  hint?: string;
}

export interface GarticSavedState {
  dataUrl: string;
  category: WordCategory;
  wordIndex: number;
  answerRevealed: boolean;
  duration: number;
  customWord?: {
    word: string;
    category: string;
    hint?: string;
  } | null;
  overlayImageUrl?: string;
}

export interface PicturePuzzleSavedState {
  imageDataUrl: string;
  secretAnswer: string;
  categoryClue: string;
  gridSize: 4 | 6 | 8;
  duration: 60 | 90 | 120;
  revealedTiles: number[];
  answerRevealed: boolean;
}

export interface AudioPrefs {
  bgmEnabled: boolean;
  bgmVolume: number;
  sfxMuted: boolean;
  customBgmName: string;
  customBgmDataUrl: string;
}

export interface GameTabMeta {
  id: GameId;
  label: string;
  shortLabel: string;
  description: string;
}

export const GAME_TABS: GameTabMeta[] = [
  {
    id: 'roleta',
    label: 'Roleta',
    shortLabel: 'Roleta',
    description: 'Spin the Wheel Giveaway',
  },
  {
    id: 'duck',
    label: 'Duck Race',
    shortLabel: 'Duck Race',
    description: 'Animated River Showdown',
  },
  {
    id: 'bunotan',
    label: 'Bunotan',
    shortLabel: 'Bunotan',
    description: 'Raffle Box & Mystery Cards',
  },
  {
    id: 'gartic',
    label: 'Gartic on Stream',
    shortLabel: 'Gartic',
    description: 'Draw & Guess with Chat',
  },
  {
    id: 'puzzle',
    label: 'Picture Puzzle',
    shortLabel: 'Puzzle',
    description: 'Hulaan Kung Sino / Photo Reveal',
  },
  {
    id: 'ball',
    label: 'Ball Drop',
    shortLabel: 'Ball Drop',
    description: '3D Plinko & Conveyor Catch Giveaway',
  },
  {
    id: 'zombie',
    label: 'Zombie Attack',
    shortLabel: 'Zombie Attack',
    description: '3D Lawn Defense Survival Giveaway',
  },
  {
    id: 'words',
    label: 'Words on Stream',
    shortLabel: 'Words',
    description: 'Pinoy Word Scramble',
  },
];

export const BG_THEMES: { id: BgThemeId; label: string }[] = [
  { id: 'neon', label: 'Neon Game Show' },
  { id: 'river', label: 'Animated River' },
  { id: 'galaxy', label: 'Galaxy Party' },
  { id: 'youtube', label: 'YouTube Red Studio' },
];
