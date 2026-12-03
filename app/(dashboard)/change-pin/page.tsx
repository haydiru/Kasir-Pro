import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import { ChangePinClient } from "./change-pin-client";

export default async function ChangePinPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { mustChangePin: true },
  });

  return <ChangePinClient mustChangePin={Boolean(dbUser?.mustChangePin)} />;
}
