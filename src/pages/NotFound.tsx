import { useEffect } from "react";
import { Link } from "react-router-dom";
import { PageShell } from '@/components/sections/PageShell';
import { StatePanel } from '@/components/StatePanel';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/i18n/LocaleContext';

const NotFound = () => {
  const {t}=useLocale();

  useEffect(()=>{document.title=t("brief.missing")+" — ClutchVela"},[t]);
  return (
    <PageShell eyebrow="404" title={t("brief.missing")}><StatePanel body={t('detail.guide')}><Button asChild><Link to="/configure">{t('brief.open')}</Link></Button><Button asChild variant="outline"><Link to="/contact">{t('polish.contact')}</Link></Button></StatePanel></PageShell>
  );
};

export default NotFound;
