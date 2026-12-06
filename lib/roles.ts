export type UserRole = "CUSTOMER" | "PEGAWAI" | "KURIR" | "ADMIN";

export const roleHome: Record<UserRole, string> = {
  CUSTOMER: "/",
  KURIR: "/kurir",
  PEGAWAI: "/pegawai",
  ADMIN: "/admin",
};

export const roleLabel: Record<UserRole, string> = {
  CUSTOMER: "Customer",
  PEGAWAI: "Pegawai",
  KURIR: "Kurir",
  ADMIN: "Admin",
};

export const STAFF_ROLES: UserRole[] = ["PEGAWAI", "ADMIN"];
export const STAFF_OR_KURIR: UserRole[] = ["PEGAWAI", "ADMIN", "KURIR"];

export function isStaff(role: string | null | undefined): boolean {
  return role === "PEGAWAI" || role === "ADMIN";
}
