import React, { useState, useEffect } from "react";
import {
  FileSpreadsheet,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  KeyRound,
  Download,
  Copy,
  PlusCircle,
  Unlink,
  Save,
  ArrowRight,
} from "lucide-react";
import { T } from "../utils/helpers";
import { AppState, ToastMessage, Employee } from "../types";
import { Card, Button, Input, Modal, toast } from "./UI";
import {
  signInWithGoogleSheets,
  signOutGoogleSheets,
  initGoogleAuth,
  getCachedGoogleToken,
  createStaffCredentialsSpreadsheet,
  syncAllEmployeesToSheet,
  saveSheetConfig,
  GoogleSheetConfig,
} from "../lib/googleSheets";

interface GoogleSheetsIntegrationModalProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onClose: () => void;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}

export function GoogleSheetsIntegrationModal({
  state,
  setState,
  onClose,
  setToasts,
}: GoogleSheetsIntegrationModalProps) {
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const [isCreatingSheet, setIsCreatingSheet] = useState(false);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const [customSheetId, setCustomSheetId] = useState(state.settings.googleSpreadsheetId || "");
  const [customSheetName, setCustomSheetName] = useState(state.settings.googleSheetName || "Staff Passwords & IDs");
  const [autoSync, setAutoSync] = useState(state.settings.googleAutoSyncNewStaff !== false);

  const currentSheetId = state.settings.googleSpreadsheetId;
  const currentSheetUrl = state.settings.googleSpreadsheetUrl || (currentSheetId ? `https://docs.google.com/spreadsheets/d/${currentSheetId}/edit` : "");

  useEffect(() => {
    const unsub = initGoogleAuth(
      (user, token) => {
        setGoogleUserEmail(user.email || "Google Account Connected");
        setIsConnected(true);
      },
      () => {
        const cached = getCachedGoogleToken();
        if (cached) {
          setIsConnected(true);
        } else {
          setIsConnected(false);
          setGoogleUserEmail(null);
        }
      }
    );
    return () => unsub();
  }, []);

  const handleConnectGoogle = async () => {
    setIsAuthorizing(true);
    try {
      const res = await signInWithGoogleSheets();
      if (res) {
        setIsConnected(true);
        setGoogleUserEmail(res.user.email || "Google Account Connected");
        toast(setToasts, `Connected as ${res.user.email || "Google User"}!`, "success");
      }
    } catch (err: any) {
      toast(setToasts, err.message || "Failed to sign in with Google", "danger");
    } finally {
      setIsAuthorizing(false);
    }
  };

  const handleCreateNewSheet = async () => {
    const token = getCachedGoogleToken();
    if (!token) {
      toast(setToasts, "Please connect with your Google account first", "warn");
      return;
    }

    setIsCreatingSheet(true);
    try {
      const shopName = state.settings.shopName || "GOGO LOG";
      const config = await createStaffCredentialsSpreadsheet(shopName, token);

      setState((s) => ({
        ...s,
        settings: {
          ...s.settings,
          googleSpreadsheetId: config.spreadsheetId,
          googleSpreadsheetUrl: config.spreadsheetUrl,
          googleSheetName: config.sheetName,
          googleAutoSyncNewStaff: true,
        },
      }));

      // Immediately sync current staff
      if (state.employees.length > 0) {
        await syncAllEmployeesToSheet(
          state.employees,
          { shopName: sShopName(state), shopId: state.settings.shopId || "gogolog" },
          token,
          config.spreadsheetId,
          config.sheetName
        );
      }

      toast(
        setToasts,
        `Created "${shopName} Staff Credentials" Google Sheet with ${state.employees.length} employees saved!`,
        "success"
      );
    } catch (err: any) {
      toast(setToasts, err.message || "Failed to create Google Sheet", "danger");
    } finally {
      setIsCreatingSheet(false);
    }
  };

  const sShopName = (s: AppState) => s.settings.shopName || "GOGO LOG";

  const handleManualSaveExistingSheet = () => {
    if (!customSheetId.trim()) {
      toast(setToasts, "Please provide a valid Google Spreadsheet ID", "warn");
      return;
    }

    const cleanId = customSheetId.trim().replace(/^.*\/d\/([a-zA-Z0-9-_]+).*$/, "$1");
    const sheetUrl = `https://docs.google.com/spreadsheets/d/${cleanId}/edit`;

    setState((s) => ({
      ...s,
      settings: {
        ...s.settings,
        googleSpreadsheetId: cleanId,
        googleSpreadsheetUrl: sheetUrl,
        googleSheetName: customSheetName.trim() || "Staff Passwords & IDs",
        googleAutoSyncNewStaff: autoSync,
      },
    }));

    saveSheetConfig({
      spreadsheetId: cleanId,
      spreadsheetUrl: sheetUrl,
      sheetName: customSheetName.trim() || "Staff Passwords & IDs",
    });

    toast(setToasts, "Google Sheet target updated successfully!", "success");
  };

  const handleSyncAllCurrentStaff = async () => {
    const token = getCachedGoogleToken();
    if (!token) {
      toast(setToasts, "Please connect with Google first", "warn");
      return;
    }
    if (!currentSheetId) {
      toast(setToasts, "No Google Sheet selected yet", "warn");
      return;
    }

    setIsSyncingAll(true);
    try {
      const count = await syncAllEmployeesToSheet(
        state.employees,
        { shopName: sShopName(state), shopId: state.settings.shopId || "gogolog" },
        token,
        currentSheetId,
        state.settings.googleSheetName || "Staff Passwords & IDs"
      );
      toast(setToasts, `Exported all ${count} employees with PINs & Passwords to Google Sheets!`, "success");
    } catch (err: any) {
      toast(setToasts, err.message || "Bulk export failed", "danger");
    } finally {
      setIsSyncingAll(false);
    }
  };

  const handleDisconnect = async () => {
    await signOutGoogleSheets();
    setState((s) => ({
      ...s,
      settings: {
        ...s.settings,
        googleSpreadsheetId: undefined,
        googleSpreadsheetUrl: undefined,
        googleSheetName: undefined,
        googleAutoSyncNewStaff: false,
      },
    }));
    saveSheetConfig(null);
    setIsConnected(false);
    setGoogleUserEmail(null);
    setConfirmDisconnect(false);
    toast(setToasts, "Disconnected Google Sheets integration", "success");
  };

  return (
    <Modal title="Google Sheets Staff Credentials Sync" onClose={onClose} wide>
      <div className="space-y-5">
        {/* Intro Banner */}
        <div className="p-4 rounded-xl bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 text-white border border-emerald-500/30 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="p-2.5 rounded-xl bg-emerald-600/30 text-emerald-300 border border-emerald-400/30 shrink-0">
              <FileSpreadsheet size={22} />
            </span>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Direct Google Sheets Passwords & ID Backup</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-300 border border-emerald-400/20">
                  Google Workspace
                </span>
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Connect your personal or shop Google account. Whenever a new staff member or account is registered, their{" "}
                <strong>Employee ID, Name, Login PIN / Password, Mobile, and Department</strong> will be automatically saved as a secure row in your Google Sheet.
              </p>
            </div>
          </div>
        </div>

        {/* Connection Status Card */}
        <Card className="p-4 border-slate-200">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                  isConnected
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    : "bg-slate-100 text-slate-500 border border-slate-300"
                }`}
              >
                {isConnected ? <CheckCircle2 size={20} className="text-emerald-600" /> : <ShieldCheck size={20} />}
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">
                  {isConnected ? "Google Account Connected" : "Not Connected to Google"}
                </div>
                <div className="text-xs text-slate-500">
                  {isConnected
                    ? `Authorized as ${googleUserEmail || "Google User"}`
                    : "Sign in with your Google account to grant write access to Google Sheets"}
                </div>
              </div>
            </div>

            <div>
              {!isConnected ? (
                <button
                  type="button"
                  onClick={handleConnectGoogle}
                  disabled={isAuthorizing}
                  className="gsi-material-button inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 shadow-xs transition-colors"
                >
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-4 h-4">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                    <path fill="none" d="M0 0h48v48H0z"></path>
                  </svg>
                  <span>{isAuthorizing ? "Connecting…" : "Sign in with Google"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDisconnect(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                >
                  <Unlink size={13} />
                  <span>Disconnect</span>
                </button>
              )}
            </div>
          </div>
        </Card>

        {/* Current Active Sheet Info */}
        {currentSheetId && (
          <Card className="p-4 border-emerald-200 bg-emerald-50/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="text-emerald-700" size={18} />
                <span className="font-bold text-sm text-emerald-950">Active Connected Google Spreadsheet</span>
              </div>
              <a
                href={currentSheetUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-colors"
              >
                <span>Open in Google Sheets</span>
                <ExternalLink size={13} />
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-white border border-emerald-200">
                <span className="text-slate-500 block text-[11px]">Spreadsheet ID:</span>
                <span className="font-mono font-semibold text-slate-800 break-all">{currentSheetId}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-emerald-200">
                <span className="text-slate-500 block text-[11px]">Target Tab Name:</span>
                <span className="font-semibold text-slate-800">{state.settings.googleSheetName || "Staff Passwords & IDs"}</span>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/60 text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-emerald-950 font-medium select-none">
                <input
                  type="checkbox"
                  checked={state.settings.googleAutoSyncNewStaff !== false}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setState((s) => ({
                      ...s,
                      settings: { ...s.settings, googleAutoSyncNewStaff: val },
                    }));
                    toast(setToasts, val ? "Auto-sync enabled for new staff" : "Auto-sync paused", "success");
                  }}
                  className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                />
                <span>Automatically append newly registered staff IDs & passwords to this sheet</span>
              </label>

              <button
                type="button"
                onClick={handleSyncAllCurrentStaff}
                disabled={isSyncingAll || !isConnected}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold bg-white text-emerald-900 border border-emerald-300 hover:bg-emerald-100 shadow-2xs transition-colors"
              >
                {isSyncingAll ? <RefreshCw size={13} className="animate-spin" /> : <Download size={13} />}
                <span>Sync All {state.employees.length} Existing Staff Now</span>
              </button>
            </div>
          </Card>
        )}

        {/* Actions: Create or Link Existing Sheet */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">Setup Google Sheet</h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Option 1: 1-Click Create */}
            <Card className="p-4 border-slate-200 hover:border-indigo-300 transition-colors flex flex-col justify-between">
              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-indigo-900 font-bold text-sm">
                  <PlusCircle size={16} className="text-indigo-600" />
                  <span>Create New Google Sheet</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Automatically generates a new formatted spreadsheet with headers for Employee ID, Name, Password/PIN, Mobile, and Designation in your Google Drive.
                </p>
              </div>

              <Button
                variant="primary"
                onClick={handleCreateNewSheet}
                disabled={!isConnected || isCreatingSheet}
                className="w-full justify-center text-xs"
              >
                {isCreatingSheet ? <RefreshCw size={14} className="animate-spin" /> : <FileSpreadsheet size={14} />}
                <span>{isCreatingSheet ? "Creating Sheet…" : "1-Click Create & Connect Sheet"}</span>
              </Button>
            </Card>

            {/* Option 2: Link Existing Sheet */}
            <Card className="p-4 border-slate-200 hover:border-indigo-300 transition-colors space-y-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                  <KeyRound size={16} className="text-slate-600" />
                  <span>Link an Existing Google Sheet</span>
                </div>
                <p className="text-xs text-slate-500">
                  Paste the Google Spreadsheet URL or ID from your Google Drive:
                </p>
              </div>

              <div className="space-y-2">
                <Input
                  value={customSheetId}
                  onChange={(e) => setCustomSheetId(e.target.value)}
                  placeholder="e.g. 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms or URL"
                  className="text-xs"
                />
                <Input
                  value={customSheetName}
                  onChange={(e) => setCustomSheetName(e.target.value)}
                  placeholder="Tab name (e.g. Staff Passwords & IDs)"
                  className="text-xs"
                />
              </div>

              <Button
                variant="outline"
                onClick={handleManualSaveExistingSheet}
                className="w-full justify-center text-xs"
              >
                <Save size={14} />
                <span>Save Existing Sheet Target</span>
              </Button>
            </Card>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-slate-100 flex justify-end">
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>

      {/* Disconnect Confirmation Dialog */}
      {confirmDisconnect && (
        <Modal title="Disconnect Google Sheets?" onClose={() => setConfirmDisconnect(false)}>
          <div className="space-y-4 text-sm">
            <p className="text-slate-700">
              Are you sure you want to disconnect Google Sheets? New staff registration IDs and passwords will no longer automatically append to your spreadsheet.
            </p>
            <div className="flex gap-2 justify-end">
              <Button variant="ghost" onClick={() => setConfirmDisconnect(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleDisconnect}>
                Confirm Disconnect
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </Modal>
  );
}
