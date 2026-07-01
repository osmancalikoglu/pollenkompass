"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import Loading from "@/components/Loading";
import { useStore } from "@/lib/store";

// Root path artık OIDC akışının kendisi — süperapp mini-app'i her açtığında
// buraya (ya da ?code= ile buraya geri) döner, component adı spec'e göre Oidc.
export default function Oidc() {
  const router = useRouter();
  const setAppData = useStore((s) => s.setAppData);
  const setAccountData = useStore((s) => s.setAccountData);

  useEffect(() => {
    async function run() {
      if (typeof window === "undefined") return;

      const origin = window.location.origin;
      setAppData({ origin });

      const code = new URLSearchParams(window.location.search).get("code");

      if (code) {
        // Step 2 — code var, backend'e gönderip token al.
        const res = await axios.get("/api/auth/oidc/callback", {
          params: { code, redirect: origin },
        });

        const { accessToken, user } = res.data.result;

        axios.defaults.headers.common["Authorization"] = `Bearer ${accessToken}`;
        localStorage.setItem("access-token", `Bearer ${accessToken}`);
        sessionStorage.setItem("userInformation", JSON.stringify(res.data));

        setAccountData({ ...user, onboarded: Boolean(user.onboarded) });

        router.replace("/home");
        return;
      }

      // Zaten geçerli bir token varsa IDP'ye tekrar bounce etmeden doğrudan devam et.
      const existingToken = localStorage.getItem("access-token");
      if (existingToken) {
        router.replace("/home");
        return;
      }

      // Step 1 — henüz code yok, IDP login URL'ini al ve yönlendir.
      const res = await axios.get("/api/auth/oidc", { params: { redirect: origin } });
      window.location.replace(res.data.result.url);
    }

    run().catch((err) => {
      console.error("OIDC akışı başarısız:", err);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <Loading pageLoading />;
}
