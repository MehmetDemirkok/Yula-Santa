import { notFound } from "next/navigation";
import { auth, signIn } from "@/auth";
import { adminCandidate } from "@/lib/admin/guard";
import { needsAdminReauth } from "@/lib/admin/access";

export const dynamic = "force-dynamic";

/**
 * Starts a fresh Google sign-in for the admin whose session is too old for the
 * panel (see requireAdmin). Everyone else gets the same 404 as the panel itself.
 * A route handler, because starting OAuth sets cookies, which a page cannot do.
 */
export async function GET() {
    const session = await auth();
    if (!needsAdminReauth(adminCandidate(session), process.env.ADMIN_EMAILS, Math.floor(Date.now() / 1000))) {
        notFound();
    }
    await signIn("google", { redirectTo: "/admin" });
}
