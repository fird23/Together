import { AuthGate } from "@/components/providers/gates";
import { AppShell } from "@/components/layout/app-shell";
import { AppLockGate } from "@/components/couple/app-lock-gate";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      <AppLockGate>
        <AppShell>{children}</AppShell>
      </AppLockGate>
    </AuthGate>
  );
}
