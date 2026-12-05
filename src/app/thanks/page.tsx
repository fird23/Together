import type { Metadata } from "next";
import { ThanksContent } from "@/components/thanks/thanks-content";

export const metadata: Metadata = { title: "Поблагодарить автора" };

export default async function ThanksPage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  const { paid } = await searchParams;
  return <ThanksContent paid={paid} />;
}
