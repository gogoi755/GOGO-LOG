import React, { ReactNode, ComponentPropsWithoutRef } from "react";
import { X, LogOut, LucideIcon } from "lucide-react";
import { T, displaySerif, STATUS_META } from "../utils/helpers";
import { ToastMessage } from "../types";
import { LogoIcon } from "./Logo";

export function Stamp({ status }: { status?: string | null }) {
  if (!status) return <span className="text-xs" style={{ color: T.inkSoft }}>—</span>;
  const meta = STATUS_META[status] || { label: status, color: T.inkSoft, tint: T.lineSoft };
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-sm"
      style={{
        color: meta.color,
        backgroundColor: meta.tint,
        border: `1px solid ${meta.color}55`,
        letterSpacing: "0.08em",
      }}
    >
      {meta.label}
    </span>
  );
}

export type CardProps = ComponentPropsWithoutRef<"div"> & {
  children?: ReactNode;
};

export function Card({ children, className = "", style = {}, onClick, ...rest }: CardProps) {
  return (
    <div
      onClick={onClick}
      className={`rounded-md ${className}`}
      style={{ backgroundColor: T.paperCard, border: `1px solid ${T.line}`, ...style }}
      {...rest}
    >
      {children}
    </div>
  );
}

export type ButtonProps = ComponentPropsWithoutRef<"button"> & {
  variant?: "primary" | "accent" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
};

export function Button({ children, variant = "primary", size = "md", className = "", ...rest }: ButtonProps) {
  const styles = {
    primary: { backgroundColor: T.primary, color: "#FFFFFF", border: `1px solid ${T.primary}` },
    accent: { backgroundColor: T.accent, color: "#FFFFFF", border: `1px solid ${T.accent}` },
    ghost: { backgroundColor: "transparent", color: T.ink, border: `1px solid ${T.line}` },
    danger: { backgroundColor: "transparent", color: T.danger, border: `1px solid ${T.danger}55` },
  };
  const sizes = { sm: "px-2.5 py-1 text-xs", md: "px-4 py-2 text-sm", lg: "px-5 py-3 text-base" };
  return (
    <button
      className={`rounded-md font-semibold inline-flex items-center gap-1.5 transition-opacity hover:opacity-90 disabled:opacity-40 ${sizes[size]} ${className}`}
      style={styles[variant]}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block mb-3">
      <span className="block text-xs font-semibold mb-1 uppercase tracking-wide" style={{ color: T.inkSoft }}>
        {label}
      </span>
      {children}
    </label>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: 4,
  border: `1px solid ${T.line}`,
  backgroundColor: "#FFFFFF",
  color: T.ink,
  fontSize: 14,
  outline: "none",
};

export function Input(props: ComponentPropsWithoutRef<"input">) {
  return <input {...props} style={{ ...inputStyle, ...(props.style || {}) }} />;
}

export function Select(props: ComponentPropsWithoutRef<"select">) {
  return <select {...props} style={{ ...inputStyle, ...(props.style || {}) }} />;
}

export function TextArea(props: ComponentPropsWithoutRef<"textarea">) {
  return <textarea {...props} style={{ ...inputStyle, ...(props.style || {}) }} />;
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: "rgba(15, 23, 42, 0.4)" }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${wide ? "max-w-2xl" : "max-w-md"} max-h-[88vh] overflow-y-auto rounded-lg shadow-xl`}
        style={{ backgroundColor: T.paperCard, border: `1px solid ${T.line}` }}
      >
        <div
          className="flex items-center justify-between px-5 py-4 sticky top-0 z-10"
          style={{ backgroundColor: T.paperCard, borderBottom: `1px solid ${T.line}` }}
        >
          <h3 className="font-bold text-lg" style={{ fontFamily: displaySerif, color: T.primary }}>
            {title}
          </h3>
          <button onClick={onClose} style={{ color: T.inkSoft }}>
            <X size={20} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function StatCard({
  icon: Icon,
  label,
  value,
  color = T.primary,
  sub,
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  color?: string;
  sub?: string;
}) {
  return (
    <Card className="p-4 transition-all hover:shadow-md relative overflow-hidden" style={{ borderTop: `3px solid ${color}` }}>
      <div className="flex items-center justify-between mb-2">
        <div className="p-2 rounded-lg" style={{ backgroundColor: `${color}18` }}>
          <Icon size={18} color={color} />
        </div>
      </div>
      <div className="text-2xl font-extrabold" style={{ color: T.ink }}>
        {value}
      </div>
      <div className="text-xs font-semibold mt-1" style={{ color: T.inkSoft }}>
        {label}
      </div>
      {sub && (
        <div className="text-[11px] font-medium mt-0.5" style={{ color: T.inkSoft }}>
          {sub}
        </div>
      )}
    </Card>
  );
}

export function toast(setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>, message: string, kind: "success" | "danger" | "warn" = "success") {
  const id = Math.random().toString(36).slice(2, 10);
  setToasts((t) => [...t, { id, message, kind }]);
  setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000);
}

export function Toasts({ toasts }: { toasts: ToastMessage[] }) {
  return (
    <div className="fixed bottom-4 right-4 z-[100] space-y-2">
      {toasts.map((t) => {
        const bg = t.kind === "danger" ? "#EF4444" : t.kind === "warn" ? "#F59E0B" : "#10B981";
        return (
          <div
            key={t.id}
            className="px-4 py-2.5 rounded-lg shadow-xl text-sm font-semibold text-white flex items-center gap-2"
            style={{ backgroundColor: bg }}
          >
            {t.message}
          </div>
        );
      })}
    </div>
  );
}

interface TabItem {
  key: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

export function Shell({
  title,
  subtitle,
  onSignOut,
  right,
  children,
  tabs,
  activeTab,
  setActiveTab,
}: {
  title: string;
  subtitle?: string;
  onSignOut: () => void;
  right?: ReactNode;
  children: ReactNode;
  tabs?: TabItem[];
  activeTab?: string;
  setActiveTab?: (k: string) => void;
}) {
  return (
    <div className="min-h-screen" style={{ backgroundColor: T.paper }}>
      <header
        className="sticky top-0 z-30 px-4 sm:px-6 py-3.5 flex items-center justify-between shadow-sm"
        style={{
          background: "linear-gradient(135deg, #4F46E5 0%, #6366F1 50%, #7C3AED 100%)",
          color: "#fff",
        }}
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm p-1">
            <LogoIcon size={32} />
          </div>
          <div>
            <div className="font-bold text-base leading-tight tracking-tight">
              {title}
            </div>
            {subtitle && <div className="text-xs text-white/80 leading-tight mt-0.5">{subtitle}</div>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {right}
          <button
            onClick={onSignOut}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            title="Sign out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>
      {tabs && setActiveTab && (
        <nav
          className="flex overflow-x-auto sticky z-20 px-3 sm:px-6 gap-1 shadow-xs"
          style={{ top: 58, backgroundColor: T.paperCard, borderBottom: `1px solid ${T.line}` }}
        >
          {tabs.map((t) => {
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setActiveTab(t.key)}
                className="flex items-center gap-2 px-3.5 py-3 text-sm font-semibold whitespace-nowrap transition-all rounded-t-lg my-0.5"
                style={{
                  color: isActive ? "#4F46E5" : T.inkSoft,
                  backgroundColor: isActive ? "#EEF2FF" : "transparent",
                  borderBottom: isActive ? "3px solid #4F46E5" : "3px solid transparent",
                }}
              >
                <t.icon size={16} color={isActive ? "#4F46E5" : T.inkSoft} />
                <span>{t.label}</span>
                {!!t.badge && t.badge > 0 && (
                  <span
                    className="ml-1 px-2 py-0.5 rounded-full text-[11px] font-bold shadow-2xs"
                    style={{ backgroundColor: "#EF4444", color: "#FFFFFF" }}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      )}
      <main className="p-4 sm:p-6 max-w-6xl mx-auto">{children}</main>
    </div>
  );
}
