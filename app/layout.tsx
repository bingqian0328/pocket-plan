import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
export const metadata: Metadata = {
  title: "pocketbee — Small steps. Sweeter goals.",
  description: "A little clarity for your everyday spending, budgets and bigger goals.",
  manifest: "/manifest.webmanifest", icons: { icon: "/icon.svg" }, appleWebApp: { capable: true, title: "pocketbee", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#FFFDD0" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive"/>{children}</body></html>;
}
