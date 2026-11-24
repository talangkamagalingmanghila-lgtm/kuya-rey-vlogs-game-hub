import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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

const STORAGE_KEYS = {
  PARTICIPANTS: 'krv_participants_v1',
  AUTO_REMOVE: 'krv_auto_remove_v1',
  BG_THEME: 'krv_bg_theme_v1',
  LOCAL_LEADERBOARD: 'krv_local_leaderboard_v1',
  LOCAL_VOICEOVER: 'krv_local_voiceover_v1',
  MASCOT_SIZE: 'krv_mascot_size_v1',
  MASCOT_LAST_SIZE: 'krv_mascot_last_size_v1',
  MASCOT_CORNER: 'krv_mascot_corner_v1',
};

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
  muted: boolean;
  toggleMute: () => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  participants: string[];
  setParticipants: React.Dispatch<React.SetStateAction<string[]>>;
  addParticipantsFromText: (raw: string) => number;
  shuffleParticipants: () => void;
  clearParticipants: () => void;
  removeParticipantAt: (index: number) => void;
  removeParticipantByName: (name: string) => void;
  loadSampleParticipants: () => void;
  autoRemoveWinner: boolean;
  setAutoRemoveWinner: (val: boolean) => void;
  leaderboard: LeaderboardEntry[];
  awardViewerPoints: (viewerName: string, delta: number) => Promise<void>;
  removeLeaderboardEntry: (id: string) => Promise<void>;
  resetLeaderboard: () => Promise<void>;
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
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [hubConfig, setHubConfig] = useState<HubConfig>(DEFAULT_HUB_CONFIG);
  const [configExistsInDb, setConfigExistsInDb] = useState(false);

  const [activeGame, setActiveGame] = useState<GameId>('roleta');
  const [bgTheme, setBgThemeState] = useState<BgThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BG_THEME) as BgThemeId | null;
      return saved && ['neon', 'river', 'galaxy', 'youtube'].includes(saved) ? saved : 'neon';
    } catch {
      return 'neon';
    }
  });

  const [muted, setMuted] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [brandingModalOpen, setBrandingModalOpen] = useState(false);
  const [superAdminPanelOpen, setSuperAdminPanelOpen] = useState(false);
  const [localVoiceoverUrl, setLocalVoiceoverUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.LOCAL_VOICEOVER) || '';
    } catch {
      return '';
    }
  });

  const [mascotSize, setMascotSizeState] = useState<MascotSize>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MASCOT_SIZE) as MascotSize | null;
      return saved && ['small', 'medium', 'hidden'].includes(saved) ? saved : 'medium';
    } catch {
      return 'medium';
    }
  });

  const [mascotLastVisibleSize, setMascotLastVisibleSize] = useState<'small' | 'medium'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MASCOT_LAST_SIZE);
      return saved === 'small' ? 'small' : 'medium';
    } catch {
      return 'medium';
    }
  });

  const [mascotCorner, setMascotCornerState] = useState<MascotCorner>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MASCOT_CORNER) as MascotCorner | null;
      return saved === 'bottom-right' ? 'bottom-right' : 'bottom-left';
    } catch {
      return 'bottom-left';
    }
  });

  const [mascotCheerEvent, setMascotCheerEvent] = useState<{
    nonce: number;
    winnerName: string;
  } | null>(null);

  const [participants, setParticipants] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.PARTICIPANTS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PARTICIPANTS;
  });

  const [autoRemoveWinner, setAutoRemoveWinnerState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.AUTO_REMOVE) === 'true';
    } catch {
      return false;
    }
  });

  const [dbLeaderboard, setDbLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [localLeaderboard, setLocalLeaderboard] = useState<LeaderboardEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.LOCAL_LEADERBOARD);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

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

  const setBgTheme = useCallback((theme: BgThemeId) => {
    setBgThemeState(theme);
    try {
      localStorage.setItem(STORAGE_KEYS.BG_THEME, theme);
    } catch {
      // ignore
    }
  }, []);

  const setMascotSize = useCallback((size: MascotSize) => {
    setMascotSizeState(size);
    if (size !== 'hidden') {
      setMascotLastVisibleSize(size);
      try {
        localStorage.setItem(STORAGE_KEYS.MASCOT_LAST_SIZE, size);
      } catch {
        // ignore
      }
    }
    try {
      localStorage.setItem(STORAGE_KEYS.MASCOT_SIZE, size);
    } catch {
      // ignore
    }
  }, []);

  const toggleMascotEnabled = useCallback(() => {
    setMascotSize(mascotSize === 'hidden' ? mascotLastVisibleSize : 'hidden');
  }, [mascotSize, mascotLastVisibleSize, setMascotSize]);

  const setMascotCorner = useCallback((corner: MascotCorner) => {
    setMascotCornerState(corner);
    try {
      localStorage.setItem(STORAGE_KEYS.MASCOT_CORNER, corner);
    } catch {
      // ignore
    }
  }, []);

  const triggerMascotCheer = useCallback((winnerName = '') => {
    setMascotCheerEvent({ nonce: Date.now(), winnerName: winnerName.trim() });
  }, []);

  const setAutoRemoveWinner = useCallback((val: boolean) => {
    setAutoRemoveWinnerState(val);
    try {
      localStorage.setItem(STORAGE_KEYS.AUTO_REMOVE, String(val));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.PARTICIPANTS, JSON.stringify(participants));
    } catch {
      // ignore quota
    }
  }, [participants]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.LOCAL_LEADERBOARD, JSON.stringify(localLeaderboard));
    } catch {
      // ignore
    }
  }, [localLeaderboard]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioEngine.setMuted(next);
      return next;
    });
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

  // Branding, logo, voiceover & mascot face customization restricted strictly to Developer Super Admin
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
        // ignore storage quota for oversized local files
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
      if (!user || !isSuperAdmin) return;
      const nextLocked: LockedGamesMap = {
        ...hubConfig.lockedGames,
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

  // Leaderboard (uses Firestore when Owner/Admin is signed in, local state otherwise)
  const leaderboard = useMemo(() => {
    const merged = dbLeaderboard.length > 0 || (user && (isOwner || isSuperAdmin))
      ? dbLeaderboard
      : localLeaderboard;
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
          const idx = prev.findIndex(
            (e) => e.name.toLowerCase() === cleanName.toLowerCase()
          );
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
    setParticipants((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
  }, []);

  const clearParticipants = useCallback(() => {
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
    sidebarOpen,
    setSidebarOpen,
    participants,
    setParticipants,
    addParticipantsFromText,
    shuffleParticipants,
    clearParticipants,
    removeParticipantAt,
    removeParticipantByName,
    loadSampleParticipants,
    autoRemoveWinner,
    setAutoRemoveWinner,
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
