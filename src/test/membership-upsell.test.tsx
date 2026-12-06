import {cleanup,render,screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach,beforeEach,expect,it} from 'vitest';
import {LocaleProvider} from '@/i18n/LocaleContext';
import {MembershipUpsell} from '@/components/MembershipUpsell';
beforeEach(()=>localStorage.clear());afterEach(cleanup);
it('advertises Starter savings at its listed entry price without discounting the priority fee',()=>{
 render(<LocaleProvider><MemoryRouter><MembershipUpsell subtotal={105} flatFee={5}/></MemoryRouter></LocaleProvider>);expect(screen.getByText('€5.00')).toBeInTheDocument();expect(screen.getByText(/Starter: 5%/)).toBeInTheDocument();expect(screen.queryByText('€10.50')).not.toBeInTheDocument();expect(screen.getAllByText(/€4.20/).length).toBeGreaterThan(0);
});
it('does not advertise a saving that takes the boost below the minimum purchase',()=>{
 render(<LocaleProvider><MemoryRouter><MembershipUpsell subtotal={3}/></MemoryRouter></LocaleProvider>);expect(screen.queryByText("You'd save")).not.toBeInTheDocument();
});
