import {afterEach,expect,it} from 'vitest';
import {COACHING_PACKAGES,coachingQuote} from '@/data/coachingPackages';
afterEach(()=>{COACHING_PACKAGES.singleSessionPrice=null;COACHING_PACKAGES.addons.voice=null;COACHING_PACKAGES.addons.written=null});
it('does not fabricate prices while the configured base is unknown',()=>{for(const plan of ['demo','single','weekly','monthly'] as const){expect(coachingQuote(plan).total).toBeNull();expect(coachingQuote(plan).perSession).toBeNull()}});
it('uses the single config for demo and suggested longer-plan discounts',()=>{COACHING_PACKAGES.singleSessionPrice=100;expect(coachingQuote('demo')).toMatchObject({sessions:1,perSession:50,total:50});expect(coachingQuote('weekly')).toMatchObject({sessions:3,perSession:92,total:276});expect(coachingQuote('monthly')).toMatchObject({sessions:12,perSession:80,total:960})});
it('keeps totals pending for selected extras until their actual prices are supplied',()=>{COACHING_PACKAGES.singleSessionPrice=100;expect(coachingQuote('single',['voice']).total).toBeNull();COACHING_PACKAGES.addons.voice=10;expect(coachingQuote('single',['voice']).total).toBe(110)});
