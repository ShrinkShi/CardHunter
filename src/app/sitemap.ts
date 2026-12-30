import type { MetadataRoute } from "next";
import { products, shops } from "@/lib/data";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

// GitHub Pages 静态导出需要显式声明静态路由
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = ["", "/search", "/shops", "/guide", "/status"].map((path) => ({
    url: `${siteUrl}${path}`,
    changeFrequency: "daily" as const,
    priority: path === "" ? 1 : 0.7,
  }));

  const productRoutes = products.map((product) => ({
    url: `${siteUrl}/products/${product.id}`,
    changeFrequency: "daily" as const,
    priority: 0.6,
  }));

  const shopRoutes = shops.map((shop) => ({
    url: `${siteUrl}/shops/${shop.id}`,
    changeFrequency: "weekly" as const,
    priority: 0.5,
  }));

  return [...staticRoutes, ...productRoutes, ...shopRoutes];
}
