import type { MetadataRoute } from 'next';
import { listCatalogCarsServer } from '@/lib/catalog';
import { getSiteUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${base}/cars`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/privacidade`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/termos`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
  ];

  try {
    const res = await listCatalogCarsServer({ page: 1, limit: 1000 });
    const carEntries: MetadataRoute.Sitemap = res.data.map((car) => ({
      url: `${base}/cars/${encodeURIComponent(car.slug)}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.7,
    }));
    return [...staticEntries, ...carEntries];
  } catch {
    return staticEntries;
  }
}
