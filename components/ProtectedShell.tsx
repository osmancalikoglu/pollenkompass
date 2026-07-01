import AuthGate from "./AuthGate";
import BottomNav from "./BottomNav";

/**
 * app/(app)/layout.tsx'in yerini alıyor — Next.js route group klasör adındaki
 * parantezler bazı deploy araçlarının path-traversal kontrolünü yanlış tetikliyordu
 * ("Path traversal detected: ... app/(app)/"), bu yüzden paylaşılan kabuk artık
 * her sayfanın kendi içinde çağırdığı düz bir component.
 */
export default function ProtectedShell({
  children,
  requireAccountType,
}: {
  children: React.ReactNode;
  requireAccountType?: "user" | "business";
}) {
  return (
    <AuthGate requireAccountType={requireAccountType}>
      <div className="flex h-full flex-col">
        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
        <BottomNav />
      </div>
    </AuthGate>
  );
}
