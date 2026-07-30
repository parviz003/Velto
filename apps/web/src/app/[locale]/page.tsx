import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/language-switcher';

// Placeholder shell only — real screens (9.2: /login, /, /orders, ...) land
// with the auth/RBAC module, since VELTO-TZ.md 9 requires every screen ship
// with full working forms + states against a real backend, not a stub.
export default function HomePage() {
  const t = useTranslations('App');

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <div className="flex w-full justify-end">
          <LanguageSwitcher />
        </div>
        <h1 className="text-3xl font-semibold text-primary">{t('name')}</h1>
        <p className="text-muted-foreground">{t('tagline')}</p>
        <Button size="lg" disabled>
          {t('name')} v1.0 MVP — in development
        </Button>
      </div>
    </main>
  );
}
