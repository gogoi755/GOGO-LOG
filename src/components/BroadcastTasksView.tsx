import React, { useState } from "react";
import {
  Megaphone, ListTodo, Plus, CheckCircle2, Clock, AlertCircle,
  Search, Filter, Trash2, Send, CheckSquare, Square, Users,
  User, Sparkles, ChevronDown, ChevronUp, Bell, Check,
  Calendar, ArrowRight, Eye, ShieldAlert, BadgeAlert
} from "lucide-react";
import {
  T, todayStr, uid, fmtDateHuman, currentTimeFormatted
} from "../utils/helpers";
import {
  AppState, Employee, BroadcastMessage, DailyTask, ToastMessage
} from "../types";
import {
  Card, Button, Field, Input, Select, TextArea, Modal, StatCard, toast
} from "./UI";

interface BroadcastTasksViewProps {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
  setToasts: React.Dispatch<React.SetStateAction<ToastMessage[]>>;
}

export function BroadcastTasksView({
  state,
  setState,
  setToasts,
}: BroadcastTasksViewProps) {
  const [activeFilter, setActiveFilter] = useState<"all" | "tasks_only" | "urgent">("all");
  const [showNewModal, setShowNewModal] = useState(false);
  const [expandedBroadcastId, setExpandedBroadcastId] = useState<string | null>(null);

  // New Broadcast Form State
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [priority, setPriority] = useState<"normal" | "important" | "urgent">("normal");
  const [targetType, setTargetType] = useState<"all" | "employee" | "department">("all");
  const [targetId, setTargetId] = useState<string>("");

  // Attached Task Form State
  const [includeTask, setIncludeTask] = useState(true);
  const [taskText, setTaskText] = useState("");
  const [taskDueDate, setTaskDueDate] = useState(todayStr());
  const [taskDueTime, setTaskDueTime] = useState("18:00");
  const [taskPriority, setTaskPriority] = useState<"low" | "normal" | "urgent">("normal");

  // Direct Assign Task Modal
  const [showDirectTaskModal, setShowDirectTaskModal] = useState(false);
  const [directTaskEmpId, setDirectTaskEmpId] = useState("");
  const [directTaskText, setDirectTaskText] = useState("");
  const [directTaskDate, setDirectTaskDate] = useState(todayStr());
  const [directTaskTime, setDirectTaskTime] = useState("18:00");
  const [directTaskPriority, setDirectTaskPriority] = useState<"low" | "normal" | "urgent">("normal");

  const activeEmployees = state.employees.filter((e) => e.status === "active");
  const broadcasts = state.broadcasts || [];

  // Unique departments
  const departments = Array.from(
    new Set(activeEmployees.map((e) => e.department).filter(Boolean))
  );

  // Filtered broadcasts
  const filteredBroadcasts = broadcasts.filter((b) => {
    if (activeFilter === "tasks_only") return b.hasTask;
    if (activeFilter === "urgent") return b.priority === "urgent" || b.priority === "important";
    return true;
  });

  // Calculate high level metrics
  const totalBroadcasts = broadcasts.length;
  const broadcastsWithTasks = broadcasts.filter((b) => b.hasTask);
  let totalTasksAssignedCount = 0;
  let totalTasksCompletedCount = 0;

  broadcastsWithTasks.forEach((b) => {
    let targetEmpCount = activeEmployees.length;
    if (b.targetType === "employee" && b.targetId) {
      targetEmpCount = 1;
    } else if (b.targetType === "department" && b.targetId) {
      targetEmpCount = activeEmployees.filter((e) => e.department === b.targetId).length || 1;
    }
    totalTasksAssignedCount += targetEmpCount;
    totalTasksCompletedCount += (b.taskDetails?.completedBy || []).length;
  });

  const completionPercent = totalTasksAssignedCount > 0
    ? Math.round((totalTasksCompletedCount / totalTasksAssignedCount) * 100)
    : 100;

  // Resolve target name for display
  const resolveTargetName = (type: "all" | "employee" | "department", id?: string) => {
    if (type === "all") return "All Staff (Broadcast)";
    if (type === "department") return `Department: ${id || "All"}`;
    const emp = activeEmployees.find((e) => e.id === id);
    return emp ? `${emp.name} (${emp.designation})` : "Selected Employee";
  };

  // Helper to determine which employees are targeted by a broadcast
  const getTargetEmployees = (b: BroadcastMessage): Employee[] => {
    if (b.targetType === "all") return activeEmployees;
    if (b.targetType === "employee") {
      return activeEmployees.filter((e) => e.id === b.targetId);
    }
    if (b.targetType === "department") {
      return activeEmployees.filter((e) => e.department === b.targetId);
    }
    return activeEmployees;
  };

  // Handle Send Broadcast & Assign Task
  const handleSendBroadcast = () => {
    if (!title.trim()) {
      toast(setToasts, "Please enter an announcement title", "warn");
      return;
    }
    if (!message.trim()) {
      toast(setToasts, "Please enter the broadcast message body", "warn");
      return;
    }
    if (includeTask && !taskText.trim()) {
      toast(setToasts, "Please enter the task description to assign", "warn");
      return;
    }
    if (targetType === "employee" && !targetId) {
      toast(setToasts, "Please select an employee", "warn");
      return;
    }
    if (targetType === "department" && !targetId) {
      toast(setToasts, "Please select a department", "warn");
      return;
    }

    const broadcastId = uid();
    const resolvedName = resolveTargetName(targetType, targetId);
    const newBroadcast: BroadcastMessage = {
      id: broadcastId,
      title: title.trim(),
      message: message.trim(),
      priority,
      targetType,
      targetId: targetId || undefined,
      targetName: resolvedName,
      senderName: state.settings?.shopName || "Owner",
      createdAt: Date.now(),
      readBy: [],
      hasTask: includeTask,
      taskDetails: includeTask
        ? {
            taskText: taskText.trim(),
            dueDate: taskDueDate || todayStr(),
            dueTime: taskDueTime || "18:00",
            priority: taskPriority,
            completedBy: [],
          }
        : undefined,
    };

    // If task is attached, inject into attendance records for targeted employees
    let updatedAttendance = { ...state.attendance };
    if (includeTask) {
      const targetDate = taskDueDate || todayStr();
      const targetEmps = getTargetEmployees(newBroadcast);

      if (!updatedAttendance[targetDate]) {
        updatedAttendance[targetDate] = {};
      }

      targetEmps.forEach((emp) => {
        const existingRec = updatedAttendance[targetDate]?.[emp.id] || {};
        const existingTasks: DailyTask[] = existingRec.tasks || [];
        const nextNum = existingTasks.length + 1;

        const newTask: DailyTask = {
          id: uid(),
          number: nextNum,
          text: taskText.trim(),
          time: taskDueTime || "18:00",
          completed: false,
          createdAt: Date.now(),
          assignedBy: "owner",
          priority: taskPriority,
          broadcastId,
          dueDate: targetDate,
          dueTime: taskDueTime,
        };

        updatedAttendance[targetDate] = {
          ...updatedAttendance[targetDate],
          [emp.id]: {
            ...existingRec,
            tasks: [...existingTasks, newTask],
          },
        };
      });
    }

    setState((s) => ({
      ...s,
      broadcasts: [newBroadcast, ...(s.broadcasts || [])],
      attendance: updatedAttendance,
      auditLog: [
        {
          id: uid(),
          action: "broadcastCreated",
          targetId: broadcastId,
          details: `Broadcast: "${title.trim()}" sent to ${resolvedName}${includeTask ? ` with task "${taskText.trim()}"` : ""}`,
          ts: Date.now(),
        },
        ...s.auditLog,
      ],
    }));

    toast(
      setToasts,
      `Broadcast ${includeTask ? "& Tasks " : ""}sent to ${resolvedName}!`,
      "success"
    );

    // Reset Form
    setTitle("");
    setMessage("");
    setTaskText("");
    setTargetType("all");
    setTargetId("");
    setShowNewModal(false);
  };

  // Handle Direct Task Assignment
  const handleDirectAssignTask = () => {
    if (!directTaskEmpId) {
      toast(setToasts, "Please select an employee", "warn");
      return;
    }
    if (!directTaskText.trim()) {
      toast(setToasts, "Please enter the task description", "warn");
      return;
    }

    const emp = activeEmployees.find((e) => e.id === directTaskEmpId);
    if (!emp) return;

    const targetDate = directTaskDate || todayStr();
    const existingRec = state.attendance[targetDate]?.[emp.id] || {};
    const existingTasks = existingRec.tasks || [];
    const nextNum = existingTasks.length + 1;
    const broadcastId = uid();

    const newTask: DailyTask = {
      id: uid(),
      number: nextNum,
      text: directTaskText.trim(),
      time: directTaskTime || "18:00",
      completed: false,
      createdAt: Date.now(),
      assignedBy: "owner",
      priority: directTaskPriority,
      broadcastId,
      dueDate: targetDate,
      dueTime: directTaskTime,
    };

    // Also register as a direct notification in broadcasts
    const newBroadcast: BroadcastMessage = {
      id: broadcastId,
      title: `Task for ${emp.name}`,
      message: `Direct task assigned by Owner: ${directTaskText.trim()}`,
      priority: directTaskPriority === "urgent" ? "urgent" : "normal",
      targetType: "employee",
      targetId: emp.id,
      targetName: emp.name,
      senderName: state.settings?.shopName || "Owner",
      createdAt: Date.now(),
      readBy: [],
      hasTask: true,
      taskDetails: {
        taskText: directTaskText.trim(),
        dueDate: targetDate,
        dueTime: directTaskTime,
        priority: directTaskPriority,
        completedBy: [],
      },
    };

    setState((s) => ({
      ...s,
      broadcasts: [newBroadcast, ...(s.broadcasts || [])],
      attendance: {
        ...s.attendance,
        [targetDate]: {
          ...(s.attendance[targetDate] || {}),
          [emp.id]: {
            ...existingRec,
            tasks: [...existingTasks, newTask],
          },
        },
      },
    }));

    toast(setToasts, `Task assigned directly to ${emp.name}!`, "success");
    setDirectTaskText("");
    setShowDirectTaskModal(false);
  };

  // Toggle employee task completion from Owner side
  const toggleEmployeeTaskCompletion = (broadcast: BroadcastMessage, empId: string) => {
    if (!broadcast.hasTask || !broadcast.taskDetails) return;
    const completedBy = broadcast.taskDetails.completedBy || [];
    const isCurrentlyDone = completedBy.includes(empId);
    const updatedCompletedBy = isCurrentlyDone
      ? completedBy.filter((id) => id !== empId)
      : [...completedBy, empId];

    const targetDate = broadcast.taskDetails.dueDate || todayStr();

    // Update in attendance records for this employee
    const existingRec = state.attendance[targetDate]?.[empId] || {};
    const existingTasks: DailyTask[] = existingRec.tasks || [];
    const updatedTasks = existingTasks.map((t) => {
      if (t.broadcastId === broadcast.id || t.text === broadcast.taskDetails?.taskText) {
        return { ...t, completed: !isCurrentlyDone };
      }
      return t;
    });

    setState((s) => ({
      ...s,
      broadcasts: (s.broadcasts || []).map((b) =>
        b.id === broadcast.id
          ? {
              ...b,
              taskDetails: b.taskDetails
                ? { ...b.taskDetails, completedBy: updatedCompletedBy }
                : undefined,
            }
          : b
      ),
      attendance: {
        ...s.attendance,
        [targetDate]: {
          ...(s.attendance[targetDate] || {}),
          [empId]: {
            ...existingRec,
            tasks: updatedTasks,
          },
        },
      },
    }));

    toast(
      setToasts,
      !isCurrentlyDone ? "Task marked as completed" : "Task marked as pending",
      "success"
    );
  };

  // Delete broadcast notice
  const handleDeleteBroadcast = (bId: string) => {
    if (!confirm("Are you sure you want to delete this broadcast notice?")) return;
    setState((s) => ({
      ...s,
      broadcasts: (s.broadcasts || []).filter((b) => b.id !== bId),
    }));
    toast(setToasts, "Broadcast notice deleted");
  };

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white shadow-md border border-indigo-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="p-2 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <Megaphone size={20} />
            </span>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white">
              Broadcast Messages & Staff Tasks
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Send instant notices to your entire team or individual employees, and assign tasks with due times that sync to their mobile devices in real time.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            className="bg-white/10 hover:bg-white/20 text-white text-xs border border-white/20"
            onClick={() => setShowDirectTaskModal(true)}
          >
            <ListTodo size={14} className="text-cyan-300" />
            <span>Direct Assign Task</span>
          </Button>
          <Button
            variant="primary"
            className="shadow-md text-xs py-2 px-3.5 bg-indigo-500 hover:bg-indigo-600 text-white"
            onClick={() => setShowNewModal(true)}
          >
            <Plus size={15} />
            <span>New Broadcast Notice</span>
          </Button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Total Broadcasts"
          value={totalBroadcasts}
          sub="Sent to employees"
          icon={Megaphone}
          color={T.primary}
        />
        <StatCard
          label="Assigned Tasks"
          value={totalTasksAssignedCount}
          sub="Staff work assignments"
          icon={ListTodo}
          color={T.accent}
        />
        <StatCard
          label="Tasks Completed"
          value={`${totalTasksCompletedCount} / ${totalTasksAssignedCount}`}
          sub={`${completionPercent}% completion rate`}
          icon={CheckCircle2}
          color={T.success}
        />
        <StatCard
          label="Active Staff"
          value={activeEmployees.length}
          sub="Receiving announcements"
          icon={Users}
          color="#6366F1"
        />
      </div>

      {/* Filter Tabs & Content Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs font-semibold">
          <button
            onClick={() => setActiveFilter("all")}
            className={`px-3 py-1.5 rounded-md transition-colors ${
              activeFilter === "all"
                ? "bg-white text-indigo-950 shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            All Broadcasts ({broadcasts.length})
          </button>
          <button
            onClick={() => setActiveFilter("tasks_only")}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1 ${
              activeFilter === "tasks_only"
                ? "bg-white text-indigo-950 shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ListTodo size={13} />
            <span>With Tasks ({broadcastsWithTasks.length})</span>
          </button>
          <button
            onClick={() => setActiveFilter("urgent")}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1 ${
              activeFilter === "urgent"
                ? "bg-white text-rose-700 shadow-xs font-bold"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <AlertCircle size={13} className="text-rose-500" />
            <span>Urgent / Important</span>
          </button>
        </div>

        <div className="text-xs text-slate-500 flex items-center gap-1.5">
          <Clock size={13} />
          <span>Real-time sync to all employee phones</span>
        </div>
      </div>

      {/* Broadcasts List */}
      {filteredBroadcasts.length === 0 ? (
        <Card className="p-8 text-center text-slate-500 border-dashed border-2">
          <Megaphone size={36} className="mx-auto text-slate-300 mb-2" />
          <p className="text-sm font-semibold text-slate-700">No broadcast messages yet</p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Create your first broadcast announcement to notify your staff about shifts, stock checks, or store updates.
          </p>
          <Button
            variant="primary"
            className="mt-4 mx-auto text-xs"
            onClick={() => setShowNewModal(true)}
          >
            <Plus size={14} /> Send Broadcast Notice
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredBroadcasts.map((b) => {
            const targetEmps = getTargetEmployees(b);
            const isExpanded = expandedBroadcastId === b.id;
            const completedStaff = b.taskDetails?.completedBy || [];
            const isUrgent = b.priority === "urgent";
            const isImportant = b.priority === "important";
            const readCount = b.readBy?.length || 0;

            return (
              <Card
                key={b.id}
                className={`p-4 sm:p-5 transition-all shadow-xs border ${
                  isUrgent
                    ? "border-rose-300 bg-rose-50/20"
                    : isImportant
                    ? "border-amber-300 bg-amber-50/20"
                    : "border-slate-200 bg-white"
                }`}
              >
                {/* Notice Top Bar */}
                <div className="flex flex-wrap items-start justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Priority Badge */}
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide ${
                        isUrgent
                          ? "bg-rose-100 text-rose-800 border border-rose-200"
                          : isImportant
                          ? "bg-amber-100 text-amber-900 border border-amber-200"
                          : "bg-blue-100 text-blue-800 border border-blue-200"
                      }`}
                    >
                      {isUrgent ? (
                        <>
                          <BadgeAlert size={12} className="text-rose-600 animate-pulse" /> Urgent Notice
                        </>
                      ) : isImportant ? (
                        <>
                          <AlertCircle size={12} className="text-amber-700" /> Important
                        </>
                      ) : (
                        <>
                          <Megaphone size={12} className="text-blue-600" /> Notice
                        </>
                      )}
                    </span>

                    {/* Target Badge */}
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                      {b.targetType === "all" ? <Users size={12} /> : <User size={12} />}
                      <span>{b.targetName || resolveTargetName(b.targetType, b.targetId)}</span>
                    </span>

                    {/* Read Receipts Count */}
                    <span
                      className="inline-flex items-center gap-1 text-[11px] text-slate-500"
                      title={
                        b.readBy?.length
                          ? `Acknowledged by: ${b.readBy
                              .map((id) => activeEmployees.find((e) => e.id === id)?.name || id)
                              .join(", ")}`
                          : "Not yet read"
                      }
                    >
                      <Eye size={12} className="text-slate-400" />
                      <span>
                        Read by {readCount} of {targetEmps.length} staff
                      </span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{fmtDateHuman(new Date(b.createdAt).toISOString().slice(0, 10))}</span>
                    <span>•</span>
                    <span>
                      {new Date(b.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteBroadcast(b.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                      title="Delete Broadcast"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Announcement Title & Message Body */}
                <div className="mb-3">
                  <h3 className="text-base font-bold text-slate-900 mb-1 leading-snug">
                    {b.title}
                  </h3>
                  <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                    {b.message}
                  </p>
                </div>

                {/* Attached Task Section */}
                {b.hasTask && b.taskDetails && (
                  <div className="mt-3.5 p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-indigo-600 text-white shrink-0">
                          <ListTodo size={15} />
                        </span>
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-900">
                            Assigned Staff Task
                          </div>
                          <div className="text-sm font-semibold text-slate-900">
                            {b.taskDetails.taskText}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-100/80 px-2 py-0.5 rounded border border-indigo-200">
                          Due: {b.taskDetails.dueTime || "18:00"} ({b.taskDetails.dueDate || todayStr()})
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar & Staff Completion Toggle */}
                    <div className="pt-2 border-t border-indigo-100">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-indigo-950">
                          Completion: {completedStaff.length} of {targetEmps.length} finished
                        </span>
                        <span className="font-bold text-indigo-700">
                          {targetEmps.length > 0
                            ? Math.round((completedStaff.length / targetEmps.length) * 100)
                            : 0}
                          %
                        </span>
                      </div>

                      {/* Bar */}
                      <div className="w-full h-2 rounded-full bg-indigo-200/80 overflow-hidden mb-3">
                        <div
                          className="h-full bg-indigo-600 transition-all duration-300"
                          style={{
                            width: `${
                              targetEmps.length > 0
                                ? (completedStaff.length / targetEmps.length) * 100
                                : 0
                            }%`,
                          }}
                        />
                      </div>

                      {/* Employee Status Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {targetEmps.map((emp) => {
                          const isDone = completedStaff.includes(emp.id);
                          return (
                            <button
                              key={emp.id}
                              type="button"
                              onClick={() => toggleEmployeeTaskCompletion(b, emp.id)}
                              className={`flex items-center justify-between p-2 rounded-lg text-xs font-medium border transition-all text-left ${
                                isDone
                                  ? "bg-emerald-50 text-emerald-900 border-emerald-300"
                                  : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300"
                              }`}
                            >
                              <div className="truncate pr-2">
                                <span className="font-semibold">{emp.name}</span>
                                <span className="text-[10px] text-slate-500 block truncate">
                                  {emp.designation}
                                </span>
                              </div>
                              <span
                                className={`shrink-0 flex items-center gap-1 text-[11px] font-bold px-1.5 py-0.5 rounded ${
                                  isDone
                                    ? "bg-emerald-200/70 text-emerald-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}
                              >
                                {isDone ? (
                                  <>
                                    <CheckCircle2 size={12} /> Done
                                  </>
                                ) : (
                                  <>
                                    <Clock size={12} /> Pending
                                  </>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* ============================================================
          MODAL: NEW BROADCAST MESSAGE & TASK
          ============================================================ */}
      {showNewModal && (
        <Modal
          title="New Broadcast Announcement to Staff"
          onClose={() => setShowNewModal(false)}
          wide
        >
          <div className="space-y-4">
            {/* Step 1: Message Header */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <Field label="Announcement Title">
                  <Input
                    placeholder="e.g. Mandatory Inventory Audit, Shift Timing Update"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </Field>
              </div>
              <Field label="Urgency / Priority">
                <Select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                >
                  <option value="normal">Normal Notice (Blue)</option>
                  <option value="important">Important (Amber)</option>
                  <option value="urgent">Urgent Alert (Red)</option>
                </Select>
              </Field>
            </div>

            {/* Target Audience */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="Target Audience">
                <Select
                  value={targetType}
                  onChange={(e) => {
                    const newType = e.target.value as any;
                    setTargetType(newType);
                    setTargetId("");
                  }}
                >
                  <option value="all">📢 All Active Employees (Broadcast to Everyone)</option>
                  <option value="department">🏢 Specific Department</option>
                  <option value="employee">👤 Individual Employee</option>
                </Select>
              </Field>

              {targetType === "department" && (
                <Field label="Select Department">
                  <Select
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                  >
                    <option value="">Choose department…</option>
                    {departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept} ({activeEmployees.filter((e) => e.department === dept).length} staff)
                      </option>
                    ))}
                  </Select>
                </Field>
              )}

              {targetType === "employee" && (
                <Field label="Select Employee">
                  <Select
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                  >
                    <option value="">Choose employee…</option>
                    {activeEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.employeeCode}) — {emp.designation}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            </div>

            {/* Message Body */}
            <Field label="Message / Notice Description">
              <TextArea
                rows={3}
                placeholder="Write message details for your staff. This will be shown prominently on their mobile screen upon login..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </Field>

            {/* ============================================================
                ATTACHED TASK SECTION (User requirement: "and provide task employee from that")
                ============================================================ */}
            <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-indigo-600 text-white">
                    <ListTodo size={16} />
                  </span>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-indigo-950 select-none cursor-pointer flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={includeTask}
                        onChange={(e) => {
                          setIncludeTask(e.target.checked);
                          if (e.target.checked && !taskText) {
                            setTaskText(title);
                          }
                        }}
                        className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                      />
                      <span>Provide & Assign Task from this Broadcast</span>
                    </label>
                    <p className="text-[11px] text-slate-600">
                      When checked, this task will be automatically injected into each employee's Daily Work Log.
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                  {includeTask ? "Task Enabled" : "No Task"}
                </span>
              </div>

              {includeTask && (
                <div className="pt-2 space-y-3 border-t border-indigo-100">
                  <Field label="Task Description / Instructions">
                    <Input
                      placeholder="e.g. Audit shelf 3, verify cash drawer, count stock"
                      value={taskText}
                      onChange={(e) => setTaskText(e.target.value)}
                    />
                  </Field>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="Due Date">
                      <Input
                        type="date"
                        value={taskDueDate}
                        onChange={(e) => setTaskDueDate(e.target.value)}
                      />
                    </Field>
                    <Field label="Due Time">
                      <Input
                        type="time"
                        value={taskDueTime}
                        onChange={(e) => setTaskDueTime(e.target.value)}
                      />
                    </Field>
                    <Field label="Task Priority">
                      <Select
                        value={taskPriority}
                        onChange={(e) => setTaskPriority(e.target.value as any)}
                      >
                        <option value="normal">Normal</option>
                        <option value="urgent">Urgent</option>
                        <option value="low">Low</option>
                      </Select>
                    </Field>
                  </div>
                </div>
              )}
            </div>

            {/* Live Preview Card */}
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[10px] uppercase font-bold text-slate-500 mb-1 flex items-center gap-1">
                <Sparkles size={11} className="text-indigo-600" /> Employee Mobile Preview
              </div>
              <div className="p-2.5 rounded bg-white border border-slate-200 text-xs">
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-bold text-slate-800 truncate">
                    {title || "Announcement Title"}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-indigo-100 text-indigo-700">
                    {priority.toUpperCase()}
                  </span>
                </div>
                <p className="text-slate-600 line-clamp-2">
                  {message || "Broadcast message body will appear here..."}
                </p>
                {includeTask && (
                  <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-indigo-900 font-medium">
                    <span className="flex items-center gap-1">
                      <ListTodo size={12} className="text-indigo-600" />
                      <span>Task: {taskText || "Task instructions"}</span>
                    </span>
                    <span className="text-slate-500">Due {taskDueTime || "18:00"}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 justify-end pt-2">
              <Button variant="ghost" onClick={() => setShowNewModal(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleSendBroadcast}
                className="shadow-sm"
              >
                <Send size={14} /> Send Broadcast & Assign Task
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ============================================================
          MODAL: DIRECT ASSIGN TASK
          ============================================================ */}
      {showDirectTaskModal && (
        <Modal
          title="Directly Assign Task to Employee"
          onClose={() => setShowDirectTaskModal(false)}
        >
          <div className="space-y-3.5">
            <Field label="Assign To Employee">
              <Select
                value={directTaskEmpId}
                onChange={(e) => setDirectTaskEmpId(e.target.value)}
              >
                <option value="">Select an employee…</option>
                {activeEmployees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.employeeCode}) — {e.designation}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Task Description">
              <Input
                placeholder="e.g. Deposit cash in bank, verify delivery parcels"
                value={directTaskText}
                onChange={(e) => setDirectTaskText(e.target.value)}
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Due Date">
                <Input
                  type="date"
                  value={directTaskDate}
                  onChange={(e) => setDirectTaskDate(e.target.value)}
                />
              </Field>
              <Field label="Due Time">
                <Input
                  type="time"
                  value={directTaskTime}
                  onChange={(e) => setDirectTaskTime(e.target.value)}
                />
              </Field>
            </div>

            <Field label="Priority">
              <Select
                value={directTaskPriority}
                onChange={(e) => setDirectTaskPriority(e.target.value as any)}
              >
                <option value="normal">Normal</option>
                <option value="urgent">Urgent</option>
                <option value="low">Low</option>
              </Select>
            </Field>

            <div className="flex gap-2 justify-end pt-3">
              <Button variant="ghost" onClick={() => setShowDirectTaskModal(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleDirectAssignTask}>
                <Check size={14} /> Assign Task
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
