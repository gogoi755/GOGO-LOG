import * as XLSX from "xlsx";
import { AppState, Employee, AttendanceRecord, Settings, Payslip } from "../types";

/* ============================================================
   THEME — Colorful, Modern, and High Contrast
   ============================================================ */
export const T = {
  paper: "#F3F4F6",
  paperCard: "#FFFFFF",
  paperCardAlt: "#F8FAFC",
  ink: "#0F172A",
  inkSoft: "#475569",
  line: "#E2E8F0",
  lineSoft: "#F1F5F9",
  primary: "#4F46E5",
  primarySoft: "#6366F1",
  primaryTint: "#EEF2FF",
  accent: "#059669",
  accentTint: "#ECFDF5",
  success: "#10B981",
  successTint: "#D1FAE5",
  warn: "#F59E0B",
  warnTint: "#FEF3C7",
  danger: "#EF4444",
  dangerTint: "#FEE2E2",
  purple: "#8B5CF6",
  purpleTint: "#F5F3FF",
  cyan: "#0284C7",
  cyanTint: "#E0F2FE",
  pink: "#EC4899",
  pinkTint: "#FDF2F8",
};

export const STORAGE_KEY = "gogolog_state_v1";
export const displaySerif = "system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif";
export const mono = "ui-monospace, 'SF Mono', 'Cascadia Code', Consolas, monospace";

/* ============================================================
   DATE / FORMAT HELPERS
   ============================================================ */
export const pad = (n: number) => String(n).padStart(2, "0");

export const dateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayStr = () => dateStr(new Date());

export const parseDate = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (s: string, n: number) => {
  const d = parseDate(s);
  d.setDate(d.getDate() + n);
  return dateStr(d);
};

export const monthRange = (periodYYYYMM: string): [string, string] => {
  const [y, m] = periodYYYYMM.split("-").map(Number);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0);
  return [dateStr(start), dateStr(end)];
};

export const fmtTime = (iso?: string | null) => {
  if (!iso) return "--:--";
  const d = new Date(iso);
  let h = d.getHours();
  const m = pad(d.getMinutes());
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
};

export const currentTimeFormatted = () => {
  const d = new Date();
  let h = d.getHours();
  const m = pad(d.getMinutes());
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
};

export const fmtDateHuman = (s: string) =>
  parseDate(s).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

export const fmtMonthHuman = (periodYYYYMM: string) => {
  const [y, m] = periodYYYYMM.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
};

export const money = (n: number) =>
  "₹" + (Number(n) || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const isSunday = (s: string) => parseDate(s).getDay() === 0;

/* ============================================================
   STATUS LOGIC
   ============================================================ */
export const STATUS_META: Record<string, { label: string; color: string; tint: string }> = {
  present: { label: "Present", color: "#059669", tint: "#ECFDF5" },
  late: { label: "Late", color: "#D97706", tint: "#FEF3C7" },
  "half-day": { label: "Half Day", color: "#EA580C", tint: "#FFEDD5" },
  absent: { label: "Absent", color: "#E11D48", tint: "#FFE4E6" },
  leave: { label: "On Leave", color: "#7C3AED", tint: "#F5F3FF" },
  working: { label: "Working", color: "#0284C7", tint: "#E0F2FE" },
};

export function computeStatus(rec: AttendanceRecord | undefined, emp: Employee | undefined, settings: Settings) {
  if (!rec) return null;
  if (rec.manualStatus) return rec.manualStatus;
  if (!rec.checkIn) return null;
  if (rec.checkIn && !rec.checkOut) return "working";
  const inTime = new Date(rec.checkIn);
  const outTime = new Date(rec.checkOut);
  const hours = (outTime.getTime() - inTime.getTime()) / 3600000;
  const standardHours = emp?.standardHours || settings.standardHours;
  const [sh, sm] = settings.checkInTime.split(":").map(Number);
  const standardIn = new Date(inTime);
  standardIn.setHours(sh, sm + settings.graceMinutes, 0, 0);
  if (hours < standardHours / 2) return "half-day";
  if (inTime > standardIn) return "late";
  return "present";
}

export function getDayStatus(state: AppState, employeeId: string, ds: string) {
  const rec = state.attendance[ds]?.[employeeId];
  const emp = state.employees.find((e) => e.id === employeeId);
  const computed = computeStatus(rec, emp, state.settings);
  if (computed) return computed;
  const onLeave = state.leaves.find(
    (l) => l.employeeId === employeeId && l.status === "approved" && ds >= l.start && ds <= l.end
  );
  if (onLeave) return "leave";
  if (ds < todayStr()) return "absent";
  return null;
}

export function hoursForRecord(rec?: AttendanceRecord) {
  if (!rec?.checkIn || !rec?.checkOut) return 0;
  return (new Date(rec.checkOut).getTime() - new Date(rec.checkIn).getTime()) / 3600000;
}

/* ============================================================
   PAYROLL CALCULATOR
   ============================================================ */
export function calcPayslip(emp: Employee, state: AppState, periodStart: string, periodEnd: string): Payslip {
  let presentDays = 0,
    absentDays = 0,
    halfDays = 0,
    leavePaidDays = 0,
    leaveUnpaidDays = 0,
    lateCount = 0,
    totalHours = 0,
    overtimeHours = 0,
    workingDays = 0;

  const today = todayStr();
  for (let ds = periodStart; ds <= periodEnd; ds = addDays(ds, 1)) {
    if (!isSunday(ds)) workingDays++;
    if (ds > today) continue;
    const status = getDayStatus(state, emp.id, ds);
    const rec = state.attendance[ds]?.[emp.id];
    if (status === "present" || status === "working") presentDays++;
    else if (status === "late") {
      presentDays++;
      lateCount++;
    } else if (status === "half-day") {
      halfDays++;
      presentDays += 0.5;
    } else if (status === "leave") {
      const leave = state.leaves.find(
        (l) => l.employeeId === emp.id && l.status === "approved" && ds >= l.start && ds <= l.end
      );
      if (leave?.type === "unpaid") leaveUnpaidDays++;
      else leavePaidDays++;
    } else if (status === "absent") absentDays++;

    const h = hoursForRecord(rec);
    totalHours += h;
    overtimeHours += Math.max(0, h - (emp.standardHours || 8));
  }

  const perDayRate =
    emp.salaryType === "daily" ? emp.dailyWage || 0 : (emp.basicSalary || 0) / (workingDays || 1);

  let basicEarned = 0;
  if (emp.salaryType === "monthly") basicEarned = (emp.basicSalary || 0) * ((presentDays + leavePaidDays) / (workingDays || 1));
  else if (emp.salaryType === "daily") basicEarned = (emp.dailyWage || 0) * presentDays;
  else if (emp.salaryType === "hourly") basicEarned = (emp.hourlyRate || 0) * totalHours;
  else if (emp.salaryType === "contract") basicEarned = emp.basicSalary || 0;

  const overtimePay = overtimeHours * (emp.otRate || 0);
  const lateDeduction = lateCount > 3 ? (lateCount - 3) * perDayRate * 0.25 : 0;
  const leaveDeduction = leaveUnpaidDays * perDayRate;
  const bonus = emp.bonus || 0;
  const allowances = emp.allowances || 0;
  const net = basicEarned + overtimePay + bonus + allowances - lateDeduction - leaveDeduction;

  return {
    employeeId: emp.id,
    employeeName: emp.name,
    period: periodStart.slice(0, 7),
    presentDays,
    absentDays,
    halfDays,
    leavePaidDays,
    leaveUnpaidDays,
    lateCount,
    totalHours: Math.round(totalHours * 100) / 100,
    overtimeHours: Math.round(overtimeHours * 100) / 100,
    basicEarned: Math.round(basicEarned),
    overtimePay: Math.round(overtimePay),
    bonus: Math.round(bonus),
    allowances: Math.round(allowances),
    lateDeduction: Math.round(lateDeduction),
    leaveDeduction: Math.round(leaveDeduction),
    netSalary: Math.round(net),
  };
}

/* ============================================================
   PERSISTENCE DEFAULT SEED
   ============================================================ */
export const DEFAULT_SETTINGS: Settings = {
  shopName: "My Shop",
  shopId: "gogolog",
  ownerId: "owner",
  ownerPassword: "1234",
  checkInTime: "09:30",
  checkOutTime: "19:00",
  graceMinutes: 10,
  standardHours: 8,
  ownerPin: "1234",
};

export function seedState(customShopId = "gogolog", customOwnerId = "owner", customPassword = "1234", customShopName = "My Shop"): AppState {
  const emps: Employee[] = [
    { id: uid(), employeeCode: "EMP001", name: "Asha Rao", pin: "1234", mobile: "9876543210", address: "12 MG Road", department: "Sales", designation: "Sales Associate", doj: "2023-03-01", salaryType: "monthly", basicSalary: 18000, dailyWage: 700, hourlyRate: 100, standardHours: 8, otRate: 120, bonus: 0, allowances: 1000, emergencyName: "Ravi Rao", emergencyPhone: "9876500000", status: "active", photo: null },
    { id: uid(), employeeCode: "EMP002", name: "Farhan Sheikh", pin: "1234", mobile: "9876500001", address: "45 Park Street", department: "Warehouse", designation: "Stock Handler", doj: "2022-11-15", salaryType: "daily", basicSalary: 0, dailyWage: 650, hourlyRate: 85, standardHours: 8, otRate: 100, bonus: 0, allowances: 0, emergencyName: "Nafisa Sheikh", emergencyPhone: "9876500002", status: "active", photo: null },
    { id: uid(), employeeCode: "EMP003", name: "Priya Nair", pin: "1234", mobile: "9876500003", address: "8 Church Lane", department: "Sales", designation: "Cashier", doj: "2024-01-10", salaryType: "hourly", basicSalary: 0, dailyWage: 0, hourlyRate: 110, standardHours: 7, otRate: 130, bonus: 0, allowances: 500, emergencyName: "Meena Nair", emergencyPhone: "9876500004", status: "active", photo: null },
  ];
  return {
    employees: emps,
    attendance: {},
    leaves: [],
    payments: {},
    broadcasts: [
      {
        id: uid(),
        title: "Welcome to our Shop Portal!",
        message: "Welcome team! Please make sure to record your daily tasks and check inventory during your shift. Have a wonderful and productive day!",
        priority: "normal",
        targetType: "all",
        targetName: "All Staff",
        senderName: customShopName || "Store Owner",
        createdAt: Date.now() - 3600000 * 2,
        readBy: [],
        hasTask: true,
        taskDetails: {
          taskText: "Daily opening check & shelf organization",
          dueDate: todayStr(),
          dueTime: "18:00",
          priority: "normal",
          completedBy: [],
        },
      },
    ],
    settings: {
      ...DEFAULT_SETTINGS,
      shopName: customShopName,
      shopId: customShopId,
      ownerId: customOwnerId,
      ownerPassword: customPassword,
      ownerPin: customPassword,
    },
    auditLog: [],
  };
}

/* ============================================================
   EXPORTS AND PRINT HELPERS
   ============================================================ */
export function downloadBlob(content: string | ArrayBuffer, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function toCsv(rows: Record<string, any>[]) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const esc = (v: any) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\n");
}

export function exportExcel(rows: Record<string, any>[], filename: string, sheetName = "Sheet1") {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  downloadBlob(out, filename, "application/octet-stream");
}

export function printPayslip(payslip: Payslip, emp: Employee | undefined, shopName: string) {
  if (!emp) return;
  const rows: [string, any][] = [
    ["Present Days", payslip.presentDays],
    ["Half Days", payslip.halfDays],
    ["Absent Days", payslip.absentDays],
    ["Paid Leave", payslip.leavePaidDays],
    ["Unpaid Leave", payslip.leaveUnpaidDays],
    ["Total Hours", payslip.totalHours],
    ["Overtime Hours", payslip.overtimeHours],
  ];
  const earn: [string, any][] = [
    ["Basic Earned", payslip.basicEarned],
    ["Overtime Pay", payslip.overtimePay],
    ["Bonus", payslip.bonus],
    ["Allowances", payslip.allowances],
  ];
  const ded: [string, any][] = [
    ["Late Deduction", payslip.lateDeduction],
    ["Leave Deduction", payslip.leaveDeduction],
  ];
  const rowsHtml = (arr: [string, any][]) =>
    arr.map(([k, v]) => `<tr><td style="padding:4px 0;color:#6B6552">${k}</td><td style="padding:4px 0;text-align:right;font-family:monospace">${typeof v === "number" && !k.includes("Days") && !k.includes("Hours") ? "₹" + v.toLocaleString() : v}</td></tr>`).join("");
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`
    <html><head><title>Payslip - ${emp.name}</title></head>
    <body style="font-family: Georgia, serif; padding: 40px; color:#23261F; max-width:600px; margin:0 auto;">
      <h1 style="font-size:20px;border-bottom:2px solid #1E3D34;padding-bottom:10px;">${shopName}</h1>
      <h2 style="font-size:16px;color:#1E3D34;">Payslip — ${fmtMonthHuman(payslip.period)}</h2>
      <p><strong>${emp.name}</strong> (${emp.employeeCode}) · ${emp.designation}</p>
      <table style="width:100%;border-collapse:collapse;margin-top:20px;font-size:14px;">${rowsHtml(rows)}</table>
      <h3 style="margin-top:20px;font-size:14px;color:#1E3D34;">Earnings</h3>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">${rowsHtml(earn)}</table>
      <h3 style="margin-top:20px;font-size:14px;color:#9B2C2C;">Deductions</h3>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">${rowsHtml(ded)}</table>
      <table style="width:100%;border-collapse:collapse;font-size:18px;margin-top:20px;border-top:2px solid #1E3D34;padding-top:10px;">
        <tr><td style="padding-top:10px;font-weight:bold;">NET SALARY</td><td style="padding-top:10px;text-align:right;font-weight:bold;font-family:monospace;">₹${payslip.netSalary.toLocaleString()}</td></tr>
      </table>
      <script>window.print();</script>
    </body></html>
  `);
  win.document.close();
}
