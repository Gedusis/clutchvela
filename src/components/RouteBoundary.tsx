import {Component,type ReactNode} from 'react';
import {useLocation} from 'react-router-dom';
import {useLocale} from '@/i18n/LocaleContext';
import {StatePanel} from './StatePanel';
import {Button} from './ui/button';
class Boundary extends Component<{children:ReactNode;fallback:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?this.props.fallback:this.props.children;}
}
export function RouteBoundary({children}:{children:ReactNode}){const {pathname,search}=useLocation(),{t}=useLocale();return <Boundary key={pathname+search} fallback={<main id="main-content" className="container max-w-2xl py-20"><h1 className="mb-6 text-3xl font-bold">{t('polish.failed')}</h1><StatePanel error body={t('polish.failedHint')}><Button onClick={()=>location.reload()}>{t('polish.reload')}</Button><Button asChild variant="outline"><a href="/configure">{t('polish.services')}</a></Button></StatePanel></main>}>{children}</Boundary>;}
