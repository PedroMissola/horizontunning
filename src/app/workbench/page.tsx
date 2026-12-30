import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getServerSession } from '@/lib/session';
import WorkbenchClient from '@/components/workbench/WorkbenchClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Bancada de Tunagem',
  robots: { index: false, follow: false },
};

export default async function WorkbenchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const carSlugRaw = sp.car;
  const setupIdRaw = sp.setup;

  const carSlug = Array.isArray(carSlugRaw) ? carSlugRaw[0] : carSlugRaw;
  const setupId = Array.isArray(setupIdRaw) ? setupIdRaw[0] : setupIdRaw;

  const session = await getServerSession();
  if (!session) {
    const qs = new URLSearchParams();
    if (carSlug) qs.set('car', carSlug);
    if (setupId) qs.set('setup', setupId);
    const queryStr = qs.toString();
    const nextUrl = queryStr ? `/workbench?${queryStr}` : '/workbench';
    redirect(`/login?redirect=${encodeURIComponent(nextUrl)}`);
  }

  return (
    <WorkbenchClient
      user={session.user}
      initialCarSlug={carSlug ?? null}
      initialSetupId={setupId ?? null}
    />
  );
}
