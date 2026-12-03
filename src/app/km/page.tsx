import type { Metadata } from "next";
import Portfolio from "@/components/Portfolio";
import { profile } from "@/data/profile";

export const metadata: Metadata = {
  title: `${profile.name} – ផលប័ត្រ`,
  description: profile.tagline.km,
  alternates: { languages: { en: "/", km: "/km" } },
};

export default function KhmerHome() {
  return <Portfolio lang="km" />;
}
