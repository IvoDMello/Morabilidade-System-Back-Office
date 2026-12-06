import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Toaster } from "sonner";
import { AnalyticsTracker } from "@/components/analytics/AnalyticsTracker";
import { ProvedorNatal } from "@/natal/contexto";
import { temaNatalAtivo } from "@/natal/config";
import "./globals.css";
import "@/natal/natal.css";

// Tema de Natal: páginas sem dados da API (Sobre, Contato...) seriam geradas
// uma vez só, no deploy, e ficariam com ou sem enfeite até o próximo. Assim
// elas são refeitas de hora em hora e o tema sai sozinho em 1º de janeiro.
// Sai junto com o tema (ver src/natal/LEIA-ME.md).
export const revalidate = 3600;

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Morabilidade: Imóveis para Venda e Locação",
    template: "%s | Morabilidade",
  },
  description:
    "Encontre casas, apartamentos e imóveis disponíveis para venda e locação. A Morabilidade é sua imobiliária de confiança.",
  icons: {
    icon: "/favcon_Mora.png",
    shortcut: "/favcon_Mora.png",
    apple: "/favcon_Mora.png",
  },
  openGraph: {
    siteName: "Morabilidade",
    locale: "pt_BR",
    type: "website",
  },
  other: {
    "color-scheme": "light only",
    "supported-color-schemes": "light",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${playfair.variable}`}>
      <body>
        <ProvedorNatal ativo={temaNatalAtivo()}>{children}</ProvedorNatal>
        <AnalyticsTracker />
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
