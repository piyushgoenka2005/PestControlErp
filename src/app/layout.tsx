import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PestControlERP — Operations & Service Management",
  description:
    "Database-driven pest control operations, customer sites, contracts, technician dispatch, and schedule management.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 text-slate-900 font-sans flex flex-col">
        {children}
      </body>
    </html>
  );
}
