import {useState} from "react";
import {cleanup,fireEvent,render,screen,within} from "@testing-library/react";
import {afterEach,expect,it} from "vitest";
import {getRanks} from "@/data/pricing";
import {LocaleProvider} from "@/i18n/LocaleContext";
import {RankTierPicker,rankFamilies} from "@/components/calculator/RankTierPicker";
afterEach(cleanup);
it.each([['valorant','rank',25,9],['cs2','map',18,6],['cs2','wingman',18,6]] as const)('preserves every existing %s/%s rank index',(game,service,count,families)=>{
  const ranks=getRanks(game,service),groups=rankFamilies(ranks);
  expect(groups).toHaveLength(families);
  expect(groups.flatMap(group=>group.entries.map(entry=>entry.rank.id))).toEqual(ranks.map(rank=>rank.id));
  expect(groups.flatMap(group=>group.entries.map(entry=>entry.index))).toEqual(Array.from({length:count},(_,index)=>index));
});
function Harness({desired=false}:{desired?:boolean}){
  const [value,setValue]=useState(desired?12:0);
  return <LocaleProvider><RankTierPicker ranks={getRanks('valorant')} value={value} onChange={setValue} disabledBefore={desired?10:-1} label={desired?'Desired rank':'Current rank'}/></LocaleProvider>;
}
it('supports arrow, Home and End selection in both groups',()=>{
  render(<Harness/>);
  const tiers=within(screen.getByRole('radiogroup',{name:'Current rank · Tier'}));
  fireEvent.keyDown(tiers.getByRole('radio',{name:'Iron'}),{key:'ArrowRight'});
  expect(tiers.getByRole('radio',{name:'Bronze'})).toBeChecked();
  const divisions=within(screen.getByRole('radiogroup',{name:'Current rank · Division'}));
  fireEvent.keyDown(divisions.getByRole('radio',{name:'Bronze I'}),{key:'End'});
  expect(divisions.getByRole('radio',{name:'Bronze III'})).toBeChecked();
  fireEvent.keyDown(tiers.getByRole('radio',{name:'Bronze'}),{key:'End'});
  expect(tiers.getByRole('radio',{name:'Radiant'})).toBeChecked();
  fireEvent.keyDown(tiers.getByRole('radio',{name:'Radiant'}),{key:'Home'});
  expect(tiers.getByRole('radio',{name:'Iron'})).toBeChecked();
});
it('skips unavailable tiers and divisions instead of choosing a lower desired rank',()=>{
  render(<Harness desired/>);
  const tiers=within(screen.getByRole('radiogroup',{name:'Desired rank · Tier'}));
  expect(tiers.getByRole('radio',{name:'Silver'})).toBeDisabled();
  fireEvent.keyDown(tiers.getByRole('radio',{name:'Platinum'}),{key:'Home'});
  const divisions=within(screen.getByRole('radiogroup',{name:'Desired rank · Division'}));
  expect(divisions.getByRole('radio',{name:'Gold I'})).toBeDisabled();
  expect(divisions.getByRole('radio',{name:'Gold II'})).toBeDisabled();
  expect(divisions.getByRole('radio',{name:'Gold III'})).toBeChecked();
});
