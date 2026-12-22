"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";

/** Открытки переехали в «Альбом». Старые ссылки (/cards, /cards#new) ведут на новую вкладку. */
export function CardsRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace(window.location.hash === "#new" ? "/album#new" : "/album#cards"); }, [router]);
  return <div className="grid min-h-[40vh] place-items-center"><Spinner /></div>;
}
