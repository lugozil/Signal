import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/qr", "/cotizaciones"] },
    sitemap: "https://viralsignal.net/sitemap.xml",
  };
}
