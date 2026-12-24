import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {clearConfirmedCheckoutDetails,forgetCheckoutDetails,readCheckoutDetails,rememberCheckoutDetailsAttempt,restoreCheckoutDetails,saveCheckoutDetails,remembersCheckoutDetails,setCheckoutDetailsPreference} from '@/lib/checkoutDetails';
const details={email:'buyer@example.com',discord:'buyer',country:'Lithuania'};
beforeEach(()=>sessionStorage.clear());afterEach(()=>vi.useRealTimers());
it('keeps bounded contact fields while excluding credentials and notes',()=>{
 saveCheckoutDetails('alice',{...details,email:'x'.repeat(300),account_password:'secret',notes:'private'} as typeof details);
 expect(readCheckoutDetails('alice')?.email).toHaveLength(255);expect(JSON.stringify(sessionStorage)).not.toContain('secret');expect(JSON.stringify(sessionStorage)).not.toContain('private');expect(readCheckoutDetails('bob')).toBeNull();
});
it('asks again for the legacy default but keeps a deliberately chosen Lithuania',()=>{
 const old={...details,savedAt:Date.now(),revision:'old'};
 sessionStorage.setItem('cv-checkout-details:v1:guest',JSON.stringify(old));
 expect(readCheckoutDetails('guest')).toMatchObject({...details,country:''});
 sessionStorage.setItem('cv-checkout-details:v1:guest',JSON.stringify({...old,country:'Canada'}));
 expect(readCheckoutDetails('guest')).toMatchObject({...details,country:'Canada'});
 saveCheckoutDetails('guest',details);
 expect(readCheckoutDetails('guest')).toMatchObject(details);
});
it('removes expired drafts and rejects malformed contact values',()=>{
 vi.useFakeTimers();saveCheckoutDetails('alice',details);vi.advanceTimersByTime(2*60*60*1000+1);expect(readCheckoutDetails('alice')).toBeNull();expect(sessionStorage.getItem('cv-checkout-details:v1:alice')).toBeNull();
 sessionStorage.setItem('cv-checkout-details:v1:alice',JSON.stringify({email:[],discord:'a',country:'LT',savedAt:Date.now(),revision:'r'}));expect(readCheckoutDetails('alice')).toBeNull();
});
it('transfers guest contact details only for the explicit checkout sign-in path',()=>{
 saveCheckoutDetails('guest',details);expect(restoreCheckoutDetails('alice',false)).toBeNull();expect(readCheckoutDetails('guest')).not.toBeNull();
 expect(restoreCheckoutDetails('alice',true)).toMatchObject(details);expect(readCheckoutDetails('guest')).toBeNull();expect(restoreCheckoutDetails('alice',true)).toMatchObject(details);expect(readCheckoutDetails('bob')).toBeNull();
});
it('clears only the confirmed attempt and preserves newer edits',()=>{
 saveCheckoutDetails('alice',details);rememberCheckoutDetailsAttempt('order1','alice');clearConfirmedCheckoutDetails('other');expect(readCheckoutDetails('alice')).not.toBeNull();
 saveCheckoutDetails('alice',{...details,discord:'new'});clearConfirmedCheckoutDetails('order1');expect(readCheckoutDetails('alice')?.discord).toBe('new');
 rememberCheckoutDetailsAttempt('order2','alice');clearConfirmedCheckoutDetails('order2');expect(readCheckoutDetails('alice')).toBeNull();
});
it('remembers opt-out in the same tab and handles unavailable storage',()=>{
 setCheckoutDetailsPreference('alice',false);expect(remembersCheckoutDetails('alice')).toBe(false);expect(remembersCheckoutDetails('bob')).toBe(true);forgetCheckoutDetails('alice');expect(remembersCheckoutDetails('alice')).toBe(false);
 const spy=vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw Error('disabled');});expect(readCheckoutDetails('alice')).toBeNull();spy.mockRestore();
});
