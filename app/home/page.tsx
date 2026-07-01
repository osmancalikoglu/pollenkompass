"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import { useStore } from "@/lib/store";
import Loading from "@/components/Loading";

export default function Home() {
  const router = useRouter();
  const setAccountData = useStore((s) => s.setAccountData);

  useEffect(() => {
    async function run() {
      if (typeof window === "undefined") return;

      const token = localStorage.getItem("access-token");
      if (!token) {
        router.replace("/");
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

        router.replace(user.account_type === "business" ? "/business/dashboard" : "/dashboard");
      } catch {
        // Token bozuk/geçersiz veya kullanıcı artık yok — temizlemezsek "/" tekrar
        // token'ı geçerli sanıp buraya geri yollar ve sonsuz döngü oluşur.
        localStorage.removeItem("access-token");
        router.replace("/");
      }
    }

    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <Loading pageLoading />;
}
