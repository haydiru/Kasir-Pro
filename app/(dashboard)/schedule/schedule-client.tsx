"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  Sun,
  Moon,
  Clock,
  Coffee,
  Users,
  CheckCircle2,
  Info,
  List,
  LayoutGrid,
  Columns,
} from "lucide-react";
import { toast } from "sonner";
import {
  getStoreScheduleData,
  upsertDaySchedule,
  copyWeekSchedule,
  type DayScheduleEntryInput,
} from "@/app/actions/schedule";
import { cn } from "@/lib/utils";

interface Employee {
  id: string;
  name: string;
  role: string;
}

interface ShiftSetting {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
}

interface ScheduleRecord {
  id: string;
  storeId: string;
  userId: string;
  date: string; // YYYY-MM-DD
  shiftLabel: string;
  customHours: string | null;
  assignedRole: string | null;
  note: string | null;
  user: Employee;
}

interface ScheduleData {
  store: { id: string; name: string; timezone: string } | null;
  employees: Employee[];
  shiftSettings: ShiftSetting[];
  schedules: ScheduleRecord[];
  canEdit: boolean;
  currentUser: { id: string; name: string; role: string; storeId: string };
}

interface ScheduleClientProps {
  initialData: ScheduleData;
  initialYear: number;
  initialMonth: number; // 1-12
  todayStr: string;
}

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const SHORT_MONTH_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const DAY_NAMES_UPPER = ["SENIN", "SELASA", "RABU", "KAMIS", "JUMAT", "SABTU", "MINGGU"];
const DAY_NAMES_ID = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function getMondayOfWeek(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay() === 0 ? 7 : dt.getUTCDay(); // 1=Mon..7=Sun
  return addDays(dateStr, -(dow - 1));
}

function getMonthGridRange(year: number, month: number) {
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const lastOfMonth = new Date(Date.UTC(year, month, 0));
  const firstDow = firstOfMonth.getUTCDay() === 0 ? 7 : firstOfMonth.getUTCDay();
  const lastDow = lastOfMonth.getUTCDay() === 0 ? 7 : lastOfMonth.getUTCDay();
  const startDate = new Date(Date.UTC(year, month - 1, 1 - (firstDow - 1)))
    .toISOString()
    .slice(0, 10);
  const endDate = new Date(Date.UTC(year, month, 0 + (7 - lastDow)))
    .toISOString()
    .slice(0, 10);
  return { startDate, endDate };
}

function getDatesBetween(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  let cur = startDate;
  while (cur <= endDate) {
    dates.push(cur);
    cur = addDays(cur, 1);
  }
  return dates;
}

function formatReadableDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay() === 0 ? 7 : dt.getUTCDay();
  return `${DAY_NAMES_ID[dow - 1]}, ${d} ${SHORT_MONTH_ID[m - 1]} ${y}`;
}

function formatShortDate(dateStr: string): string {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${String(d).padStart(2, "0")} ${SHORT_MONTH_ID[m - 1]}`;
}

function getShiftBadgeStyle(shiftLabel: string) {
  const lower = shiftLabel.toLowerCase();
  if (lower === "off" || lower === "libur") {
    return {
      bg: "bg-muted/80 text-muted-foreground border-border",
      icon: Coffee,
      dot: "bg-slate-400",
    };
  }
  if (lower.includes("pagi")) {
    return {
      bg: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60",
      icon: Sun,
      dot: "bg-amber-500",
    };
  }
  if (lower.includes("malam")) {
    return {
      bg: "bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/60",
      icon: Moon,
      dot: "bg-indigo-500",
    };
  }
  if (lower.includes("middle") || lower.includes("siang")) {
    return {
      bg: "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60",
      icon: Clock,
      dot: "bg-emerald-500",
    };
  }
  return {
    bg: "bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60",
    icon: Clock,
    dot: "bg-sky-500",
  };
}

function getFirstName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

export function ScheduleClient({
  initialData,
  initialYear,
  initialMonth,
  todayStr,
}: ScheduleClientProps) {
  const [data, setData] = useState<ScheduleData>(initialData);
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [weekStart, setWeekStart] = useState<string>(() => getMondayOfWeek(todayStr));
  const [viewMode, setViewMode] = useState<"month" | "week" | "agenda">("month");
  const [employeeFilter, setEmployeeFilter] = useState<string>("all");
  const [isLoading, setIsLoading] = useState(false);

  // Edit Day Modal State
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [dayEntries, setDayEntries] = useState<Record<string, DayScheduleEntryInput>>({});
  const [coordinationNote, setCoordinationNote] = useState("");
  const [isSavingDay, setIsSavingDay] = useState(false);

  // Copy Week Modal State
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const [copySourceWeek, setCopySourceWeek] = useState<string>(() => getMondayOfWeek(todayStr));
  const [copyTargetWeek, setCopyTargetWeek] = useState<string>(() =>
    addDays(getMondayOfWeek(todayStr), 7)
  );
  const [copyOverwrite, setCopyOverwrite] = useState(false);
  const [isCopying, setIsCopying] = useState(false);

  const tomorrowStr = useMemo(() => addDays(todayStr, 1), [todayStr]);

  const fetchRange = async (startDate: string, endDate: string) => {
    setIsLoading(true);
    try {
      const res = await getStoreScheduleData(startDate, endDate);
      if (res.success && res.data) {
        setData(res.data);
      } else {
        toast.error(res.error || "Gagal memuat jadwal.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleMonthChange = async (delta: number) => {
    let newMonth = month + delta;
    let newYear = year;
    if (newMonth < 1) {
      newMonth = 12;
      newYear -= 1;
    } else if (newMonth > 12) {
      newMonth = 1;
      newYear += 1;
    }
    setYear(newYear);
    setMonth(newMonth);
    const { startDate, endDate } = getMonthGridRange(newYear, newMonth);
    await fetchRange(startDate, endDate);
  };

  const handleWeekChange = async (deltaWeeks: number) => {
    const newStart = addDays(weekStart, deltaWeeks * 7);
    const newEnd = addDays(newStart, 6);
    setWeekStart(newStart);
    const [y, m] = newStart.split("-").map(Number);
    setYear(y);
    setMonth(m);
    await fetchRange(newStart, newEnd);
  };

  const handleGoToday = async () => {
    const [y, m] = todayStr.split("-").map(Number);
    setYear(y);
    setMonth(m);
    const monday = getMondayOfWeek(todayStr);
    setWeekStart(monday);
    if (viewMode === "week") {
      await fetchRange(monday, addDays(monday, 6));
    } else {
      const { startDate, endDate } = getMonthGridRange(y, m);
      await fetchRange(startDate, endDate);
    }
  };

  const handleViewModeChange = async (mode: "month" | "week" | "agenda") => {
    setViewMode(mode);
    if (mode === "week") {
      await fetchRange(weekStart, addDays(weekStart, 6));
    } else {
      const { startDate, endDate } = getMonthGridRange(year, month);
      await fetchRange(startDate, endDate);
    }
  };

  // Group schedules by date
  const schedulesByDate = useMemo(() => {
    const map = new Map<string, ScheduleRecord[]>();
    for (const s of data.schedules) {
      if (employeeFilter === "mine" && s.userId !== data.currentUser.id) continue;
      if (
        employeeFilter !== "all" &&
        employeeFilter !== "mine" &&
        s.userId !== employeeFilter
      ) {
        continue;
      }
      const list = map.get(s.date) || [];
      list.push(s);
      map.set(s.date, list);
    }
    // Sort within each day: Pagi -> Middle -> Malam -> Lainnya -> OFF
    const orderScore = (label: string) => {
      const l = label.toLowerCase();
      if (l.includes("pagi")) return 1;
      if (l.includes("middle") || l.includes("siang")) return 2;
      if (l.includes("malam")) return 3;
      if (l === "off" || l === "libur") return 9;
      return 5;
    };
    for (const [k, list] of map.entries()) {
      list.sort(
        (a, b) =>
          orderScore(a.shiftLabel) - orderScore(b.shiftLabel) ||
          a.user.name.localeCompare(b.user.name)
      );
      map.set(k, list);
    }
    return map;
  }, [data.schedules, data.currentUser.id, employeeFilter]);

  const todaySchedules = useMemo(
    () => data.schedules.filter((s) => s.date === todayStr),
    [data.schedules, todayStr]
  );
  const tomorrowSchedules = useMemo(
    () => data.schedules.filter((s) => s.date === tomorrowStr),
    [data.schedules, tomorrowStr]
  );

  const visibleDates = useMemo(() => {
    if (viewMode === "week") {
      return getDatesBetween(weekStart, addDays(weekStart, 6));
    }
    const { startDate, endDate } = getMonthGridRange(year, month);
    return getDatesBetween(startDate, endDate);
  }, [viewMode, weekStart, year, month]);

  const agendaDates = useMemo(() => {
    if (viewMode === "week") return visibleDates;
    // In agenda mode for a month, show only dates in the selected month
    const prefix = `${year}-${String(month).padStart(2, "0")}-`;
    return visibleDates.filter((d) => d.startsWith(prefix));
  }, [viewMode, visibleDates, year, month]);

  const openEditDayModal = (dateStr: string) => {
    if (!data.canEdit) return;
    const existingForDay = data.schedules.filter((s) => s.date === dateStr);
    const existingMap = new Map(existingForDay.map((s) => [s.userId, s]));

    const initialMap: Record<string, DayScheduleEntryInput> = {};
    for (const emp of data.employees) {
      const prev = existingMap.get(emp.id);
      if (prev) {
        initialMap[emp.id] = {
          userId: emp.id,
          shiftLabel: prev.shiftLabel,
          customHours: prev.customHours || "",
          assignedRole: prev.assignedRole || (emp.role === "pramuniaga" ? "Pramuniaga" : "Kasir"),
          note: prev.note || "",
        };
      } else {
        initialMap[emp.id] = {
          userId: emp.id,
          shiftLabel: "",
          customHours: "",
          assignedRole: emp.role === "pramuniaga" ? "Pramuniaga" : "Kasir",
          note: "",
        };
      }
    }

    setDayEntries(initialMap);
    setCoordinationNote("");
    setEditingDate(dateStr);
  };

  const updateEmployeeEntry = (
    userId: string,
    patch: Partial<DayScheduleEntryInput>
  ) => {
    setDayEntries((prev) => ({
      ...prev,
      [userId]: {
        ...prev[userId],
        ...patch,
      },
    }));
  };

  const handleSaveDay = async () => {
    if (!editingDate) return;
    setIsSavingDay(true);
    try {
      const entries = Object.values(dayEntries);
      const res = await upsertDaySchedule({
        date: editingDate,
        coordinationNote,
        entries,
      });
      if (res.success) {
        toast.success(`Jadwal ${formatShortDate(editingDate)} disimpan`);
        setEditingDate(null);
        if (viewMode === "week") {
          await fetchRange(weekStart, addDays(weekStart, 6));
        } else {
          const { startDate, endDate } = getMonthGridRange(year, month);
          await fetchRange(startDate, endDate);
        }
      } else {
        toast.error(res.error || "Gagal menyimpan jadwal.");
      }
    } finally {
      setIsSavingDay(false);
    }
  };

  const handleCopyWeek = async () => {
    setIsCopying(true);
    try {
      const res = await copyWeekSchedule(copySourceWeek, copyTargetWeek, copyOverwrite);
      if (res.success) {
        const count = res.data?.copiedCount || 0;
        toast.success(`Berhasil menyalin ${count} jadwal shift`);
        setCopyDialogOpen(false);
        if (viewMode === "week") {
          await fetchRange(weekStart, addDays(weekStart, 6));
        } else {
          const { startDate, endDate } = getMonthGridRange(year, month);
          await fetchRange(startDate, endDate);
        }
      } else {
        toast.error(res.error || "Gagal menyalin jadwal.");
      }
    } finally {
      setIsCopying(false);
    }
  };

  const currentMonthLabel = `${MONTH_NAMES_ID[month - 1]} ${year}`;
  const currentWeekLabel = `${formatShortDate(weekStart)} – ${formatShortDate(addDays(weekStart, 6))}`;

  const renderRosterCard = (title: string, dateStr: string, items: ScheduleRecord[], highlight: boolean) => {
    const working = items.filter((i) => i.shiftLabel.toUpperCase() !== "OFF");
    const offList = items.filter((i) => i.shiftLabel.toUpperCase() === "OFF");

    return (
      <Card
        className={cn(
          "border shadow-xs transition-all",
          highlight
            ? "border-primary/40 bg-primary/[0.025]"
            : "border-border/80 bg-card"
        )}
      >
        <CardHeader className="pb-2.5 pt-4 px-4 flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-2">
            <Badge
              variant={highlight ? "default" : "secondary"}
              className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
            >
              {title}
            </Badge>
            <span className="text-xs sm:text-sm font-medium text-muted-foreground">
              {formatReadableDate(dateStr)}
            </span>
          </div>
          {data.canEdit && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-primary hover:text-primary hover:bg-primary/10"
              onClick={() => openEditDayModal(dateStr)}
            >
              <Edit3 className="h-3.5 w-3.5 mr-1" />
              Atur
            </Button>
          )}
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-0">
          {items.length === 0 ? (
            <p className="text-xs text-muted-foreground italic py-1">
              Belum ada jadwal yang diatur untuk tanggal ini.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {working.map((item) => {
                  const style = getShiftBadgeStyle(item.shiftLabel);
                  const Icon = style.icon;
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium",
                        style.bg
                      )}
                    >
                      <Icon className="h-3 w-3 shrink-0" />
                      <span className="font-semibold">{getFirstName(item.user.name)}</span>
                      <span className="opacity-75">:</span>
                      <span>
                        {item.shiftLabel}
                        {item.customHours ? ` (${item.customHours})` : ""}
                        {item.assignedRole ? ` – ${item.assignedRole}` : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
              {offList.length > 0 && (
                <div className="text-[11px] text-muted-foreground flex items-center gap-1.5 pt-0.5">
                  <Coffee className="h-3 w-3 shrink-0" />
                  <span>
                    OFF: {offList.map((o) => getFirstName(o.user.name)).join(", ")}
                  </span>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            Jadwal Shift — {data.store?.name || "Toko"}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Kelola & pantau jadwal shift kasir dan pramuniaga secara fleksibel dan terkoordinasi.
          </p>
        </div>

        {data.canEdit && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl text-xs h-9"
              onClick={() => setCopyDialogOpen(true)}
            >
              <Copy className="h-3.5 w-3.5 mr-1.5" />
              Salin Minggu
            </Button>
            <Button
              size="sm"
              className="rounded-xl text-xs h-9"
              onClick={() => openEditDayModal(todayStr)}
            >
              <Edit3 className="h-3.5 w-3.5 mr-1.5" />
              Atur Hari Ini
            </Button>
          </div>
        )}
      </div>

      {/* Hari Ini & Besok Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {renderRosterCard("Hari Ini", todayStr, todaySchedules, true)}
        {renderRosterCard("Besok", tomorrowStr, tomorrowSchedules, false)}
      </div>

      {/* Toolbar: Navigation, View Switcher, Employee Filter */}
      <Card className="border-border/80 shadow-xs">
        <CardContent className="p-3 sm:p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Date Navigation */}
          <div className="flex items-center justify-between sm:justify-start gap-2">
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg"
                disabled={isLoading}
                onClick={() =>
                  viewMode === "week" ? handleWeekChange(-1) : handleMonthChange(-1)
                }
                aria-label="Sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="min-w-[140px] sm:min-w-[170px] text-center font-semibold text-sm">
                {viewMode === "week" ? currentWeekLabel : currentMonthLabel}
              </div>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg"
                disabled={isLoading}
                onClick={() =>
                  viewMode === "week" ? handleWeekChange(1) : handleMonthChange(1)
                }
                aria-label="Berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 text-xs font-medium text-primary hover:bg-primary/10"
              disabled={isLoading}
              onClick={handleGoToday}
            >
              Hari Ini
            </Button>
          </div>

          {/* View Mode & Employee Filter */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <Select value={employeeFilter} onValueChange={setEmployeeFilter}>
              <SelectTrigger className="h-8 text-xs w-full sm:w-44 rounded-lg justify-between">
                <span className="flex items-center gap-1.5 truncate">
                  <Users className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                  <SelectValue placeholder="Semua Pegawai" />
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Pegawai</SelectItem>
                <SelectItem value="mine">Jadwal Saya</SelectItem>
                {data.employees.map((emp) => (
                  <SelectItem key={emp.id} value={emp.id}>
                    {emp.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex w-full sm:w-auto rounded-lg border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => handleViewModeChange("month")}
                className={cn(
                  "flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all",
                  viewMode === "month"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Bulan
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange("week")}
                className={cn(
                  "flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all",
                  viewMode === "week"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Columns className="h-3.5 w-3.5" />
                Minggu
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange("agenda")}
                className={cn(
                  "flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all",
                  viewMode === "agenda"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <List className="h-3.5 w-3.5" />
                Agenda HP
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Calendar / Week / Agenda Views */}
      {viewMode === "agenda" ? (
        /* Mobile-first Agenda View */
        <div className="space-y-2.5">
          {agendaDates.map((dateStr) => {
            const items = schedulesByDate.get(dateStr) || [];
            const isToday = dateStr === todayStr;
            const isTomorrow = dateStr === tomorrowStr;
            return (
              <Card
                key={dateStr}
                className={cn(
                  "border transition-all",
                  isToday
                    ? "border-primary/50 bg-primary/[0.02] shadow-xs"
                    : "border-border/80"
                )}
              >
                <CardContent className="p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">
                        {formatReadableDate(dateStr)}
                      </span>
                      {isToday && (
                        <Badge className="text-[10px] px-2 py-0 rounded-full">
                          Hari Ini
                        </Badge>
                      )}
                      {isTomorrow && (
                        <Badge variant="secondary" className="text-[10px] px-2 py-0 rounded-full">
                          Besok
                        </Badge>
                      )}
                    </div>
                    {data.canEdit && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs text-primary"
                        onClick={() => openEditDayModal(dateStr)}
                      >
                        <Edit3 className="h-3.5 w-3.5 mr-1" />
                        Edit
                      </Button>
                    )}
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">
                      Belum ada jadwal.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {items.map((item) => {
                        const style = getShiftBadgeStyle(item.shiftLabel);
                        const Icon = style.icon;
                        return (
                          <div
                            key={item.id}
                            className={cn(
                              "flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs",
                              style.bg
                            )}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span className="font-semibold truncate">
                                {item.user.name}
                              </span>
                            </div>
                            <span className="font-medium shrink-0 ml-2">
                              {item.shiftLabel}
                              {item.customHours ? ` (${item.customHours})` : ""}
                              {item.assignedRole ? ` – ${item.assignedRole}` : ""}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* Month or Week Grid View (scrollable horizontally on very narrow screens, crisp 7-col on desktop) */
        <>
          {/* Mobile automatic hint + compact list fallback for small phones when in Month mode */}
          <div className="block md:hidden space-y-2.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
              <span>Tampilan ringkas HP ({viewMode === "week" ? "Minggu Ini" : currentMonthLabel})</span>
              <button
                type="button"
                className="text-primary font-medium underline"
                onClick={() => handleViewModeChange("agenda")}
              >
                Mode Agenda
              </button>
            </div>
            {agendaDates.map((dateStr) => {
              const items = schedulesByDate.get(dateStr) || [];
              const isToday = dateStr === todayStr;
              return (
                <Card
                  key={dateStr}
                  className={cn(
                    "border",
                    isToday ? "border-primary/50 bg-primary/[0.02]" : "border-border/80"
                  )}
                >
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold">{formatReadableDate(dateStr)}</span>
                        {isToday && (
                          <Badge className="text-[10px] px-1.5 py-0 rounded-full">
                            Hari Ini
                          </Badge>
                        )}
                      </div>
                      {data.canEdit && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px] text-primary"
                          onClick={() => openEditDayModal(dateStr)}
                        >
                          <Edit3 className="h-3 w-3 mr-1" />
                          Edit
                        </Button>
                      )}
                    </div>
                    {items.length === 0 ? (
                      <p className="text-[11px] text-muted-foreground italic">Belum diatur</p>
                    ) : (
                      <div className="space-y-1">
                        {items.map((item) => {
                          const style = getShiftBadgeStyle(item.shiftLabel);
                          return (
                            <div
                              key={item.id}
                              className={cn(
                                "flex items-center justify-between rounded-md border px-2 py-1 text-[11px]",
                                style.bg
                              )}
                            >
                              <span className="font-semibold">{getFirstName(item.user.name)}</span>
                              <span>
                                {item.shiftLabel}
                                {item.customHours ? ` (${item.customHours})` : ""}
                                {item.assignedRole ? ` – ${item.assignedRole}` : ""}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Desktop 7-Column Calendar Grid */}
          <Card className="hidden md:block border-border/80 shadow-xs overflow-hidden">
            <div className="grid grid-cols-7 bg-emerald-600 text-white text-xs font-bold tracking-wider">
              {DAY_NAMES_UPPER.map((day) => (
                <div key={day} className="py-2.5 px-3 text-center border-r border-emerald-500/40 last:border-r-0">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-border/70 border-t border-border/70">
              {visibleDates.map((dateStr) => {
                const items = schedulesByDate.get(dateStr) || [];
                const [, m] = dateStr.split("-").map(Number);
                const isCurrentMonth = viewMode === "week" || m === month;
                const isToday = dateStr === todayStr;

                return (
                  <div
                    key={dateStr}
                    onClick={() => data.canEdit && openEditDayModal(dateStr)}
                    className={cn(
                      "min-h-[126px] p-2 transition-colors relative group",
                      !isCurrentMonth && "bg-muted/35 text-muted-foreground",
                      isToday && "bg-emerald-50/60 dark:bg-emerald-950/20 ring-1 ring-inset ring-primary/50",
                      data.canEdit && "cursor-pointer hover:bg-muted/40"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={cn(
                          "text-xs font-bold",
                          isToday
                            ? "text-primary"
                            : isCurrentMonth
                            ? "text-foreground"
                            : "text-muted-foreground/70"
                        )}
                      >
                        {formatShortDate(dateStr)}
                      </span>
                      <div className="flex items-center gap-1">
                        {isToday && (
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground">
                            Hari Ini
                          </span>
                        )}
                        {data.canEdit && (
                          <Edit3 className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                        )}
                      </div>
                    </div>

                    <div className="space-y-1">
                      {items.map((item) => {
                        const style = getShiftBadgeStyle(item.shiftLabel);
                        const isOff = item.shiftLabel.toUpperCase() === "OFF";
                        return (
                          <div
                            key={item.id}
                            title={item.note || undefined}
                            className={cn(
                              "rounded-md border px-1.5 py-0.5 text-[11px] leading-snug flex items-start gap-1",
                              style.bg
                            )}
                          >
                            <span
                              className={cn("h-1.5 w-1.5 rounded-full mt-1.5 shrink-0", style.dot)}
                            />
                            <div className="min-w-0 break-words">
                              <span className="font-semibold">
                                {getFirstName(item.user.name)}
                              </span>
                              <span className="mx-0.5">:</span>
                              <span>
                                {isOff ? (
                                  <span className="font-semibold">OFF</span>
                                ) : (
                                  <>
                                    {item.shiftLabel}
                                    {item.customHours ? ` (${item.customHours})` : ""}
                                    {item.assignedRole ? ` – ${item.assignedRole}` : ""}
                                  </>
                                )}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}

      {/* Legend & Coordination Rule Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground px-1">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Pagi
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Middle
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" /> Malam
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400" /> OFF (Libur)
          </span>
        </div>
        <div className="inline-flex items-center gap-1.5 text-[11px]">
          <Info className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            Setiap perubahan jadwal otomatis tercatat di Log Aktivitas & mengirim notifikasi koordinasi.
          </span>
        </div>
      </div>

      {/* Edit Day Schedule Modal */}
      <Dialog
        open={!!editingDate}
        onOpenChange={(open) => !open && !isSavingDay && setEditingDate(null)}
      >
        <DialogContent className="sm:max-w-2xl max-h-[88vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-5 sm:px-6 pt-5 pb-3 border-b shrink-0">
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
              <CalendarDays className="h-5 w-5 text-primary shrink-0" />
              Atur Jadwal — {editingDate ? formatReadableDate(editingDate) : ""}
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Pilih shift dan tugas (Kasir / Pramuniaga) untuk tiap pegawai di toko{" "}
              <strong>{data.store?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-3">
            {data.employees.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Belum ada pegawai aktif di toko ini.
              </p>
            ) : (
              [...data.employees]
                .sort((a, b) => {
                  const score = (r: string) =>
                    r === "cashier" ? 1 : r === "pramuniaga" ? 2 : 3;
                  return score(a.role) - score(b.role) || a.name.localeCompare(b.name);
                })
                .map((emp) => {
                const entry = dayEntries[emp.id] || {
                  userId: emp.id,
                  shiftLabel: "",
                  customHours: "",
                  assignedRole: "Kasir",
                };
                const isOff = entry.shiftLabel.toUpperCase() === "OFF";
                const isEmpty = !entry.shiftLabel;

                return (
                  <div
                    key={emp.id}
                    className="rounded-xl border border-border/80 p-3 space-y-2.5 bg-card"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{emp.name}</p>
                        <p className="text-[11px] text-muted-foreground capitalize">
                          Role akun: {emp.role.replace("_", " ")}
                        </p>
                      </div>

                      {/* Quick Shift Pills */}
                      <div className="flex flex-wrap gap-1.5 shrink-0">
                        {["Pagi", "Middle", "Malam", "OFF"].map((preset) => {
                          const selected =
                            entry.shiftLabel.toLowerCase() === preset.toLowerCase();
                          const defaultHours =
                            preset === "Middle"
                              ? "09.00 - 16.30"
                              : data.shiftSettings.find((s) =>
                                  s.name.toLowerCase().includes(preset.toLowerCase())
                                )
                              ? `${data.shiftSettings
                                  .find((s) =>
                                    s.name.toLowerCase().includes(preset.toLowerCase())
                                  )!
                                  .startTime.replace(":", ".")} - ${data.shiftSettings
                                  .find((s) =>
                                    s.name.toLowerCase().includes(preset.toLowerCase())
                                  )!
                                  .endTime.replace(":", ".")}`
                              : "";
                          return (
                            <Button
                              key={preset}
                              type="button"
                              size="sm"
                              variant={selected ? "default" : "outline"}
                              className={cn(
                                "h-7 px-2.5 text-xs rounded-lg",
                                selected &&
                                  preset === "OFF" &&
                                  "bg-slate-600 hover:bg-slate-700 text-white"
                              )}
                              onClick={() =>
                                updateEmployeeEntry(emp.id, {
                                  shiftLabel: preset,
                                  customHours:
                                    preset === "Middle"
                                      ? entry.customHours || defaultHours
                                      : preset === "OFF"
                                      ? ""
                                      : entry.customHours || "",
                                  assignedRole:
                                    preset === "OFF"
                                      ? null
                                      : entry.assignedRole ||
                                        (emp.role === "pramuniaga" ? "Pramuniaga" : "Kasir"),
                                })
                              }
                            >
                              {preset}
                            </Button>
                          );
                        })}
                        {!isEmpty && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              updateEmployeeEntry(emp.id, {
                                shiftLabel: "",
                                customHours: "",
                                assignedRole: null,
                              })
                            }
                          >
                            Kosongkan
                          </Button>
                        )}
                      </div>
                    </div>

                    {!isEmpty && !isOff && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                        <div>
                          <Label className="text-[11px] text-muted-foreground">
                            Nama Shift
                          </Label>
                          <Input
                            value={entry.shiftLabel}
                            onChange={(e) =>
                              updateEmployeeEntry(emp.id, { shiftLabel: e.target.value })
                            }
                            placeholder="Pagi / Middle / Malam"
                            className="h-8 text-xs mt-1"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] text-muted-foreground">
                            Jam Khusus (Opsional)
                          </Label>
                          <Input
                            value={entry.customHours || ""}
                            onChange={(e) =>
                              updateEmployeeEntry(emp.id, { customHours: e.target.value })
                            }
                            placeholder="cth: 09.00 - 16.30"
                            className="h-8 text-xs mt-1"
                          />
                        </div>
                        <div>
                          <Label className="text-[11px] text-muted-foreground">
                            Tugas di Shift Ini
                          </Label>
                          <Select
                            value={entry.assignedRole || "Kasir"}
                            onValueChange={(val) =>
                              updateEmployeeEntry(emp.id, { assignedRole: val })
                            }
                          >
                            <SelectTrigger className="h-8 text-xs mt-1">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Kasir">Kasir</SelectItem>
                              <SelectItem value="Pramuniaga">Pramuniaga</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Sticky Footer with Coordination Note & Save Actions */}
          <div className="px-5 sm:px-6 py-3.5 border-t bg-muted/20 space-y-3 shrink-0">
            <div className="space-y-1">
              <Label htmlFor="coord-note" className="text-xs font-semibold">
                Catatan Koordinasi (Opsional)
              </Label>
              <Input
                id="coord-note"
                value={coordinationNote}
                onChange={(e) => setCoordinationNote(e.target.value)}
                placeholder="Misal: Tukar shift dengan Salsa (sudah koordinasi via WA)"
                className="h-8 text-xs bg-background"
              />
            </div>
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={isSavingDay}
                onClick={() => setEditingDate(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                className="flex-1"
                disabled={isSavingDay}
                onClick={handleSaveDay}
              >
                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                {isSavingDay ? "Menyimpan..." : "Simpan Jadwal"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Copy Week Schedule Modal */}
      <Dialog
        open={copyDialogOpen}
        onOpenChange={(open) => !open && !isCopying && setCopyDialogOpen(false)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Copy className="h-5 w-5 text-primary" />
              Salin Jadwal Mingguan
            </DialogTitle>
            <DialogDescription>
              Duplikasi pola jadwal 7 hari (Senin–Minggu) ke minggu berikutnya agar tidak perlu input ulang satu per satu.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Tanggal Mulai Minggu Sumber (Senin)</Label>
              <Input
                type="date"
                value={copySourceWeek}
                onChange={(e) => setCopySourceWeek(getMondayOfWeek(e.target.value))}
                className="h-9 text-sm"
              />
              <p className="text-[11px] text-muted-foreground">
                Minggu: {formatShortDate(copySourceWeek)} – {formatShortDate(addDays(copySourceWeek, 6))}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">Tanggal Mulai Minggu Tujuan (Senin)</Label>
              <Input
                type="date"
                value={copyTargetWeek}
                onChange={(e) => setCopyTargetWeek(getMondayOfWeek(e.target.value))}
                className="h-9 text-sm"
              />
              <p className="text-[11px] text-muted-foreground">
                Minggu: {formatShortDate(copyTargetWeek)} – {formatShortDate(addDays(copyTargetWeek, 6))}
              </p>
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={copyOverwrite}
                onChange={(e) => setCopyOverwrite(e.target.checked)}
                className="rounded border-border"
              />
              <span>Timpa jadwal yang sudah terisi di minggu tujuan</span>
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              disabled={isCopying}
              onClick={() => setCopyDialogOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              className="flex-1"
              disabled={isCopying}
              onClick={handleCopyWeek}
            >
              {isCopying ? "Menyalin..." : "Salin Jadwal"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
