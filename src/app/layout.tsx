import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "Shortlist — Evidence-Grounded Recruiting",
  description:
    "Turn a job description into a scorecard, screen a batch of resumes with quote-verified evidence, and publish the posting.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="relative min-h-full flex flex-col selection:bg-neutral-900/15 selection:text-neutral-950">
        {children}
      </body>
    </html>
  );
}
