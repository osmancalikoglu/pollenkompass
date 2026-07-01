import AuthGate from "@/components/AuthGate";

export default function BusinessLayout({ children }: { children: React.ReactNode }) {
  return <AuthGate requireAccountType="business">{children}</AuthGate>;
}
