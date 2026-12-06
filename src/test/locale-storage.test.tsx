import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {LocaleProvider,useLocale} from '@/i18n/LocaleContext';
function Picker(){const {language,currency,setLanguage,setCurrency}=useLocale();return <><output>{language+' '+currency}</output><button onClick={()=>setLanguage('fr')}>French</button><button onClick={()=>setCurrency('USD')}>USD</button></>;}
beforeEach(()=>localStorage.clear());afterEach(()=>{cleanup();vi.restoreAllMocks();});
it('uses supported defaults for corrupted stored preferences',()=>{
 localStorage.setItem('ekb.language','unknown');localStorage.setItem('ekb.currency','invalid');render(<LocaleProvider><Picker/></LocaleProvider>);expect(screen.getByRole('status')).toHaveTextContent('en EUR');expect(document.documentElement.lang).toBe('en');
});
it('keeps language and currency usable when browser storage is blocked',()=>{
 vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw Error('Storage disabled');});vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('Storage disabled');});render(<LocaleProvider><Picker/></LocaleProvider>);
 fireEvent.click(screen.getByRole('button',{name:'French'}));fireEvent.click(screen.getByRole('button',{name:'USD'}));expect(screen.getByRole('status')).toHaveTextContent('fr USD');expect(document.documentElement.lang).toBe('fr');
});
