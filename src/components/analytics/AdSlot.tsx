'use client';

import { useEffect, useRef } from 'react';
import { useConsent } from './ConsentAndAnalyticsProvider';

interface AdSlotProps {
  slot: string;
  format?: 'horizontal' | 'rectangle';
  className?: string;
}

const ADSENSE_CLIENT = (process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '').trim();

export function AdSlot({ slot, format = 'horizontal', className = '' }: AdSlotProps) {
  const { adsConsent, isPrivate } = useConsent();
  const pushedRef = useRef(false);

  const canServeRealAd =
    !isPrivate &&
    adsConsent &&
    Boolean(ADSENSE_CLIENT) &&
    process.env.NODE_ENV === 'production';

  useEffect(() => {
    if (!canServeRealAd || pushedRef.current) return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
      pushedRef.current = true;
    } catch {
      // evita erro se bloqueador de anúncios impedir a fila
    }
  }, [canServeRealAd]);

  // Nunca renderiza espaço de anúncio em rotas privadas (/login, /workbench, /garage, /profile)
  if (isPrivate) return null;

  const heightClass = format === 'rectangle' ? 'min-h-[250px]' : 'min-h-[90px]';

  // Sem consentimento ou fora de produção: reserva apenas altura mínima se houver client configurado
  // ou exibe aviso discreto sem disparar nenhuma requisição externa.
  return (
    <aside
      aria-label="Publicidade"
      data-ad-slot={slot}
      className={`w-full overflow-hidden rounded-lg border border-border bg-muted/40 ${heightClass} ${className}`}
    >
      {canServeRealAd ? (
        <ins
          className="adsbygoogle block w-full"
          style={{ display: 'block', minHeight: format === 'rectangle' ? 250 : 90 }}
          data-ad-client={ADSENSE_CLIENT}
          data-ad-slot={slot}
          data-ad-format={format === 'rectangle' ? 'rectangle' : 'auto'}
          data-full-width-responsive="true"
        />
      ) : (
        <div
          className={`flex ${heightClass} items-center justify-center px-4 text-center text-xs text-muted-foreground`}
        >
          Espaço reservado para publicidade (carregado somente após consentimento).
        </div>
      )}
    </aside>
  );
}
