import type { Metadata } from "next";
import { Inter } from "next/font/google";
import NavBar from "../components/NavBar";
import ProtectedGate from "../components/ProtectedGate";
import { AuthProvider } from "../lib/auth";
import "./globals.css";

const THEME_INIT_SCRIPT = `
(function(){try{var t=localStorage.getItem('bioreason-theme');if(t==='warm'||t==='dark'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();
`;

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "PetriDish — Indian pharmacogenomics dosing safety",
  description:
    "IndoPGx: India-calibrated drug dosing safety. Genotype in, CPIC-graded guidance out, in under 200ms. Plus a multi-module India-first biomedical reasoning platform.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body style={{ background: "var(--bg)", minHeight: "100vh" }}>
        <AuthProvider>
          <NavBar />
          <ProtectedGate>{children}</ProtectedGate>
        </AuthProvider>
      </body>
    </html>
  );
}
