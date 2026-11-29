import { auth } from "@/auth";
import { DashboardClientLayout } from "./client-layout";
import { getActiveAttendance } from "@/app/actions/attendance";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const dbUser = session?.user?.id
    ? await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { mustChangePin: true, isActive: true },
      })
    : null;

  if (session?.user?.id && (!dbUser || dbUser.isActive === false)) {
    redirect("/login");
  }

  const attendanceRes = await getActiveAttendance();
  const actingAsCashier = attendanceRes.success && attendanceRes.data?.actingAsCashier;

  return (
    <DashboardClientLayout
      user={session?.user}
      actingAsCashier={!!actingAsCashier}
      mustChangePin={Boolean(dbUser?.mustChangePin)}
    >
      {children}
    </DashboardClientLayout>
  );
}
