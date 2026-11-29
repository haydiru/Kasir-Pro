"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { serialize, ActionResponse } from "@/lib/serialize";
import {
  requireUser,
  isAdminRole,
  SAFE_USER_SELECT,
  safeErrorMessage,
  AccessDeniedError,
  UserFacingError,
} from "@/lib/auth-guard";
import { logActivity } from "@/lib/activity-log";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SCHEDULE_EDITORS = ["super_admin", "admin", "cashier"] as const;

function assertCanEditSchedule(role: string) {
  if (!(SCHEDULE_EDITORS as readonly string[]).includes(role)) {
    throw new AccessDeniedError(
      "Hanya Admin, Super Admin, atau Kasir yang dapat mengatur jadwal shift."
    );
  }
}

function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Mengambil data jadwal shift toko dalam rentang tanggal tertentu (YYYY-MM-DD).
 * Terisolasi penuh per toko (`storeId`).
 */
export async function getStoreScheduleData(
  startDate: string,
  endDate: string
): Promise<ActionResponse> {
  try {
    const currentUser = await requireUser();
    if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate)) {
      throw new UserFacingError("Format tanggal tidak valid.");
    }

    const [store, activeEmployees, shiftSettings, schedules] = await Promise.all([
      prisma.store.findUnique({
        where: { id: currentUser.storeId },
        select: { id: true, name: true, timezone: true },
      }),
      prisma.user.findMany({
        where: { storeId: currentUser.storeId, isActive: true },
        select: SAFE_USER_SELECT,
        orderBy: [{ name: "asc" }],
      }),
      prisma.shiftSetting.findMany({
        where: { storeId: currentUser.storeId },
        orderBy: { startTime: "asc" },
      }),
      prisma.shiftSchedule.findMany({
        where: {
          storeId: currentUser.storeId,
          date: { gte: startDate, lte: endDate },
        },
        include: {
          user: { select: SAFE_USER_SELECT },
        },
        orderBy: [{ date: "asc" }],
      }),
    ]);

    return {
      success: true,
      data: serialize({
        store,
        employees: activeEmployees,
        shiftSettings,
        schedules,
        canEdit: (SCHEDULE_EDITORS as readonly string[]).includes(currentUser.role),
        currentUser,
      }),
    };
  } catch (error) {
    return {
      success: false,
      error: safeErrorMessage(error, "Gagal memuat jadwal shift toko."),
    };
  }
}

export interface DayScheduleEntryInput {
  userId: string;
  shiftLabel: string; // 'Pagi', 'Malam', 'Middle', 'OFF', '' (hapus)
  customHours?: string | null;
  assignedRole?: string | null; // 'Kasir', 'Pramuniaga', null
  note?: string | null;
}

/**
 * Menyimpan atau memperbarui jadwal shift untuk satu tanggal tertentu.
 * Mencatat ActivityLog dan mengirim notifikasi koordinasi jika ada perubahan jadwal existing.
 */
export async function upsertDaySchedule(input: {
  date: string;
  coordinationNote?: string;
  entries: DayScheduleEntryInput[];
}): Promise<ActionResponse> {
  try {
    const actor = await requireUser();
    assertCanEditSchedule(actor.role);

    if (!DATE_RE.test(input.date)) {
      throw new UserFacingError("Format tanggal tidak valid.");
    }

    const storeUsers = await prisma.user.findMany({
      where: { storeId: actor.storeId },
      select: { id: true, name: true, role: true, isActive: true },
    });
    const userMap = new Map(storeUsers.map((u) => [u.id, u]));

    for (const entry of input.entries) {
      if (!userMap.has(entry.userId)) {
        throw new AccessDeniedError("Pegawai tidak ditemukan di toko ini.");
      }
    }

    const existingRows = await prisma.shiftSchedule.findMany({
      where: { storeId: actor.storeId, date: input.date },
    });
    const existingByUser = new Map(existingRows.map((r) => [r.userId, r]));

    const changedUsers: Array<{
      userId: string;
      userName: string;
      beforeLabel: string | null;
      afterLabel: string;
      assignedRole: string | null;
    }> = [];

    const globalNote = input.coordinationNote?.trim() || null;

    await prisma.$transaction(async (tx) => {
      for (const entry of input.entries) {
        const shiftLabel = (entry.shiftLabel || "").trim();
        const prev = existingByUser.get(entry.userId);
        const targetUser = userMap.get(entry.userId)!;

        if (!shiftLabel) {
          if (prev) {
            await tx.shiftSchedule.delete({ where: { id: prev.id } });
            changedUsers.push({
              userId: entry.userId,
              userName: targetUser.name,
              beforeLabel: prev.shiftLabel,
              afterLabel: "Dihapus",
              assignedRole: null,
            });
          }
          continue;
        }

        const isOff = shiftLabel.toUpperCase() === "OFF";
        const customHours = isOff ? null : entry.customHours?.trim() || null;
        const assignedRole = isOff ? null : entry.assignedRole?.trim() || null;
        const entryNote = entry.note?.trim() || globalNote;

        const hasChanged =
          !prev ||
          prev.shiftLabel !== shiftLabel ||
          (prev.customHours || null) !== customHours ||
          (prev.assignedRole || null) !== assignedRole;

        await tx.shiftSchedule.upsert({
          where: {
            storeId_userId_date: {
              storeId: actor.storeId,
              userId: entry.userId,
              date: input.date,
            },
          },
          create: {
            storeId: actor.storeId,
            userId: entry.userId,
            date: input.date,
            shiftLabel,
            customHours,
            assignedRole,
            note: entryNote,
            updatedById: actor.id,
          },
          update: {
            shiftLabel,
            customHours,
            assignedRole,
            note: entryNote,
            updatedById: actor.id,
          },
        });

        if (hasChanged) {
          changedUsers.push({
            userId: entry.userId,
            userName: targetUser.name,
            beforeLabel: prev ? `${prev.shiftLabel}${prev.assignedRole ? ` - ${prev.assignedRole}` : ""}` : null,
            afterLabel: `${shiftLabel}${customHours ? ` (${customHours})` : ""}${assignedRole ? ` - ${assignedRole}` : ""}`,
            assignedRole,
          });
        }
      }

      if (changedUsers.length > 0) {
        const hadExisting = existingRows.length > 0;
        await logActivity(tx, {
          actor,
          action: hadExisting ? "UPDATE" : "CREATE",
          entityType: "ShiftSchedule",
          entityId: input.date,
          summary: `${hadExisting ? "Memperbarui" : "Membuat"} jadwal shift tanggal ${input.date} (${changedUsers.length} pegawai)`,
          reason: globalNote,
          before: existingRows.map((r) => ({
            userId: r.userId,
            shiftLabel: r.shiftLabel,
            customHours: r.customHours,
            assignedRole: r.assignedRole,
          })),
          after: changedUsers,
        });

        // Kirim notifikasi ke pegawai yang jadwalnya diubah (jika bukan oleh dirinya sendiri)
        // dan ke admin aktif toko jika perubahan dilakukan oleh kasir pada jadwal existing
        const notifiedIds = new Set<string>();
        for (const ch of changedUsers) {
          if (ch.beforeLabel && ch.userId !== actor.id) {
            notifiedIds.add(ch.userId);
            await tx.notification.create({
              data: {
                userId: ch.userId,
                title: `Perubahan Jadwal Shift (${input.date})`,
                message: `${actor.name} mengubah jadwal Anda pada ${input.date}: ${ch.beforeLabel} → ${ch.afterLabel}.${globalNote ? ` Catatan: "${globalNote}"` : ""}`,
                type: "SCHEDULE_CHANGE",
                link: "/schedule",
              },
            });
          }
        }

        if (hadExisting && !isAdminRole(actor.role)) {
          const activeAdmins = await tx.user.findMany({
            where: {
              storeId: actor.storeId,
              role: { in: ["admin", "super_admin"] },
              isActive: true,
            },
            select: { id: true },
          });
          for (const adm of activeAdmins) {
            if (adm.id !== actor.id && !notifiedIds.has(adm.id)) {
              await tx.notification.create({
                data: {
                  userId: adm.id,
                  title: `Update Jadwal Toko (${input.date})`,
                  message: `${actor.name} memperbarui jadwal ${changedUsers.map((c) => c.userName).join(", ")} untuk tanggal ${input.date}.${globalNote ? ` Catatan: "${globalNote}"` : ""}`,
                  type: "SCHEDULE_CHANGE",
                  link: "/schedule",
                },
              });
            }
          }
        }
      }
    });

    revalidatePath("/schedule");
    revalidatePath("/dashboard");
    revalidatePath("/admin/dashboard");

    return {
      success: true,
      data: { updatedCount: changedUsers.length },
    };
  } catch (error) {
    return {
      success: false,
      error: safeErrorMessage(error, "Gagal menyimpan jadwal shift."),
    };
  }
}

/**
 * Menyalin jadwal 1 minggu (7 hari mulai sourceStartDate) ke minggu target (targetStartDate).
 * Sangat memudahkan admin/kasir menyusun jadwal mingguan/bulanan.
 */
export async function copyWeekSchedule(
  sourceStartDate: string,
  targetStartDate: string,
  overwriteExisting = false
): Promise<ActionResponse> {
  try {
    const actor = await requireUser();
    assertCanEditSchedule(actor.role);

    if (!DATE_RE.test(sourceStartDate) || !DATE_RE.test(targetStartDate)) {
      throw new UserFacingError("Format tanggal tidak valid.");
    }
    if (sourceStartDate === targetStartDate) {
      throw new UserFacingError("Minggu sumber dan tujuan tidak boleh sama.");
    }

    const sourceEndDate = addDaysToDateStr(sourceStartDate, 6);
    const targetEndDate = addDaysToDateStr(targetStartDate, 6);

    const [sourceSchedules, existingTarget] = await Promise.all([
      prisma.shiftSchedule.findMany({
        where: {
          storeId: actor.storeId,
          date: { gte: sourceStartDate, lte: sourceEndDate },
          user: { isActive: true },
        },
      }),
      prisma.shiftSchedule.findMany({
        where: {
          storeId: actor.storeId,
          date: { gte: targetStartDate, lte: targetEndDate },
        },
      }),
    ]);

    if (sourceSchedules.length === 0) {
      throw new UserFacingError(
        "Minggu sumber belum memiliki jadwal untuk disalin."
      );
    }

    const existingKeys = new Set(
      existingTarget.map((e) => `${e.userId}_${e.date}`)
    );

    const [sy, sm, sd] = sourceStartDate.split("-").map(Number);
    const sourceBaseMs = Date.UTC(sy, sm - 1, sd);

    let copiedCount = 0;

    await prisma.$transaction(async (tx) => {
      for (const item of sourceSchedules) {
        const [iy, im, id] = item.date.split("-").map(Number);
        const dayOffset = Math.round(
          (Date.UTC(iy, im - 1, id) - sourceBaseMs) / (24 * 60 * 60 * 1000)
        );
        const targetDate = addDaysToDateStr(targetStartDate, dayOffset);
        const key = `${item.userId}_${targetDate}`;

        if (!overwriteExisting && existingKeys.has(key)) {
          continue;
        }

        await tx.shiftSchedule.upsert({
          where: {
            storeId_userId_date: {
              storeId: actor.storeId,
              userId: item.userId,
              date: targetDate,
            },
          },
          create: {
            storeId: actor.storeId,
            userId: item.userId,
            date: targetDate,
            shiftLabel: item.shiftLabel,
            customHours: item.customHours,
            assignedRole: item.assignedRole,
            note: `Disalin dari jadwal ${item.date}`,
            updatedById: actor.id,
          },
          update: {
            shiftLabel: item.shiftLabel,
            customHours: item.customHours,
            assignedRole: item.assignedRole,
            note: `Disalin dari jadwal ${item.date}`,
            updatedById: actor.id,
          },
        });
        copiedCount++;
      }

      if (copiedCount > 0) {
        await logActivity(tx, {
          actor,
          action: "CREATE",
          entityType: "ShiftSchedule",
          entityId: targetStartDate,
          summary: `Menyalin ${copiedCount} jadwal shift dari minggu ${sourceStartDate} ke minggu ${targetStartDate}`,
        });
      }
    });

    revalidatePath("/schedule");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: { copiedCount },
    };
  } catch (error) {
    return {
      success: false,
      error: safeErrorMessage(error, "Gagal menyalin jadwal mingguan."),
    };
  }
}

/**
 * Mengambil ringkasan jadwal Hari Ini dan Besok berdasarkan zona waktu toko
 * untuk ditampilkan di Dashboard atau header halaman Jadwal.
 */
export async function getTodayAndTomorrowSchedule(): Promise<ActionResponse> {
  try {
    const currentUser = await requireUser();
    const store = await prisma.store.findUnique({
      where: { id: currentUser.storeId },
      select: { timezone: true, name: true },
    });
    const tz = store?.timezone || "Asia/Jakarta";

    const now = new Date();
    const todayStr = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const tomorrowStr = addDaysToDateStr(todayStr, 1);

    const rows = await prisma.shiftSchedule.findMany({
      where: {
        storeId: currentUser.storeId,
        date: { in: [todayStr, tomorrowStr] },
      },
      include: {
        user: { select: SAFE_USER_SELECT },
      },
      orderBy: [{ date: "asc" }],
    });

    return {
      success: true,
      data: serialize({
        todayStr,
        tomorrowStr,
        today: rows.filter((r) => r.date === todayStr),
        tomorrow: rows.filter((r) => r.date === tomorrowStr),
      }),
    };
  } catch (error) {
    return {
      success: false,
      error: safeErrorMessage(error, "Gagal memuat ringkasan jadwal hari ini."),
    };
  }
}
