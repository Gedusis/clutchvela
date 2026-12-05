import { beforeEach, describe, expect, it, vi } from "vitest";
import { contactStateKey, mergeMessages, readContactDraft, readContactReceipt, readSessionValue, writeSessionValue } from "@/lib/supportState";
beforeEach(()=>{sessionStorage.clear();vi.restoreAllMocks();});
describe("Private support drafts",()=>{
 it("separates account, game and subject",()=>{
  const first=contactStateKey("alice","Valorant","Online coaching");
  writeSessionValue(first,JSON.stringify({name:"Alice",msg:"Private goals"}));
  expect(readContactDraft(first).msg).toBe("Private goals");
  for(const key of [contactStateKey("bob","Valorant","Online coaching"),contactStateKey("alice","Counter-Strike 2","Online coaching"),contactStateKey("alice","Valorant","Account leveling")]) expect(readContactDraft(key)).toEqual({});
 });
 it("ignores malformed fields, bounds text and rejects invalid receipts",()=>{
  writeSessionValue("draft",JSON.stringify({name:123,email:"player@example.com",msg:"a".repeat(3000),password:"must not read"}));
  expect(readContactDraft("draft")).toEqual({email:"player@example.com",msg:"a".repeat(2000)});
  writeSessionValue("receipt",JSON.stringify({id:"bad",email:"test@example.com",submittedAt:new Date().toISOString()}));
  expect(readContactReceipt("receipt")).toBeNull();
  writeSessionValue("draft","{");expect(readContactDraft("draft")).toEqual({});
 });
 it("keeps storage optional when the browser denies access",()=>{
  vi.spyOn(Storage.prototype,"getItem").mockImplementation(()=>{throw Error("Denied")});
  vi.spyOn(Storage.prototype,"setItem").mockImplementation(()=>{throw Error("Denied")});
  expect(readSessionValue("draft")).toBe("");expect(writeSessionValue("draft","text")).toBe(false);
 });
 it("merges a late snapshot with incoming messages without duplication or loss",()=>{
  const first={id:"a",created_at:"2026-12-05T10:00:00Z"},second={id:"b",created_at:"2026-12-05T10:01:00Z"};
  expect(mergeMessages([first],[second,first])).toEqual([first,second]);
 });
});
