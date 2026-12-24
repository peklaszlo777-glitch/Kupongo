import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

export interface KupongoFeatureFlags {
  tetrisEnabled: boolean;
}

export const DEFAULT_FEATURE_FLAGS: KupongoFeatureFlags = {
  tetrisEnabled: true,
};

const FEATURE_FLAGS_CACHE_KEY = "kupongo.feature_flags.v1";
const LOCAL_TETRIS_PREVIEW_KEY = "kupongo.tetris.local_preview.v1";
const REMOTE_APP_CONFIG_URL =
  "https://peklaszlo777-glitch.github.io/Kupongo/app-config.json";

export function parseFeatureFlags(raw: unknown): KupongoFeatureFlags {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_FEATURE_FLAGS };
  }
  const obj = raw as Record<string, unknown>;
  const features =
    obj.features && typeof obj.features === "object"
      ? (obj.features as Record<string, unknown>)
      : obj;

  return {
    tetrisEnabled: features.tetrisEnabled !== false,
  };
}

export function isTetrisAvailable(
  flags: KupongoFeatureFlags,
  localPreviewEnabled: boolean
): boolean {
  return Boolean(flags.tetrisEnabled || localPreviewEnabled);
}

export async function loadCachedFeatureFlags(): Promise<KupongoFeatureFlags> {
  try {
    const raw = await AsyncStorage.getItem(FEATURE_FLAGS_CACHE_KEY);
    if (!raw) return { ...DEFAULT_FEATURE_FLAGS };
    return parseFeatureFlags(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_FEATURE_FLAGS };
  }
}

export async function loadLocalTetrisPreview(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(LOCAL_TETRIS_PREVIEW_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function saveLocalTetrisPreview(enabled: boolean): Promise<void> {
  try {
    if (enabled) {
      await AsyncStorage.setItem(LOCAL_TETRIS_PREVIEW_KEY, "1");
    } else {
      await AsyncStorage.removeItem(LOCAL_TETRIS_PREVIEW_KEY);
    }
  } catch {
    // ignore storage failures
  }
}

function getConfigCandidateUrls(): string[] {
  const urls: string[] = [];
  if (Platform.OS === "web" && typeof window !== "undefined") {
    try {
      urls.push(new URL("app-config.json", window.location.href).toString());
    } catch {
      // ignore relative URL errors
    }
  }
  if (!urls.includes(REMOTE_APP_CONFIG_URL)) {
    urls.push(REMOTE_APP_CONFIG_URL);
  }
  return urls;
}

export async function refreshFeatureFlags(): Promise<KupongoFeatureFlags> {
  const urls = getConfigCandidateUrls();
  for (const baseUrl of urls) {
    try {
      const controller =
        typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller
        ? setTimeout(() => controller.abort(), 5000)
        : null;
      const sep = baseUrl.includes("?") ? "&" : "?";
      const res = await fetch(`${baseUrl}${sep}t=${Date.now()}`, {
        cache: "no-store",
        signal: controller?.signal,
      });
      if (timer) clearTimeout(timer);
      if (!res.ok) continue;
      const json = await res.json();
      const parsed = parseFeatureFlags(json);
      await AsyncStorage.setItem(
        FEATURE_FLAGS_CACHE_KEY,
        JSON.stringify({ features: parsed })
      ).catch(() => {});
      return parsed;
    } catch {
      // try next URL
    }
  }
  return loadCachedFeatureFlags();
}
