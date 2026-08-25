export interface Employee {
  id: string;
  employeeCode: string;
  name: string;
  mobile: string;
  address: string;
  department: string;
  designation: string;
  doj: string;
  salaryType: "monthly" | "daily" | "hourly" | "contract";
  basicSalary: number;
  dailyWage: number;
  hourlyRate: number;
  standardHours: number;
  otRate: number;
  bonus: number;
  allowances: number;
  emergencyName: string;
  emergencyPhone: string;
  status: "active" | "inactive";
  photo?: string | null;
}

export interface AttendanceRecord {
  checkIn?: string | null;
  checkOut?: string | null;
  manualStatus?: "present" | "late" | "half-day" | "absent" | "leave" | "working" | null;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  type: "casual" | "sick" | "paid" | "unpaid" | "emergency";
  start: string;
  end: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  createdAt: number;
}

export interface Payslip {
  employeeId: string;
  employeeName: string;
  period: string; // YYYY-MM
  presentDays: number;
  absentDays: number;
  halfDays: number;
  leavePaidDays: number;
  leaveUnpaidDays: number;
  lateCount: number;
  totalHours: number;
  overtimeHours: number;
  basicEarned: number;
  overtimePay: number;
  bonus: number;
  allowances: number;
  lateDeduction: number;
  leaveDeduction: number;
  netSalary: number;
}

export interface PaymentStatus {
  paid: boolean;
  method?: string;
  ref?: string;
  date?: number;
}

export interface PeriodPaymentData {
  slips: Payslip[];
  statuses: Record<string, PaymentStatus>;
}

export interface Settings {
  shopName: string;
  checkInTime: string;
  checkOutTime: string;
  graceMinutes: number;
  standardHours: number;
  ownerPin: string;
}

export interface AuditLogItem {
  id: string;
  action: string;
  targetId: string;
  details: string;
  ts: number;
}

export interface AppState {
  employees: Employee[];
  attendance: Record<string, Record<string, AttendanceRecord>>; // dateStr -> employeeId -> record
  leaves: LeaveRequest[];
  payments: Record<string, PeriodPaymentData>; // periodYYYYMM -> PeriodPaymentData
  settings: Settings;
  auditLog: AuditLogItem[];
}

export interface Session {
  role: "owner" | "employee";
  employeeId?: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  kind?: "success" | "danger" | "warn";
}
