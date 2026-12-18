import {PageShell} from '@/components/sections/PageShell';
import {useLocale} from '@/i18n/LocaleContext';
import {Button} from '@/components/ui/button';
import {Link} from 'react-router-dom';
export default function Coaching(){const {t}=useLocale();return <PageShell title={t('calculator.service.coaching')}><Button asChild><Link to="/request?game=Valorant&topic=Online+coaching">{t('footer.contact')}</Link></Button></PageShell>}
