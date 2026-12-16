import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * Next.js Configuration with next-intl
 * ═══════════════════════════════════════════════════════════════════════════
 */

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
  async redirects() {
    const locale = ':locale(en|de|fr|es|it|pt|ru|ar|ja|ko|zh)';
    return [
      { source: '/isim-cekilisi', destination: '/raffle', permanent: true },
      { source: `/${locale}/isim-cekilisi`, destination: '/:locale/raffle', permanent: true },
      { source: '/online-kura', destination: '/raffle', permanent: true },
      { source: `/${locale}/online-kura`, destination: '/:locale/raffle', permanent: true },
      { source: '/youtube-cekilis', destination: '/youtube', permanent: true },
      { source: `/${locale}/youtube-cekilis`, destination: '/:locale/youtube', permanent: true },
      // The TikTok giveaway was retired; its URLs go to the name picker, where pasted usernames still work.
      { source: '/tiktok-cekilis', destination: '/raffle', permanent: true },
      { source: `/${locale}/tiktok-cekilis`, destination: '/:locale/raffle', permanent: true },
      { source: '/tiktok/:path*', destination: '/raffle', permanent: true },
      { source: `/${locale}/tiktok/:path*`, destination: '/:locale/raffle', permanent: true },
      { source: '/extension-privacy', destination: '/privacy', permanent: true },
      { source: `/${locale}/extension-privacy`, destination: '/:locale/privacy', permanent: true },
      { source: '/yilbasi-cekilisi', destination: '/secret-santa', permanent: true },
      { source: `/${locale}/yilbasi-cekilisi`, destination: '/:locale/secret-santa', permanent: true },
      { source: '/sinif-yilbasi-cekilisi', destination: '/secret-santa/classroom', permanent: true },
      { source: `/${locale}/sinif-yilbasi-cekilisi`, destination: '/:locale/secret-santa/classroom', permanent: true },
      { source: '/okul-yilbasi-cekilisi', destination: '/secret-santa/classroom', permanent: true },
      { source: `/${locale}/okul-yilbasi-cekilisi`, destination: '/:locale/secret-santa/classroom', permanent: true },
      { source: '/sinif-cekilisi', destination: '/secret-santa/classroom', permanent: true },
      { source: `/${locale}/sinif-cekilisi`, destination: '/:locale/secret-santa/classroom', permanent: true },
      { source: '/okullar-icin-yilbasi-cekilisi', destination: '/secret-santa/classroom', permanent: true },
      { source: `/${locale}/okullar-icin-yilbasi-cekilisi`, destination: '/:locale/secret-santa/classroom', permanent: true },
      // The office, university and what-is pages exist in Turkish and English only.
      { source: '/ofis-yilbasi-cekilisi', destination: '/secret-santa/office', permanent: true },
      { source: '/en/ofis-yilbasi-cekilisi', destination: '/en/secret-santa/office', permanent: true },
      { source: '/sirket-yilbasi-cekilisi', destination: '/secret-santa/office', permanent: true },
      { source: '/universite-yilbasi-cekilisi', destination: '/secret-santa/university', permanent: true },
      { source: '/en/universite-yilbasi-cekilisi', destination: '/en/secret-santa/university', permanent: true },
      { source: '/secret-santa-nedir', destination: '/secret-santa/what-is', permanent: true },
      { source: '/en/what-is-secret-santa', destination: '/en/secret-santa/what-is', permanent: true },
      { source: '/plaka-avcisi', destination: '/oyun/plaka-avcisi', permanent: true },
      { source: `/${locale}/plaka-avcisi`, destination: '/:locale/oyun/plaka-avcisi', permanent: true },
      { source: '/tombala', destination: '/tools/tombala', permanent: true },
      { source: `/${locale}/tombala`, destination: '/:locale/tools/tombala', permanent: true },
      { source: '/mesafeli-satis-sozlesmesi', destination: '/legal', permanent: true },
      { source: `/${locale}/mesafeli-satis-sozlesmesi`, destination: '/:locale/legal', permanent: true },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.ytimg.com',
      },
      {
        protocol: 'https',
        hostname: '**.ggpht.com',
      },
    ],
  },
};

export default withNextIntl(nextConfig);
