"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import Loading from "./Loading";

/** Protected route grubu için: token yoksa root'a (OIDC akışı), onboard edilmemişse ilgili onboarding'e yönlendirir. */
export default function AuthGate({
  children,
  requireAccountType,
}: {
  children: React.ReactNode;
  requireAccountType?: "user" | "business";
}) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const accountData = useStore((s) => s.accountData);
  const setAccountData = useStore((s) => s.setAccountData);

  useEffect(() => {
    async function check() {
      const token = typeof window !== "undefined" ? localStorage.getItem("access-token") : null;
      if (!token) {
        router.replace("/");
        return;
      }

      if (accountData.id && accountData.onboarded) {
        setReady(true);
        return;
      }

      try {
        const res = await apiClient.get("/api/profile");
        const user = res.data.result.user;
        setAccountData({ ...user, onboarded: Boolean(user.onboarded) });

        if (!user.onboarded) {
          router.replace(user.account_type === "business" ? "/business/onboarding" : "/onboarding");
          return;
        }
        if (requireAccountType && user.account_type !== requireAccountType) {
          router.replace(user.account_type === "business" ? "/business/dashboard" : "/dashboard");
          return;
        }
        setReady(true);
      } catch {
        // Token bozuk/geçersiz veya kullanıcı artık yok — temizlemezsek "/" tekrar
        // token'ı geçerli sanıp bu sayfaya geri yollar ve sonsuz döngü oluşur.
        localStorage.removeItem("access-token");
        router.replace("/");
      }
    }
    check();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!ready) return <Loading pageLoading />;
  return <>{children}</>;
}
