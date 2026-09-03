import React, { useState, useEffect } from "react";
import {
  Cloud,
  CloudCheck,
  CloudUpload,
  CloudDownload,
  Database,
  RefreshCw,
  Clock,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  HardDrive,
  FileCheck
} from "lucide-react";
import { AppState, ToastMessage } from "../types";
import {
  saveToCloudFirestore,
  fetchFromCloudFirestore,
  createCloudBackup,
  listCloudBackups,
  CloudBackupEntry
} from "../lib/firebase";
import { Modal, Button, Card, Field, Input, toast } from "./UI";
import { T, money } from "../utils/helpers";
import firebaseConfig from "../../firebase-applet-config.json";

interface CloudBackupModalProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onClose: () => void;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}

export function CloudBackupModal({ state, setState, onClose, setToasts }: CloudBackupModalProps) {
  const [backups, setBackups] = useState<CloudBackupEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [backupNote, setBackupNote] = useState("");
  const [creating, setCreating] = useState(false);
  const [restoreConfirm, setRestoreConfirm] = useState<CloudBackupEntry | null>(null);

  const loadBackups = async () => {
    setLoading(true);
    try {
      const list = await listCloudBackups();
      setBackups(list);
    } catch {
      toast(setToasts, "Failed to load cloud backup history", "danger");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBackups();
  }, []);

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      const ok = await saveToCloudFirestore(state);
      if (ok) {
        toast(setToasts, "Synced latest state to Google Cloud Firestore", "success");
      } else {
        toast(setToasts, "Cloud sync failed. Check connection.", "danger");
      }
    } catch {
      toast(setToasts, "Cloud sync encountered an error", "danger");
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateSnapshot = async () => {
    setCreating(true);
    try {
      const note = backupNote.trim() || `Backup by Owner on ${new Date().toLocaleDateString()}`;
      const docId = await createCloudBackup(state, note);
      if (docId) {
        toast(setToasts, "Cloud backup snapshot created successfully", "success");
        setBackupNote("");
        await loadBackups();
      } else {
        toast(setToasts, "Failed to create cloud backup snapshot", "danger");
      }
    } catch {
      toast(setToasts, "Error during cloud backup", "danger");
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async (backup: CloudBackupEntry) => {
    if (!backup.data) {
      toast(setToasts, "Invalid backup record", "danger");
      return;
    }
    setState(backup.data);
    await saveToCloudFirestore(backup.data);
    setRestoreConfirm(null);
    toast(setToasts, `Restored backup from ${new Date(backup.timestamp).toLocaleString()}`, "success");
    onClose();
  };

  return (
    <Modal title="Google Cloud Backend & Data Backup" onClose={onClose} wide>
      <div className="space-y-4">
        {/* Cloud Status Banner */}
        <div className="p-3.5 rounded-xl bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white border border-cyan-500/30 shadow-md">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/20 text-cyan-400 border border-cyan-400/30">
                <Cloud size={22} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm tracking-wide text-white">Google Cloud Firestore Backend</span>
                  <span className="inline-flex items-center gap-1 text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    Connected & Live
                  </span>
                </div>
                <div className="text-xs text-slate-300 font-mono mt-0.5">
                  Project: <strong className="text-cyan-200">{firebaseConfig.projectId}</strong>
                </div>
              </div>
            </div>

            <Button
              variant="accent"
              size="sm"
              onClick={handleManualSync}
              disabled={syncing}
              className="shadow-sm"
            >
              <RefreshCw size={13} className={syncing ? "animate-spin" : ""} />
              <span>{syncing ? "Syncing..." : "Sync to Cloud Now"}</span>
            </Button>
          </div>
        </div>

        {/* Create Manual Snapshot Card */}
        <Card className="p-4 bg-slate-50/50">
          <div className="flex items-center gap-2 mb-2 font-bold text-xs uppercase tracking-wide text-slate-800">
            <CloudUpload size={15} className="text-blue-600" />
            <span>Create Timestamped Cloud Backup</span>
          </div>
          <p className="text-xs text-slate-600 mb-3">
            Save a permanent, versioned snapshot of all employees, attendance logs, tasks, leaves, and payroll records to Google Cloud.
          </p>
          <div className="flex gap-2">
            <Input
              placeholder="e.g. Month-end payroll closure, Annual ledger..."
              value={backupNote}
              onChange={(e) => setBackupNote(e.target.value)}
              className="flex-1 text-xs"
            />
            <Button
              variant="primary"
              size="sm"
              onClick={handleCreateSnapshot}
              disabled={creating}
              className="whitespace-nowrap"
            >
              <CloudUpload size={14} className={creating ? "animate-spin" : ""} />
              <span>{creating ? "Backing up..." : "Save Backup"}</span>
            </Button>
          </div>
        </Card>

        {/* Backups List */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wide text-slate-800">
              <Database size={15} className="text-indigo-600" />
              <span>Cloud Snapshot History ({backups.length})</span>
            </div>
            <button
              onClick={loadBackups}
              disabled={loading}
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium"
            >
              <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
              <span>Refresh History</span>
            </button>
          </div>

          <Card className="max-h-64 overflow-y-auto divide-y divide-slate-100">
            {loading && (
              <div className="p-6 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                <RefreshCw size={14} className="animate-spin text-blue-600" />
                <span>Loading Google Cloud Firestore snapshots...</span>
              </div>
            )}

            {!loading && backups.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                No previous cloud backups found. Create your first snapshot above!
              </div>
            )}

            {!loading &&
              backups.map((b) => (
                <div key={b.id} className="p-3 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-slate-900 truncate">{b.note}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1 font-mono">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={11} /> {new Date(b.timestamp).toLocaleString()}
                      </span>
                      <span>•</span>
                      <span>{b.employeeCount} staff</span>
                      <span>•</span>
                      <span>{b.attendanceDateCount} attendance days</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setRestoreConfirm(b)}
                      className="text-xs font-semibold text-blue-700 hover:bg-blue-50 border border-blue-200"
                    >
                      <CloudDownload size={13} />
                      <span>Restore</span>
                    </Button>
                  </div>
                </div>
              ))}
          </Card>
        </div>

        {/* Features & Architecture summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <div className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-start gap-2">
            <ShieldCheck size={16} className="text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] font-bold text-slate-900">Real-Time Backend</div>
              <div className="text-[10px] text-slate-500">Continuous cloud sync across devices and browsers.</div>
            </div>
          </div>
          <div className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-start gap-2">
            <HardDrive size={16} className="text-blue-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] font-bold text-slate-900">Offline-First Resilient</div>
              <div className="text-[10px] text-slate-500">Works locally offline with auto-cloud upload on connect.</div>
            </div>
          </div>
          <div className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-start gap-2">
            <FileCheck size={16} className="text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] font-bold text-slate-900">Versioned Snapshots</div>
              <div className="text-[10px] text-slate-500">Point-in-time recovery for safe ledger recordkeeping.</div>
            </div>
          </div>
        </div>

        {/* Restore Confirmation Dialog */}
        {restoreConfirm && (
          <Modal title="Confirm Cloud Backup Restore" onClose={() => setRestoreConfirm(null)}>
            <div className="space-y-3 text-sm text-slate-700">
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <strong>Warning:</strong> Restoring this backup will replace the active shop ledger with the snapshot recorded on:
                <div className="mt-1 font-bold text-slate-900">
                  {new Date(restoreConfirm.timestamp).toLocaleString()} ({restoreConfirm.note})
                </div>
              </div>
              <div className="flex gap-2 justify-end pt-2">
                <Button variant="ghost" onClick={() => setRestoreConfirm(null)}>Cancel</Button>
                <Button variant="danger" onClick={() => handleRestore(restoreConfirm)}>
                  <CloudDownload size={14} /> Confirm & Restore Ledger
                </Button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </Modal>
  );
}
