import type { Metadata } from "next";
import { SavingsPage } from "@/components/savings/savings-page";

export const metadata: Metadata = { title: "Копилка" };
export default function Page() { return <SavingsPage />; }
