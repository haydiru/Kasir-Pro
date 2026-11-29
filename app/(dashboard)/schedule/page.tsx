import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-guard";
import { getStoreScheduleData } from "@/app/actions/schedule";
import { prisma } from "@/lib/prisma";
import { ScheduleClient } from "./schedule-client";

function getMonthGridRange(year: number, month: number) {
  // month is 1-12
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const lastOfMonth = new Date(Date.UTC(year, month, 0));

  // Monday = 1 ... Sunday = 7
  const firstDow = firstOfMonth.getUTCDay() === 0 ? 7 : firstOfMonth.getUTCDay();
  const lastDow = lastOfMonth.getUTCDay() === 0 ? 7 : lastOfMonth.getUTCDay();

  const gridStart = new Date(Date.UTC(year, month - 1, 1 - (firstDow - 1)));
  const gridEnd = new Date(Date.UTC(year, month, 0 + (7 - lastDow)));

  return {
    startDate: gridStart.toISOString().slice(0, 10),
    endDate: gridEnd.toISOString().slice(0, 10),
  };
}

export default async function SchedulePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const store = await prisma.store.findUnique({
    where: { id: user.storeId },
    select: { timezone: true },
  });
  const tz = store?.timezone || "Asia/Jakarta";

  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const [year, month] = todayStr.split("-").map(Number);
  const { startDate, endDate } = getMonthGridRange(year, month);

  const res = await getStoreScheduleData(startDate, endDate);
  if (!res.success || !res.data) {
    return (
      <div className="p-6 text-sm text-destructive">
        Gagal memuat jadwal shift: {res.error || "Terjadi kesalahan"}
      </div>
    );
  }

  return (
    <ScheduleClient
      initialData={res.data}
      initialYear={year}
      initialMonth={month}
      todayStr={todayStr}
    />
  );
}
