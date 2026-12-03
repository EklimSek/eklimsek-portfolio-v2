import { notFound, redirect } from "next/navigation";
import { isAdmin, isAdminEnabled } from "@/lib/auth/admin-session";
import LoginForm from "../_components/LoginForm";

// Reads the session cookie to bounce logged-in visitors, so it must block on the
// server. The layout's `instant = false` doesn't cover navigations *within* /admin
// (e.g. logout's redirect here), so this page opts out on its own.
export const instant = false;

export default async function AdminLoginPage() {
  if (!isAdminEnabled()) notFound(); // no ADMIN_PASSWORD set → admin doesn't exist
  if (await isAdmin()) redirect("/admin");

  return (
    <div className="mx-auto max-w-sm">
      <LoginForm />
    </div>
  );
}
