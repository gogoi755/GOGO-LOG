import React, { useState } from "react";
import { CheckCircle2, XCircle, Clock, Umbrella, History, Receipt, User, Printer, Home, Save } from "lucide-react";
import {
  T, todayStr, addDays, getDayStatus, hoursForRecord, money, uid,
  fmtDateHuman, fmtMonthHuman, monthRange, printPayslip
} from "../utils/helpers";
import { AppState, Employee, LeaveRequest, Payslip, ToastMessage } from "../types";
import { Card, Button, Field, Input, Select, TextArea, Modal, StatCard, Stamp, Shell, toast } from "./UI";

/* ============================================================
   EMPLOYEE: HOME (check in/out)
   ============================================================ */
export function EmployeeHome({
  state,
  setState,
  emp,
  setToasts,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  emp: Employee;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const today = todayStr();
  const rec = state.attendance[today]?.[emp.id];

  const checkIn = () => {
    setState((s) => ({
      ...s,
      attendance: { ...s.attendance, [today]: { ...(s.attendance[today] || {}), [emp.id]: { checkIn: new Date().toISOString() } } },
    }));
    toast(setToasts, "Checked in — have a great shift!");
  };
  const checkOut = () => {
    setState((s) => ({
      ...s,
      attendance: {
        ...s.attendance,
        [today]: { ...(s.attendance[today] || {}), [emp.id]: { ...(s.attendance[today]?.[emp.id] || {}), checkOut: new Date().toISOString() } },
      },
    }));
    toast(setToasts, "Checked out — see you next time!");
  };

  const hours = hoursForRecord(rec);

  return (
    <div className="space-y-5">
      <Card className="p-6 text-center">
        <div className="text-sm mb-1" style={{ color: T.inkSoft }}>
          {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
        </div>
        <div className="flex justify-center gap-10 my-5">
          <div>
            <div className="text-xs uppercase font-semibold" style={{ color: T.inkSoft }}>Check-in</div>
            <div className="text-2xl font-bold font-mono" style={{ color: T.ink }}>{fmtTime(rec?.checkIn)}</div>
          </div>
          <div>
            <div className="text-xs uppercase font-semibold" style={{ color: T.inkSoft }}>Check-out</div>
            <div className="text-2xl font-bold font-mono" style={{ color: T.ink }}>{fmtTime(rec?.checkOut)}</div>
          </div>
        </div>
        {!rec?.checkIn ? (
          <Button variant="accent" size="lg" className="w-full justify-center" onClick={checkIn}>Check In</Button>
        ) : !rec?.checkOut ? (
          <Button variant="primary" size="lg" className="w-full justify-center" onClick={checkOut}>Check Out</Button>
        ) : (
          <div className="py-2">
            <Stamp status="present" />
            <div className="text-sm mt-2" style={{ color: T.inkSoft }}>
              Worked {hours.toFixed(2)}h {hours > emp.standardHours ? `(+${(hours - emp.standardHours).toFixed(2)}h OT)` : ""}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function fmtTime(iso?: string | null) {
  if (!iso) return "--:--";
  const d = new Date(iso);
  let h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

/* ============================================================
   EMPLOYEE: HISTORY
   ============================================================ */
export function EmployeeHistory({ state, emp }: { state: AppState; emp: Employee }) {
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [start, end] = monthRange(month);
  const days = [];
  for (let d = start; d <= end && d <= todayStr(); d = addDays(d, 1)) {
    const status = getDayStatus(state, emp.id, d);
    if (status) days.push({ date: d, status, rec: state.attendance[d]?.[emp.id] });
  }
  const present = days.filter((d) => ["present", "late", "working"].includes(d.status)).length;
  const absent = days.filter((d) => d.status === "absent").length;
  const late = days.filter((d) => d.status === "late").length;
  const leave = days.filter((d) => d.status === "leave").length;
  const totalHours = days.reduce((s, d) => s + hoursForRecord(d.rec), 0);

  return (
    <div className="space-y-4">
      <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} style={{ width: 160 }} />
      <div className="grid grid-cols-4 gap-2">
        <StatCard icon={CheckCircle2} label="Present" value={present} color={T.success} />
        <StatCard icon={XCircle} label="Absent" value={absent} color={T.danger} />
        <StatCard icon={Clock} label="Late" value={late} color={T.warn} />
        <StatCard icon={Umbrella} label="Leave" value={leave} color={T.primary} />
      </div>
      <div className="text-sm" style={{ color: T.inkSoft }}>Total hours logged: <strong style={{ color: T.ink }}>{totalHours.toFixed(1)}h</strong></div>
      <Card className="overflow-hidden">
        {days.length === 0 ? (
          <div className="p-8 text-center text-sm" style={{ color: T.inkSoft }}>No attendance records for this month.</div>
        ) : (
          [...days].reverse().map((d, i) => (
            <div key={d.date} className="flex items-center justify-between px-4 py-2.5" style={{ borderBottom: i < days.length - 1 ? `1px dashed ${T.lineSoft}` : "none" }}>
              <div>
                <div className="text-sm font-medium" style={{ color: T.ink }}>{fmtDateHuman(d.date)}</div>
                <div className="text-xs font-mono" style={{ color: T.inkSoft }}>{fmtTime(d.rec?.checkIn)} – {fmtTime(d.rec?.checkOut)}</div>
              </div>
              <Stamp status={d.status} />
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

/* ============================================================
   EMPLOYEE: LEAVE
   ============================================================ */
export function EmployeeLeave({
  state,
  setState,
  emp,
  setToasts,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  emp: Employee;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const [type, setType] = useState<LeaveRequest["type"]>("casual");
  const [start, setStart] = useState(todayStr());
  const [end, setEnd] = useState(todayStr());
  const [reason, setReason] = useState("");

  const submit = () => {
    if (!reason.trim()) { toast(setToasts, "Please enter a reason", "danger"); return; }
    const leave: LeaveRequest = { id: uid(), employeeId: emp.id, employeeName: emp.name, type, start, end, reason, status: "pending", createdAt: Date.now() };
    setState((s) => ({ ...s, leaves: [leave, ...s.leaves] }));
    setReason("");
    toast(setToasts, "Leave request submitted");
  };

  const mine = state.leaves.filter((l) => l.employeeId === emp.id).sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h4 className="font-bold text-sm mb-3" style={{ color: T.primary }}>New Leave Request</h4>
        <Field label="Leave Type">
          <Select value={type} onChange={(e) => setType(e.target.value as LeaveRequest["type"])}>
            <option value="casual">Casual</option>
            <option value="sick">Sick</option>
            <option value="paid">Paid</option>
            <option value="unpaid">Unpaid</option>
            <option value="emergency">Emergency</option>
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start Date"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="End Date"><Input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></Field>
        </div>
        <Field label="Reason"><TextArea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <Button variant="primary" className="w-full justify-center" onClick={submit}>Submit Request</Button>
      </Card>

      <h4 className="font-bold text-sm" style={{ color: T.primary }}>My Leave History</h4>
      <Card className="overflow-hidden">
        {mine.length === 0 ? (
          <div className="p-6 text-center text-sm" style={{ color: T.inkSoft }}>No leave requests yet.</div>
        ) : (
          mine.map((l, i) => (
            <div key={l.id} className="px-4 py-3" style={{ borderBottom: i < mine.length - 1 ? `1px dashed ${T.lineSoft}` : "none" }}>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium" style={{ color: T.ink }}>{l.type} · {l.start} → {l.end}</span>
                <Stamp status={l.status === "pending" ? "working" : l.status === "approved" ? "present" : "absent"} />
              </div>
              <div className="text-xs italic mt-0.5" style={{ color: T.inkSoft }}>{l.reason}</div>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

/* ============================================================
   EMPLOYEE: PAYSLIPS
   ============================================================ */
export function EmployeePayslips({ state, emp }: { state: AppState; emp: Employee }) {
  const [detail, setDetail] = useState<Payslip | null>(null);
  const periods = Object.keys(state.payments).sort().reverse();
  const mySlips = (periods
    .map((p) => ({ period: p, slip: state.payments[p].slips.find((s) => s.employeeId === emp.id), paid: state.payments[p].statuses?.[emp.id]?.paid }))
    .filter((x) => Boolean(x.slip)) as { period: string; slip: Payslip; paid?: boolean }[]);

  return (
    <div className="space-y-3">
      {mySlips.length === 0 ? (
        <Card className="p-8 text-center text-sm" style={{ color: T.inkSoft }}>No payslips available yet.</Card>
      ) : (
        mySlips.map(({ period, slip, paid }) => (
          <Card key={period} className="p-4 cursor-pointer" onClick={() => setDetail(slip)}>
            <div className="flex justify-between items-center">
              <span className="font-semibold text-sm" style={{ color: T.ink }}>{fmtMonthHuman(period)}</span>
              <Stamp status={paid ? "present" : "working"} />
            </div>
            <div className="text-xs mt-1" style={{ color: T.inkSoft }}>
              Net {money(slip.netSalary)} · Present {slip.presentDays}d · OT {slip.overtimeHours}h
            </div>
          </Card>
        ))
      )}
      {detail && (
        <Modal title={`Payslip — ${fmtMonthHuman(detail.period)}`} onClose={() => setDetail(null)}>
          <div className="text-sm space-y-1">
            {[
              ["Present Days", detail.presentDays], ["Absent Days", detail.absentDays], ["Half Days", detail.halfDays],
              ["Paid Leave", detail.leavePaidDays], ["Total Hours", detail.totalHours], ["Overtime Hours", detail.overtimeHours],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between"><span style={{ color: T.inkSoft }}>{k}</span><span>{v}</span></div>
            ))}
            <div className="border-t my-2" style={{ borderColor: T.line }} />
            {[
              ["Basic Earned", detail.basicEarned], ["Overtime Pay", detail.overtimePay], ["Bonus", detail.bonus], ["Allowances", detail.allowances],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between"><span style={{ color: T.inkSoft }}>{k}</span><span className="font-mono">{money(v)}</span></div>
            ))}
            <div className="border-t my-2" style={{ borderColor: T.line }} />
            {[["Late Deduction", detail.lateDeduction], ["Leave Deduction", detail.leaveDeduction]].map(([k, v]) => (
              <div key={k} className="flex justify-between" style={{ color: T.danger }}><span>{k}</span><span className="font-mono">-{money(v)}</span></div>
            ))}
            <div className="border-t-2 mt-2 pt-2 flex justify-between font-bold text-base" style={{ borderColor: T.primary, color: T.ink }}>
              <span>NET SALARY</span><span className="font-mono">{money(detail.netSalary)}</span>
            </div>
          </div>
          <Button variant="primary" className="w-full justify-center mt-4" onClick={() => printPayslip(detail, emp, state.settings.shopName)}>
            <Printer size={14} /> Print / Save PDF
          </Button>
        </Modal>
      )}
    </div>
  );
}

/* ============================================================
   EMPLOYEE: PROFILE
   ============================================================ */
export function EmployeeProfile({
  setState,
  emp,
  setToasts,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  emp: Employee;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const [f, setF] = useState({ mobile: emp.mobile, address: emp.address, emergencyName: emp.emergencyName, emergencyPhone: emp.emergencyPhone });
  const save = () => {
    setState((s) => ({ ...s, employees: s.employees.map((e) => (e.id === emp.id ? { ...e, ...f } : e)) }));
    toast(setToasts, "Profile updated");
  };
  return (
    <Card className="p-5">
      <div className="flex justify-center mb-5">
        <div className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold" style={{ backgroundColor: T.primaryTint, color: T.primary }}>
          {emp.name[0]}
        </div>
      </div>
      <Field label="Mobile Number"><Input value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} /></Field>
      <Field label="Address"><Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
      <h4 className="text-xs font-bold uppercase tracking-wide mb-2 mt-4" style={{ color: T.primary }}>Emergency Contact</h4>
      <Field label="Contact Name"><Input value={f.emergencyName} onChange={(e) => setF({ ...f, emergencyName: e.target.value })} /></Field>
      <Field label="Contact Number"><Input value={f.emergencyPhone} onChange={(e) => setF({ ...f, emergencyPhone: e.target.value })} /></Field>
      <Button variant="primary" className="w-full justify-center mt-2" onClick={save}><Save size={15} /> Save Changes</Button>
    </Card>
  );
}

/* ============================================================
   EMPLOYEE APP
   ============================================================ */
export function EmployeeApp({
  state,
  setState,
  empId,
  onSignOut,
  setToasts,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  empId: string;
  onSignOut: () => void;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const [tab, setTab] = useState("home");
  const emp = state.employees.find((e) => e.id === empId);
  if (!emp) return null;

  const tabs = [
    { key: "home", label: "Home", icon: Home },
    { key: "history", label: "History", icon: History },
    { key: "leave", label: "Leave", icon: Umbrella },
    { key: "payslips", label: "Payslips", icon: Receipt },
    { key: "profile", label: "Profile", icon: User },
  ];

  return (
    <Shell title={emp.name} subtitle={emp.designation} onSignOut={onSignOut} tabs={tabs} activeTab={tab} setActiveTab={setTab}>
      {tab === "home" && <EmployeeHome state={state} setState={setState} emp={emp} setToasts={setToasts} />}
      {tab === "history" && <EmployeeHistory state={state} emp={emp} />}
      {tab === "leave" && <EmployeeLeave state={state} setState={setState} emp={emp} setToasts={setToasts} />}
      {tab === "payslips" && <EmployeePayslips state={state} emp={emp} />}
      {tab === "profile" && <EmployeeProfile state={state} setState={setState} emp={emp} setToasts={setToasts} />}
    </Shell>
  );
}
