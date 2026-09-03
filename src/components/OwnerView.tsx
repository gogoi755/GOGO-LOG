import React, { useState, useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, PieChart, Pie, Cell,
} from "recharts";
import {
  Users, Calendar, Wallet, FileText, Plus, Check, Clock, ChevronRight,
  ChevronLeft, Search, Download, Edit2, Trash2, Umbrella, Bell, Settings,
  Printer, AlertCircle, TrendingUp, CheckCircle2, XCircle,
  BarChart3, RefreshCw, Save, Home, ListTodo, Film, Cloud, CloudUpload, Database,
  Eye, EyeOff, Copy, Smartphone, ShieldCheck, KeyRound, Lock, Megaphone, FileSpreadsheet
} from "lucide-react";
import {
  T, displaySerif, todayStr, addDays, getDayStatus, hoursForRecord,
  money, uid, fmtTime, fmtDateHuman, fmtMonthHuman, monthRange, calcPayslip,
  parseDate, downloadBlob, toCsv, exportExcel, printPayslip
} from "../utils/helpers";
import { AppState, Employee, LeaveRequest, Payslip, Settings as SettingsType, ToastMessage } from "../types";
import { Card, Button, Field, Input, Select, TextArea, Modal, StatCard, Stamp, Shell, toast } from "./UI";
import { CloudBackupModal } from "./CloudBackupModal";
import { BroadcastTasksView } from "./BroadcastTasksView";
import { GoogleSheetsIntegrationModal } from "./GoogleSheetsIntegrationModal";
import { appendEmployeeToSheet, getCachedGoogleToken } from "../lib/googleSheets";
import { saveToCloudFirestore, ACTIVE_ACCOUNT_STORAGE_KEY } from "../lib/firebase";

/* ============================================================
   OWNER: DASHBOARD
   ============================================================ */
export function OwnerDashboard({
  state,
  setState,
  setToasts,
  onNavigateTab,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
  onNavigateTab?: (t: string) => void;
}) {
  const today = todayStr();
  const activeEmps = state.employees.filter((e) => e.status === "active");

  const rows = activeEmps.map((e) => ({
    emp: e,
    status: getDayStatus(state, e.id, today),
    rec: state.attendance[today]?.[e.id],
  }));

  const presentToday = rows.filter((r) => ["present", "late", "working"].includes(r.status || "")).length;
  const absentToday = rows.filter((r) => r.status === "absent").length;
  const lateToday = rows.filter((r) => r.status === "late").length;
  const currentlyWorking = rows.filter((r) => r.status === "working").length;
  const totalHoursToday = rows.reduce((s, r) => s + hoursForRecord(r.rec), 0);

  const pendingLeaves = state.leaves.filter((l) => l.status === "pending");

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold" style={{ fontFamily: displaySerif, color: T.primary }}>
          Today at a glance
        </h2>
        <p className="text-xs" style={{ color: T.inkSoft }}>
          {new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard icon={Users} label="Total Employees" value={activeEmps.length} color={T.primary} />
        <StatCard icon={CheckCircle2} label="Present Today" value={presentToday} color={T.success} />
        <StatCard icon={XCircle} label="Absent Today" value={absentToday} color={T.danger} />
        <StatCard icon={Clock} label="Late Today" value={lateToday} color={T.warn} />
        <StatCard icon={TrendingUp} label="Currently Working" value={currentlyWorking} color={T.accent} />
        <StatCard icon={BarChart3} label="Hours Logged Today" value={totalHoursToday.toFixed(1)} color={T.primary} />
      </div>

      {/* Broadcasts & Staff Tasks Quick Banner */}
      <Card
        className="p-4 border border-indigo-200 bg-gradient-to-r from-indigo-900 via-indigo-950 to-slate-900 text-white rounded-xl shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 cursor-pointer hover:shadow-md transition-all"
        onClick={() => onNavigateTab?.("broadcasts")}
      >
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-indigo-600/30 text-indigo-300 border border-indigo-400/30 shrink-0">
            <Megaphone size={20} />
          </span>
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <span>Broadcast Messages & Staff Tasks</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/40 text-indigo-200 border border-indigo-400/30">
                {(state.broadcasts || []).length} Active
              </span>
            </div>
            <p className="text-xs text-indigo-200/90 mt-0.5">
              {(state.broadcasts && state.broadcasts.length > 0)
                ? `Latest Notice: "${state.broadcasts[0].title}"${state.broadcasts[0].hasTask ? " (with task assigned)" : ""}`
                : "Send store announcements and assign daily duties directly to employees."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNavigateTab?.("broadcasts");
          }}
          className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-500 hover:bg-indigo-600 text-white shadow-xs transition-colors shrink-0 flex items-center gap-1.5"
        >
          <Megaphone size={13} />
          <span>Open Broadcasts & Tasks</span>
        </button>
      </Card>

      {pendingLeaves.length > 0 && (
        <Card className="p-3 flex items-center gap-3" style={{ backgroundColor: T.warnTint, borderColor: T.warn }}>
          <Bell size={18} color={T.warn} />
          <span className="text-sm font-medium" style={{ color: T.ink }}>
            {pendingLeaves.length} leave request{pendingLeaves.length > 1 ? "s" : ""} awaiting your review.
          </span>
        </Card>
      )}

      <div>
        <h3 className="font-bold mb-2 text-sm uppercase tracking-wide" style={{ color: T.primary }}>
          Live Attendance Register
        </h3>
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ backgroundColor: T.paperCardAlt, borderBottom: `1px solid ${T.line}` }}>
                <th className="text-left px-4 py-2 font-semibold text-xs uppercase" style={{ color: T.inkSoft }}>Employee</th>
                <th className="text-left px-4 py-2 font-semibold text-xs uppercase" style={{ color: T.inkSoft }}>In</th>
                <th className="text-left px-4 py-2 font-semibold text-xs uppercase" style={{ color: T.inkSoft }}>Out</th>
                <th className="text-left px-4 py-2 font-semibold text-xs uppercase" style={{ color: T.inkSoft }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ emp, status, rec }, i) => (
                <tr key={emp.id} style={{ borderBottom: i < rows.length - 1 ? `1px dashed ${T.lineSoft}` : "none" }}>
                  <td className="px-4 py-2.5 font-medium" style={{ color: T.ink }}>{emp.name}</td>
                  <td className="px-4 py-2.5 font-mono text-xs" style={{ color: T.inkSoft }}>{fmtTime(rec?.checkIn)}</td>
                  <td className="px-4 py-2.5 font-mono text-xs" style={{ color: T.inkSoft }}>{fmtTime(rec?.checkOut)}</td>
                  <td className="px-4 py-2.5"><Stamp status={status} /></td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={4} className="text-center py-6 text-sm" style={{ color: T.inkSoft }}>No active employees yet.</td></tr>
              )}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}

/* ============================================================
   OWNER: EMPLOYEES
   ============================================================ */
function EmployeeForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: Partial<Employee>;
  onSave: (f: Partial<Employee>) => void;
  onCancel: () => void;
}) {
  const [f, setF] = useState<Partial<Employee>>(
    initial || {
      name: "", mobile: "", address: "", department: "", designation: "",
      doj: todayStr(), salaryType: "monthly", basicSalary: 0, dailyWage: 0,
      hourlyRate: 0, standardHours: 8, otRate: 0, bonus: 0, allowances: 0,
      emergencyName: "", emergencyPhone: "", status: "active",
    }
  );
  const set = (k: keyof Employee) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value });
  const setNum = (k: keyof Employee) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: Number(e.target.value) });

  return (
    <div>
      <h4 className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: T.primary }}>Personal Details</h4>
      <Field label="Full Name"><Input value={f.name || ""} onChange={set("name")} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Mobile Number"><Input value={f.mobile || ""} onChange={set("mobile")} /></Field>
        <Field label="Date of Joining"><Input type="date" value={f.doj || ""} onChange={set("doj")} /></Field>
      </div>
      <Field label="Address"><Input value={f.address || ""} onChange={set("address")} /></Field>

      <h4 className="text-xs font-bold uppercase tracking-wide mb-2 mt-4" style={{ color: T.primary }}>Work Details</h4>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Department"><Input value={f.department || ""} onChange={set("department")} /></Field>
        <Field label="Designation"><Input value={f.designation || ""} onChange={set("designation")} /></Field>
      </div>

      <h4 className="text-xs font-bold uppercase tracking-wide mb-2 mt-4" style={{ color: T.primary }}>Salary Configuration</h4>
      <Field label="Salary Type">
        <Select value={f.salaryType || "monthly"} onChange={set("salaryType")}>
          <option value="monthly">Monthly</option>
          <option value="daily">Daily Wage</option>
          <option value="hourly">Hourly</option>
          <option value="contract">Contract</option>
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        {(f.salaryType === "monthly" || f.salaryType === "contract") && (
          <Field label="Basic / Contract Salary"><Input type="number" value={f.basicSalary ?? 0} onChange={setNum("basicSalary")} /></Field>
        )}
        {f.salaryType === "daily" && (
          <Field label="Daily Wage"><Input type="number" value={f.dailyWage ?? 0} onChange={setNum("dailyWage")} /></Field>
        )}
        {f.salaryType === "hourly" && (
          <Field label="Hourly Rate"><Input type="number" value={f.hourlyRate ?? 0} onChange={setNum("hourlyRate")} /></Field>
        )}
        <Field label="Standard Hours/Day"><Input type="number" value={f.standardHours ?? 8} onChange={setNum("standardHours")} /></Field>
        <Field label="Overtime Rate/Hour"><Input type="number" value={f.otRate ?? 0} onChange={setNum("otRate")} /></Field>
        <Field label="Bonus"><Input type="number" value={f.bonus ?? 0} onChange={setNum("bonus")} /></Field>
        <Field label="Allowances"><Input type="number" value={f.allowances ?? 0} onChange={setNum("allowances")} /></Field>
      </div>

      <h4 className="text-xs font-bold uppercase tracking-wide mb-2 mt-4" style={{ color: T.primary }}>Emergency Contact</h4>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Contact Name"><Input value={f.emergencyName || ""} onChange={set("emergencyName")} /></Field>
        <Field label="Contact Number"><Input value={f.emergencyPhone || ""} onChange={set("emergencyPhone")} /></Field>
      </div>

      <h4 className="text-xs font-bold uppercase tracking-wide mb-2 mt-4" style={{ color: T.primary }}>Login & Security</h4>
      <Field label="Staff Login PIN / Password">
        <Input
          type="text"
          placeholder="Default: 1234"
          value={f.pin || f.password || ""}
          onChange={(e) => {
            setF((prev: any) => ({ ...prev, pin: e.target.value, password: e.target.value }));
          }}
        />
        <span className="text-[10px] text-slate-500">Employee uses this PIN/password on their Android phone to check in and submit tasks.</span>
      </Field>

      <div className="flex gap-2 mt-5">
        <Button variant="ghost" onClick={onCancel} className="flex-1 justify-center">Cancel</Button>
        <Button variant="primary" onClick={() => onSave(f)} className="flex-1 justify-center">
          <Save size={15} /> {initial ? "Save Changes" : "Add Employee"}
        </Button>
      </div>
    </div>
  );
}

export function OwnerEmployees({
  state,
  setState,
  setToasts,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState<{ mode: "add" | "edit" | "view"; emp?: Employee } | null>(null);

  const filtered = state.employees.filter(
    (e) =>
      e.name.toLowerCase().includes(query.toLowerCase()) ||
      e.employeeCode.toLowerCase().includes(query.toLowerCase())
  );

  const logAudit = (action: string, targetId: string, details: string) =>
    setState((s) => ({ ...s, auditLog: [{ id: uid(), action, targetId, details, ts: Date.now() }, ...s.auditLog].slice(0, 300) }));

  const saveEmployee = (f: Partial<Employee>) => {
    if (modal?.mode === "add") {
      const emp: Employee = {
        id: uid(),
        employeeCode: `EMP${String(state.employees.length + 1).padStart(3, "0")}`,
        name: f.name || "",
        mobile: f.mobile || "",
        address: f.address || "",
        department: f.department || "",
        designation: f.designation || "",
        doj: f.doj || todayStr(),
        salaryType: f.salaryType || "monthly",
        basicSalary: f.basicSalary || 0,
        dailyWage: f.dailyWage || 0,
        hourlyRate: f.hourlyRate || 0,
        standardHours: f.standardHours || 8,
        otRate: f.otRate || 0,
        bonus: f.bonus || 0,
        allowances: f.allowances || 0,
        emergencyName: f.emergencyName || "",
        emergencyPhone: f.emergencyPhone || "",
        pin: f.pin || f.password || "1234",
        password: f.password || f.pin || "1234",
        status: f.status || "active",
        photo: null,
      };
      setState((s) => ({ ...s, employees: [...s.employees, emp] }));
      logAudit("employeeCreated", emp.id, emp.name);
      toast(setToasts, "Employee added");

      // Auto-save to Google Sheets if connected
      const gToken = getCachedGoogleToken();
      const gSheetId = state.settings.googleSpreadsheetId;
      if (gToken && gSheetId && state.settings.googleAutoSyncNewStaff !== false) {
        appendEmployeeToSheet(
          emp,
          { shopName: state.settings.shopName || "GOGO LOG", shopId: state.settings.shopId || "gogolog" },
          gToken,
          gSheetId,
          state.settings.googleSheetName || "Staff Passwords & IDs"
        )
          .then((ok) => {
            if (ok) {
              toast(setToasts, `Saved ${emp.name}'s ID & Password to Google Sheets!`, "success");
            }
          })
          .catch((err) => {
            console.warn("Failed to auto-save to Google Sheet:", err);
          });
      }
    } else if (modal?.mode === "edit" && modal.emp) {
      setState((s) => ({
        ...s,
        employees: s.employees.map((e) =>
          e.id === modal.emp!.id
            ? { ...e, ...f, pin: f.pin || f.password || e.pin || "1234", password: f.password || f.pin || e.password || "1234" }
            : e
        ),
      }));
      logAudit("employeeUpdated", modal.emp.id, f.name || modal.emp.name);
      toast(setToasts, "Employee updated");
    }
    setModal(null);
  };

  const deactivate = (emp: Employee) => {
    setState((s) => ({ ...s, employees: s.employees.map((e) => (e.id === emp.id ? { ...e, status: "inactive" } : e)) }));
    logAudit("employeeDeactivated", emp.id, emp.name);
    toast(setToasts, "Employee deactivated");
    setModal(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: T.inkSoft }} />
          <Input placeholder="Search by name or ID…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ paddingLeft: 34 }} />
        </div>
        <Button variant="accent" onClick={() => setModal({ mode: "add" })}>
          <Plus size={16} /> Add
        </Button>
      </div>

      <Card className="overflow-hidden">
        {filtered.map((e, i) => (
          <div
            key={e.id}
            onClick={() => setModal({ mode: "view", emp: e })}
            className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-black/[0.02]"
            style={{ borderBottom: i < filtered.length - 1 ? `1px dashed ${T.lineSoft}` : "none" }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm"
                style={{ backgroundColor: T.primaryTint, color: T.primary }}
              >
                {e.name[0]}
              </div>
              <div>
                <div className="font-medium text-sm" style={{ color: T.ink }}>{e.name}</div>
                <div className="text-xs" style={{ color: T.inkSoft }}>{e.employeeCode} · {e.designation}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {e.status === "inactive" && <span className="text-xs" style={{ color: T.inkSoft }}>Inactive</span>}
              <ChevronRight size={16} style={{ color: T.inkSoft }} />
            </div>
          </div>
        ))}
        {filtered.length === 0 && <div className="text-center py-8 text-sm" style={{ color: T.inkSoft }}>No employees found.</div>}
      </Card>

      {modal?.mode === "add" && (
        <Modal title="Add Employee" onClose={() => setModal(null)} wide>
          <EmployeeForm onSave={saveEmployee} onCancel={() => setModal(null)} />
        </Modal>
      )}
      {modal?.mode === "edit" && modal.emp && (
        <Modal title="Edit Employee" onClose={() => setModal(null)} wide>
          <EmployeeForm initial={modal.emp} onSave={saveEmployee} onCancel={() => setModal(null)} />
        </Modal>
      )}
      {modal?.mode === "view" && modal.emp && (
        <Modal title={modal.emp.name} onClose={() => setModal(null)}>
          <div className="space-y-2 text-sm">
            {[
              ["Employee ID", modal.emp.employeeCode],
              ["Mobile", modal.emp.mobile],
              ["Department", modal.emp.department],
              ["Designation", modal.emp.designation],
              ["Date of Joining", modal.emp.doj],
              ["Address", modal.emp.address || "—"],
              ["Salary Type", modal.emp.salaryType],
              ["Standard Hours", modal.emp.standardHours],
              ["Overtime Rate", money(modal.emp.otRate)],
              ["Emergency Contact", `${modal.emp.emergencyName || "—"} (${modal.emp.emergencyPhone || "—"})`],
              ["Login PIN / Password", modal.emp.pin || modal.emp.password || "1234"],
              ["Status", modal.emp.status],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-1" style={{ borderBottom: `1px dashed ${T.lineSoft}` }}>
                <span style={{ color: T.inkSoft }}>{k}</span>
                <span className="font-medium" style={{ color: T.ink }}>{v}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-5">
            <Button variant="danger" onClick={() => deactivate(modal.emp!)} className="flex-1 justify-center">
              <Trash2 size={14} /> Deactivate
            </Button>
            <Button variant="primary" onClick={() => setModal({ mode: "edit", emp: modal.emp })} className="flex-1 justify-center">
              <Edit2 size={14} /> Edit
            </Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ============================================================
   OWNER: ATTENDANCE (view + manual correction)
   ============================================================ */
export function OwnerAttendance({
  state,
  setState,
  setToasts,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const [date, setDate] = useState(todayStr());
  const [editing, setEditing] = useState<string | null>(null); // employeeId
  const [viewingTasksEmp, setViewingTasksEmp] = useState<{ name: string; tasks: any[] } | null>(null);
  const activeEmps = state.employees.filter((e) => e.status === "active");

  const setRecord = (empId: string, patch: Record<string, any>) => {
    setState((s) => ({
      ...s,
      attendance: {
        ...s.attendance,
        [date]: { ...(s.attendance[date] || {}), [empId]: { ...(s.attendance[date]?.[empId] || {}), ...patch } },
      },
    }));
  };

  const toIso = (timeStr: string) => {
    if (!timeStr) return null;
    const [h, m] = timeStr.split(":").map(Number);
    const d = parseDate(date);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const toTimeInput = (iso?: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => setDate(addDays(date, -1))}><ChevronLeft size={14} /></Button>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: 170 }} />
        <Button variant="ghost" size="sm" onClick={() => setDate(addDays(date, 1))} disabled={date >= todayStr()}><ChevronRight size={14} /></Button>
        <span className="text-sm ml-2" style={{ color: T.inkSoft }}>{fmtDateHuman(date)}</span>
      </div>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ backgroundColor: T.paperCardAlt, borderBottom: `1px solid ${T.line}` }}>
              <th className="text-left px-3 py-2 text-xs uppercase font-semibold" style={{ color: T.inkSoft }}>Employee</th>
              <th className="text-left px-3 py-2 text-xs uppercase font-semibold" style={{ color: T.inkSoft }}>Check-in</th>
              <th className="text-left px-3 py-2 text-xs uppercase font-semibold" style={{ color: T.inkSoft }}>Check-out</th>
              <th className="text-left px-3 py-2 text-xs uppercase font-semibold" style={{ color: T.inkSoft }}>Tasks Log</th>
              <th className="text-left px-3 py-2 text-xs uppercase font-semibold" style={{ color: T.inkSoft }}>Status</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {activeEmps.map((e, i) => {
              const rec = state.attendance[date]?.[e.id];
              const status = getDayStatus(state, e.id, date);
              const isEditing = editing === e.id;
              const hasTasks = Boolean(rec?.tasks && rec.tasks.length > 0);
              return (
                <tr key={e.id} style={{ borderBottom: i < activeEmps.length - 1 ? `1px dashed ${T.lineSoft}` : "none" }}>
                  <td className="px-3 py-2 font-medium" style={{ color: T.ink }}>{e.name}</td>
                  <td className="px-3 py-2">
                    {isEditing ? (
                      <Input type="time" defaultValue={toTimeInput(rec?.checkIn)} onChange={(ev) => setRecord(e.id, { checkIn: toIso(ev.target.value), manualStatus: null })} style={{ width: 110 }} />
                    ) : (
                      <span className="font-mono text-xs">{fmtTime(rec?.checkIn)}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {isEditing ? (
                      <Input type="time" defaultValue={toTimeInput(rec?.checkOut)} onChange={(ev) => setRecord(e.id, { checkOut: toIso(ev.target.value), manualStatus: null })} style={{ width: 110 }} />
                    ) : (
                      <span className="font-mono text-xs">{fmtTime(rec?.checkOut)}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {hasTasks ? (
                      <button
                        type="button"
                        onClick={() => setViewingTasksEmp({ name: e.name, tasks: rec!.tasks! })}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition-colors"
                      >
                        <ListTodo size={12} /> {rec!.tasks!.length} {rec!.tasks!.length === 1 ? "task" : "tasks"}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2"><Stamp status={status} /></td>
                  <td className="px-3 py-2 text-right">
                    {isEditing ? (
                      <Button variant="primary" size="sm" onClick={() => { setEditing(null); toast(setToasts, "Attendance updated"); }}>
                        <Check size={13} /> Done
                      </Button>
                    ) : (
                      <div className="flex gap-1 justify-end">
                        <Button variant="ghost" size="sm" onClick={() => setEditing(e.id)}><Edit2 size={12} /></Button>
                        <Button
                          variant="ghost" size="sm"
                          onClick={() => setRecord(e.id, { manualStatus: "absent", checkIn: null, checkOut: null })}
                        >
                          Mark Absent
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {/* View Employee Tasks Modal */}
      {viewingTasksEmp && (
        <Modal
          title={`Daily Tasks — ${viewingTasksEmp.name} (${fmtDateHuman(date)})`}
          onClose={() => setViewingTasksEmp(null)}
        >
          <div className="space-y-3">
            <div className="text-xs text-slate-500 font-medium">
              Numbered tasks completed by employee during working shift:
            </div>
            <div className="space-y-2">
              {viewingTasksEmp.tasks.map((t: any) => (
                <div key={t.id} className="p-3 rounded-lg border flex items-start gap-3 bg-white" style={{ borderColor: T.line }}>
                  <span className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 font-extrabold flex items-center justify-center text-xs shrink-0">
                    {t.number}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-medium ${t.completed ? "line-through text-slate-400" : "text-slate-900"}`}>
                      {t.text}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        <Clock size={11} /> {t.time || "--:--"}
                      </span>
                      {t.completed ? (
                        <span className="text-[11px] font-semibold text-emerald-600">✓ Completed</span>
                      ) : (
                        <span className="text-[11px] font-medium text-amber-600">In Progress</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ============================================================
   OWNER: LEAVE APPROVAL
   ============================================================ */
export function OwnerLeave({
  state,
  setState,
  setToasts,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const decide = (leave: LeaveRequest, decision: "approved" | "rejected") => {
    setState((s) => ({ ...s, leaves: s.leaves.map((l) => (l.id === leave.id ? { ...l, status: decision } : l)) }));
    setState((s) => ({ ...s, auditLog: [{ id: uid(), action: `leave${decision === "approved" ? "Approved" : "Rejected"}`, targetId: leave.id, details: leave.employeeName, ts: Date.now() }, ...s.auditLog].slice(0, 300) }));
    toast(setToasts, `Leave ${decision}`);
  };
  const sorted = [...state.leaves].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="space-y-3">
      {sorted.length === 0 && (
        <Card className="p-8 text-center text-sm" style={{ color: T.inkSoft }}>No leave requests yet.</Card>
      )}
      {sorted.map((l) => (
        <Card key={l.id} className="p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-sm" style={{ color: T.ink }}>{l.employeeName}</span>
            <Stamp status={l.status === "pending" ? "working" : l.status === "approved" ? "present" : "absent"} />
          </div>
          <div className="text-xs" style={{ color: T.inkSoft }}>
            {l.type.toUpperCase()} · {l.start} → {l.end}
          </div>
          <div className="text-sm italic mt-1" style={{ color: T.ink }}>{l.reason}</div>
          {l.status === "pending" && (
            <div className="flex gap-2 mt-3">
              <Button variant="danger" size="sm" onClick={() => decide(l, "rejected")} className="flex-1 justify-center">Reject</Button>
              <Button variant="primary" size="sm" onClick={() => decide(l, "approved")} className="flex-1 justify-center">Approve</Button>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

/* ============================================================
   OWNER: PAYROLL
   ============================================================ */
export function OwnerPayroll({
  state,
  setState,
  setToasts,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const [period, setPeriod] = useState(todayStr().slice(0, 7));
  const [payModal, setPayModal] = useState<Payslip | null>(null);
  const payslips = state.payments[period]?.slips || [];

  const generate = () => {
    const [start, end] = monthRange(period);
    const slips = state.employees
      .filter((e) => e.status === "active")
      .map((e) => calcPayslip(e, state, start, end));
    setState((s) => ({
      ...s,
      payments: { ...s.payments, [period]: { slips, statuses: s.payments[period]?.statuses || {} } },
      auditLog: [{ id: uid(), action: "payslipGenerated", targetId: period, details: `${slips.length} payslips`, ts: Date.now() }, ...s.auditLog].slice(0, 300),
    }));
    toast(setToasts, `Generated ${slips.length} payslip(s)`);
  };

  const markPaid = (slip: Payslip, method: string, ref: string) => {
    setState((s) => ({
      ...s,
      payments: {
        ...s.payments,
        [period]: {
          ...s.payments[period],
          statuses: { ...s.payments[period].statuses, [slip.employeeId]: { paid: true, method, ref, date: Date.now() } },
        },
      },
      auditLog: [{ id: uid(), action: "payslipMarkedPaid", targetId: `${period}_${slip.employeeId}`, details: `${slip.employeeName} · ${money(slip.netSalary)}`, ts: Date.now() }, ...s.auditLog].slice(0, 300),
    }));
    setPayModal(null);
    toast(setToasts, "Marked as paid");
  };

  const totalPayroll = payslips.reduce((s, p) => s + p.netSalary, 0);
  const pendingCount = payslips.filter((p) => !state.payments[period]?.statuses?.[p.employeeId]?.paid).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} style={{ width: 160 }} />
        <Button variant="accent" onClick={generate}><RefreshCw size={14} /> Generate / Refresh</Button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <StatCard icon={Wallet} label="Total Payroll" value={money(totalPayroll)} color={T.primary} />
        <StatCard icon={AlertCircle} label="Pending Payments" value={pendingCount} color={T.warn} />
      </div>

      {payslips.length === 0 ? (
        <Card className="p-8 text-center text-sm" style={{ color: T.inkSoft }}>No payslips generated for {fmtMonthHuman(period)} yet.</Card>
      ) : (
        <Card className="overflow-hidden">
          {payslips.map((p, i) => {
            const paidInfo = state.payments[period]?.statuses?.[p.employeeId];
            const emp = state.employees.find((e) => e.id === p.employeeId);
            return (
              <div key={p.employeeId} className="flex items-center justify-between px-4 py-3" style={{ borderBottom: i < payslips.length - 1 ? `1px dashed ${T.lineSoft}` : "none" }}>
                <div>
                  <div className="font-medium text-sm" style={{ color: T.ink }}>{p.employeeName}</div>
                  <div className="text-xs" style={{ color: T.inkSoft }}>
                    Net {money(p.netSalary)} · Present {p.presentDays}d · OT {p.overtimeHours}h
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Stamp status={paidInfo?.paid ? "present" : "working"} />
                  <button onClick={() => printPayslip(p, emp, state.settings.shopName)} title="Print / PDF" style={{ color: T.inkSoft }}>
                    <Printer size={16} />
                  </button>
                  {!paidInfo?.paid && (
                    <Button variant="primary" size="sm" onClick={() => setPayModal(p)}>Mark Paid</Button>
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {payModal && (
        <Modal title={`Mark Paid — ${payModal.employeeName}`} onClose={() => setPayModal(null)}>
          <PayForm slip={payModal} onConfirm={markPaid} />
        </Modal>
      )}
    </div>
  );
}

function PayForm({ slip, onConfirm }: { slip: Payslip; onConfirm: (slip: Payslip, method: string, ref: string) => void }) {
  const [method, setMethod] = useState("cash");
  const [ref, setRef] = useState("");
  return (
    <div>
      <Field label="Payment Method">
        <Select value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="cash">Cash</option>
          <option value="upi">UPI</option>
          <option value="bank">Bank Transfer</option>
        </Select>
      </Field>
      <Field label="Transaction Reference (optional)">
        <Input value={ref} onChange={(e) => setRef(e.target.value)} />
      </Field>
      <div className="text-sm mb-4" style={{ color: T.inkSoft }}>
        Amount: <span className="font-bold" style={{ color: T.ink }}>{money(slip.netSalary)}</span>
      </div>
      <Button variant="primary" className="w-full justify-center" onClick={() => onConfirm(slip, method, ref)}>
        Confirm Payment
      </Button>
    </div>
  );
}

/* ============================================================
   OWNER: REPORTS + ANALYTICS + AUDIT LOG + SETTINGS
   ============================================================ */
export function OwnerReports({
  state,
  setToasts,
}: {
  state: AppState;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const [tab, setTab] = useState<"analytics" | "export" | "audit">("analytics");
  const [range, setRange] = useState({ start: addDays(todayStr(), -13), end: todayStr() });

  const dailyData = useMemo(() => {
    const days = [];
    for (let d = range.start; d <= range.end; d = addDays(d, 1)) {
      let present = 0, hours = 0, overtime = 0;
      state.employees.filter((e) => e.status === "active").forEach((e) => {
        const status = getDayStatus(state, e.id, d);
        if (["present", "late", "working"].includes(status || "")) present++;
        const rec = state.attendance[d]?.[e.id];
        const h = hoursForRecord(rec);
        hours += h;
        overtime += Math.max(0, h - (e.standardHours || 8));
      });
      days.push({ date: d.slice(5), present, hours: Math.round(hours * 10) / 10, overtime: Math.round(overtime * 10) / 10 });
    }
    return days;
  }, [state, range]);

  const leaveByType = useMemo(() => {
    const map: Record<string, number> = {};
    state.leaves.filter((l) => l.status === "approved").forEach((l) => {
      const days = (parseDate(l.end).getTime() - parseDate(l.start).getTime()) / 86400000 + 1;
      map[l.type] = (map[l.type] || 0) + days;
    });
    return Object.entries(map).map(([type, days]) => ({ type, days }));
  }, [state]);

  const exportAttendance = (format: "csv" | "excel") => {
    const rows: Record<string, any>[] = [];
    for (let d = range.start; d <= range.end; d = addDays(d, 1)) {
      state.employees.forEach((e) => {
        const rec = state.attendance[d]?.[e.id];
        const status = getDayStatus(state, e.id, d);
        if (!status) return;
        rows.push({
          Date: d, Employee: e.name, EmployeeID: e.employeeCode,
          CheckIn: rec?.checkIn ? fmtTime(rec.checkIn) : "", CheckOut: rec?.checkOut ? fmtTime(rec.checkOut) : "",
          Hours: hoursForRecord(rec).toFixed(2), Status: status,
        });
      });
    }
    if (rows.length === 0) { toast(setToasts, "No records in this range", "danger"); return; }
    if (format === "csv") downloadBlob(toCsv(rows), `attendance_${range.start}_${range.end}.csv`, "text/csv");
    else exportExcel(rows, `attendance_${range.start}_${range.end}.xlsx`, "Attendance");
    toast(setToasts, "Report downloaded");
  };

  const PIE_COLORS = [T.primary, T.accent, T.warn, T.success, T.danger];

  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-md overflow-hidden w-fit" style={{ border: `1px solid ${T.line}` }}>
        {(["analytics", "export", "audit"] as const).map((k) => (
          <button key={k} onClick={() => setTab(k)} className="px-3 py-1.5 text-xs font-semibold capitalize" style={{ backgroundColor: tab === k ? T.primary : "transparent", color: tab === k ? "#fff" : T.inkSoft }}>
            {k === "audit" ? "Audit Log" : k}
          </button>
        ))}
      </div>

      {tab !== "audit" && (
        <div className="flex items-center gap-2 text-sm">
          <Input type="date" value={range.start} onChange={(e) => setRange({ ...range, start: e.target.value })} style={{ width: 150 }} />
          <span style={{ color: T.inkSoft }}>to</span>
          <Input type="date" value={range.end} onChange={(e) => setRange({ ...range, end: e.target.value })} style={{ width: 150 }} />
        </div>
      )}

      {tab === "analytics" && (
        <div className="space-y-4">
          <Card className="p-4">
            <h4 className="text-sm font-bold mb-3" style={{ color: T.primary }}>Daily Attendance (Present)</h4>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke={T.lineSoft} />
                <XAxis dataKey="date" fontSize={10} stroke={T.inkSoft} />
                <YAxis fontSize={10} stroke={T.inkSoft} />
                <Tooltip />
                <Line type="monotone" dataKey="present" stroke={T.success} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
          <Card className="p-4">
            <h4 className="text-sm font-bold mb-3" style={{ color: T.primary }}>Working Hours & Overtime</h4>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke={T.lineSoft} />
                <XAxis dataKey="date" fontSize={10} stroke={T.inkSoft} />
                <YAxis fontSize={10} stroke={T.inkSoft} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="hours" name="Hours" stroke={T.primary} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="overtime" name="Overtime" stroke={T.warn} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </Card>
          <Card className="p-4">
            <h4 className="text-sm font-bold mb-3" style={{ color: T.primary }}>Leave by Type</h4>
            {leaveByType.length === 0 ? (
              <p className="text-sm text-center py-8" style={{ color: T.inkSoft }}>No approved leave in range.</p>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={leaveByType} dataKey="days" nameKey="type" outerRadius={70} label>
                    {leaveByType.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </Card>
        </div>
      )}

      {tab === "export" && (
        <Card className="p-5">
          <p className="text-sm mb-4" style={{ color: T.inkSoft }}>
            Exports cover daily, weekly, and monthly attendance — with hours and overtime — for the date range above.
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => exportAttendance("csv")}><Download size={14} /> CSV</Button>
            <Button variant="ghost" onClick={() => exportAttendance("excel")}><Download size={14} /> Excel</Button>
          </div>
        </Card>
      )}

      {tab === "audit" && (
        <Card className="overflow-hidden">
          {state.auditLog.length === 0 ? (
            <div className="p-8 text-center text-sm" style={{ color: T.inkSoft }}>No changes recorded yet.</div>
          ) : (
            state.auditLog.map((log, i) => (
              <div key={log.id} className="px-4 py-2.5 flex justify-between items-center" style={{ borderBottom: i < state.auditLog.length - 1 ? `1px dashed ${T.lineSoft}` : "none" }}>
                <div>
                  <div className="text-sm font-medium" style={{ color: T.ink }}>{humanizeAction(log.action)}</div>
                  <div className="text-xs" style={{ color: T.inkSoft }}>{log.details}</div>
                </div>
                <div className="text-xs font-mono" style={{ color: T.inkSoft }}>{new Date(log.ts).toLocaleString()}</div>
              </div>
            ))
          )}
        </Card>
      )}
    </div>
  );
}

function humanizeAction(a: string) {
  const map: Record<string, string> = {
    employeeCreated: "Employee added", employeeUpdated: "Employee updated", employeeDeactivated: "Employee deactivated",
    leaveApproved: "Leave approved", leaveRejected: "Leave rejected",
    payslipGenerated: "Payslips generated", payslipMarkedPaid: "Salary marked paid",
  };
  return map[a] || a;
}

export function SettingsModal({
  state,
  setState,
  onClose,
  onOpenCloudBackup,
  onOpenGoogleSheets,
  setToasts,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onClose: () => void;
  onOpenCloudBackup?: () => void;
  onOpenGoogleSheets?: () => void;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const [f, setF] = useState<SettingsType>({
    ...state.settings,
    shopId: state.settings?.shopId || "gogolog",
    ownerId: state.settings?.ownerId || "owner",
    ownerPassword: state.settings?.ownerPassword || state.settings?.ownerPin || "1234",
  });
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const updatedSettings = {
        ...f,
        ownerPin: f.ownerPassword || f.ownerPin || "1234",
        ownerPassword: f.ownerPassword || f.ownerPin || "1234",
      };

      const newState: AppState = {
        ...state,
        settings: updatedSettings,
      };

      setState(newState);

      // Save to Google Cloud Firestore under active account ID
      const accountId = f.shopId || "gogolog";
      await saveToCloudFirestore(newState, accountId);

      if (typeof window !== "undefined") {
        localStorage.setItem(ACTIVE_ACCOUNT_STORAGE_KEY, accountId);
      }

      toast(setToasts, "Settings & Cloud Credentials saved!", "success");
      onClose();
    } catch {
      toast(setToasts, "Saved locally; will sync to cloud when connected", "warn");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const copyCredentials = () => {
    const text = `Shop Name: ${f.shopName}\nShop Cloud ID: ${f.shopId || "gogolog"}\nOwner Login ID: ${f.ownerId || "owner"}\nPassword: ${f.ownerPassword || f.ownerPin || "1234"}`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      toast(setToasts, "Credentials copied to clipboard!", "success");
    } else {
      toast(setToasts, `ID: ${f.ownerId} | Pass: ${f.ownerPassword}`, "success");
    }
  };

  return (
    <Modal title="Shop Settings & Credentials" onClose={onClose} wide>
      <div className="space-y-4">
        {/* Multi-Device Cloud Sync Card */}
        <div className="p-3.5 rounded-xl bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white border border-indigo-500/30 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Smartphone className="text-cyan-400" size={18} />
              <span className="font-bold text-sm text-cyan-300">Multi-Device Cloud Login</span>
            </div>
            <button
              type="button"
              onClick={copyCredentials}
              className="inline-flex items-center gap-1 text-xs bg-white/10 hover:bg-white/20 text-cyan-200 px-2.5 py-1 rounded-md border border-cyan-400/20 transition-colors"
            >
              <Copy size={12} /> Copy Credentials
            </button>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Enter these credentials on any Android phone, tablet, or laptop to sync attendance, shifts, and payroll in real time.
          </p>
        </div>

        {/* Credentials Form */}
        <div className="p-3.5 rounded-lg border border-indigo-100 bg-indigo-50/40 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
            <KeyRound size={14} className="text-indigo-600" />
            <span>Owner Account Credentials</span>
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Shop Cloud ID / Key">
              <Input
                value={f.shopId || "gogolog"}
                onChange={(e) => setF({ ...f, shopId: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })}
                placeholder="e.g. dadul_shop"
              />
            </Field>
            <Field label="Owner Login ID / Username">
              <Input
                value={f.ownerId || "owner"}
                onChange={(e) => setF({ ...f, ownerId: e.target.value })}
                placeholder="e.g. dadul677 or owner"
              />
            </Field>
            <Field label="Owner Password">
              <div className="relative">
                <Input
                  type={showPass ? "text" : "password"}
                  value={f.ownerPassword || f.ownerPin || "1234"}
                  onChange={(e) => setF({ ...f, ownerPassword: e.target.value, ownerPin: e.target.value })}
                  placeholder="Enter password"
                  className="pr-9 font-mono text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </Field>
          </div>
        </div>

        {/* General Shop Settings */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">Shop & Shift Times</h4>
          <Field label="Shop Name">
            <Input value={f.shopName} onChange={(e) => setF({ ...f, shopName: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Field label="Check-in Time"><Input type="time" value={f.checkInTime} onChange={(e) => setF({ ...f, checkInTime: e.target.value })} /></Field>
            <Field label="Check-out Time"><Input type="time" value={f.checkOutTime} onChange={(e) => setF({ ...f, checkOutTime: e.target.value })} /></Field>
            <Field label="Late Grace (mins)"><Input type="number" value={f.graceMinutes} onChange={(e) => setF({ ...f, graceMinutes: Number(e.target.value) })} /></Field>
            <Field label="Hours / Day"><Input type="number" value={f.standardHours} onChange={(e) => setF({ ...f, standardHours: Number(e.target.value) })} /></Field>
          </div>
        </div>

        {onOpenGoogleSheets && (
          <div className="pt-2 pb-1 border-t border-dashed border-slate-200">
            <Button
              variant="ghost"
              className="w-full justify-center text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300"
              onClick={() => {
                onClose();
                onOpenGoogleSheets();
              }}
            >
              <FileSpreadsheet size={14} className="text-emerald-700" />
              <span>
                {state.settings.googleSpreadsheetId
                  ? "Google Sheets Connected (Sync Staff Passwords & IDs)"
                  : "Connect with Google Sheets (Save Register IDs & Passwords)"}
              </span>
            </Button>
          </div>
        )}

        {onOpenCloudBackup && (
          <div className="pb-1">
            <Button
              variant="ghost"
              className="w-full justify-center text-xs font-semibold text-blue-700 bg-blue-50/80 hover:bg-blue-100/80 border border-blue-200"
              onClick={() => {
                onClose();
                onOpenCloudBackup();
              }}
            >
              <Cloud size={14} className="text-blue-600" />
              <span>Google Cloud Backup & Snapshots Manager</span>
            </Button>
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <Button variant="ghost" onClick={onClose} className="flex-1 justify-center">
            Cancel
          </Button>
          <Button variant="primary" className="flex-1 justify-center" onClick={save} disabled={saving}>
            {saving ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
            <span>Save & Sync to Cloud</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ============================================================
   OWNER APP
   ============================================================ */
export function OwnerApp({
  state,
  setState,
  onSignOut,
  onReplayIntro,
  setToasts,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  onSignOut: () => void;
  onReplayIntro?: () => void;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const [tab, setTab] = useState("dashboard");
  const [showSettings, setShowSettings] = useState(false);
  const [showCloudBackup, setShowCloudBackup] = useState(false);
  const [showGoogleSheets, setShowGoogleSheets] = useState(false);
  const pendingLeaves = state.leaves.filter((l) => l.status === "pending").length;

  const tabs = [
    { key: "dashboard", label: "Dashboard", icon: Home },
    {
      key: "broadcasts",
      label: "Broadcasts",
      icon: Megaphone,
      badge: (state.broadcasts || []).length > 0 ? (state.broadcasts || []).length : undefined,
    },
    { key: "employees", label: "Employees", icon: Users },
    { key: "attendance", label: "Attendance", icon: Calendar },
    { key: "leave", label: "Leave", icon: Umbrella, badge: pendingLeaves },
    { key: "payroll", label: "Payroll", icon: Wallet },
    { key: "reports", label: "Reports", icon: FileText },
  ];

  return (
    <Shell
      title="GOGO LOG"
      subtitle={state.settings.shopName}
      onSignOut={onSignOut}
      tabs={tabs}
      activeTab={tab}
      setActiveTab={setTab}
      right={
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowGoogleSheets(true)}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-600/30 hover:bg-emerald-600/50 text-emerald-200 text-xs font-semibold border border-emerald-400/30 transition-colors shadow-xs"
            title="Google Sheets Credentials Sync"
          >
            <FileSpreadsheet size={14} className="text-emerald-300" />
            <span className="hidden sm:inline text-[11px]">Google Sheets</span>
          </button>
          <button
            onClick={() => setShowCloudBackup(true)}
            className="flex items-center gap-1 px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/15 transition-colors shadow-xs"
            title="Google Cloud Backend & Data Backup"
          >
            <Cloud size={14} className="text-cyan-300" />
            <span className="hidden sm:inline text-[11px] text-cyan-100">Cloud Sync</span>
          </button>
          {onReplayIntro && (
            <button
              onClick={onReplayIntro}
              className="p-1.5 rounded hover:bg-white/10 text-white/80 hover:text-white transition-colors"
              title="Play Welcome Video"
            >
              <Film size={18} />
            </button>
          )}
          <button onClick={() => setShowSettings(true)} className="p-1.5 rounded hover:bg-white/10" title="Settings">
            <Settings size={18} />
          </button>
        </div>
      }
    >
      {tab === "dashboard" && (
        <OwnerDashboard
          state={state}
          setState={setState}
          setToasts={setToasts}
          onNavigateTab={setTab}
        />
      )}
      {tab === "broadcasts" && (
        <BroadcastTasksView
          state={state}
          setState={setState}
          setToasts={setToasts}
        />
      )}
      {tab === "employees" && <OwnerEmployees state={state} setState={setState} setToasts={setToasts} />}
      {tab === "attendance" && <OwnerAttendance state={state} setState={setState} setToasts={setToasts} />}
      {tab === "leave" && <OwnerLeave state={state} setState={setState} setToasts={setToasts} />}
      {tab === "payroll" && <OwnerPayroll state={state} setState={setState} setToasts={setToasts} />}
      {tab === "reports" && <OwnerReports state={state} setToasts={setToasts} />}
      {showSettings && (
        <SettingsModal
          state={state}
          setState={setState}
          onClose={() => setShowSettings(false)}
          onOpenCloudBackup={() => setShowCloudBackup(true)}
          onOpenGoogleSheets={() => setShowGoogleSheets(true)}
          setToasts={setToasts}
        />
      )}
      {showCloudBackup && (
        <CloudBackupModal
          state={state}
          setState={setState}
          onClose={() => setShowCloudBackup(false)}
          setToasts={setToasts}
        />
      )}
      {showGoogleSheets && (
        <GoogleSheetsIntegrationModal
          state={state}
          setState={setState}
          onClose={() => setShowGoogleSheets(false)}
          setToasts={setToasts}
        />
      )}
    </Shell>
  );
}
