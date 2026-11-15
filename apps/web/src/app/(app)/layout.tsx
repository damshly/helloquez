import { redirect } from "next/navigation";
import { getSessionUser, serverFetch } from "@/lib/api";
import type { Dashboard } from "@/lib/api-types";
import { AppShell } from "@/components/app-shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/");
  let progress: { xp: number; streak: number } = { xp: 0, streak: 0 };
  try {
    const stats = await serverFetch<Dashboard>("/v1/stats");
    progress = { xp: stats.total_xp, streak: stats.current_streak };
  } catch {
    // The shell should still render if the progress request is unavailable.
  }
  return (
    <AppShell user={user} progress={progress}>
      {children}
    </AppShell>
  );
}
