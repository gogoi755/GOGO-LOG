import { initializeApp, getApps, getApp } from "firebase/app";
import {
  initializeFirestore,
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  Firestore,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import { AppState, Employee } from "../types";
import { seedState, STORAGE_KEY } from "../utils/helpers";

let dbInstance: Firestore | null = null;
let isInitialized = false;

export function getDb(): Firestore | null {
  if (dbInstance) return dbInstance;
  try {
    const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    const customDbId = (firebaseConfig as any).firestoreDatabaseId;
    try {
      if (customDbId) {
        dbInstance = initializeFirestore(
          app,
          { experimentalForceLongPolling: true },
          customDbId
        );
      } else {
        dbInstance = initializeFirestore(app, {
          experimentalForceLongPolling: true,
        });
      }
    } catch {
      // If Firestore was already started or custom settings cannot be reapplied
      dbInstance = customDbId ? getFirestore(app, customDbId) : getFirestore(app);
    }
    isInitialized = true;
    return dbInstance;
  } catch (err) {
    console.warn("Firestore not available or offline, running in local-only mode:", err);
    return null;
  }
}

export const CLOUD_MAIN_DOC_ID = "shop_state";
export const ACTIVE_ACCOUNT_STORAGE_KEY = "gogolog_active_account_id";

export function normalizeAccountId(id?: string): string {
  if (!id) return "gogolog";
  const cleaned = id.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 50);
  return cleaned || "gogolog";
}

export interface CloudBackupEntry {
  id: string;
  timestamp: number;
  note: string;
  employeeCount: number;
  attendanceDateCount: number;
  accountId: string;
  data: AppState;
}

/**
 * Save application state to Google Cloud Firestore under a specific account
 */
export async function saveToCloudFirestore(state: AppState, accountId?: string): Promise<boolean> {
  const db = getDb();
  if (!db) return false;
  try {
    const targetAccountId = normalizeAccountId(accountId || state.settings?.shopId || state.settings?.ownerId || "gogolog");
    const docRef = doc(db, "app_data", targetAccountId);
    
    // Ensure state settings contain this account info
    const enrichedState: AppState = {
      ...state,
      settings: {
        ...state.settings,
        shopId: targetAccountId,
        ownerId: state.settings?.ownerId || targetAccountId,
        ownerPassword: state.settings?.ownerPassword || state.settings?.ownerPin || "1234",
      }
    };

    const savePromise = setDoc(
      docRef,
      {
        stateJson: JSON.stringify(enrichedState),
        updatedAt: Date.now(),
        shopId: targetAccountId,
        shopName: state.settings?.shopName || "GOGO LOG",
        ownerId: (state.settings?.ownerId || "owner").trim().toLowerCase(),
        ownerPassword: state.settings?.ownerPassword || state.settings?.ownerPin || "1234",
        employeeCount: state.employees.length,
      },
      { merge: true }
    );

    const timeoutPromise = new Promise<void>((_, reject) =>
      setTimeout(() => reject(new Error("Save timed out (client is offline)")), 3500)
    );

    await Promise.race([savePromise, timeoutPromise]);

    // Also mirror to legacy fallback doc if it is the default account
    if (targetAccountId === "gogolog" || targetAccountId === "shop_state") {
      try {
        const legacyRef = doc(db, "app_data", CLOUD_MAIN_DOC_ID);
        await setDoc(
          legacyRef,
          {
            stateJson: JSON.stringify(enrichedState),
            updatedAt: Date.now(),
            shopName: state.settings?.shopName || "GOGO LOG",
          },
          { merge: true }
        );
      } catch {
        /* best-effort legacy mirror */
      }
    }

    return true;
  } catch (err: any) {
    const isExpectedOffline =
      err?.code === "unavailable" ||
      err?.code === "permission-denied" ||
      err?.message?.includes("client is offline") ||
      err?.message?.includes("PERMISSION_DENIED") ||
      err?.message?.includes("timed out");

    if (isExpectedOffline) {
      console.warn("Cloud Firestore offline or unavailable. Changes safely stored in local cache.");
    } else {
      console.warn("Notice saving state to Cloud Firestore:", err?.message || err);
    }
    return false;
  }
}

/**
 * Fetch application state from Google Cloud Firestore for a given account
 */
export async function fetchFromCloudFirestore(accountId?: string): Promise<AppState | null> {
  const db = getDb();
  if (!db) return null;
  try {
    const targetAccountId = normalizeAccountId(accountId || "gogolog");
    const docRef = doc(db, "app_data", targetAccountId);

    const fetchPromise = getDoc(docRef);
    const timeoutPromise = new Promise<null>((_, reject) =>
      setTimeout(() => reject(new Error("Firestore fetch timed out (client is offline)")), 3000)
    );

    const snap = (await Promise.race([fetchPromise, timeoutPromise])) as any;
    
    if (snap && snap.exists && snap.exists()) {
      const data = snap.data();
      if (data?.stateJson) {
        return JSON.parse(data.stateJson) as AppState;
      }
    }

    // Fallback check on legacy shop_state if default account
    if (targetAccountId === "gogolog" || targetAccountId === "owner") {
      try {
        const legacyRef = doc(db, "app_data", CLOUD_MAIN_DOC_ID);
        const legacyPromise = getDoc(legacyRef);
        const legacyTimeout = new Promise<null>((_, reject) =>
          setTimeout(() => reject(new Error("Legacy fetch timed out")), 2000)
        );
        const legacySnap = (await Promise.race([legacyPromise, legacyTimeout])) as any;
        if (legacySnap && legacySnap.exists && legacySnap.exists()) {
          const data = legacySnap.data();
          if (data?.stateJson) {
            return JSON.parse(data.stateJson) as AppState;
          }
        }
      } catch {
        /* best-effort fallback */
      }
    }

    return null;
  } catch (err: any) {
    const isExpectedOffline =
      err?.code === "unavailable" ||
      err?.code === "permission-denied" ||
      err?.message?.includes("client is offline") ||
      err?.message?.includes("PERMISSION_DENIED") ||
      err?.message?.includes("timed out");

    if (isExpectedOffline) {
      console.warn("Google Cloud Firestore is offline or unreachable. Loading app state from local storage.");
    } else {
      console.warn("Notice reading from Cloud Firestore:", err?.message || err);
    }
    return null;
  }
}

/**
 * Authenticate Owner Login across devices using custom Owner ID / Shop Code & Password
 */
export async function authenticateOwnerInCloud(
  ownerIdOrShopCode: string,
  passwordInput: string
): Promise<{ success: boolean; accountId?: string; state?: AppState; error?: string }> {
  const db = getDb();
  const inputTrimmed = ownerIdOrShopCode.trim();
  const inputNormalized = normalizeAccountId(inputTrimmed);
  const passTrimmed = passwordInput.trim();

  if (!inputTrimmed) {
    return { success: false, error: "Please enter your Owner ID or Shop Code" };
  }
  if (!passTrimmed) {
    return { success: false, error: "Please enter your password" };
  }

  // 1. First check direct doc lookup by normalized ID
  try {
    if (db) {
      const docRef = doc(db, "app_data", inputNormalized);
      const fetchPromise = getDoc(docRef);
      const timeoutPromise = new Promise<null>((_, reject) =>
        setTimeout(() => reject(new Error("Lookup timed out")), 2500)
      );
      const snap = (await Promise.race([fetchPromise, timeoutPromise])) as any;
      if (snap && snap.exists && snap.exists()) {
        const data = snap.data();
        const state: AppState = JSON.parse(data.stateJson || "{}");
        const storedPass = data.ownerPassword || state.settings?.ownerPassword || state.settings?.ownerPin || "1234";

        if (storedPass === passTrimmed) {
          return { success: true, accountId: inputNormalized, state };
        } else {
          return { success: false, error: "Incorrect password for this Owner ID" };
        }
      }

      // 2. Query collection where ownerId == input (in case doc ID is different from ownerId)
      try {
        const q = query(collection(db, "app_data"), where("ownerId", "==", inputTrimmed.toLowerCase()), limit(1));
        const querySnap = (await Promise.race([
          getDocs(q),
          new Promise<null>((_, reject) => setTimeout(() => reject(new Error("Query timed out")), 2000)),
        ])) as any;
        if (querySnap && !querySnap.empty) {
          const matchedDoc = querySnap.docs[0];
          const data = matchedDoc.data();
          const state: AppState = JSON.parse(data.stateJson || "{}");
          const storedPass = data.ownerPassword || state.settings?.ownerPassword || state.settings?.ownerPin || "1234";

          if (storedPass === passTrimmed) {
            return { success: true, accountId: matchedDoc.id, state };
          } else {
            return { success: false, error: "Incorrect password for this Owner ID" };
          }
        }
      } catch {
        /* query fallback */
      }

      // 3. Fallback for default demo / initial account
      if (inputNormalized === "owner" || inputNormalized === "gogolog" || inputNormalized === "admin") {
        try {
          const legacySnap = (await Promise.race([
            getDoc(doc(db, "app_data", CLOUD_MAIN_DOC_ID)),
            new Promise<null>((_, reject) => setTimeout(() => reject(new Error("Timeout")), 1500)),
          ])) as any;
          if (legacySnap && legacySnap.exists && legacySnap.exists()) {
            const data = legacySnap.data();
            const state: AppState = JSON.parse(data.stateJson || "{}");
            const storedPass = state.settings?.ownerPassword || state.settings?.ownerPin || "1234";
            if (storedPass === passTrimmed) {
              return { success: true, accountId: "gogolog", state };
            }
          }
        } catch {}
      }
    }
  } catch (err) {
    console.warn("Cloud authentication lookup notice (local mode active):", err);
  }

  // 4. Local storage verification for offline & quick access
  if (typeof window !== "undefined") {
    // Check local storage for this specific account
    const localKey = `${STORAGE_KEY}_${inputNormalized}`;
    const localVal = localStorage.getItem(localKey);
    if (localVal) {
      try {
        const cachedState: AppState = JSON.parse(localVal);
        const storedPass = cachedState.settings?.ownerPassword || cachedState.settings?.ownerPin || "1234";
        if (storedPass === passTrimmed) {
          return { success: true, accountId: inputNormalized, state: cachedState };
        }
      } catch {}
    }

    // Also check default storage key if default account
    if (inputNormalized === "owner" || inputNormalized === "gogolog" || inputNormalized === "admin") {
      const defaultVal = localStorage.getItem(STORAGE_KEY);
      if (defaultVal) {
        try {
          const s: AppState = JSON.parse(defaultVal);
          const p = s.settings?.ownerPassword || s.settings?.ownerPin || "1234";
          if (p === passTrimmed) {
            return { success: true, accountId: "gogolog", state: s };
          }
        } catch {}
      }
    }
  }

  // 5. Default bootstrap credentials
  if ((inputNormalized === "owner" || inputNormalized === "gogolog" || inputNormalized === "admin") && passTrimmed === "1234") {
    const defaultState = seedState("gogolog", "owner", "1234", "My Shop");
    return { success: true, accountId: "gogolog", state: defaultState };
  }

  return {
    success: false,
    error: `Account '${inputTrimmed}' not found or password incorrect. You can also click 'Register New Shop' to create one.`,
  };
}

/**
 * Register a brand new Shop / Owner Account directly in Google Cloud Firestore
 */
export async function registerNewCloudAccount(
  shopId: string,
  ownerId: string,
  password: string,
  shopName: string
): Promise<{ success: boolean; accountId?: string; state?: AppState; error?: string }> {
  const db = getDb();
  const normalizedId = normalizeAccountId(shopId || ownerId);
  const normalizedOwner = ownerId.trim().toLowerCase() || normalizedId;
  const pass = password.trim();
  const name = shopName.trim() || "My Shop";

  if (!normalizedId) return { success: false, error: "Please enter a valid Shop / Account ID" };
  if (!pass) return { success: false, error: "Please choose a password" };

  try {
    if (db) {
      // Check if already taken with timeout
      try {
        const docRef = doc(db, "app_data", normalizedId);
        const existingPromise = getDoc(docRef);
        const timeout = new Promise<null>((_, reject) => setTimeout(() => reject(new Error("Timeout")), 2000));
        const existing = (await Promise.race([existingPromise, timeout])) as any;
        if (existing && existing.exists && existing.exists()) {
          return { success: false, error: `Shop ID '${normalizedId}' is already registered. Please sign in or use another ID.` };
        }
      } catch {
        /* proceed if offline */
      }

      const newState = seedState(normalizedId, normalizedOwner, pass, name);
      // Best-effort async save to cloud
      saveToCloudFirestore(newState, normalizedId).catch(() => {});

      // Persist to local storage immediately
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(`${STORAGE_KEY}_${normalizedId}`, JSON.stringify(newState));
        } catch {}
      }
      return { success: true, accountId: normalizedId, state: newState };
    }
  } catch (err: any) {
    console.warn("Cloud registration notice (operating locally):", err?.message || err);
  }

  const localState = seedState(normalizedId, normalizedOwner, pass, name);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(`${STORAGE_KEY}_${normalizedId}`, JSON.stringify(localState));
    } catch {}
  }
  return { success: true, accountId: normalizedId, state: localState };
}

/**
 * Create a timestamped snapshot backup in Google Cloud Firestore
 */
export async function createCloudBackup(state: AppState, note = "Manual Backup", accountId?: string): Promise<string | null> {
  const db = getDb();
  if (!db) return null;
  try {
    const targetAccountId = normalizeAccountId(accountId || state.settings?.shopId || "gogolog");
    const backupsRef = collection(db, "backups");
    const addPromise = addDoc(backupsRef, {
      timestamp: Date.now(),
      note,
      accountId: targetAccountId,
      shopName: state.settings?.shopName || "GOGO LOG",
      employeeCount: state.employees.length,
      attendanceDateCount: Object.keys(state.attendance || {}).length,
      stateJson: JSON.stringify(state),
    });
    const timeoutPromise = new Promise<null>((_, reject) =>
      setTimeout(() => reject(new Error("Backup timed out")), 3000)
    );
    const docRef = (await Promise.race([addPromise, timeoutPromise])) as any;
    return docRef?.id || null;
  } catch (err: any) {
    console.warn("Cloud backup notice (offline/local mode):", err?.message || err);
    return null;
  }
}

/**
 * List historical cloud backups for the active account
 */
export async function listCloudBackups(accountId?: string): Promise<CloudBackupEntry[]> {
  const db = getDb();
  if (!db) return [];
  try {
    const targetAccountId = normalizeAccountId(accountId || "gogolog");
    const backupsRef = collection(db, "backups");
    const q = query(backupsRef, orderBy("timestamp", "desc"), limit(25));
    const fetchPromise = getDocs(q);
    const timeoutPromise = new Promise<null>((_, reject) =>
      setTimeout(() => reject(new Error("List backups timed out")), 3000)
    );
    const snapshot = (await Promise.race([fetchPromise, timeoutPromise])) as any;
    if (!snapshot) return [];

    const results: CloudBackupEntry[] = [];
    snapshot.forEach((docSnap: any) => {
      const d = docSnap.data();
      // Filter by accountId if present, or include legacy if matching
      if (!d.accountId || d.accountId === targetAccountId || targetAccountId === "gogolog") {
        try {
          results.push({
            id: docSnap.id,
            timestamp: d.timestamp || 0,
            note: d.note || "Snapshot",
            accountId: d.accountId || "gogolog",
            employeeCount: d.employeeCount || 0,
            attendanceDateCount: d.attendanceDateCount || 0,
            data: JSON.parse(d.stateJson || "{}"),
          });
        } catch {
          /* skip corrupted */
        }
      }
    });
    return results;
  } catch (err: any) {
    console.warn("Notice listing cloud backups (operating offline):", err?.message || err);
    return [];
  }
}

/**
 * Subscribe to real-time changes in Google Cloud Firestore for a specific account
 */
export function subscribeToCloudState(
  param1: string | ((state: AppState) => void),
  param2?: ((state: AppState) => void) | string,
  onError?: (err: any) => void
): () => void {
  let accountId = "gogolog";
  let onUpdate: (state: AppState) => void = () => {};

  if (typeof param1 === "function") {
    onUpdate = param1;
    if (typeof param2 === "string") accountId = param2;
  } else if (typeof param1 === "string") {
    accountId = param1;
    if (typeof param2 === "function") onUpdate = param2;
  }

  const db = getDb();
  if (!db) return () => {};
  try {
    const targetAccountId = normalizeAccountId(accountId || "gogolog");
    const docRef = doc(db, "app_data", targetAccountId);
    
    return onSnapshot(
      docRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          if (data?.stateJson) {
            try {
              const parsed = JSON.parse(data.stateJson) as AppState;
              onUpdate(parsed);
            } catch (e) {
              console.warn("Notice parsing cloud state JSON:", e);
            }
          }
        }
      },
      (err) => {
        console.warn("Firestore subscription notice (running offline/local mode):", err?.message || err);
        if (onError) onError(err);
      }
    );
  } catch (err) {
    console.warn("Error establishing Firestore listener:", err);
    return () => {};
  }
}

export { isInitialized };
