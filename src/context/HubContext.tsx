import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  AudioPrefs,
  BgThemeId,
  CommandLogItem,
  DEFAULT_AVATAR_URL,
  DEFAULT_BANNER_URL,
  DEFAULT_CHANNEL_NAME,
  DEFAULT_FACE_OVERLAY_OPACITY,
  DEFAULT_FACE_OVERLAY_URL,
  DEFAULT_MASCOT_CROP,
  DEFAULT_MASCOT_FACE_URL,
  GameId,
  HubConfig,
  LeaderboardEntry,
  LockedGamesMap,
  MascotCorner,
  MascotFaceCrop,
  MascotSize,
  SUPER_ADMIN_EMAIL,
  WinnerHistoryItem,
} from '../types';
import { DEFAULT_PARTICIPANTS } from '../data/wordBank';
import { audioEngine } from '../utils/audioEngine';

const DEFAULT_LOCKED_GAMES: LockedGamesMap = {
  roleta: false,
  duck: false,
  bunotan: false,
  gartic: false,
  words: false,
};

const DEFAULT_HUB_CONFIG: HubConfig = {
  channelName: DEFAULT_CHANNEL_NAME,
  avatarUrl: DEFAULT_AVATAR_URL,
  bannerUrl: DEFAULT_BANNER_URL,
  faceOverlayUrl: DEFAULT_FACE_OVERLAY_URL,
  faceOverlayOpacity: DEFAULT_FACE_OVERLAY_OPACITY,
  mascotFaceUrl: DEFAULT_MASCOT_FACE_URL,
  mascotCrop: DEFAULT_MASCOT_CROP,
  welcomeVoiceUrl: '',
  ownerUid: '',
  ownerName: '',
  claimedAt: null,
  lockedGames: DEFAULT_LOCKED_GAMES,
  announcement: '',
};

const DEFAULT_AUDIO_PREFS: AudioPrefs = {
  bgmEnabled: true,
  bgmVolume: 0.32,
  sfxMuted: false,
  customBgmName: '',
  customBgmDataUrl: '',
};

export const STORAGE_KEYS = {
  HUB_AUTOSAVE: 'krv_hub_autosave_v2',
  GARTIC_BOARD: 'krv_gartic_board_v2',
  GARTIC_CUSTOM_WORDS: 'krv_gartic_custom_words_v1',
  PICTURE_PUZZLE: 'krv_picture_puzzle_v1',
  SESSION_ENTERED: 'krv_session_entered_v1',
  WINNER_CUTOUT: 'krv_winner_cutout_v1',
  CONGRATS_VOICE: 'krv_congrats_voice_v1',
  CONGRATS_VOICE_NAME: 'krv_congrats_voice_name_v1',
  // Legacy keys for seamless migration & full wipe
  PARTICIPANTS: 'krv_participants_v1',
  AUTO_REMOVE: 'krv_auto_remove_v1',
  BG_THEME: 'krv_bg_theme_v1',
  LOCAL_LEADERBOARD: 'krv_local_leaderboard_v1',
  LOCAL_VOICEOVER: 'krv_local_voiceover_v1',
  MASCOT_SIZE: 'krv_mascot_size_v1',
  MASCOT_LAST_SIZE: 'krv_mascot_last_size_v1',
  MASCOT_CORNER: 'krv_mascot_corner_v1',
};

export const DEFAULT_WINNER_CUTOUT_URL = '/kuya-rey-winner.png';

interface AutoSaveSnapshot {
  participants: string[];
  activeGame: GameId;
  bgTheme: BgThemeId;
  autoRemoveWinner: boolean;
  sidebarOpen: boolean;
  mascotSize: MascotSize;
  mascotLastVisibleSize: 'small' | 'medium';
  mascotCorner: MascotCorner;
  winnerHistory: WinnerHistoryItem[];
  localLeaderboard: LeaderboardEntry[];
  audioPrefs: AudioPrefs;
}

const VALID_GAMES: GameId[] = ['roleta', 'duck', 'bunotan', 'gartic', 'puzzle', 'ball', 'zombie', 'words'];
const VALID_THEMES: BgThemeId[] = ['neon', 'river', 'galaxy', 'youtube'];

function readInitialSnapshot(): AutoSaveSnapshot {
  const fallback: AutoSaveSnapshot = {
    participants: DEFAULT_PARTICIPANTS,
    activeGame: 'roleta',
    bgTheme: 'neon',
    autoRemoveWinner: false,
    sidebarOpen: true,
    mascotSize: 'medium',
    mascotLastVisibleSize: 'medium',
    mascotCorner: 'bottom-left',
    winnerHistory: [],
    localLeaderboard: [],
    audioPrefs: { ...DEFAULT_AUDIO_PREFS },
  };

  try {
    const rawV2 = localStorage.getItem(STORAGE_KEYS.HUB_AUTOSAVE);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<AutoSaveSnapshot>;
      return {
        participants: Array.isArray(parsed.participants)
          ? parsed.participants.filter((x): x is string => typeof x === 'string')
          : fallback.participants,
        activeGame:
          parsed.activeGame && VALID_GAMES.includes(parsed.activeGame)
            ? parsed.activeGame
            : fallback.activeGame,
        bgTheme:
          parsed.bgTheme && VALID_THEMES.includes(parsed.bgTheme)
            ? parsed.bgTheme
            : fallback.bgTheme,
        autoRemoveWinner: Boolean(parsed.autoRemoveWinner),
        sidebarOpen: typeof parsed.sidebarOpen === 'boolean' ? parsed.sidebarOpen : true,
        mascotSize:
          parsed.mascotSize && ['small', 'medium', 'hidden'].includes(parsed.mascotSize)
            ? parsed.mascotSize
            : 'medium',
        mascotLastVisibleSize:
          parsed.mascotLastVisibleSize === 'small' ? 'small' : 'medium',
        mascotCorner:
          parsed.mascotCorner === 'bottom-right' ? 'bottom-right' : 'bottom-left',
        winnerHistory: Array.isArray(parsed.winnerHistory)
          ? parsed.winnerHistory.slice(0, 40)
          : [],
        localLeaderboard: Array.isArray(parsed.localLeaderboard)
          ? parsed.localLeaderboard
          : [],
        audioPrefs: {
          bgmEnabled:
            typeof parsed.audioPrefs?.bgmEnabled === 'boolean'
              ? parsed.audioPrefs.bgmEnabled
              : DEFAULT_AUDIO_PREFS.bgmEnabled,
          bgmVolume:
            typeof parsed.audioPrefs?.bgmVolume === 'number'
              ? Math.max(0, Math.min(1, parsed.audioPrefs.bgmVolume))
              : DEFAULT_AUDIO_PREFS.bgmVolume,
          sfxMuted: Boolean(parsed.audioPrefs?.sfxMuted),
          customBgmName:
            typeof parsed.audioPrefs?.customBgmName === 'string'
              ? parsed.audioPrefs.customBgmName
              : '',
          customBgmDataUrl:
            typeof parsed.audioPrefs?.customBgmDataUrl === 'string'
              ? parsed.audioPrefs.customBgmDataUrl
              : '',
        },
      };
    }

    // Legacy v1 fallback migration
    const legacyParticipantsRaw = localStorage.getItem(STORAGE_KEYS.PARTICIPANTS);
    if (legacyParticipantsRaw) {
      const parsed = JSON.parse(legacyParticipantsRaw);
      if (Array.isArray(parsed)) {
        fallback.participants = parsed.filter((x): x is string => typeof x === 'string');
      }
    }
    const legacyTheme = localStorage.getItem(STORAGE_KEYS.BG_THEME) as BgThemeId | null;
    if (legacyTheme && VALID_THEMES.includes(legacyTheme)) fallback.bgTheme = legacyTheme;
    if (localStorage.getItem(STORAGE_KEYS.AUTO_REMOVE) === 'true') {
      fallback.autoRemoveWinner = true;
    }
    const legacyLb = localStorage.getItem(STORAGE_KEYS.LOCAL_LEADERBOARD);
    if (legacyLb) {
      const parsedLb = JSON.parse(legacyLb);
      if (Array.isArray(parsedLb)) fallback.localLeaderboard = parsedLb;
    }
    const legacyMascot = localStorage.getItem(STORAGE_KEYS.MASCOT_SIZE) as MascotSize | null;
    if (legacyMascot && ['small', 'medium', 'hidden'].includes(legacyMascot)) {
      fallback.mascotSize = legacyMascot;
    }
    const legacyLast = localStorage.getItem(STORAGE_KEYS.MASCOT_LAST_SIZE);
    if (legacyLast === 'small') fallback.mascotLastVisibleSize = 'small';
    const legacyCorner = localStorage.getItem(STORAGE_KEYS.MASCOT_CORNER);
    if (legacyCorner === 'bottom-right') fallback.mascotCorner = 'bottom-right';
  } catch {
    // ignore storage errors
  }

  return fallback;
}

function writeSnapshotSafely(snapshot: AutoSaveSnapshot) {
  try {
    localStorage.setItem(STORAGE_KEYS.HUB_AUTOSAVE, JSON.stringify(snapshot));
  } catch {
    // If customBgmDataUrl pushed over quota, retry without persisting the raw MP3 bytes
    try {
      const trimmed: AutoSaveSnapshot = {
        ...snapshot,
        audioPrefs: {
          ...snapshot.audioPrefs,
          customBgmDataUrl: '',
        },
      };
      localStorage.setItem(STORAGE_KEYS.HUB_AUTOSAVE, JSON.stringify(trimmed));
    } catch {
      // ignore remaining quota failures
    }
  }
}

interface HubContextValue {
  user: User | null;
  authReady: boolean;
  isSuperAdmin: boolean;
  isOwner: boolean;
  canCustomizeBranding: boolean;
  hubConfig: HubConfig;
  configExistsInDb: boolean;
  activeGame: GameId;
  setActiveGame: (game: GameId) => void;
  bgTheme: BgThemeId;
  setBgTheme: (theme: BgThemeId) => void;
  // Audio controls
  muted: boolean;
  toggleMute: () => void;
  bgmEnabled: boolean;
  setBgmEnabled: (enabled: boolean) => void;
  toggleBgm: () => void;
  bgmVolume: number;
  setBgmVolume: (vol: number) => void;
  customBgmName: string;
  uploadCustomBgm: (file: File) => Promise<void>;
  clearCustomBgm: () => void;
  customCongratsVoiceName: string;
  uploadCustomCongratsVoice: (file: File) => Promise<void>;
  clearCustomCongratsVoice: () => void;
  winnerCutoutUrl: string;
  isCustomWinnerCutout: boolean;
  uploadWinnerCutout: (file: File) => Promise<void>;
  resetWinnerCutout: () => void;
  startBgmOnHubEnter: () => void;
  // Layout & Full Board controls
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  fullBoardMode: boolean;
  setFullBoardMode: (val: boolean) => void;
  toggleFullBoardMode: () => void;
  // Participants & Winner History
  participants: string[];
  setParticipants: React.Dispatch<React.SetStateAction<string[]>>;
  addParticipantsFromText: (raw: string) => number;
  shuffleParticipants: () => void;
  sortParticipantsAlphabetically: () => void;
  clearParticipants: () => void;
  removeParticipantAt: (index: number) => void;
  removeParticipantByName: (name: string) => void;
  loadSampleParticipants: () => void;
  autoRemoveWinner: boolean;
  setAutoRemoveWinner: (val: boolean) => void;
  winnerHistory: WinnerHistoryItem[];
  recordWinner: (name: string, game: GameId, gameLabel: string) => void;
  // Reset all persisted data
  resetNonce: number;
  resetAllHubData: () => void;
  // Leaderboard
  leaderboard: LeaderboardEntry[];
  awardViewerPoints: (viewerName: string, delta: number) => Promise<void>;
  removeLeaderboardEntry: (id: string) => Promise<void>;
  resetLeaderboard: () => Promise<void>;
  // Auth & Admin
  loginWithGoogle: () => Promise<{ claimedOwnership: boolean }>;
  logout: () => Promise<void>;
  updateBranding: (payload: {
    channelName: string;
    avatarUrl: string;
    bannerUrl: string;
    faceOverlayUrl: string;
    faceOverlayOpacity: number;
    mascotFaceUrl: string;
    mascotCrop: MascotFaceCrop;
    welcomeVoiceUrl: string;
  }) => Promise<void>;
  localVoiceoverUrl: string;
  mascotSize: MascotSize;
  setMascotSize: (size: MascotSize) => void;
  toggleMascotEnabled: () => void;
  mascotCorner: MascotCorner;
  setMascotCorner: (corner: MascotCorner) => void;
  mascotCheerEvent: { nonce: number; winnerName: string } | null;
  triggerMascotCheer: (winnerName?: string) => void;
  brandingModalOpen: boolean;
  setBrandingModalOpen: (open: boolean) => void;
  superAdminPanelOpen: boolean;
  setSuperAdminPanelOpen: (open: boolean) => void;
  toggleGameLock: (game: GameId) => Promise<void>;
  pushAnnouncement: (message: string) => Promise<void>;
  resetOwnership: () => Promise<void>;
  gameStartSignal: { game: GameId; nonce: number } | null;
  triggerActiveGameStart: () => void;
  commandLogs: CommandLogItem[];
  pushCommandLog: (input: string, message: string, type?: CommandLogItem['type']) => void;
}

const HubContext = createContext<HubContextValue | null>(null);

export const HubProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialRef = useRef<AutoSaveSnapshot | null>(null);
  if (!initialRef.current) {
    initialRef.current = readInitialSnapshot();
  }
  const initial = initialRef.current;

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [hubConfig, setHubConfig] = useState<HubConfig>(DEFAULT_HUB_CONFIG);
  const [configExistsInDb, setConfigExistsInDb] = useState(false);

  const [activeGame, setActiveGame] = useState<GameId>(initial.activeGame);
  const [bgTheme, setBgThemeState] = useState<BgThemeId>(initial.bgTheme);

  const [muted, setMuted] = useState<boolean>(initial.audioPrefs.sfxMuted);
  const [bgmEnabled, setBgmEnabledState] = useState<boolean>(initial.audioPrefs.bgmEnabled);
  const [bgmVolume, setBgmVolumeState] = useState<number>(initial.audioPrefs.bgmVolume);
  const [customBgmName, setCustomBgmName] = useState<string>(initial.audioPrefs.customBgmName);
  const [customBgmDataUrl, setCustomBgmDataUrl] = useState<string>(
    initial.audioPrefs.customBgmDataUrl
  );

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(initial.sidebarOpen);
  const [fullBoardMode, setFullBoardMode] = useState<boolean>(false);
  const [brandingModalOpen, setBrandingModalOpen] = useState(false);
  const [superAdminPanelOpen, setSuperAdminPanelOpen] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);

  const [localVoiceoverUrl, setLocalVoiceoverUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.LOCAL_VOICEOVER) || '';
    } catch {
      return '';
    }
  });

  const [customWinnerCutoutUrl, setCustomWinnerCutoutUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.WINNER_CUTOUT) || '';
    } catch {
      return '';
    }
  });

  const [customCongratsVoiceName, setCustomCongratsVoiceName] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.CONGRATS_VOICE_NAME) || '';
    } catch {
      return '';
    }
  });

  const [customCongratsVoiceUrl, setCustomCongratsVoiceUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.CONGRATS_VOICE) || '';
    } catch {
      return '';
    }
  });

  const [mascotSize, setMascotSizeState] = useState<MascotSize>(initial.mascotSize);
  const [mascotLastVisibleSize, setMascotLastVisibleSize] = useState<'small' | 'medium'>(
    initial.mascotLastVisibleSize
  );
  const [mascotCorner, setMascotCornerState] = useState<MascotCorner>(initial.mascotCorner);

  const [mascotCheerEvent, setMascotCheerEvent] = useState<{
    nonce: number;
    winnerName: string;
  } | null>(null);

  const [participants, setParticipants] = useState<string[]>(initial.participants);
  const [autoRemoveWinner, setAutoRemoveWinnerState] = useState<boolean>(initial.autoRemoveWinner);
  const [winnerHistory, setWinnerHistory] = useState<WinnerHistoryItem[]>(initial.winnerHistory);

  const [dbLeaderboard, setDbLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [localLeaderboard, setLocalLeaderboard] = useState<LeaderboardEntry[]>(
    initial.localLeaderboard
  );

  const [gameStartSignal, setGameStartSignal] = useState<{ game: GameId; nonce: number } | null>(
    null
  );

  const [commandLogs, setCommandLogs] = useState<CommandLogItem[]>([
    {
      id: 'init',
      input: 'system',
      message: 'Ready! Try "/roleta", "/duck", "add Juan, Maria", or "start".',
      type: 'info',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  // Initialize audioEngine settings on mount (BGM starts smoothly on Enter Stream Hub or gesture if already entered)
  useEffect(() => {
    audioEngine.setMuted(initial.audioPrefs.sfxMuted);
    audioEngine.setBgmVolume(initial.audioPrefs.bgmVolume);
    if (initial.audioPrefs.customBgmDataUrl) {
      audioEngine.setCustomBgm(initial.audioPrefs.customBgmDataUrl);
    }
    if (customCongratsVoiceUrl) {
      audioEngine.setCustomCongratsVoice(customCongratsVoiceUrl);
    }

    // If user refreshed an already-entered session with BGM enabled, unlock on first gesture
    const alreadyEntered = (() => {
      try {
        return sessionStorage.getItem(STORAGE_KEYS.SESSION_ENTERED) === '1';
      } catch {
        return false;
      }
    })();

    if (alreadyEntered && initial.audioPrefs.bgmEnabled) {
      audioEngine.setBgmEnabled(true);
    }

    const handleFirstGesture = () => {
      audioEngine.unlockAudioIfNeeded();
    };
    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [initial]);

  // Latest auto-save snapshot ref for debounced write + synchronous pagehide/beforeunload flush
  const latestSnapshotRef = useRef<AutoSaveSnapshot>(initial);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const nextSnapshot: AutoSaveSnapshot = {
      participants,
      activeGame,
      bgTheme,
      autoRemoveWinner,
      sidebarOpen,
      mascotSize,
      mascotLastVisibleSize,
      mascotCorner,
      winnerHistory,
      localLeaderboard,
      audioPrefs: {
        bgmEnabled,
        bgmVolume,
        sfxMuted: muted,
        customBgmName,
        customBgmDataUrl,
      },
    };
    latestSnapshotRef.current = nextSnapshot;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      writeSnapshotSafely(latestSnapshotRef.current);
      saveTimerRef.current = null;
    }, 320);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [
    participants,
    activeGame,
    bgTheme,
    autoRemoveWinner,
    sidebarOpen,
    mascotSize,
    mascotLastVisibleSize,
    mascotCorner,
    winnerHistory,
    localLeaderboard,
    bgmEnabled,
    bgmVolume,
    muted,
    customBgmName,
    customBgmDataUrl,
  ]);

  // Synchronous flush on refresh, back navigation, or tab exit
  useEffect(() => {
    const flushNow = () => {
      writeSnapshotSafely(latestSnapshotRef.current);
    };
    window.addEventListener('beforeunload', flushNow);
    window.addEventListener('pagehide', flushNow);
    return () => {
      window.removeEventListener('beforeunload', flushNow);
      window.removeEventListener('pagehide', flushNow);
    };
  }, []);

  // ESC shortcut exits Full Board mode cleanly
  useEffect(() => {
    if (!fullBoardMode) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFullBoardMode(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [fullBoardMode]);

  const setBgTheme = useCallback((theme: BgThemeId) => {
    setBgThemeState(theme);
  }, []);

  const setMascotSize = useCallback((size: MascotSize) => {
    setMascotSizeState(size);
    if (size !== 'hidden') {
      setMascotLastVisibleSize(size);
    }
  }, []);

  const toggleMascotEnabled = useCallback(() => {
    setMascotSize(mascotSize === 'hidden' ? mascotLastVisibleSize : 'hidden');
  }, [mascotSize, mascotLastVisibleSize, setMascotSize]);

  const setMascotCorner = useCallback((corner: MascotCorner) => {
    setMascotCornerState(corner);
  }, []);

  const triggerMascotCheer = useCallback((winnerName = '') => {
    setMascotCheerEvent({ nonce: Date.now(), winnerName: winnerName.trim() });
  }, []);

  const setAutoRemoveWinner = useCallback((val: boolean) => {
    setAutoRemoveWinnerState(val);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioEngine.setMuted(next);
      return next;
    });
  }, []);

  const setBgmEnabled = useCallback((enabled: boolean) => {
    setBgmEnabledState(enabled);
    audioEngine.setBgmEnabled(enabled);
  }, []);

  const toggleBgm = useCallback(() => {
    setBgmEnabledState((prev) => {
      const next = !prev;
      audioEngine.setBgmEnabled(next);
      return next;
    });
  }, []);

  const setBgmVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setBgmVolumeState(clamped);
    audioEngine.setBgmVolume(clamped);
  }, []);

  const startBgmOnHubEnter = useCallback(() => {
    try {
      sessionStorage.setItem(STORAGE_KEYS.SESSION_ENTERED, '1');
    } catch {
      // ignore
    }
    if (bgmEnabled) {
      audioEngine.setBgmVolume(bgmVolume);
      audioEngine.setBgmEnabled(true);
      audioEngine.duckBgm(2400);
    }
  }, [bgmEnabled, bgmVolume]);

  const uploadCustomBgm = useCallback(async (file: File) => {
    if (!file) return;
    const cleanName = file.name.slice(0, 40);

    // If <= 1.8MB store as data URL for persistence across reloads; otherwise use fast object URL
    if (file.size <= 1_800_000) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read audio file'));
        reader.readAsDataURL(file);
      });
      setCustomBgmName(cleanName);
      setCustomBgmDataUrl(dataUrl);
      audioEngine.setCustomBgm(dataUrl);
      setBgmEnabledState(true);
      audioEngine.setBgmEnabled(true);
    } else {
      const blobUrl = URL.createObjectURL(file);
      setCustomBgmName(cleanName);
      setCustomBgmDataUrl('');
      audioEngine.setCustomBgm(blobUrl);
      setBgmEnabledState(true);
      audioEngine.setBgmEnabled(true);
    }
  }, []);

  const clearCustomBgm = useCallback(() => {
    setCustomBgmName('');
    setCustomBgmDataUrl('');
    audioEngine.setCustomBgm('');
  }, []);

  const uploadCustomCongratsVoice = useCallback(async (file: File) => {
    if (!file) return;
    const cleanName = file.name.slice(0, 40);
    if (file.size <= 1_800_000) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read congrats audio file'));
        reader.readAsDataURL(file);
      });
      setCustomCongratsVoiceName(cleanName);
      setCustomCongratsVoiceUrl(dataUrl);
      audioEngine.setCustomCongratsVoice(dataUrl);
      try {
        localStorage.setItem(STORAGE_KEYS.CONGRATS_VOICE, dataUrl);
        localStorage.setItem(STORAGE_KEYS.CONGRATS_VOICE_NAME, cleanName);
      } catch {
        // ignore quota errors
      }
    } else {
      const blobUrl = URL.createObjectURL(file);
      setCustomCongratsVoiceName(cleanName);
      setCustomCongratsVoiceUrl(blobUrl);
      audioEngine.setCustomCongratsVoice(blobUrl);
    }
  }, []);

  const clearCustomCongratsVoice = useCallback(() => {
    setCustomCongratsVoiceName('');
    setCustomCongratsVoiceUrl('');
    audioEngine.setCustomCongratsVoice('');
    try {
      localStorage.removeItem(STORAGE_KEYS.CONGRATS_VOICE);
      localStorage.removeItem(STORAGE_KEYS.CONGRATS_VOICE_NAME);
    } catch {
      // ignore
    }
  }, []);

  const uploadWinnerCutout = useCallback(async (file: File) => {
    if (!file) return;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read cutout image'));
      reader.readAsDataURL(file);
    });
    setCustomWinnerCutoutUrl(dataUrl);
    try {
      localStorage.setItem(STORAGE_KEYS.WINNER_CUTOUT, dataUrl);
    } catch {
      // ignore quota errors
    }
  }, []);

  const resetWinnerCutout = useCallback(() => {
    setCustomWinnerCutoutUrl('');
    try {
      localStorage.removeItem(STORAGE_KEYS.WINNER_CUTOUT);
    } catch {
      // ignore
    }
  }, []);

  const toggleFullBoardMode = useCallback(() => {
    setFullBoardMode((prev) => !prev);
  }, []);

  const recordWinner = useCallback((name: string, game: GameId, gameLabel: string) => {
    const clean = name.trim();
    if (!clean) return;
    setWinnerHistory((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: clean,
        game,
        gameLabel,
        timestamp: Date.now(),
      },
      ...prev.slice(0, 39),
    ]);
  }, []);

  const resetAllHubData = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    try {
      Object.values(STORAGE_KEYS).forEach((key) => {
        if (key !== STORAGE_KEYS.SESSION_ENTERED) {
          localStorage.removeItem(key);
        }
      });
    } catch {
      // ignore storage errors
    }

    audioEngine.stopRiverAmbience();
    audioEngine.cancelSpeech();
    audioEngine.setCustomBgm('');
    audioEngine.setCustomCongratsVoice('');
    audioEngine.setBgmEnabled(false);
    audioEngine.setBgmVolume(DEFAULT_AUDIO_PREFS.bgmVolume);
    audioEngine.setMuted(false);

    setParticipants(DEFAULT_PARTICIPANTS);
    setActiveGame('roleta');
    setBgThemeState('neon');
    setAutoRemoveWinnerState(false);
    setSidebarOpen(true);
    setFullBoardMode(false);
    setMascotSizeState('medium');
    setMascotLastVisibleSize('medium');
    setMascotCornerState('bottom-left');
    setWinnerHistory([]);
    setLocalLeaderboard([]);
    setBgmEnabledState(false);
    setBgmVolumeState(DEFAULT_AUDIO_PREFS.bgmVolume);
    setMuted(false);
    setCustomBgmName('');
    setCustomBgmDataUrl('');
    setCustomCongratsVoiceName('');
    setCustomCongratsVoiceUrl('');
    setCustomWinnerCutoutUrl('');
    setResetNonce((n) => n + 1);
  }, []);

  const pushCommandLog = useCallback(
    (input: string, message: string, type: CommandLogItem['type'] = 'info') => {
      setCommandLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          input,
          message,
          type,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
        ...prev.slice(0, 14),
      ]);
    },
    []
  );

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // HubConfig Firestore listener
  useEffect(() => {
    const ref = doc(db, 'hubConfig', 'main');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<HubConfig>;
          setConfigExistsInDb(true);
          const rawCrop = data.mascotCrop as Partial<MascotFaceCrop> | undefined;
          const cleanCrop: MascotFaceCrop = {
            zoom:
              typeof rawCrop?.zoom === 'number'
                ? Math.max(1, Math.min(3.5, rawCrop.zoom))
                : DEFAULT_MASCOT_CROP.zoom,
            x:
              typeof rawCrop?.x === 'number'
                ? Math.max(0, Math.min(100, rawCrop.x))
                : DEFAULT_MASCOT_CROP.x,
            y:
              typeof rawCrop?.y === 'number'
                ? Math.max(0, Math.min(100, rawCrop.y))
                : DEFAULT_MASCOT_CROP.y,
          };

          setHubConfig({
            channelName: data.channelName || DEFAULT_CHANNEL_NAME,
            avatarUrl: data.avatarUrl || DEFAULT_AVATAR_URL,
            bannerUrl: data.bannerUrl || DEFAULT_BANNER_URL,
            faceOverlayUrl:
              typeof data.faceOverlayUrl === 'string' && data.faceOverlayUrl.length > 0
                ? data.faceOverlayUrl
                : DEFAULT_FACE_OVERLAY_URL,
            faceOverlayOpacity:
              typeof data.faceOverlayOpacity === 'number'
                ? Math.max(0, Math.min(40, data.faceOverlayOpacity))
                : DEFAULT_FACE_OVERLAY_OPACITY,
            mascotFaceUrl:
              typeof data.mascotFaceUrl === 'string' && data.mascotFaceUrl.length > 0
                ? data.mascotFaceUrl
                : DEFAULT_MASCOT_FACE_URL,
            mascotCrop: cleanCrop,
            welcomeVoiceUrl: typeof data.welcomeVoiceUrl === 'string' ? data.welcomeVoiceUrl : '',
            ownerUid: data.ownerUid || '',
            ownerName: data.ownerName || '',
            claimedAt: data.claimedAt || null,
            lockedGames: {
              ...DEFAULT_LOCKED_GAMES,
              ...(data.lockedGames || {}),
            },
            announcement: data.announcement || '',
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          });
        } else {
          setConfigExistsInDb(false);
          setHubConfig(DEFAULT_HUB_CONFIG);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'hubConfig/main');
      }
    );
    return unsub;
  }, []);

  // Leaderboard Firestore listener
  useEffect(() => {
    const q = query(
      collection(db, 'leaderboard'),
      where('points', '>=', 0),
      orderBy('points', 'desc')
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: LeaderboardEntry[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            points: Number(data.points || 0),
            updatedBy: data.updatedBy,
            updatedAt: data.updatedAt,
          };
        });
        setDbLeaderboard(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'leaderboard');
      }
    );
    return unsub;
  }, []);

  const isSuperAdmin = useMemo(() => {
    return Boolean(
      user?.emailVerified &&
        user.email &&
        user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
    );
  }, [user]);

  const isOwner = isSuperAdmin;
  const canCustomizeBranding = isSuperAdmin;

  const loginWithGoogle = useCallback(async () => {
    const result = await signInWithPopup(auth, googleProvider);
    const isAdminAccount = Boolean(
      result.user.emailVerified &&
        result.user.email &&
        result.user.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
    );
    return { claimedOwnership: isAdminAccount };
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const ensureConfigInitializedByAdmin = useCallback(async () => {
    if (!user || !isSuperAdmin) return;
    const configRef = doc(db, 'hubConfig', 'main');
    const privRef = doc(db, 'hubPrivate', 'owner');
    const batch = writeBatch(db);
    batch.set(configRef, {
      channelName: hubConfig.channelName || DEFAULT_CHANNEL_NAME,
      avatarUrl: hubConfig.avatarUrl || DEFAULT_AVATAR_URL,
      bannerUrl: hubConfig.bannerUrl || DEFAULT_BANNER_URL,
      ownerUid: hubConfig.ownerUid || '',
      ownerName: hubConfig.ownerName || '',
      claimedAt: serverTimestamp(),
      lockedGames: hubConfig.lockedGames || DEFAULT_LOCKED_GAMES,
      announcement: hubConfig.announcement || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(privRef, {
      ownerUid: hubConfig.ownerUid || '',
      ownerEmail: '',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  }, [user, isSuperAdmin, hubConfig]);

  const updateBranding = useCallback(
    async (payload: {
      channelName: string;
      avatarUrl: string;
      bannerUrl: string;
      faceOverlayUrl: string;
      faceOverlayOpacity: number;
      mascotFaceUrl: string;
      mascotCrop: MascotFaceCrop;
      welcomeVoiceUrl: string;
    }) => {
      if (!user || !isSuperAdmin) return;
      const cleanName = payload.channelName.trim().slice(0, 60) || DEFAULT_CHANNEL_NAME;
      const cleanAvatar = payload.avatarUrl.trim().slice(0, 250000) || DEFAULT_AVATAR_URL;
      const cleanBanner = payload.bannerUrl.trim().slice(0, 350000) || DEFAULT_BANNER_URL;
      const cleanFaceOverlay =
        payload.faceOverlayUrl.trim().slice(0, 350000) || DEFAULT_FACE_OVERLAY_URL;
      const cleanFaceOpacity = Math.max(0, Math.min(40, Math.round(payload.faceOverlayOpacity)));
      const cleanMascotFace =
        payload.mascotFaceUrl.trim().slice(0, 350000) || DEFAULT_MASCOT_FACE_URL;
      const cleanMascotCrop: MascotFaceCrop = {
        zoom: Number(Math.max(1, Math.min(3.5, payload.mascotCrop.zoom)).toFixed(2)),
        x: Math.round(Math.max(0, Math.min(100, payload.mascotCrop.x))),
        y: Math.round(Math.max(0, Math.min(100, payload.mascotCrop.y))),
      };
      const rawVoice = payload.welcomeVoiceUrl.trim();
      const cloudVoice = rawVoice.length <= 390000 ? rawVoice : '';

      setLocalVoiceoverUrl(rawVoice);
      try {
        if (rawVoice) localStorage.setItem(STORAGE_KEYS.LOCAL_VOICEOVER, rawVoice);
        else localStorage.removeItem(STORAGE_KEYS.LOCAL_VOICEOVER);
      } catch {
        // ignore storage quota
      }

      try {
        if (!configExistsInDb) {
          await setDoc(doc(db, 'hubConfig', 'main'), {
            channelName: cleanName,
            avatarUrl: cleanAvatar,
            bannerUrl: cleanBanner,
            faceOverlayUrl: cleanFaceOverlay,
            faceOverlayOpacity: cleanFaceOpacity,
            mascotFaceUrl: cleanMascotFace,
            mascotCrop: cleanMascotCrop,
            welcomeVoiceUrl: cloudVoice,
            ownerUid: '',
            ownerName: '',
            claimedAt: serverTimestamp(),
            lockedGames: DEFAULT_LOCKED_GAMES,
            announcement: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'hubPrivate', 'owner'), {
            ownerUid: '',
            ownerEmail: '',
            updatedAt: serverTimestamp(),
          });
          return;
        }

        await updateDoc(doc(db, 'hubConfig', 'main'), {
          channelName: cleanName,
          avatarUrl: cleanAvatar,
          bannerUrl: cleanBanner,
          faceOverlayUrl: cleanFaceOverlay,
          faceOverlayOpacity: cleanFaceOpacity,
          mascotFaceUrl: cleanMascotFace,
          mascotCrop: cleanMascotCrop,
          welcomeVoiceUrl: cloudVoice,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, 'hubConfig/main');
      }
    },
    [user, isSuperAdmin, configExistsInDb]
  );

  const toggleGameLock = useCallback(
    async (game: GameId) => {
      if (!user || !isSuperAdmin || game === 'puzzle' || game === 'ball') return;
      const nextLocked: LockedGamesMap = {
        roleta: hubConfig.lockedGames.roleta,
        duck: hubConfig.lockedGames.duck,
        bunotan: hubConfig.lockedGames.bunotan,
        gartic: hubConfig.lockedGames.gartic,
        words: hubConfig.lockedGames.words,
        [game]: !hubConfig.lockedGames[game],
      };

      try {
        if (!configExistsInDb) {
          await setDoc(doc(db, 'hubConfig', 'main'), {
            channelName: hubConfig.channelName,
            avatarUrl: hubConfig.avatarUrl,
            bannerUrl: hubConfig.bannerUrl,
            ownerUid: '',
            ownerName: '',
            claimedAt: serverTimestamp(),
            lockedGames: nextLocked,
            announcement: hubConfig.announcement,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'hubPrivate', 'owner'), {
            ownerUid: '',
            ownerEmail: '',
            updatedAt: serverTimestamp(),
          });
          return;
        }

        await updateDoc(doc(db, 'hubConfig', 'main'), {
          lockedGames: nextLocked,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, 'hubConfig/main');
      }
    },
    [user, isSuperAdmin, hubConfig, configExistsInDb]
  );

  const pushAnnouncement = useCallback(
    async (message: string) => {
      if (!user || !isSuperAdmin) return;
      const clean = message.trim().slice(0, 280);
      try {
        if (!configExistsInDb) {
          await ensureConfigInitializedByAdmin();
        }
        await updateDoc(doc(db, 'hubConfig', 'main'), {
          announcement: clean,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, 'hubConfig/main');
      }
    },
    [user, isSuperAdmin, configExistsInDb, ensureConfigInitializedByAdmin]
  );

  const resetOwnership = useCallback(async () => {
    if (!user || !isSuperAdmin) return;
    try {
      if (!configExistsInDb) return;
      const batch = writeBatch(db);
      batch.update(doc(db, 'hubConfig', 'main'), {
        ownerUid: '',
        ownerName: '',
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'hubPrivate', 'owner'), {
        ownerUid: '',
        ownerEmail: '',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'hubConfig/main');
    }
  }, [user, isSuperAdmin, configExistsInDb]);

  // Leaderboard (uses Firestore when Owner/Admin is signed in, local persisted state otherwise)
  const leaderboard = useMemo(() => {
    const merged =
      dbLeaderboard.length > 0 && user && (isOwner || isSuperAdmin)
        ? dbLeaderboard
        : localLeaderboard.length > 0
        ? localLeaderboard
        : dbLeaderboard;
    return [...merged].sort((a, b) => b.points - a.points);
  }, [dbLeaderboard, localLeaderboard, user, isOwner, isSuperAdmin]);

  const awardViewerPoints = useCallback(
    async (viewerName: string, delta: number) => {
      const cleanName = viewerName.trim().slice(0, 40);
      if (!cleanName) return;
      const docId =
        cleanName
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 64) || `viewer_${Date.now()}`;

      if (user && (isOwner || isSuperAdmin)) {
        const existing = dbLeaderboard.find(
          (e) => e.id === docId || e.name.toLowerCase() === cleanName.toLowerCase()
        );
        const nextPoints = Math.max(0, Math.min(1000000, (existing?.points || 0) + delta));
        const targetId = existing?.id || docId;
        try {
          if (existing) {
            await updateDoc(doc(db, 'leaderboard', targetId), {
              name: cleanName,
              points: nextPoints,
              updatedBy: user.uid,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, 'leaderboard', targetId), {
              name: cleanName,
              points: nextPoints,
              updatedBy: user.uid,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `leaderboard/${targetId}`);
        }
      } else {
        setLocalLeaderboard((prev) => {
          const idx = prev.findIndex((e) => e.name.toLowerCase() === cleanName.toLowerCase());
          if (idx >= 0) {
            const updated = [...prev];
            updated[idx] = {
              ...updated[idx],
              points: Math.max(0, updated[idx].points + delta),
            };
            return updated;
          }
          return [...prev, { id: docId, name: cleanName, points: Math.max(0, delta) }];
        });
      }
    },
    [user, isOwner, isSuperAdmin, dbLeaderboard]
  );

  const removeLeaderboardEntry = useCallback(
    async (id: string) => {
      if (user && (isOwner || isSuperAdmin)) {
        try {
          await deleteDoc(doc(db, 'leaderboard', id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `leaderboard/${id}`);
        }
      } else {
        setLocalLeaderboard((prev) => prev.filter((e) => e.id !== id));
      }
    },
    [user, isOwner, isSuperAdmin]
  );

  const resetLeaderboard = useCallback(async () => {
    if (user && (isOwner || isSuperAdmin)) {
      try {
        const batch = writeBatch(db);
        dbLeaderboard.forEach((entry) => {
          batch.delete(doc(db, 'leaderboard', entry.id));
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, 'leaderboard');
      }
    } else {
      setLocalLeaderboard([]);
    }
  }, [user, isOwner, isSuperAdmin, dbLeaderboard]);

  // Participant roster actions
  const addParticipantsFromText = useCallback((raw: string): number => {
    const parsed = raw
      .split(/[\n,]+/)
      .map((name) => name.trim())
      .filter((name) => name.length > 0);
    if (parsed.length === 0) return 0;
    setParticipants((prev) => [...prev, ...parsed]);
    return parsed.length;
  }, []);

  const shuffleParticipants = useCallback(() => {
    audioEngine.playBrushPop(0.95);
    setParticipants((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
  }, []);

  const sortParticipantsAlphabetically = useCallback(() => {
    audioEngine.playBrushPop(1.12);
    setParticipants((prev) => {
      const sorted = prev
        .map((name) => name.trim())
        .filter((name) => name.length > 0)
        .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      return sorted;
    });
  }, []);

  const clearParticipants = useCallback(() => {
    audioEngine.playBrushPop(0.8);
    setParticipants([]);
  }, []);

  const removeParticipantAt = useCallback((index: number) => {
    setParticipants((prev) => prev.filter((_, idx) => idx !== index));
  }, []);

  const removeParticipantByName = useCallback((name: string) => {
    setParticipants((prev) => {
      const idx = prev.indexOf(name);
      if (idx === -1) return prev;
      return [...prev.slice(0, idx), ...prev.slice(idx + 1)];
    });
  }, []);

  const loadSampleParticipants = useCallback(() => {
    setParticipants(DEFAULT_PARTICIPANTS);
  }, []);

  const triggerActiveGameStart = useCallback(() => {
    setGameStartSignal({ game: activeGame, nonce: Date.now() });
  }, [activeGame]);

  const value: HubContextValue = {
    user,
    authReady,
    isSuperAdmin,
    isOwner,
    canCustomizeBranding,
    hubConfig,
    configExistsInDb,
    activeGame,
    setActiveGame,
    bgTheme,
    setBgTheme,
    muted,
    toggleMute,
    bgmEnabled,
    setBgmEnabled,
    toggleBgm,
    bgmVolume,
    setBgmVolume,
    customBgmName,
    uploadCustomBgm,
    clearCustomBgm,
    customCongratsVoiceName,
    uploadCustomCongratsVoice,
    clearCustomCongratsVoice,
    winnerCutoutUrl: customWinnerCutoutUrl || DEFAULT_WINNER_CUTOUT_URL,
    isCustomWinnerCutout: Boolean(customWinnerCutoutUrl),
    uploadWinnerCutout,
    resetWinnerCutout,
    startBgmOnHubEnter,
    sidebarOpen,
    setSidebarOpen,
    fullBoardMode,
    setFullBoardMode,
    toggleFullBoardMode,
    participants,
    setParticipants,
    addParticipantsFromText,
    shuffleParticipants,
    sortParticipantsAlphabetically,
    clearParticipants,
    removeParticipantAt,
    removeParticipantByName,
    loadSampleParticipants,
    autoRemoveWinner,
    setAutoRemoveWinner,
    winnerHistory,
    recordWinner,
    resetNonce,
    resetAllHubData,
    leaderboard,
    awardViewerPoints,
    removeLeaderboardEntry,
    resetLeaderboard,
    loginWithGoogle,
    logout,
    updateBranding,
    localVoiceoverUrl,
    mascotSize,
    setMascotSize,
    toggleMascotEnabled,
    mascotCorner,
    setMascotCorner,
    mascotCheerEvent,
    triggerMascotCheer,
    brandingModalOpen,
    setBrandingModalOpen,
    superAdminPanelOpen,
    setSuperAdminPanelOpen,
    toggleGameLock,
    pushAnnouncement,
    resetOwnership,
    gameStartSignal,
    triggerActiveGameStart,
    commandLogs,
    pushCommandLog,
  };

  return <HubContext.Provider value={value}>{children}</HubContext.Provider>;
};

export function useHub() {
  const ctx = useContext(HubContext);
  if (!ctx) throw new Error('useHub must be used within HubProvider');
  return ctx;
}
