import type { Metadata } from "next";
import { Navigation } from "@/components/navigation";
import { SiteTheme } from "@/components/site-theme";
import { Footer } from "@/components/ui";
import { configuredDomain, preview, site } from "@/config/site";
import { jsonLd } from "@/lib/seo";
import localFont from "next/font/local";
import "./globals.css";
import "./clear-blue.css";
const manrope = localFont({
  src: "../assets/fonts/manrope-latin.woff2",
  variable: "--font-manrope",
  display: "swap",
});
export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: "BuildWithIkram: practical learning and technology",
    template: "%s | BuildWithIkram",
  },
  description: site.description,
  robots: {
    index: configuredDomain && !preview,
    follow: configuredDomain && !preview,
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-GB">
      <body className={manrope.variable}>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {preview && (
          <aside
            className="preview-banner"
            aria-label="Local editorial preview"
          >
            Editorial preview · Draft content · Not for publication
          </aside>
        )}
        <SiteTheme>
          <Navigation />
          <main id="main">{children}</main>
          <Footer />
        </SiteTheme>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLd({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: site.name,
              url: site.url,
              description: site.description,
            }),
          }}
        />
      </body>
    </html>
  );
}
