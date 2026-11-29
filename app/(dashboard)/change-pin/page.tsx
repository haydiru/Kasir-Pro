"use client";

import { useActionState, useEffect } from "react";
import { changePin } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KeyRound, ShieldCheck, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "next-auth/react";

export default function ChangePinPage() {
  const [state, formAction, isPending] = useActionState(changePin, undefined);
  const { data: session } = useSession();
  const mustChangePin = Boolean(session?.user?.mustChangePin);

  useEffect(() => {
    if (state === "SUCCESS") {
      toast.success("PIN berhasil diperbarui!", {
        description: "Mengalihkan ke dashboard...",
      });
      setTimeout(() => {
        window.location.href = "/dashboard";
      }, 600);
    } else if (state) {
      toast.error(state);
    }
  }, [state]);

  return (
    <div className="max-w-md mx-auto pt-6 sm:pt-10 space-y-4">
      {mustChangePin && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-3 text-amber-900 dark:text-amber-200">
          <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-xs sm:text-sm">
            <p className="font-bold">Wajib Mengganti PIN Default / Reset</p>
            <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
              Demi keamanan akun (standar ISO 27001), Anda harus mengganti PIN bawaan (<code className="font-mono font-semibold">123456</code>) sebelum dapat mengakses menu aplikasi.
            </p>
          </div>
        </div>
      )}

      <Card className="border shadow-sm">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2 mb-1">
            <KeyRound className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Ganti PIN Keamanan</CardTitle>
          </div>
          <CardDescription>
            Gunakan PIN baru minimal <strong>6 digit angka</strong>. Tidak boleh sama dengan PIN lama atau kombinasi lemah (seperti <code className="font-mono">123456</code> / <code className="font-mono">000000</code>).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="oldPin">PIN Lama</Label>
              <Input
                id="oldPin"
                name="oldPin"
                type="password"
                inputMode="numeric"
                placeholder="Masukkan PIN saat ini"
                required
                className="font-mono"
              />
            </div>

            <div className="space-y-2 pt-2 border-t">
              <Label htmlFor="newPin">PIN Baru (Min. 6 Digit Angka)</Label>
              <Input
                id="newPin"
                name="newPin"
                type="password"
                inputMode="numeric"
                minLength={6}
                placeholder="Masukkan PIN baru (min. 6 angka)"
                required
                className="font-mono"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPin">Konfirmasi PIN Baru</Label>
              <Input
                id="confirmPin"
                name="confirmPin"
                type="password"
                inputMode="numeric"
                minLength={6}
                placeholder="Ulangi PIN baru"
                required
                className="font-mono"
              />
            </div>

            <Button
              type="submit"
              className="w-full mt-4"
              disabled={isPending}
            >
              {isPending ? "Menyimpan..." : (
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  Simpan PIN Baru
                </span>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
