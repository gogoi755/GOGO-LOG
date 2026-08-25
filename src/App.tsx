import React, { useState, useEffect, useRef } from "react";
import { Loader2 } from "lucide-react";
import { T, STORAGE_KEY, seedState } from "./utils/helpers";
import { AppState, Session, ToastMessage } from "./types";
import { LoginScreen } from "./components/LoginScreen";
import { OwnerApp } from "./components/OwnerView";
import { EmployeeApp } from "./components/EmployeeView";
import { Toasts } from "./components/UI";

function useStorage(): [AppState | null, React.Dispatch<React.SetStateAction<AppState | null>>, boolean] {
  const [state, setState] = useState<AppState | null>(null);
  const [ready, setReady] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      try {
        if (typeof window !== "undefined" && (window as any).storage?.get) {
          const res = await (window as any).storage.get(STORAGE_KEY, false);
          setState(res ? JSON.parse(res.value) : seedState());
        } else {
          const val = localStorage.getItem(STORAGE_KEY);
          setState(val ? JSON.parse(val) : seedState());
        }
      } catch {
        setState(seedState());
      }
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (!ready || !state) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        if (typeof window !== "undefined" && (window as any).storage?.set) {
          await (window as any).storage.set(STORAGE_KEY, JSON.stringify(state), false);
        } else {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        }
      } catch {
        /* best-effort */
      }
    }, 250);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [state, ready]);

  return [state, setState, ready];
}

export default function App() {
  const [state, setState, ready] = useStorage();
  const [session, setSession] = useState<Session | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  if (!ready || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: T.paper }}>
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={28} className="animate-spin" style={{ color: T.primary }} />
          <span className="text-sm" style={{ color: T.inkSoft }}>Opening the ledger…</span>
        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif" }}>
      {!session && <LoginScreen state={state} onLogin={setSession} setToasts={setToasts} />}
      {session?.role === "owner" && (
        <OwnerApp state={state} setState={setState as React.Dispatch<React.SetStateAction<AppState>>} onSignOut={() => setSession(null)} setToasts={setToasts} />
      )}
      {session?.role === "employee" && session.employeeId && (
        <EmployeeApp state={state} setState={setState as React.Dispatch<React.SetStateAction<AppState>>} empId={session.employeeId} onSignOut={() => setSession(null)} setToasts={setToasts} />
      )}
      <Toasts toasts={toasts} />
    </div>
  );
}
