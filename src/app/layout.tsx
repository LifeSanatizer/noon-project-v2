import type { Metadata } from "next";
import { JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { BuiltByVinuFooter } from "@/components/built-by-vinu-footer";
import { FirstLoadDesertScreen } from "@/components/first-load-desert-screen";
import { TopBar } from "@/components/top-bar";
import { getSession } from "@/lib/auth/server";
import "@rsagiev/gantt-task-react-19/dist/index.css";
import "@/app/globals.css";

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Noon Onsite Tracker",
  description: "Internal tracker for onsite launches, briefs, and deployment readiness.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();

  return (
    <html data-first-load-screen="boot" data-scroll-behavior="smooth" lang="en" suppressHydrationWarning>
      <body className={jetBrainsMono.className}>
        <FirstLoadDesertScreen sessionRole={session?.role ?? null} />
        <div className="shell">
          <TopBar sessionRole={session?.role ?? null} sessionUserId={session?.userId ?? null} sessionUserName={session?.userName ?? null} />
          <main>{children}</main>
          <BuiltByVinuFooter />
        </div>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
