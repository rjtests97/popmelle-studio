import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Popmelle Jacket Preview Studio",
  description: "Internal tool for generating customer approval previews of custom kids denim jackets.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
