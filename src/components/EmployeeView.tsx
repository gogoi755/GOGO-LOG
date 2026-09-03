import React, { useState, useEffect } from "react";
import {
  CheckCircle2, XCircle, Clock, Umbrella, History, Receipt, User,
  Printer, Home, Save, Plus, Trash2, Edit2, CheckSquare, Square,
  ListTodo, Sparkles, ChevronDown, ChevronUp, Film, Megaphone,
  BadgeAlert, AlertCircle, Eye, Check, Bell
} from "lucide-react";
import {
  T, todayStr, addDays, getDayStatus, hoursForRecord, money, uid,
  fmtDateHuman, fmtMonthHuman, monthRange, printPayslip, currentTimeFormatted
} from "../utils/helpers";
import { AppState, Employee, LeaveRequest, Payslip, ToastMessage, DailyTask, BroadcastMessage } from "../types";
import { Card, Button, Field, Input, Select, TextArea, Modal, StatCard, Stamp, Shell, toast } from "./UI";

/* ============================================================
   EMPLOYEE: HOME (check in/out & daily tasks)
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
  const tasks: DailyTask[] = rec?.tasks || [];

  const [taskText, setTaskText] = useState("");
  const [taskTime, setTaskTime] = useState(currentTimeFormatted());
  const [editingTask, setEditingTask] = useState<DailyTask | null>(null);
  const [editTaskText, setEditTaskText] = useState("");
  const [editTaskTime, setEditTaskTime] = useState("");

  const checkIn = () => {
    setState((s) => ({
      ...s,
      attendance: {
        ...s.attendance,
        [today]: {
          ...(s.attendance[today] || {}),
          [emp.id]: {
            ...(s.attendance[today]?.[emp.id] || {}),
            checkIn: new Date().toISOString(),
          },
        },
      },
    }));
    toast(setToasts, "Checked in — have a great shift!");
  };

  const checkOut = () => {
    setState((s) => ({
      ...s,
      attendance: {
        ...s.attendance,
        [today]: {
          ...(s.attendance[today] || {}),
          [emp.id]: {
            ...(s.attendance[today]?.[emp.id] || {}),
            checkOut: new Date().toISOString(),
          },
        },
      },
    }));
    toast(setToasts, "Checked out — see you next time!");
  };

  const updateTasksInState = (updatedTasks: DailyTask[]) => {
    setState((s) => ({
      ...s,
      attendance: {
        ...s.attendance,
        [today]: {
          ...(s.attendance[today] || {}),
          [emp.id]: {
            ...(s.attendance[today]?.[emp.id] || {}),
            tasks: updatedTasks,
          },
        },
      },
    }));
  };

  // Filter broadcasts targeting this employee
  const myBroadcasts = (state.broadcasts || []).filter(
    (b) =>
      b.targetType === "all" ||
      (b.targetType === "employee" && b.targetId === emp.id) ||
      (b.targetType === "department" && b.targetId === emp.department)
  );

  // Auto-sync any broadcast tasks assigned for today into today's tasks
  useEffect(() => {
    const broadcastsWithTasks = myBroadcasts.filter((b) => {
      if (!b.hasTask || !b.taskDetails) return false;
      const isToday = !b.taskDetails.dueDate || b.taskDetails.dueDate === today;
      return isToday;
    });

    const currentTasks = state.attendance[today]?.[emp.id]?.tasks || [];
    let needsUpdate = false;
    const mergedTasks = [...currentTasks];

    broadcastsWithTasks.forEach((b) => {
      const alreadyExists = mergedTasks.some(
        (t) => t.broadcastId === b.id || (t.assignedBy === "owner" && t.text === b.taskDetails?.taskText)
      );
      if (!alreadyExists && b.taskDetails) {
        needsUpdate = true;
        mergedTasks.push({
          id: uid(),
          number: mergedTasks.length + 1,
          text: b.taskDetails.taskText,
          time: b.taskDetails.dueTime || "18:00",
          completed: (b.taskDetails.completedBy || []).includes(emp.id),
          createdAt: Date.now(),
          assignedBy: "owner",
          priority: b.taskDetails.priority,
          broadcastId: b.id,
          dueDate: today,
          dueTime: b.taskDetails.dueTime,
        });
      }
    });

    if (needsUpdate) {
      setState((s) => ({
        ...s,
        attendance: {
          ...s.attendance,
          [today]: {
            ...(s.attendance[today] || {}),
            [emp.id]: {
              ...(s.attendance[today]?.[emp.id] || {}),
              tasks: mergedTasks,
            },
          },
        },
      }));
    }
  }, [state.broadcasts, today, emp.id, emp.department]);

  const markBroadcastRead = (broadcastId: string) => {
    setState((s) => ({
      ...s,
      broadcasts: (s.broadcasts || []).map((b) =>
        b.id === broadcastId
          ? {
              ...b,
              readBy: Array.from(new Set([...(b.readBy || []), emp.id])),
            }
          : b
      ),
    }));
    toast(setToasts, "Notice marked as acknowledged", "success");
  };

  const toggleBroadcastTaskFromCard = (b: BroadcastMessage) => {
    if (!b.hasTask || !b.taskDetails) return;
    const completedBy = b.taskDetails.completedBy || [];
    const isDone = completedBy.includes(emp.id);
    const updatedCompletedBy = isDone
      ? completedBy.filter((id) => id !== emp.id)
      : [...completedBy, emp.id];

    // Toggle matching task in attendance for today
    const existingRec = state.attendance[today]?.[emp.id] || {};
    const existingTasks: DailyTask[] = existingRec.tasks || [];
    let taskFound = false;
    const updatedTasks = existingTasks.map((t) => {
      if (t.broadcastId === b.id || t.text === b.taskDetails?.taskText) {
        taskFound = true;
        return { ...t, completed: !isDone };
      }
      return t;
    });

    if (!taskFound && !isDone) {
      updatedTasks.push({
        id: uid(),
        number: existingTasks.length + 1,
        text: b.taskDetails.taskText,
        time: b.taskDetails.dueTime || currentTimeFormatted(),
        completed: true,
        createdAt: Date.now(),
        assignedBy: "owner",
        priority: b.taskDetails.priority,
        broadcastId: b.id,
        dueDate: today,
        dueTime: b.taskDetails.dueTime,
      });
    }

    setState((s) => ({
      ...s,
      broadcasts: (s.broadcasts || []).map((msg) =>
        msg.id === b.id
          ? {
              ...msg,
              readBy: Array.from(new Set([...(msg.readBy || []), emp.id])),
              taskDetails: msg.taskDetails
                ? { ...msg.taskDetails, completedBy: updatedCompletedBy }
                : undefined,
            }
          : msg
      ),
      attendance: {
        ...s.attendance,
        [today]: {
          ...(s.attendance[today] || {}),
          [emp.id]: {
            ...existingRec,
            tasks: updatedTasks,
          },
        },
      },
    }));

    toast(
      setToasts,
      !isDone ? "Owner task marked as completed!" : "Task marked as pending",
      "success"
    );
  };

  const addTask = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!taskText.trim()) {
      toast(setToasts, "Please enter task description", "warn");
      return;
    }

    const nextNum = tasks.length + 1;
    const newTask: DailyTask = {
      id: uid(),
      number: nextNum,
      text: taskText.trim(),
      time: taskTime.trim() || currentTimeFormatted(),
      completed: false,
      createdAt: Date.now(),
      assignedBy: "self",
    };

    const newTasks = [...tasks, newTask];
    updateTasksInState(newTasks);
    setTaskText("");
    setTaskTime(currentTimeFormatted());
    toast(setToasts, `Task #${nextNum} logged!`, "success");
  };

  const toggleTask = (taskId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask) return;
    const newCompleted = !targetTask.completed;
    const newTasks = tasks.map((t) =>
      t.id === taskId ? { ...t, completed: newCompleted } : t
    );

    let updatedBroadcasts = state.broadcasts;
    if (targetTask.broadcastId && updatedBroadcasts) {
      updatedBroadcasts = updatedBroadcasts.map((b) => {
        if (b.id === targetTask.broadcastId && b.taskDetails) {
          const prevCompleted = b.taskDetails.completedBy || [];
          const nextCompleted = newCompleted
            ? Array.from(new Set([...prevCompleted, emp.id]))
            : prevCompleted.filter((id) => id !== emp.id);
          return {
            ...b,
            taskDetails: {
              ...b.taskDetails,
              completedBy: nextCompleted,
            },
          };
        }
        return b;
      });
    }

    setState((s) => ({
      ...s,
      broadcasts: updatedBroadcasts || s.broadcasts,
      attendance: {
        ...s.attendance,
        [today]: {
          ...(s.attendance[today] || {}),
          [emp.id]: {
            ...(s.attendance[today]?.[emp.id] || {}),
            tasks: newTasks,
          },
        },
      },
    }));
  };

  const deleteTask = (taskId: string) => {
    const filtered = tasks.filter((t) => t.id !== taskId);
    // Auto-renumber remaining tasks sequentially 1, 2, 3...
    const renumbered = filtered.map((t, idx) => ({ ...t, number: idx + 1 }));
    updateTasksInState(renumbered);
    toast(setToasts, "Task deleted", "danger");
  };

  const startEdit = (t: DailyTask) => {
    setEditingTask(t);
    setEditTaskText(t.text);
    setEditTaskTime(t.time || currentTimeFormatted());
  };

  const saveEdit = () => {
    if (!editingTask) return;
    if (!editTaskText.trim()) {
      toast(setToasts, "Task description cannot be empty", "warn");
      return;
    }
    const updated = tasks.map((t) =>
      t.id === editingTask.id
        ? { ...t, text: editTaskText.trim(), time: editTaskTime.trim() || t.time }
        : t
    );
    updateTasksInState(updated);
    setEditingTask(null);
    toast(setToasts, `Task #${editingTask.number} updated`, "success");
  };

  const hours = hoursForRecord(rec);
  const isWorking = Boolean(rec?.checkIn && !rec?.checkOut);
  const completedCount = tasks.filter((t) => t.completed).length;

  const quickPills = [
    "Stock Arrangement",
    "Billing & Cash Counter",
    "Customer Support",
    "Inventory Count",
    "Shelf Cleaning & Organize",
    "Order Packaging",
  ];

  return (
    <div className="space-y-5">
      {/* Broadcast Announcements & Tasks from Owner */}
      {myBroadcasts.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-indigo-600 text-white shadow-xs">
                <Megaphone size={16} />
              </span>
              <h3 className="font-bold text-sm uppercase tracking-wide text-indigo-950">
                Notices & Tasks from Store Owner
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              {myBroadcasts.length} {myBroadcasts.length === 1 ? "Notice" : "Notices"}
            </span>
          </div>

          <div className="space-y-3">
            {myBroadcasts.map((b) => {
              const isRead = (b.readBy || []).includes(emp.id);
              const isUrgent = b.priority === "urgent";
              const isImportant = b.priority === "important";
              const hasTask = Boolean(b.hasTask && b.taskDetails);
              const isTaskDone = Boolean(b.taskDetails?.completedBy?.includes(emp.id));

              return (
                <Card
                  key={b.id}
                  className={`p-4 transition-all shadow-xs border ${
                    !isRead
                      ? isUrgent
                        ? "border-rose-400 bg-rose-50/40 ring-2 ring-rose-300"
                        : "border-indigo-300 bg-indigo-50/40 ring-2 ring-indigo-200"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          isUrgent
                            ? "bg-rose-100 text-rose-800 border border-rose-200"
                            : isImportant
                            ? "bg-amber-100 text-amber-900 border border-amber-200"
                            : "bg-blue-100 text-blue-800 border border-blue-200"
                        }`}
                      >
                        {isUrgent ? (
                          <>
                            <BadgeAlert size={12} className="text-rose-600 animate-pulse" /> Urgent Broadcast
                          </>
                        ) : isImportant ? (
                          <>
                            <AlertCircle size={12} className="text-amber-700" /> Important Notice
                          </>
                        ) : (
                          <>
                            <Megaphone size={12} className="text-blue-600" /> Shop Notice
                          </>
                        )}
                      </span>

                      {!isRead ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-600 text-white animate-bounce">
                          NEW
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 size={12} /> Acknowledged
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-400">
                      {new Date(b.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>

                  <h4 className="text-sm font-bold text-slate-900 mb-1">{b.title}</h4>
                  <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed mb-3">
                    {b.message}
                  </p>

                  {/* Attached Task from Owner */}
                  {hasTask && b.taskDetails && (
                    <div className="mb-3 p-3 rounded-xl bg-indigo-100/60 border border-indigo-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2">
                        <span className="p-1 rounded-md bg-indigo-600 text-white shrink-0 mt-0.5">
                          <ListTodo size={14} />
                        </span>
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                            <span>Assigned Task from Owner</span>
                            <span className="text-slate-500 font-normal">
                              • Due {b.taskDetails.dueTime || "18:00"}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-slate-900 mt-0.5">
                            {b.taskDetails.taskText}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleBroadcastTaskFromCard(b)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 ${
                          isTaskDone
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-white text-indigo-950 border border-indigo-300 hover:bg-indigo-50 shadow-2xs"
                        }`}
                      >
                        {isTaskDone ? (
                          <>
                            <CheckCircle2 size={14} /> Done
                          </>
                        ) : (
                          <>
                            <Square size={14} /> Mark Task Done
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* Acknowledge Button if unread */}
                  {!isRead && (
                    <div className="pt-2 border-t border-slate-100 flex justify-end">
                      <button
                        type="button"
                        onClick={() => markBroadcastRead(b.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs transition-colors"
                      >
                        <Check size={13} /> Acknowledge / Mark as Read
                      </button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Attendance Check In / Out Card */}
      <Card className="p-6 text-center shadow-sm">
        <div className="flex items-center justify-between border-b pb-3 mb-4" style={{ borderColor: T.line }}>
          <div className="text-left">
            <div className="text-sm font-semibold" style={{ color: T.ink }}>
              {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
            </div>
            <div className="text-xs" style={{ color: T.inkSoft }}>
              {emp.designation} · {emp.department || "General"}
            </div>
          </div>
          {isWorking ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 animate-pulse">
              <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
              Working Now
            </span>
          ) : rec?.checkOut ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
              Shift Completed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
              Not Checked In
            </span>
          )}
        </div>

        <div className="flex justify-center gap-8 sm:gap-14 my-4">
          <div className="p-3 rounded-xl bg-slate-50 min-w-[120px]">
            <div className="text-xs uppercase font-bold tracking-wider" style={{ color: T.inkSoft }}>Check-in</div>
            <div className="text-2xl font-black font-mono mt-1" style={{ color: T.ink }}>{fmtTime(rec?.checkIn)}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 min-w-[120px]">
            <div className="text-xs uppercase font-bold tracking-wider" style={{ color: T.inkSoft }}>Check-out</div>
            <div className="text-2xl font-black font-mono mt-1" style={{ color: T.ink }}>{fmtTime(rec?.checkOut)}</div>
          </div>
        </div>

        {!rec?.checkIn ? (
          <Button variant="accent" size="lg" className="w-full justify-center shadow-sm" onClick={checkIn}>
            <Clock size={18} /> Check In for Today
          </Button>
        ) : !rec?.checkOut ? (
          <Button variant="primary" size="lg" className="w-full justify-center shadow-sm" onClick={checkOut}>
            <CheckCircle2 size={18} /> Check Out Shift
          </Button>
        ) : (
          <div className="py-2">
            <Stamp status="present" />
            <div className="text-sm font-medium mt-2" style={{ color: T.inkSoft }}>
              Worked <strong style={{ color: T.ink }}>{hours.toFixed(2)}h</strong> {hours > emp.standardHours ? `(+${(hours - emp.standardHours).toFixed(2)}h OT)` : ""}
            </div>
          </div>
        )}
      </Card>

      {/* Daily Tasks in Working Time Card */}
      <Card className="p-5 sm:p-6 shadow-sm border" style={{ borderColor: T.line }}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-4 mb-4" style={{ borderColor: T.line }}>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-xs" style={{ backgroundColor: T.primary }}>
              <ListTodo size={20} />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg leading-tight" style={{ color: T.ink }}>
                Daily Tasks in Working Time
              </h3>
              <p className="text-xs mt-0.5" style={{ color: T.inkSoft }}>
                Numbered work log entries for your daily shift activities
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span
              className="px-2.5 py-1 rounded-lg text-xs font-bold"
              style={{ backgroundColor: T.primaryTint, color: T.primary }}
            >
              {tasks.length} {tasks.length === 1 ? "Task" : "Tasks"} Logged
            </span>
            {tasks.length > 0 && (
              <span
                className="px-2.5 py-1 rounded-lg text-xs font-bold"
                style={{ backgroundColor: T.successTint, color: T.success }}
              >
                {completedCount}/{tasks.length} Done
              </span>
            )}
          </div>
        </div>

        {/* Task Entry Form */}
        <form onSubmit={addTask} className="space-y-3 mb-5 p-4 rounded-xl" style={{ backgroundColor: T.paperCardAlt, border: `1px solid ${T.line}` }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center font-black text-xs text-white shadow-xs"
                style={{ backgroundColor: T.primary }}
              >
                #{tasks.length + 1}
              </span>
              <span className="text-xs font-bold uppercase tracking-wider" style={{ color: T.ink }}>
                Enter New Task
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium" style={{ color: T.inkSoft }}>Time:</span>
              <input
                type="text"
                value={taskTime}
                onChange={(e) => setTaskTime(e.target.value)}
                placeholder="e.g. 10:30 AM"
                className="px-2 py-1 text-xs rounded border font-mono w-28 text-center"
                style={{ borderColor: T.line, backgroundColor: "#FFFFFF", color: T.ink }}
              />
              <button
                type="button"
                onClick={() => setTaskTime(currentTimeFormatted())}
                className="text-[11px] px-1.5 py-1 rounded hover:bg-slate-200 text-indigo-600 font-semibold"
                title="Use current time"
              >
                Now
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              value={taskText}
              onChange={(e) => setTaskText(e.target.value)}
              placeholder={`Task #${tasks.length + 1} description (e.g. Arranged inventory on Shelf B, Completed customer orders)...`}
              className="flex-1 text-sm font-medium"
            />
            <Button
              type="submit"
              variant="primary"
              className="whitespace-nowrap justify-center shadow-xs"
            >
              <Plus size={16} /> Add Task #{tasks.length + 1}
            </Button>
          </div>

          {/* Quick template suggestions */}
          <div className="pt-1">
            <div className="text-[11px] font-semibold mb-1.5 flex items-center gap-1" style={{ color: T.inkSoft }}>
              <Sparkles size={12} color={T.primary} /> Quick suggestions:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {quickPills.map((pill) => (
                <button
                  key={pill}
                  type="button"
                  onClick={() => setTaskText((prev) => (prev ? `${prev}, ${pill}` : pill))}
                  className="px-2 py-0.5 rounded-full text-xs font-medium bg-white hover:bg-indigo-50 hover:text-indigo-700 transition-colors border text-slate-600"
                  style={{ borderColor: T.line }}
                >
                  + {pill}
                </button>
              ))}
            </div>
          </div>
        </form>

        {/* Task List */}
        <div className="space-y-2.5">
          {tasks.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed text-sm" style={{ borderColor: T.line, color: T.inkSoft }}>
              <ListTodo size={32} className="mx-auto mb-2 opacity-40" />
              <div className="font-semibold text-slate-700">No tasks logged yet today</div>
              <div className="text-xs mt-1">
                Enter your shift tasks with numbering above during your working hours.
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-start justify-between gap-3 p-3.5 rounded-xl border transition-all hover:shadow-xs"
                  style={{
                    backgroundColor: t.completed ? "#F8FAFC" : "#FFFFFF",
                    borderColor: t.completed ? "#E2E8F0" : T.line,
                  }}
                >
                  {/* Task number badge & checkbox */}
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleTask(t.id)}
                      className="mt-0.5 text-slate-400 hover:text-indigo-600 transition-colors shrink-0"
                      title={t.completed ? "Mark incomplete" : "Mark completed"}
                    >
                      {t.completed ? (
                        <CheckSquare size={20} className="text-emerald-600" />
                      ) : (
                        <Square size={20} />
                      )}
                    </button>

                    <div
                      className="w-6 h-6 rounded-md flex items-center justify-center font-extrabold text-xs shrink-0 shadow-2xs"
                      style={{
                        backgroundColor: t.completed ? "#CBD5E1" : T.primaryTint,
                        color: t.completed ? "#475569" : T.primary,
                      }}
                    >
                      {t.number}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-sm font-semibold leading-snug break-words ${
                          t.completed ? "line-through text-slate-400" : "text-slate-900"
                        }`}
                      >
                        {t.text}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          <Clock size={11} /> {t.time || "--:--"}
                        </span>
                        {t.assignedBy === "owner" && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                            <Megaphone size={10} className="text-indigo-600" /> Owner Task
                          </span>
                        )}
                        {t.completed && (
                          <span className="text-[11px] font-semibold text-emerald-600">
                            Completed
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0 pt-0.5">
                    <button
                      type="button"
                      onClick={() => startEdit(t)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 transition-colors"
                      title="Edit task"
                    >
                      <Edit2 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTask(t.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                      title="Delete task"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Edit Task Modal */}
      {editingTask && (
        <Modal title={`Edit Task #${editingTask.number}`} onClose={() => setEditingTask(null)}>
          <div className="space-y-4">
            <Field label="Task Description">
              <Input
                value={editTaskText}
                onChange={(e) => setEditTaskText(e.target.value)}
                placeholder="Task description..."
              />
            </Field>
            <Field label="Working Time / Timestamp">
              <Input
                value={editTaskTime}
                onChange={(e) => setEditTaskTime(e.target.value)}
                placeholder="e.g. 10:30 AM or 10:00 AM - 11:30 AM"
              />
            </Field>
            <div className="flex gap-2 pt-2">
              <Button variant="ghost" className="flex-1 justify-center" onClick={() => setEditingTask(null)}>
                Cancel
              </Button>
              <Button variant="primary" className="flex-1 justify-center" onClick={saveEdit}>
                <Save size={15} /> Save Changes
              </Button>
            </div>
          </div>
        </Modal>
      )}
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
  const [expandedDay, setExpandedDay] = useState<string | null>(null);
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
          [...days].reverse().map((d, i) => {
            const hasTasks = Boolean(d.rec?.tasks && d.rec.tasks.length > 0);
            const isExpanded = expandedDay === d.date;
            return (
              <div key={d.date} style={{ borderBottom: i < days.length - 1 ? `1px dashed ${T.lineSoft}` : "none" }}>
                <div
                  className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-slate-50 transition-colors"
                  onClick={() => hasTasks && setExpandedDay(isExpanded ? null : d.date)}
                >
                  <div className="flex items-center gap-3">
                    <div>
                      <div className="text-sm font-semibold" style={{ color: T.ink }}>{fmtDateHuman(d.date)}</div>
                      <div className="text-xs font-mono" style={{ color: T.inkSoft }}>{fmtTime(d.rec?.checkIn)} – {fmtTime(d.rec?.checkOut)}</div>
                    </div>
                    {hasTasks && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700 flex items-center gap-1">
                        <ListTodo size={11} /> {d.rec!.tasks!.length} {d.rec!.tasks!.length === 1 ? "task" : "tasks"}
                        {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                      </span>
                    )}
                  </div>
                  <Stamp status={d.status} />
                </div>

                {/* Expanded Tasks list for this historical day */}
                {isExpanded && hasTasks && (
                  <div className="px-4 pb-3 pt-1 bg-slate-50/80 border-t border-dashed" style={{ borderColor: T.lineSoft }}>
                    <div className="text-xs font-bold uppercase tracking-wider mb-2 text-slate-600 flex items-center gap-1.5">
                      <ListTodo size={13} color={T.primary} /> Logged Daily Tasks:
                    </div>
                    <div className="space-y-1.5">
                      {d.rec!.tasks!.map((t) => (
                        <div key={t.id} className="flex items-center justify-between text-xs bg-white p-2 rounded-lg border" style={{ borderColor: T.line }}>
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-black flex items-center justify-center text-[10px]">
                              {t.number}
                            </span>
                            <span className={`font-medium ${t.completed ? "line-through text-slate-400" : "text-slate-800"}`}>
                              {t.text}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                            {t.time || "--:--"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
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
  const [f, setF] = useState({
    mobile: emp.mobile,
    address: emp.address,
    emergencyName: emp.emergencyName,
    emergencyPhone: emp.emergencyPhone,
    pin: emp.pin || emp.password || "1234",
  });
  const save = () => {
    setState((s) => ({
      ...s,
      employees: s.employees.map((e) =>
        e.id === emp.id ? { ...e, ...f, password: f.pin } : e
      ),
    }));
    toast(setToasts, "Profile & Login PIN updated");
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

      <h4 className="text-xs font-bold uppercase tracking-wide mb-2 mt-4" style={{ color: T.primary }}>Login Credentials</h4>
      <Field label="My Staff Login PIN / Password">
        <Input
          type="text"
          value={f.pin}
          onChange={(e) => setF({ ...f, pin: e.target.value })}
          placeholder="e.g. 1234 or your secret PIN"
        />
        <span className="text-[10px] text-slate-500">Use this PIN to sign in on your Android phone.</span>
      </Field>

      <h4 className="text-xs font-bold uppercase tracking-wide mb-2 mt-4" style={{ color: T.primary }}>Emergency Contact</h4>
      <Field label="Contact Name"><Input value={f.emergencyName} onChange={(e) => setF({ ...f, emergencyName: e.target.value })} /></Field>
      <Field label="Contact Number"><Input value={f.emergencyPhone} onChange={(e) => setF({ ...f, emergencyPhone: e.target.value })} /></Field>
      <Button variant="primary" className="w-full justify-center mt-3" onClick={save}><Save size={15} /> Save Profile & PIN</Button>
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
  onReplayIntro,
  setToasts,
}: {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  empId: string;
  onSignOut: () => void;
  onReplayIntro?: () => void;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}) {
  const [tab, setTab] = useState("home");
  const emp = state.employees.find((e) => e.id === empId);
  if (!emp) return null;

  const myBroadcasts = (state.broadcasts || []).filter(
    (b) =>
      b.targetType === "all" ||
      (b.targetType === "employee" && b.targetId === emp.id) ||
      (b.targetType === "department" && b.targetId === emp.department)
  );
  const unreadNoticesCount = myBroadcasts.filter(
    (b) => !(b.readBy || []).includes(emp.id)
  ).length;

  const tabs = [
    {
      key: "home",
      label: "Home",
      icon: Home,
      badge: unreadNoticesCount > 0 ? unreadNoticesCount : undefined,
    },
    { key: "history", label: "History", icon: History },
    { key: "leave", label: "Leave", icon: Umbrella },
    { key: "payslips", label: "Payslips", icon: Receipt },
    { key: "profile", label: "Profile", icon: User },
  ];

  return (
    <Shell
      title={emp.name}
      subtitle={emp.designation}
      onSignOut={onSignOut}
      tabs={tabs}
      activeTab={tab}
      setActiveTab={setTab}
      right={
        onReplayIntro ? (
          <button
            onClick={onReplayIntro}
            className="p-1.5 rounded hover:bg-white/10 text-white/80 hover:text-white transition-colors"
            title="Play Welcome Video"
          >
            <Film size={18} />
          </button>
        ) : undefined
      }
    >
      {tab === "home" && <EmployeeHome state={state} setState={setState} emp={emp} setToasts={setToasts} />}
      {tab === "history" && <EmployeeHistory state={state} emp={emp} />}
      {tab === "leave" && <EmployeeLeave state={state} setState={setState} emp={emp} setToasts={setToasts} />}
      {tab === "payslips" && <EmployeePayslips state={state} emp={emp} />}
      {tab === "profile" && <EmployeeProfile state={state} setState={setState} emp={emp} setToasts={setToasts} />}
    </Shell>
  );
}
