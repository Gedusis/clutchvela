import { Link } from "react-router-dom";
import { PageShell } from '@/components/sections/PageShell';
import { StatePanel } from '@/components/StatePanel';
import { Button } from '@/components/ui/button';
import { useLocale } from '@/i18n/LocaleContext';

const NotFound = () => {
  const {t}=useLocale();

  return (
    <PageShell title="404" subtitle={t('polish.notFound')}><StatePanel body={t('polish.notFoundHint')}><Button asChild><Link to="/configure">{t('polish.services')}</Link></Button><Button asChild variant="outline"><Link to="/contact">{t('polish.contact')}</Link></Button></StatePanel></PageShell>
  );
};

export default NotFound;
