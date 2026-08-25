import React, { useState } from "react";
import { Building2, KeyRound } from "lucide-react";
import { T, displaySerif } from "../utils/helpers";
import { AppState, Session, ToastMessage } from "../types";
import { Card, Field, Input, Select, Button, toast } from "./UI";

export function LoginScreen({
  state,
  onLogin,
  setToasts,
}: {
  state: AppState;
  onLogin: (session: Session) => void;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const [mode, setMode] = useState<"owner" | "employee">("owner");
  const [pin, setPin] = useState("");
  const [selectedEmp, setSelectedEmp] = useState("");
  const activeEmps = state.employees.filter((e) => e.status === "active");

  const tryOwnerLogin = () => {
    if (pin === state.settings.ownerPin) onLogin({ role: "owner" });
    else toast(setToasts, "Incorrect PIN", "danger");
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: T.paper }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-3 shadow-md"
            style={{ background: "linear-gradient(135deg, #4F46E5 0%, #7C3AED 50%, #EC4899 100%)" }}
          >
            <Building2 size={30} color="#fff" />
          </div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: displaySerif, color: T.primary }}>
            GOGO LOG
          </h1>
          <p className="text-sm mt-1" style={{ color: T.inkSoft }}>
            The shop's attendance ledger
          </p>
        </div>

        <Card className="p-5">
          <div className="flex mb-5 rounded-md overflow-hidden" style={{ border: `1px solid ${T.line}` }}>
            {(["owner", "employee"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className="flex-1 py-2 text-sm font-semibold capitalize"
                style={{
                  backgroundColor: mode === m ? T.primary : "transparent",
                  color: mode === m ? "#fff" : T.inkSoft,
                }}
              >
                {m}
              </button>
            ))}
          </div>

          {mode === "owner" ? (
            <>
              <Field label="Owner PIN">
                <Input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Default: 1234"
                  onKeyDown={(e) => e.key === "Enter" && tryOwnerLogin()}
                />
              </Field>
              <Button variant="primary" className="w-full justify-center" onClick={tryOwnerLogin}>
                <KeyRound size={16} /> Sign In as Owner
              </Button>
              <p className="text-xs mt-3 text-center" style={{ color: T.inkSoft }}>
                First time here? The default PIN is 1234 — change it in Settings.
              </p>
            </>
          ) : (
            <>
              <Field label="Select your name">
                <Select value={selectedEmp} onChange={(e) => setSelectedEmp(e.target.value)}>
                  <option value="">Choose employee…</option>
                  {activeEmps.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.employeeCode})
                    </option>
                  ))}
                </Select>
              </Field>
              <Button
                variant="primary"
                className="w-full justify-center"
                disabled={!selectedEmp}
                onClick={() => onLogin({ role: "employee", employeeId: selectedEmp })}
              >
                Continue
              </Button>
              <p className="text-xs mt-3 text-center" style={{ color: T.inkSoft }}>
                Demo login — a production build would use SMS OTP.
              </p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
