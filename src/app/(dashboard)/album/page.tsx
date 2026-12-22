import type { Metadata } from "next";
import { AlbumPage } from "@/components/album/album-page";

export const metadata: Metadata = { title: "Альбом" };

export default function Page() {
  return <AlbumPage />;
}
