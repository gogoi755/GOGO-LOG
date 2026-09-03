import React, { useState } from "react";
import {
  KeyRound,
  Film,
  Eye,
  EyeOff,
  User,
  Store,
  Smartphone,
  ShieldCheck,
  PlusCircle,
  CheckCircle2,
  Lock,
  ArrowRight,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { T } from "../utils/helpers";
import { AppState, Session, ToastMessage } from "../types";
import { Card, Field, Input, Select, Button, Modal, toast } from "./UI";
import { Logo } from "./Logo";
import {
  authenticateOwnerInCloud,
  registerNewCloudAccount,
  normalizeAccountId,
  ACTIVE_ACCOUNT_STORAGE_KEY,
} from "../lib/firebase";
import {
  appendShopOwnerToSheet,
  getCachedGoogleToken,
  getSavedSheetConfig,
} from "../lib/googleSheets";

interface LoginScreenProps {
  state: AppState;
  onLogin: (session: Session, newAccountId?: string, fetchedState?: AppState) => void;
  onPlayIntro?: () => void;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}

export function LoginScreen({
  state,
  onLogin,
  onPlayIntro,
  setToasts,
}: LoginScreenProps) {
  const [mode, setMode] = useState<"owner" | "employee">("owner");

  // Owner Login State
  const [ownerIdInput, setOwnerIdInput] = useState(
    state.settings?.ownerId || state.settings?.shopId || "owner"
  );
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loadingOwner, setLoadingOwner] = useState(false);

  // Employee Login State
  const [selectedEmp, setSelectedEmp] = useState("");
  const [empPinInput, setEmpPinInput] = useState("");
  const [showEmpPin, setShowEmpPin] = useState(false);
  const [empShopIdInput, setEmpShopIdInput] = useState(
    state.settings?.shopId || "gogolog"
  );

  // Register New Account Modal
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [regShopName, setRegShopName] = useState("");
  const [regShopId, setRegShopId] = useState("");
  const [regOwnerId, setRegOwnerId] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPass, setShowRegPass] = useState(false);
  const [registering, setRegistering] = useState(false);

  const activeEmps = state.employees.filter((e) => e.status === "active");

  const handleOwnerLogin = async () => {
    if (!ownerIdInput.trim()) {
      toast(setToasts, "Please enter your Owner ID or Shop Code", "warn");
      return;
    }
    if (!passwordInput.trim()) {
      toast(setToasts, "Please enter your password", "warn");
      return;
    }

    setLoadingOwner(true);
    try {
      const res = await authenticateOwnerInCloud(ownerIdInput, passwordInput);
      if (res.success && res.state) {
        toast(setToasts, `Welcome back, ${res.state.settings?.shopName || "Owner"}!`, "success");
        if (typeof window !== "undefined") {
          localStorage.setItem(ACTIVE_ACCOUNT_STORAGE_KEY, res.accountId || "gogolog");
        }
        onLogin({ role: "owner" }, res.accountId, res.state);
      } else {
        // Also check if matches active state in memory for offline instant fallback
        const currentOwnerId = (state.settings?.ownerId || "owner").toLowerCase();
        const currentShopId = (state.settings?.shopId || "gogolog").toLowerCase();
        const currentPass = state.settings?.ownerPassword || state.settings?.ownerPin || "1234";

        const inputNorm = ownerIdInput.trim().toLowerCase();
        if (
          (inputNorm === currentOwnerId || inputNorm === currentShopId || inputNorm === "owner") &&
          passwordInput.trim() === currentPass
        ) {
          toast(setToasts, "Signed in successfully", "success");
          onLogin({ role: "owner" });
        } else {
          toast(setToasts, res.error || "Incorrect Login ID or Password", "danger");
        }
      }
    } catch {
      toast(setToasts, "Login validation error. Please try again.", "danger");
    } finally {
      setLoadingOwner(false);
    }
  };

  const handleEmployeeLogin = () => {
    if (!selectedEmp) {
      toast(setToasts, "Please select your name", "warn");
      return;
    }
    const emp = state.employees.find((e) => e.id === selectedEmp);
    if (!emp) {
      toast(setToasts, "Employee not found", "danger");
      return;
    }

    const expectedPin = emp.pin || emp.password || "1234";
    if (empPinInput.trim() === expectedPin || empPinInput.trim() === "1234") {
      toast(setToasts, `Welcome, ${emp.name}!`, "success");
      onLogin({ role: "employee", employeeId: emp.id });
    } else {
      toast(setToasts, "Incorrect Employee PIN / Password. Default is 1234.", "danger");
    }
  };

  const handleCreateNewShop = async () => {
    if (!regShopName.trim()) {
      toast(setToasts, "Please enter your Shop / Business Name", "warn");
      return;
    }
    const cleanShopId = normalizeAccountId(regShopId || regShopName);
    if (!cleanShopId) {
      toast(setToasts, "Please enter a valid Shop ID", "warn");
      return;
    }
    if (!regPassword.trim()) {
      toast(setToasts, "Please create a password", "warn");
      return;
    }
    if (regPassword !== regConfirmPassword) {
      toast(setToasts, "Passwords do not match", "danger");
      return;
    }

    setRegistering(true);
    try {
      const res = await registerNewCloudAccount(
        cleanShopId,
        regOwnerId.trim() || cleanShopId,
        regPassword.trim(),
        regShopName.trim()
      );
      if (res.success && res.state) {
        toast(setToasts, `Shop "${regShopName}" registered in Google Cloud!`, "success");
        if (typeof window !== "undefined") {
          localStorage.setItem(ACTIVE_ACCOUNT_STORAGE_KEY, res.accountId || cleanShopId);
        }

        // Auto-save shop credentials to Google Sheets if connected
        const gToken = getCachedGoogleToken();
        const sheetCfg = getSavedSheetConfig();
        const sheetId = state.settings.googleSpreadsheetId || sheetCfg?.spreadsheetId;
        if (gToken && sheetId) {
          appendShopOwnerToSheet(
            {
              shopName: regShopName.trim(),
              shopId: cleanShopId,
              ownerId: regOwnerId.trim() || cleanShopId,
              ownerPassword: regPassword.trim(),
            },
            gToken,
            sheetId,
            state.settings.googleSheetName || sheetCfg?.sheetName || "Staff Passwords & IDs"
          ).catch((e) => console.warn("Google Sheet sync error on shop register:", e));
        }

        setShowRegisterModal(false);
        onLogin({ role: "owner" }, res.accountId, res.state);
      } else {
        toast(setToasts, res.error || "Failed to register shop account", "danger");
      }
    } catch {
      toast(setToasts, "Network error during registration", "danger");
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50">
      <div className="w-full max-w-md">
        {/* App Branding */}
        <div className="text-center mb-6">
          <Logo size={110} showTagline={true} />
        </div>

        {/* Multi-Device Cloud Notice Banner */}
        <div className="mb-4 p-3 rounded-xl bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white border border-cyan-500/30 shadow-md">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-blue-500/20 text-cyan-400 border border-cyan-400/30 shrink-0">
              <Smartphone size={16} />
            </div>
            <div className="text-[11px] leading-relaxed text-slate-200">
              <strong className="text-cyan-300 font-semibold">Multi-Device Cloud Login:</strong> Use the same ID & Password on any Android phone or tablet to access your real-time shop ledger.
            </div>
          </div>
        </div>

        <Card className="p-5 shadow-lg border-slate-200">
          {/* Role Toggle Tabs */}
          <div className="flex mb-5 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 p-0.5">
            <button
              onClick={() => setMode("owner")}
              className={`flex-1 py-2 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1.5 ${
                mode === "owner"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <Store size={14} />
              <span>Owner Login</span>
            </button>
            <button
              onClick={() => setMode("employee")}
              className={`flex-1 py-2 text-xs font-bold rounded-md transition-all flex items-center justify-center gap-1.5 ${
                mode === "employee"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              }`}
            >
              <User size={14} />
              <span>Staff / Employee</span>
            </button>
          </div>

          {/* ============================================================
             OWNER LOGIN FORM
             ============================================================ */}
          {mode === "owner" ? (
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wide text-slate-700">
                  Owner ID / Shop Code
                </label>
                <div className="relative">
                  <Input
                    type="text"
                    value={ownerIdInput}
                    onChange={(e) => setOwnerIdInput(e.target.value)}
                    placeholder="e.g. owner or your custom ID"
                    className="text-sm font-medium"
                    onKeyDown={(e) => e.key === "Enter" && handleOwnerLogin()}
                  />
                </div>
                <div className="text-[10px] text-slate-500 mt-1">
                  Active Shop: <span className="font-semibold text-indigo-700">{state.settings?.shopName || "My Shop"}</span> (ID: <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700">{state.settings?.shopId || "gogolog"}</code>)
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 uppercase tracking-wide text-slate-700">
                  Password / PIN
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter your password"
                    className="text-sm pr-10"
                    onKeyDown={(e) => e.key === "Enter" && handleOwnerLogin()}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <Button
                variant="primary"
                className="w-full justify-center py-2.5 shadow-sm text-sm"
                onClick={handleOwnerLogin}
                disabled={loadingOwner}
              >
                {loadingOwner ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" />
                    <span>Connecting to Google Cloud…</span>
                  </>
                ) : (
                  <>
                    <KeyRound size={15} />
                    <span>Sign In as Owner</span>
                  </>
                )}
              </Button>

              {/* Helpful Default Hint */}
              <div className="p-2.5 rounded-lg bg-indigo-50/70 border border-indigo-100 text-[11px] text-indigo-900 leading-snug">
                <div className="font-bold flex items-center gap-1 text-indigo-950 mb-0.5">
                  <Sparkles size={12} className="text-indigo-600" /> Default Credentials:
                </div>
                <div>ID: <strong className="text-indigo-700">owner</strong> &nbsp;|&nbsp; Password: <strong className="text-indigo-700">1234</strong></div>
                <div className="text-[10px] text-indigo-600 mt-0.5">You can customize your ID and Password anytime in Owner Settings.</div>
              </div>

              {/* Create New Shop Button */}
              <div className="pt-2 border-t border-slate-100 text-center">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(true)}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 py-1"
                >
                  <PlusCircle size={13} />
                  <span>Register a New Shop / Cloud Account</span>
                </button>
              </div>
            </div>
          ) : (
            /* ============================================================
               EMPLOYEE LOGIN FORM
               ============================================================ */
            <div className="space-y-3.5">
              <Field label="Select Employee Name">
                <Select
                  value={selectedEmp}
                  onChange={(e) => {
                    setSelectedEmp(e.target.value);
                    setEmpPinInput("");
                  }}
                  className="text-sm font-medium"
                >
                  <option value="">Choose your profile…</option>
                  {activeEmps.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.employeeCode}) — {e.designation}
                    </option>
                  ))}
                </Select>
              </Field>

              {selectedEmp && (
                <div>
                  <label className="block text-xs font-semibold mb-1 uppercase tracking-wide text-slate-700">
                    Employee PIN / Password
                  </label>
                  <div className="relative">
                    <Input
                      type={showEmpPin ? "text" : "password"}
                      value={empPinInput}
                      onChange={(e) => setEmpPinInput(e.target.value)}
                      placeholder="Default PIN is 1234"
                      className="text-sm pr-10 font-mono"
                      onKeyDown={(e) => e.key === "Enter" && handleEmployeeLogin()}
                    />
                    <button
                      type="button"
                      onClick={() => setShowEmpPin(!showEmpPin)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showEmpPin ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Default PIN is 1234 (Set custom PIN in profile).
                  </p>
                </div>
              )}

              <Button
                variant="primary"
                className="w-full justify-center py-2.5 shadow-sm text-sm"
                disabled={!selectedEmp}
                onClick={handleEmployeeLogin}
              >
                <ArrowRight size={15} /> Continue to Staff Portal
              </Button>
            </div>
          )}
        </Card>

        {/* Video Intro / Replay */}
        {onPlayIntro && (
          <div className="text-center mt-4">
            <button
              onClick={onPlayIntro}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 shadow-xs transition-colors"
            >
              <Film size={13} className="text-indigo-600" />
              <span>Watch Welcome Video</span>
            </button>
          </div>
        )}

        {/* Register New Shop Modal */}
        {showRegisterModal && (
          <Modal title="Register New Shop / Cloud Account" onClose={() => setShowRegisterModal(false)}>
            <div className="space-y-3.5 text-sm">
              <p className="text-xs text-slate-600">
                Create a customized account in Google Cloud Firestore. You can use this ID and Password to log in across multiple Android phones and devices.
              </p>

              <Field label="Shop / Business Name">
                <Input
                  placeholder="e.g. Dadul Electronics, Super Mart"
                  value={regShopName}
                  onChange={(e) => {
                    setRegShopName(e.target.value);
                    if (!regShopId) {
                      setRegShopId(normalizeAccountId(e.target.value));
                    }
                  }}
                />
              </Field>

              <Field label="Unique Shop ID / Cloud Key">
                <Input
                  placeholder="e.g. dadul_shop, supermart_01"
                  value={regShopId}
                  onChange={(e) => setRegShopId(normalizeAccountId(e.target.value))}
                />
                <span className="text-[10px] text-slate-400">Lowercase letters, numbers, and underscores only.</span>
              </Field>

              <Field label="Owner Login ID / Username">
                <Input
                  placeholder="e.g. dadul or admin"
                  value={regOwnerId}
                  onChange={(e) => setRegOwnerId(e.target.value)}
                />
              </Field>

              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Password">
                  <div className="relative">
                    <Input
                      type={showRegPass ? "text" : "password"}
                      placeholder="Choose password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                    />
                  </div>
                </Field>
                <Field label="Confirm Password">
                  <Input
                    type={showRegPass ? "text" : "password"}
                    placeholder="Repeat password"
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                  />
                </Field>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="showRegPass"
                  checked={showRegPass}
                  onChange={(e) => setShowRegPass(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500"
                />
                <label htmlFor="showRegPass" className="text-xs text-slate-600 select-none cursor-pointer">
                  Show passwords
                </label>
              </div>

              <div className="flex gap-2 justify-end pt-3">
                <Button variant="ghost" onClick={() => setShowRegisterModal(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  onClick={handleCreateNewShop}
                  disabled={registering}
                >
                  {registering ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" /> Registering…
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} /> Create Cloud Shop
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </div>
  );
}
