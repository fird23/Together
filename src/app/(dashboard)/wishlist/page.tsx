import type { Metadata } from "next";
import { WishlistPage } from "@/components/wishlist/wishlist-page";

export const metadata: Metadata = { title: "Желания" };
export default function Page() { return <WishlistPage />; }
