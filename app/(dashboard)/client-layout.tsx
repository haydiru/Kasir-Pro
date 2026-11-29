"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { Sheet, SheetContent } from "@/components/ui/sheet";

export function DashboardClientLayout({
  children,
  user,
  actingAsCashier,
  mustChangePin = false,
}: {
  children: React.ReactNode;
  user: any;
  actingAsCashier?: boolean;
  mustChangePin?: boolean;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const isLockedToChangePin = mustChangePin && !pathname.startsWith("/change-pin");

  useEffect(() => {
    if (isLockedToChangePin) {
      router.replace("/change-pin");
    }
  }, [isLockedToChangePin, router]);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Desktop sidebar: icon rail on lg, full width from xl */}
      <Sidebar
        className="hidden lg:flex"
        variant="responsive"
        user={user}
        actingAsCashier={actingAsCashier}
        mustChangePin={mustChangePin}
      />

      {/* Mobile & tablet sidebar (below lg) */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="p-0 data-[side=left]:w-64 data-[side=left]:max-w-[85vw]">
          <Sidebar
            onNavigate={() => setMobileOpen(false)}
            user={user}
            actingAsCashier={actingAsCashier}
            mustChangePin={mustChangePin}
          />
        </SheetContent>
      </Sheet>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {isLockedToChangePin ? (
            <div className="flex items-center justify-center h-40 text-sm text-muted-foreground">
              Mengalihkan ke halaman Ganti PIN Keamanan...
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
