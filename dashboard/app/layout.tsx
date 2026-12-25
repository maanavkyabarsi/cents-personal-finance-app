import type { Metadata, Viewport } from "next";
import { Inter, Fraunces, Plus_Jakarta_Sans, Viaoda_Libre } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "800"],
  display: "swap",
});

const viaoda = Viaoda_Libre({
  variable: "--font-viaoda",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "cents",
  description: "Analyze your expenditures, track budgets, and spot trends.",
  openGraph: {
    title: "cents",
    description: "Analyze your expenditures, track budgets, and spot trends.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "cents",
    description: "Analyze your expenditures, track budgets, and spot trends.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const themeScript = `
(function () {
  try {
    var stored = localStorage.getItem('fp-theme');
    var system = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var dark = stored ? stored === 'dark' : system;
    document.documentElement.classList.toggle('dark', dark);
  } catch (e) {}
  var ui = 'y2k';
  try {
    if (localStorage.getItem('fp-ui') === 'classic') ui = 'classic';
  } catch (e) {}
  document.documentElement.dataset.ui = ui;
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${fraunces.variable} ${jakarta.variable} ${viaoda.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh" suppressHydrationWarning>
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
