"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";

/** Копилка переехала на страницу «Желания». Старые ссылки (/savings, /savings#new) ведут на новую вкладку. */
export function SavingsPage() {
  const router = useRouter();
  useEffect(() => { router.replace(window.location.hash === "#new" ? "/wishlist#savings-new" : "/wishlist#savings"); }, [router]);
  return <div className="grid min-h-[40vh] place-items-center"><Spinner /></div>;
}
