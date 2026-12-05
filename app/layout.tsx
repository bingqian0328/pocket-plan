import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Pocket Plan — Make room for what matters",
  description: "A little clarity for your everyday spending, budgets and bigger goals.",
  manifest: "/manifest.webmanifest", appleWebApp: { capable: true, title: "Pocket Plan", statusBarStyle: "default" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#FFFDD0" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
