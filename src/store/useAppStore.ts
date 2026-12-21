import { create } from "zustand";
import { api, isTauri, onOptimizeProgress } from "../services/api";
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type BackupSummary,
  type GameEntry,
  type GameModePreset,
  type OptimizeEvent,
  type OptimizeResult,
  type ScanResult,
  type ScreenId,
  type SystemInfo,
  type TweakState,
  type UpdateInfo,
} from "../services/types";

export type OverlayId =
  | null
  | "firstrun"
  | "optimize"
  | "result"
  | "beforeafter"
  | "elevation"
  | "tweak-detail"
  | "confirm-optimize"
  | "confirm-restore"
  | "confirm-safemode"
  | "error";

export interface ToastItem {
  id: string;
  title: string;
  body?: string;
  tone: "ready" | "warn" | "danger";
}

interface AppState {
  ready: boolean;
  screen: ScreenId;
  overlay: OverlayId;
  desktopAvailable: boolean;
  system: SystemInfo | null;
  settings: AppSettings;
  scan: ScanResult | null;
  backups: BackupSummary[];
  games: GameEntry[];
  gamesLoading: boolean;
  gamesScanned: boolean;
  selectedTweak: TweakState | null;
  pendingBackupId: string | null;
  pendingOptimizeIds?: string[];
  resumeOptimize: boolean;
  optimizeProgress: OptimizeEvent | null;
  lastResult: OptimizeResult | null;
  lastError: { title: string; body: string; details?: string } | null;
  toasts: ToastItem[];
  busy: boolean;
  gameMode: GameModePreset | null;
  setScreen: (screen: ScreenId) => void;
  setOverlay: (overlay: OverlayId) => void;
  openTweak: (tweak: TweakState) => void;
  pushToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
  bootstrap: () => Promise<void>;
  refreshScan: () => Promise<void>;
  requestOptimize: (tweakIds?: string[]) => void;
  runOptimize: (tweakIds?: string[]) => Promise<void>;
  requestRestore: (backupId: string) => void;
  runRestore: () => Promise<void>;
  applyGameMode: (preset: GameModePreset) => Promise<void>;
  refreshGames: () => Promise<void>;
  optimizeGame: (gameId: string) => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>, options?: { allowDisableSafeMode?: boolean }) => Promise<void>;
  relaunchElevated: () => Promise<void>;
  continueWithoutElevation: () => Promise<void>;
  exportLogs: () => Promise<void>;
  checkUpdate: () => Promise<void>;
  dismissUpdate: () => void;
  updateInfo: UpdateInfo | null;
  updateDismissed: boolean;
}

function needsWindowsPermission(system: SystemInfo | null): boolean {
  return Boolean(system && !system.isElevated && !system.isDev);
}

function toastId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function safe<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(message);
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  screen: "home",
  overlay: null,
  desktopAvailable: isTauri(),
  system: null,
  settings: DEFAULT_SETTINGS,
  scan: null,
  backups: [],
  games: [],
  gamesLoading: false,
  gamesScanned: false,
  selectedTweak: null,
  pendingBackupId: null,
  pendingOptimizeIds: undefined,
  resumeOptimize: false,
  optimizeProgress: null,
  lastResult: null,
  gameMode: readGameMode(),
  lastError: null,
  toasts: [],
  busy: false,
  updateInfo: null,
  updateDismissed: false,

  setScreen: (screen) => {
    const overlay = get().overlay;
    const blocking =
      overlay === "elevation" ||
      overlay === "firstrun" ||
      overlay === "optimize" ||
      overlay === "confirm-optimize" ||
      overlay === "confirm-restore" ||
      overlay === "confirm-safemode";
    set({
      screen,
      overlay: blocking ? overlay : screen === get().screen ? overlay : null,
    });
  },
  setOverlay: (overlay) => set({ overlay }),
  openTweak: (tweak) => set({ selectedTweak: tweak, overlay: "tweak-detail" }),

  pushToast: (toast) =>
    set((state) => ({
      toasts: [...state.toasts, { ...toast, id: toastId() }].slice(-4),
    })),

  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((item) => item.id !== id) })),

  bootstrap: async () => {
    if (!isTauri()) {
      set({
        ready: true,
        desktopAvailable: false,
        lastError: {
          title: "Apri OpenBX sul desktop",
          body: "Questa interfaccia deve girare come applicazione Windows, non nel browser.",
        },
        overlay: "error",
      });
      return;
    }

    try {
      const [system, settings, backups] = await Promise.all([
        api.getSystemInfo(),
        api.getSettings(),
        api.listBackups(),
      ]);
      set({ system, settings, backups, desktopAvailable: true });
      document.documentElement.dataset.theme = settings.theme;
      if (settings.checkForUpdates !== false) {
        void get().checkUpdate();
      }

      if (needsWindowsPermission(system)) {
        set({ overlay: "elevation", ready: true });
        if (settings.firstRunCompleted) {
          void get().refreshScan();
        }
        return;
      }
      if (!settings.firstRunCompleted) {
        set({ overlay: "firstrun", ready: true });
        return;
      }

      await get().refreshScan();
      set({ ready: true });
    } catch (error) {
      set({
        ready: true,
        lastError: {
          title: "Qualcosa è andato storto",
          body: "Windows non ha permesso di leggere lo stato del PC.",
          details: error instanceof Error ? error.message : String(error),
        },
        overlay: "error",
      });
    }
  },

  refreshScan: async () => {
    const scan = await safe(() => api.scan());
    set({ scan });
  },

  requestOptimize: (tweakIds) => {
    if (needsWindowsPermission(get().system)) {
      set({ overlay: "elevation", resumeOptimize: true, pendingOptimizeIds: tweakIds });
      return;
    }
    if (get().settings.askBeforeApplying) {
      set({ overlay: "confirm-optimize", pendingOptimizeIds: tweakIds });
      return;
    }
    void get().runOptimize(tweakIds);
  },

  runOptimize: async (tweakIds) => {
    const ids = tweakIds ?? get().pendingOptimizeIds;
    set({
      overlay: "optimize",
      pendingOptimizeIds: undefined,
      resumeOptimize: false,
      optimizeProgress: { step: "scanning", message: "Controllo del PC…", current: 0, total: 1 },
      busy: true,
    });
    const unlisten = await onOptimizeProgress((event) => set({ optimizeProgress: event }));
    try {
      const result = await api.optimize(ids);
      const [scan, backups] = await Promise.all([api.scan(), api.listBackups()]);
      set({
        lastResult: result,
        scan,
        backups,
        overlay: "result",
        busy: false,
      });
    } catch (error) {
      set({
        busy: false,
        overlay: "error",
        lastError: {
          title: "Qualcosa è andato storto",
          body: "Windows non ha permesso di modificare questa impostazione.",
          details: error instanceof Error ? error.message : String(error),
        },
      });
    } finally {
      unlisten();
    }
  },

  requestRestore: (backupId) => set({ pendingBackupId: backupId, overlay: "confirm-restore" }),

  runRestore: async () => {
    const backupId = get().pendingBackupId;
    if (!backupId) return;
    set({ overlay: "optimize", busy: true, optimizeProgress: { step: "backup", message: "Ripristino in corso...", current: 0, total: 1 } });
    try {
      const result = await api.restore(backupId);
      const [scan, backups] = await Promise.all([api.scan(), api.listBackups()]);
      set({
        lastResult: result,
        scan,
        backups,
        overlay: "result",
        busy: false,
        pendingBackupId: null,
      });
    } catch (error) {
      set({
        busy: false,
        overlay: "error",
        lastError: {
          title: "Qualcosa è andato storto",
          body: "Non è stato possibile ripristinare le impostazioni precedenti.",
          details: error instanceof Error ? error.message : String(error),
        },
      });
    }
  },

  applyGameMode: async (preset) => {
    set({ overlay: "optimize", busy: true, optimizeProgress: { step: "gaming", message: "Ottimizzazione gaming...", current: 0, total: 1 } });
    const unlisten = await onOptimizeProgress((event) => set({ optimizeProgress: event }));
    try {
      const result = await api.applyGameMode(preset);
      const [scan, backups] = await Promise.all([api.scan(), api.listBackups()]);
      saveGameMode(preset);
      set({ lastResult: result, scan, backups, overlay: "result", busy: false, gameMode: preset });
    } catch (error) {
      set({
        busy: false,
        overlay: "error",
        lastError: {
          title: "Qualcosa è andato storto",
          body: "Windows non ha permesso di cambiare la modalità di gioco.",
          details: error instanceof Error ? error.message : String(error),
        },
      });
    } finally {
      unlisten();
    }
  },

  refreshGames: async () => {
    set({ gamesLoading: true });
    try {
      const games = await safe(() => api.scanGames());
      set({ games, gamesLoading: false, gamesScanned: true });
    } catch (error) {
      set({
        gamesLoading: false,
        gamesScanned: true,
        lastError: {
          title: "Ricerca giochi",
          body: "Non è stato possibile leggere i giochi installati.",
          details: error instanceof Error ? error.message : String(error),
        },
      });
    }
  },

  optimizeGame: async (gameId) => {
    set({ overlay: "optimize", busy: true, optimizeProgress: { step: "gaming", message: "Ottimizzazione gioco...", current: 0, total: 1 } });
    try {
      const result = await api.optimizeGame(gameId);
      const games = await api.scanGames();
      set({ lastResult: result, games, overlay: "result", busy: false });
    } catch (error) {
      set({
        busy: false,
        overlay: "error",
        lastError: {
          title: "Qualcosa è andato storto",
          body: "Non è stato possibile ottimizzare questo gioco.",
          details: error instanceof Error ? error.message : String(error),
        },
      });
    }
  },

  updateSettings: async (patch, options) => {
    const current = get().settings;
    if (patch.safeMode === false && current.safeMode && !options?.allowDisableSafeMode) {
      set({ overlay: "confirm-safemode" });
      return;
    }
    const settings = await api.saveSettings({ ...current, ...patch });
    document.documentElement.dataset.theme = settings.theme;
    set({ settings, overlay: get().overlay === "confirm-safemode" ? null : get().overlay });
  },

  continueWithoutElevation: async () => {
    const { settings, resumeOptimize, pendingOptimizeIds, scan } = get();
    if (resumeOptimize) {
      set({ resumeOptimize: false });
      if (settings.askBeforeApplying) {
        set({ overlay: "confirm-optimize", pendingOptimizeIds });
        return;
      }
      await get().runOptimize(pendingOptimizeIds);
      return;
    }
    if (!settings.firstRunCompleted) {
      set({ overlay: "firstrun" });
      return;
    }
    if (!scan) {
      await get().refreshScan();
    }
    set({ overlay: null });
  },

  relaunchElevated: async () => {
    try {
      await api.relaunchElevated();
    } catch (error) {
      set({
        overlay: "error",
        lastError: {
          title: "Non serve chiudere l'app",
          body:
            error instanceof Error
              ? error.message
              : "Windows non ha autorizzato il riavvio. Puoi continuare e ottimizzare comunque le impostazioni consentite.",
        },
      });
    }
  },

  exportLogs: async () => {
    const path = await api.exportLogs();
    get().pushToast({
      tone: "ready",
      title: "Log esportati",
      body: path,
    });
  },

  checkUpdate: async () => {
    if (get().settings.checkForUpdates === false) return;
    try {
      const updateInfo = await api.checkForUpdates();
      set({ updateInfo });
      if (updateInfo.available && get().settings.notifications) {
        get().pushToast({
          tone: "warn",
          title: `Nuova versione ${updateInfo.latestVersion}`,
          body: "Apri GitHub Releases per aggiornare l'app.",
        });
      }
    } catch {
      set({ updateInfo: null });
    }
  },

  dismissUpdate: () => set({ updateDismissed: true }),
}));

const GAME_MODE_KEY = "openbx.gameMode";
const GAME_MODES: GameModePreset[] = ["competitive", "balanced", "streaming", "default"];

function readGameMode(): GameModePreset | null {
  try {
    const value = localStorage.getItem(GAME_MODE_KEY) as GameModePreset | null;
    return value && GAME_MODES.includes(value) ? value : null;
  } catch {
    return null;
  }
}

function saveGameMode(preset: GameModePreset) {
  try {
    localStorage.setItem(GAME_MODE_KEY, preset);
  } catch {
    // solo comodità: se lo storage non c'è, la modalità attiva non viene ricordata
  }
}
