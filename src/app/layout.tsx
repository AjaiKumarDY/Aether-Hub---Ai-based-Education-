import type { Metadata } from "next";
import { Orbitron, Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import GeometricCursor from "@/components/GeometricCursor";

const orbitron = Orbitron({
  variable: "--font-orbitron",
  subsets: ["latin"],
  weight: ["400", "500", "700", "900"],
});

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AETHER - AI Education Hub",
  description: "Next-generation AI-powered education aggregator and roadmap builder.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${orbitron.variable} ${inter.variable} antialiased cursor-none select-none`}
      >
        <Providers>
          {children}
          <GeometricCursor />
        </Providers>
      </body>
    </html>
  );
}
