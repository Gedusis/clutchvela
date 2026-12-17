import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {LocaleProvider} from '@/i18n/LocaleContext';
import {TRANSLATIONS} from '@/i18n/translations';
import {useAuth} from '@/hooks/useAuth';
import CoachingStudio from '@/pages/CoachingStudio';
vi.mock('@/hooks/useAuth',()=>({useAuth:vi.fn()}));
vi.mock('@/components/sections/PageShell',()=>({PageShell:({title,heroAside,children}:{title:string;heroAside:React.ReactNode;children:React.ReactNode})=><main><h1>{title}</h1>{heroAside}{children}</main>}));
vi.mock('@/components/CoachingSessions',()=>({CoachingSessions:()=>null}));
vi.mock('@/integrations/supabase/client',()=>{
 const query={select:()=>query,order:()=>query,limit:()=>query,eq:()=>query,then:(resolve:(value:unknown)=>unknown)=>Promise.resolve({data:[],error:null}).then(resolve)};
 return {supabase:{from:()=>query}};
});
beforeEach(()=>{vi.mocked(useAuth).mockReturnValue({user:null,isAdmin:false,isSupport:false} as ReturnType<typeof useAuth>)});
afterEach(cleanup);
function mount(){return render(<LocaleProvider><MemoryRouter><CoachingStudio/></MemoryRouter></LocaleProvider>)}
it('explains the service without changing the registered-account sign-in destination',()=>{
 mount();expect(screen.getByRole('heading',{name:'Coaching studio',level:1})).toBeInTheDocument();
 expect(screen.getByRole('link',{name:'Sign in to upload a clip'})).toHaveAttribute('href','/auth');
 expect(screen.getByRole('link',{name:'Start with a clip'})).toHaveAttribute('href','#studio-upload');
 expect(screen.getByRole('heading',{name:'What you get'})).toBeInTheDocument();
 expect(screen.getByText(/Clips use private storage and temporary playback links/)).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Which files are supported?'}));expect(screen.getByText(/Upload MP4, WebM or MOV files up to 50 MB/)).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'What should I upload?'}));expect(screen.getByRole('button',{name:'Which files are supported?'})).toHaveAttribute('aria-expanded','false');
});
it('preserves the existing upload controls for a registered account',()=>{
 vi.mocked(useAuth).mockReturnValue({user:{id:'customer'},isAdmin:false,isSupport:false} as ReturnType<typeof useAuth>);
 mount();expect(screen.queryByRole('link',{name:'Sign in to upload a clip'})).toBeNull();
 expect(screen.getByRole('button',{name:'Upload clip'})).toBeInTheDocument();
 expect(screen.getByLabelText(/MP4, WebM or MOV/)).toHaveAttribute('accept','video/mp4,video/webm,video/quicktime');
 expect(screen.getByRole('checkbox')).not.toBeChecked();
});
it('uses the updated footer tagline and FACEIT capitalization in every locale',()=>{
 for(const [language,word] of [['en','reliable'],['fr','fiable'],['de','zuverlässig'],['es','fiable']] as const){
  const footer=TRANSLATIONS[language].footer as Record<string,string>;expect(footer.tagline).toContain(word);expect(footer.faceit).toBe('FACEIT');
 }
});
