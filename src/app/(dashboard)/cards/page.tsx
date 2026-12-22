import type { Metadata } from "next";
import { CardsRedirect } from "@/components/postcards/cards-redirect";

export const metadata: Metadata = { title: "Открытки" };
export default function Page() { return <CardsRedirect />; }
