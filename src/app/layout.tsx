import type { Metadata } from "next";
import TopBar from "@/components/TopBar";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Daily Reader", template: "%s · Daily Reader" },
  description:
    "Sharp insights for FMCG and product people: daily news, funding, research, search spikes, new products and monthly commodity costs, by day and by theme.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <TopBar />
        {children}
      </body>
    </html>
  );
}
