"use client";

import { useActionState, useEffect, useState } from "react";
import { changePin, type ChangePinState } from "@/app/actions/auth";
import { evaluatePinPolicy } from "@/lib/pin-policy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { cn } from "@/lib/utils";

export function ChangePinClient({ mustChangePin }: { mustChangePin: boolean }) {
  const [state, formAction, isPending] = useActionState<ChangePinState | undefined, FormData>(
    changePin,
    undefined
  );
  const { update } = useSession();

  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");

  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const policy = evaluatePinPolicy(newPin, confirmPin, oldPin);
  const hasStartedNew = newPin.length > 0;
  const hasStartedConfirm = confirmPin.length > 0;
  const canSubmit = oldPin.trim().length > 0 && policy.isValid && !isPending;

  useEffect(() => {
    if (!state) return;
    if (state.status === "SUCCESS") {
      toast.success("PIN berhasil diperbarui!", {
        description: "Mengalihkan ke dashboard...",
      });
      // Refresh JWT cookie before navigating so middleware & session stay in sync
      Promise.resolve(update()).finally(() => {
        window.location.href = "/dashboard";
      });
    } else if (state.status === "ERROR") {
      toast.error(state.message);
    }
  }, [state, update]);

  const RuleItem = ({ ok, label }: { ok: boolean; label: string }) => (
    <div
      className={cn(
        "flex items-center gap-1.5 text-xs transition-colors",
        !hasStartedNew
          ? "text-muted-foreground"
          : ok
          ? "text-emerald-600 dark:text-emerald-400 font-medium"
          : "text-destructive"
      )}
    >
      {!hasStartedNew ? (
        <span className="h-3.5 w-3.5 rounded-full border border-muted-foreground/40 inline-block shrink-0" />
      ) : ok ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <XCircle className="h-3.5 w-3.5 shrink-0" />
      )}
      <span>{label}</span>
    </div>
  );

  return (
    <div className="max-w-md mx-auto pt-4 sm:pt-8 space-y-4">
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
            Pastikan seluruh syarat di bawah ini terpenuhi sebelum menekan tombol simpan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={formAction} className="space-y-4">
            {/* Inline Error Alert (never missed even if toast disappears) */}
            {state?.status === "ERROR" && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 flex items-start gap-2.5 text-xs sm:text-sm text-destructive"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="font-medium leading-snug">{state.message}</span>
              </div>
            )}

            {/* Old PIN */}
            <div className="space-y-1.5">
              <Label htmlFor="oldPin">PIN Lama</Label>
              <div className="relative">
                <Input
                  id="oldPin"
                  name="oldPin"
                  type={showOld ? "text" : "password"}
                  inputMode="numeric"
                  autoComplete="current-password"
                  value={oldPin}
                  onChange={(e) => setOldPin(e.target.value)}
                  placeholder="Masukkan PIN saat ini"
                  required
                  className="font-mono pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowOld((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                  aria-label={showOld ? "Sembunyikan PIN lama" : "Lihat PIN lama"}
                >
                  {showOld ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* New PIN + Live ISO 27001 Checklist */}
            <div className="space-y-2 pt-2 border-t">
              <Label htmlFor="newPin">PIN Baru</Label>
              <div className="relative">
                <Input
                  id="newPin"
                  name="newPin"
                  type={showNew ? "text" : "password"}
                  inputMode="numeric"
                  autoComplete="new-password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Masukkan PIN baru (min. 6 angka)"
                  required
                  className="font-mono pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                  aria-label={showNew ? "Sembunyikan PIN baru" : "Lihat PIN baru"}
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <div className="rounded-lg bg-muted/40 border border-border/70 p-2.5 space-y-1">
                <RuleItem ok={policy.hasMinLength} label="Minimal 6 digit" />
                <RuleItem ok={policy.isNumericOnly} label="Hanya berisi angka (0–9, tanpa spasi/huruf)" />
                <RuleItem ok={policy.notSameAsOld} label="Tidak boleh sama dengan PIN lama" />
                <RuleItem
                  ok={policy.notWeakOrRepeating}
                  label="Bukan kombinasi lemah (seperti 123456, 000000, angka berulang)"
                />
              </div>
            </div>

            {/* Confirm PIN + Live Match Indicator */}
            <div className="space-y-1.5">
              <Label htmlFor="confirmPin">Konfirmasi PIN Baru</Label>
              <div className="relative">
                <Input
                  id="confirmPin"
                  name="confirmPin"
                  type={showConfirm ? "text" : "password"}
                  inputMode="numeric"
                  autoComplete="new-password"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  placeholder="Ulangi PIN baru"
                  required
                  className="font-mono pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
                  aria-label={showConfirm ? "Sembunyikan konfirmasi PIN" : "Lihat konfirmasi PIN"}
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {hasStartedConfirm && (
                <p
                  className={cn(
                    "text-xs flex items-center gap-1.5",
                    policy.matchesConfirm
                      ? "text-emerald-600 dark:text-emerald-400 font-medium"
                      : "text-destructive"
                  )}
                >
                  {policy.matchesConfirm ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Konfirmasi PIN cocok
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" /> Konfirmasi PIN tidak cocok dengan PIN baru
                    </>
                  )}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full mt-2"
              disabled={!canSubmit}
            >
              {isPending ? (
                "Menyimpan..."
              ) : (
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
