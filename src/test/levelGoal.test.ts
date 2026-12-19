import {calculatorReturnPath} from "@/lib/checkoutReturn";
import {it,expect} from "vitest";
import {levelGoal,requestedLevels,plannerLevels} from "@/lib/levelGoal";

it("calculates level differences and keeps the games separate",()=>{
 expect(levelGoal("valorant","542","600")).toEqual({from:542,to:600,gain:58});
 expect(levelGoal("cs2","39","40")?.gain).toBe(1);
 expect(levelGoal("cs2","39","41")).toBeNull();
});
it.each([["1","1"],["10","9"],["","10"],["0","1"],["1","2.5"],["1","1e3"],["-1","3"]])("rejects invalid level ranges %s to %s",(from,to)=>{
 expect(levelGoal("valorant",from,to)).toBeNull();
});
it("only accepts planner fields for a leveling request",()=>{
 const params=new URLSearchParams("source=leveling&game=cs2&topic=Account+leveling&from=2&to=12");
 expect(requestedLevels(params)?.gain).toBe(10);
 params.set("topic","Other");
 expect(requestedLevels(params)).toBeNull();
});

it("restores only validated level fields from a return link",()=>{
 const params=new URLSearchParams("game=valorant&from=12&to=60&price=1");
 expect(plannerLevels("valorant",params)).toEqual({from:"12",to:"60"});
 expect(plannerLevels("cs2",params)).toBeNull();
});

it("restores leveling options on return from checkout",()=>{
 const query="game=valorant&service=leveling&region=NA&mode=duo&addons=stream&priority=1&from=19&to=20";
 expect(calculatorReturnPath(query)).toBe("/account-leveling?"+query);
});
