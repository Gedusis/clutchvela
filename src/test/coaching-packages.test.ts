import {it,expect} from 'vitest';
import {coachingQuote} from '@/data/coachingPackages';
import {readSelection} from '../../supabase/functions/_shared/selection';
import {calculatorReturnPath} from '@/lib/checkoutReturn';

const query='game=cs2&service=faceit&plan=weekly&focus=sense&region=NA';
it('prices session durations and bundled feedback',()=>{
 expect(coachingQuote('demo')).toMatchObject({minutes:30,total:7.5});
 expect(coachingQuote('single',['voice','written'])).toMatchObject({minutes:60,total:15});
 expect(coachingQuote('weekly')).toMatchObject({sessions:3,total:41.4});
 expect(coachingQuote('monthly')).toMatchObject({sessions:12,total:144});
 expect(calculatorReturnPath(query)).toBe('/coaching?game=cs2&service=faceit&focus=sense&plan=weekly&region=NA#coaching-packages');
});
it.each(['game=cs2&service=coaching',query.replace('cs2','valorant'),query.replace('weekly','other'),query.replace('sense','bad'),...['priority=1','addons=bad','addons=voice,voice','mode=solo','plan=demo','quantity=9'].map(field=>query+'&'+field)])('rejects invalid plan %s',value=>{
 expect(()=>readSelection(value)).toThrow();
});
