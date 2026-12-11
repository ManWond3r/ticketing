import type { Metadata } from "next";
import MyTicketsRecovery from "@/components/MyTicketsRecovery";

export const metadata: Metadata = {
  title: "My Tickets",
  description: "Securely retrieve CrownHub ticket QR codes with your recovery code.",
};

export default function MyTicketsPage() {
  return <main><MyTicketsRecovery /></main>;
}
