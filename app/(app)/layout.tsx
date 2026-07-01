import AuthGate from "@/components/AuthGate";
import BottomNav from "@/components/BottomNav";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate requireAccountType="user">
      <div className="flex h-full flex-col">
        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
        <BottomNav />
      </div>
    </AuthGate>
  );
}
