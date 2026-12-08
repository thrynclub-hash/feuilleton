import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap {
  const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return ["", "/entrar", "/termos", "/privacidade"].map((p) => ({ url: `${site}${p}`, changeFrequency: "weekly", priority: p ? 0.5 : 1 }));
}
