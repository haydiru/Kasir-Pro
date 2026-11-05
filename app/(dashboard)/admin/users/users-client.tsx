"use client";

import { useState, useActionState, useEffect } from "react";
import { User } from "@prisma/client";
import { Card, CardContent } from "@/components/ui/card";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  UserPlus,
  MoreHorizontal,
  Pencil,
  KeyRound,
  Search,
  CalendarRange,
  UserX,
  UserCheck,
  ShieldAlert,
} from "lucide-react";
import { getRoleBadgeVariant, getRoleLabel } from "@/lib/utils";
import { type Role } from "@/lib/mock-data";
import { toast } from "sonner";
import { createStoreUser, updateStoreUser, resetUserPin, toggleUserActive } from "@/app/actions/admin";

// The PIN hash is never sent to the browser
type SafeUser = Omit<User, "pin">;

interface UsersClientProps {
  initialUsers: SafeUser[];
  /** Role of the logged-in admin; only super_admin may manage super_admin accounts. */
  currentUserRole: string;
  currentUserId?: string;
  storeName: string;
}

export function UsersClient({ initialUsers, storeName, currentUserRole, currentUserId }: UsersClientProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRole, setFilterRole] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editUser, setEditUser] = useState<SafeUser | null>(null);
  const [statusDialogUser, setStatusDialogUser] = useState<SafeUser | null>(null);
  const [isTogglingStatus, setIsTogglingStatus] = useState(false);

  // Form states
  const [createState, createAction, isCreating] = useActionState(createStoreUser, undefined);
  const [updateState, updateAction, isUpdating] = useActionState(updateStoreUser, undefined);

  useEffect(() => {
    if (createState === "SUCCESS") {
      toast.success("Pengguna berhasil ditambahkan", {
        description: `Pengguna telah didaftarkan ke toko ini.`,
      });
      setCreateDialogOpen(false);
    } else if (createState) {
      toast.error(createState);
    }
  }, [createState]);

  useEffect(() => {
    if (updateState === "SUCCESS") {
      toast.success("Data pengguna diperbarui");
      setEditUser(null);
    } else if (updateState) {
      toast.error(updateState);
    }
  }, [updateState]);

  const activeCount = initialUsers.filter((u) => u.isActive !== false).length;
  const inactiveCount = initialUsers.filter((u) => u.isActive === false).length;

  const filteredUsers = initialUsers.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = filterRole === "all" || u.role === filterRole;
    const matchesStatus =
      filterStatus === "all" ||
      (filterStatus === "active" && u.isActive !== false) ||
      (filterStatus === "inactive" && u.isActive === false);
    return matchesSearch && matchesRole && matchesStatus;
  });

  const handleResetPin = async (user: SafeUser) => {
    const res = await resetUserPin(user.id);
    if (res.success) {
      toast.success("PIN berhasil direset", {
        description: `PIN ${user.name} telah direset ke default (123456).`,
      });
    } else {
      toast.error("Gagal", { description: res.message });
    }
  };

  const handleToggleStatus = async () => {
    if (!statusDialogUser) return;
    setIsTogglingStatus(true);
    try {
      const targetActive = !statusDialogUser.isActive;
      const res = await toggleUserActive(statusDialogUser.id, targetActive);
      if (res.success) {
        toast.success(targetActive ? "Pengguna diaktifkan kembali" : "Pengguna dinonaktifkan", {
          description: res.message,
        });
        setStatusDialogUser(null);
      } else {
        toast.error("Gagal mengubah status", { description: res.message });
      }
    } catch {
      toast.error("Terjadi kesalahan sistem saat mengubah status.");
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const roleOptions: Role[] = ["super_admin", "admin", "cashier", "pramuniaga"];
  const canManageSuperAdmin = currentUserRole === "super_admin";
  // Roles the current admin may assign (mirrors the server-side rule in app/actions/admin.ts)
  const assignableRoles = canManageSuperAdmin ? roleOptions : roleOptions.filter((r) => r !== "super_admin");
  const canManageUser = (user: SafeUser) => canManageSuperAdmin || user.role !== "super_admin";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <div>
          <h2 className="text-base font-semibold">Daftar Pengguna</h2>
          <p className="text-sm text-muted-foreground">
            {inactiveCount > 0 ? (
              <>
                <span className="font-medium text-foreground">{activeCount}</span> aktif ·{" "}
                <span className="font-medium text-foreground">{inactiveCount}</span> nonaktif (resign) di toko {storeName}
              </>
            ) : (
              `${initialUsers.length} pengguna terdaftar di toko ${storeName}`
            )}
          </p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)}>
          <UserPlus className="mr-2 h-4 w-4" />
          Tambah Pengguna
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Cari nama atau email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={filterRole} onValueChange={setFilterRole}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="Semua role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Role</SelectItem>
            {roleOptions.map((role) => (
              <SelectItem key={role} value={role}>
                {getRoleLabel(role)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="Semua status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua Status</SelectItem>
            <SelectItem value="active">Aktif Saja</SelectItem>
            <SelectItem value="inactive">Nonaktif (Resign)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Siklus Gaji</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Tidak ada pengguna yang sesuai filter
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((user) => {
                  const isSelf = user.id === currentUserId;
                  const isUserActive = user.isActive !== false;

                  return (
                    <TableRow
                      key={user.id}
                      className={!isUserActive ? "bg-muted/20 opacity-75 hover:opacity-100 transition-opacity" : undefined}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${
                              isUserActive
                                ? "bg-primary/10 text-primary"
                                : "bg-muted text-muted-foreground border border-border"
                            }`}
                          >
                            {user.name
                              .split(" ")
                              .map((n) => n[0])
                              .join("")
                              .slice(0, 2)}
                          </div>
                          <div>
                            <span className={`font-medium ${!isUserActive ? "text-muted-foreground" : ""}`}>
                              {user.name}
                            </span>
                            {isSelf && (
                              <span className="ml-2 text-[10px] text-muted-foreground bg-muted border px-1.5 py-0.5 rounded-full font-medium">
                                Anda
                              </span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {user.email}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getRoleBadgeVariant(user.role as Role)} className="text-xs">
                          {getRoleLabel(user.role as Role)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {isUserActive ? (
                          <Badge
                            variant="outline"
                            className="text-xs font-medium bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                          >
                            Aktif
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-xs font-medium bg-muted text-muted-foreground border-border"
                          >
                            Nonaktif (Resign)
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground font-mono">
                        Tgl {user.payrollCycleStart || 1} — {user.payrollCycleEnd || 30}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem disabled={!canManageUser(user)} onClick={() => setEditUser(user)}>
                              <Pencil className="mr-2 h-3.5 w-3.5" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={!canManageUser(user) || !isUserActive}
                              onClick={() => handleResetPin(user)}
                            >
                              <KeyRound className="mr-2 h-3.5 w-3.5" />
                              Reset PIN
                            </DropdownMenuItem>

                            <div className="h-px bg-border my-1" />

                            {isUserActive ? (
                              <DropdownMenuItem
                                disabled={!canManageUser(user) || isSelf}
                                onClick={() => setStatusDialogUser(user)}
                                className="text-amber-700 dark:text-amber-400 focus:text-amber-800 focus:bg-amber-50 dark:focus:bg-amber-950/40"
                              >
                                <UserX className="mr-2 h-3.5 w-3.5" />
                                Nonaktifkan Akun
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem
                                disabled={!canManageUser(user)}
                                onClick={() => setStatusDialogUser(user)}
                                className="text-emerald-700 dark:text-emerald-400 focus:text-emerald-800 focus:bg-emerald-50 dark:focus:bg-emerald-950/40"
                              >
                                <UserCheck className="mr-2 h-3.5 w-3.5" />
                                Aktifkan Kembali
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5" />
              Tambah Pengguna Baru
            </DialogTitle>
            <DialogDescription>
              Isi data pegawai untuk membuat akun baru. PIN default adalah 123456.
            </DialogDescription>
          </DialogHeader>
          <form action={createAction} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 col-span-2">
                <Label htmlFor="form-name">Nama Lengkap</Label>
                <Input id="form-name" name="name" required placeholder="Nama pegawai..." />
              </div>
              <div className="space-y-2 col-span-2">
                <Label htmlFor="form-email">Email</Label>
                <Input id="form-email" name="email" type="email" required placeholder="email@minimart.id" />
              </div>
              <div className="space-y-2 col-span-2">
                <Label>Role</Label>
                <Select name="role" defaultValue="cashier">
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {assignableRoles.map((role) => (
                      <SelectItem key={role} value={role}>{getRoleLabel(role)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Payroll Cycle */}
            <div className="rounded-lg border p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <CalendarRange className="h-4 w-4 text-muted-foreground" />
                Siklus Gaji
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cycle-start" className="text-xs">Tanggal Mulai</Label>
                  <Input id="cycle-start" name="cycleStart" type="number" min={1} max={31} required defaultValue="1" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cycle-end" className="text-xs">Tanggal Akhir</Label>
                  <Input id="cycle-end" name="cycleEnd" type="number" min={1} max={31} required defaultValue="30" />
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setCreateDialogOpen(false)}>Batal</Button>
              <Button type="submit" className="flex-1" disabled={isCreating}>
                {isCreating ? "Menyimpan..." : "Simpan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editUser} onOpenChange={(open) => !open && setEditUser(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-5 w-5" />
              Edit Pengguna
            </DialogTitle>
            <DialogDescription>
              Perbarui data {editUser?.name}
            </DialogDescription>
          </DialogHeader>
          <form action={updateAction} className="space-y-4 pt-2">
            <input type="hidden" name="id" value={editUser?.id || ""} />
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 col-span-2">
                <Label htmlFor="edit-name">Nama Lengkap</Label>
                <Input id="edit-name" name="name" required defaultValue={editUser?.name || ""} />
              </div>
              <div className="space-y-2 col-span-2">
                <Label htmlFor="edit-email">Email</Label>
                <Input id="edit-email" name="email" type="email" required defaultValue={editUser?.email || ""} />
              </div>
              <div className="space-y-2 col-span-2">
                <Label>Role</Label>
                <Select name="role" defaultValue={editUser?.role || "cashier"}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {assignableRoles.map((role) => (
                      <SelectItem key={role} value={role}>{getRoleLabel(role)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Payroll Cycle */}
            <div className="rounded-lg border p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <CalendarRange className="h-4 w-4 text-muted-foreground" />
                Siklus Gaji
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-cycle-start" className="text-xs">Tanggal Mulai</Label>
                  <Input id="edit-cycle-start" name="cycleStart" type="number" min={1} max={31} required defaultValue={editUser?.payrollCycleStart || "1"} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-cycle-end" className="text-xs">Tanggal Akhir</Label>
                  <Input id="edit-cycle-end" name="cycleEnd" type="number" min={1} max={31} required defaultValue={editUser?.payrollCycleEnd || "30"} />
                </div>
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button type="button" variant="outline" className="flex-1" onClick={() => setEditUser(null)}>Batal</Button>
              <Button type="submit" className="flex-1" disabled={isUpdating}>
                 {isUpdating ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Status Toggle (Deactivate / Reactivate) Dialog */}
      <Dialog
        open={!!statusDialogUser}
        onOpenChange={(open) => !open && !isTogglingStatus && setStatusDialogUser(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {statusDialogUser?.isActive ? (
                <>
                  <UserX className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  Nonaktifkan Akses Pegawai?
                </>
              ) : (
                <>
                  <UserCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  Aktifkan Kembali Akun Pegawai?
                </>
              )}
            </DialogTitle>
            <div className="space-y-3 pt-2 text-left">
              {statusDialogUser?.isActive ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    Apakah Anda yakin ingin menonaktifkan akun{" "}
                    <strong className="text-foreground">{statusDialogUser.name}</strong> ({statusDialogUser.email})?
                  </p>
                  <div className="rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
                    <p className="font-semibold flex items-center gap-1.5">
                      <ShieldAlert className="h-3.5 w-3.5" /> Ketentuan Nonaktif / Resign:
                    </p>
                    <ul className="list-disc list-inside space-y-1 text-amber-800 dark:text-amber-300">
                      <li>Pengguna tidak dapat login lagi ke sistem KasirPro.</li>
                      <li>
                        <strong>Data Historis Aman:</strong> Riwayat laporan shift, transaksi, pengeluaran, absensi, dan audit log tetap tersimpan utuh.
                      </li>
                      <li>Akun dapat diaktifkan kembali kapan saja jika diperlukan.</li>
                    </ul>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Aktifkan kembali akun <strong className="text-foreground">{statusDialogUser?.name}</strong> ({statusDialogUser?.email})?
                  Pengguna akan dapat kembali login dan menjalankan tugas di toko.
                </p>
              )}
            </div>
          </DialogHeader>
          <div className="flex gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              disabled={isTogglingStatus}
              onClick={() => setStatusDialogUser(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              className={`flex-1 text-white font-medium ${
                statusDialogUser?.isActive
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
              disabled={isTogglingStatus}
              onClick={handleToggleStatus}
            >
              {isTogglingStatus
                ? "Memproses..."
                : statusDialogUser?.isActive
                ? "Ya, Nonaktifkan"
                : "Ya, Aktifkan"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
