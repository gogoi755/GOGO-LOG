import React, { useState, useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { T, STORAGE_KEY, seedState } from "./utils/helpers";
import { AppState, Session, ToastMessage } from "./types";
import { LoginScreen } from "./components/LoginScreen";
import { OwnerApp } from "./components/OwnerView";
import { EmployeeApp } from "./components/EmployeeView";
import { Toasts } from "./components/UI";
import { LogoIcon } from "./components/Logo";
import { WelcomeIntro } from "./components/WelcomeIntro";
import {
  saveToCloudFirestore,
  fetchFromCloudFirestore,
  subscribeToCloudState,
  ACTIVE_ACCOUNT_STORAGE_KEY,
} from "./lib/firebase";

function useStorage(): [
  AppState | null,
  React.Dispatch<React.SetStateAction<AppState | null>>,
  boolean,
  string,
  (newId: string, newState?: AppState) => void
] {
  const [accountId, setAccountId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY) || "gogolog";
    }
    return "gogolog";
  });
  const [state, setState] = useState<AppState | null>(null);
  const [ready, setReady] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCloudJsonRef = useRef<string>("");

  const switchAccount = (newId: string, newState?: AppState) => {
    setAccountId(newId);
    if (typeof window !== "undefined") {
      localStorage.setItem(ACTIVE_ACCOUNT_STORAGE_KEY, newId);
    }
    if (newState) {
      setState(newState);
      lastCloudJsonRef.current = JSON.stringify(newState);
    }
  };

  // 1. Initial Load: Read local cache first for instant UX, then hydrate from Google Cloud
  useEffect(() => {
    let active = true;
    (async () => {
      let initialLocal: AppState | null = null;
      const localKey = `${STORAGE_KEY}_${accountId}`;
      try {
        if (typeof window !== "undefined" && (window as any).storage?.get) {
          const res = await (window as any).storage.get(localKey, false);
          initialLocal = res ? JSON.parse(res.value) : null;
        } else {
          const val = localStorage.getItem(localKey) || localStorage.getItem(STORAGE_KEY);
          initialLocal = val ? JSON.parse(val) : null;
        }
      } catch {
        initialLocal = null;
      }

      const normalizeState = (raw: AppState): AppState => {
        return {
          ...raw,
          broadcasts: raw.broadcasts && raw.broadcasts.length > 0 ? raw.broadcasts : seedState().broadcasts,
        };
      };

      // Check Google Cloud Firestore for this account ID
      try {
        const cloudState = await fetchFromCloudFirestore(accountId);
        if (cloudState && active) {
          const normalized = normalizeState(cloudState);
          setState(normalized);
          lastCloudJsonRef.current = JSON.stringify(normalized);
          setReady(true);
          return;
        }
      } catch (e) {
        console.warn("Cloud initial fetch fallback to local:", e);
      }

      if (active) {
        const fallback = normalizeState(initialLocal || seedState());
        setState(fallback);
        lastCloudJsonRef.current = JSON.stringify(fallback);
        setReady(true);
        // Seed to cloud in background if cloud was empty
        saveToCloudFirestore(fallback, accountId).catch(() => {});
      }
    })();

    return () => {
      active = false;
    };
  }, [accountId]);

  // 2. Real-time background subscription to Google Cloud Firestore updates
  useEffect(() => {
    if (!ready || !accountId) return;
    const unsubscribe = subscribeToCloudState((cloudData) => {
      const cloudJson = JSON.stringify(cloudData);
      if (cloudJson && cloudJson !== lastCloudJsonRef.current) {
        lastCloudJsonRef.current = cloudJson;
        setState(cloudData);
        try {
          const localKey = `${STORAGE_KEY}_${accountId}`;
          localStorage.setItem(localKey, cloudJson);
        } catch {
          /* ignore */
        }
      }
    }, accountId);

    return () => {
      unsubscribe();
    };
  }, [ready, accountId]);

  // 3. Debounced Auto-Save to Local Cache & Google Cloud Firestore
  useEffect(() => {
    if (!ready || !state || !accountId) return;
    const currentJson = JSON.stringify(state);
    if (currentJson === lastCloudJsonRef.current) return;

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      // Save to local storage for offline resilience
      try {
        const localKey = `${STORAGE_KEY}_${accountId}`;
        if (typeof window !== "undefined" && (window as any).storage?.set) {
          await (window as any).storage.set(localKey, currentJson, false);
        } else {
          localStorage.setItem(localKey, currentJson);
        }
      } catch {
        /* best-effort */
      }

      // Sync to Google Cloud Firestore backend under accountId
      try {
        lastCloudJsonRef.current = currentJson;
        await saveToCloudFirestore(state, accountId);
      } catch (err) {
        console.warn("Cloud auto-sync warning:", err);
      }
    }, 400);

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [state, ready, accountId]);

  return [state, setState, ready, accountId, switchAccount];
}

export default function App() {
  const [state, setState, ready, accountId, switchAccount] = useStorage();
  const [session, setSession] = useState<Session | null>(null);
  const [showIntro, setShowIntro] = useState<boolean>(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const handleLogin = (newSession: Session, newAccountId?: string, fetchedState?: AppState) => {
    if (newAccountId) {
      switchAccount(newAccountId, fetchedState);
    } else if (fetchedState) {
      setState(fetchedState);
    }
    setSession(newSession);
  };

  const handleSignOut = () => {
    setSession(null);
  };

  if (!ready || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: T.paper }}>
        <div className="flex flex-col items-center gap-3">
          <div className="p-3 bg-white rounded-2xl shadow-sm animate-bounce">
            <LogoIcon size={48} />
          </div>
          <span className="text-sm font-semibold tracking-wide" style={{ color: T.inkSoft }}>
            Connecting to Google Cloud…
          </span>
        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif" }}>
      {showIntro && (
        <WelcomeIntro
          session={session}
          state={state}
          onComplete={() => setShowIntro(false)}
        />
      )}

      {!session && (
        <LoginScreen
          state={state}
          onLogin={handleLogin}
          onPlayIntro={() => setShowIntro(true)}
          setToasts={setToasts}
        />
      )}

      {session?.role === "owner" && (
        <OwnerApp
          state={state}
          setState={setState as React.Dispatch<React.SetStateAction<AppState>>}
          onSignOut={handleSignOut}
          onReplayIntro={() => setShowIntro(true)}
          setToasts={setToasts}
        />
      )}
      {session?.role === "employee" && session.employeeId && (
        <EmployeeApp
          state={state}
          setState={setState as React.Dispatch<React.SetStateAction<AppState>>}
          empId={session.employeeId}
          onSignOut={handleSignOut}
          onReplayIntro={() => setShowIntro(true)}
          setToasts={setToasts}
        />
      )}
      <Toasts toasts={toasts} />
    </div>
  );
}
