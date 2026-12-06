import {beforeEach,expect,it,vi} from 'vitest';
import {isUnread,prioritizeInbox,saveInboxReads,loadInboxReads,matchesInbox} from '@/lib/supportInbox';
const older={id:'a',status:'open',last_message_at:'2026-12-01T10:00:00Z',support_messages:[{sender_role:'customer',created_at:'2026-12-01T10:00:00Z'}]};
const newer={...older,id:'b',last_message_at:'2026-12-01T11:00:00Z',support_messages:[{sender_role:'admin',created_at:'2026-12-01T11:00:00Z'}]};
beforeEach(()=>localStorage.clear());
it('matches multiple search words across subject, ID, names and email with accent/case folding',()=>{expect(matchesInbox('gediminas COACH',['CV-123','Coaching question','Gedimínas'])).toBe(true);expect(matchesInbox('cv-123 email',['CV-123','email@example.invalid'])).toBe(true);expect(matchesInbox('missing',[null,undefined,'other'])).toBe(false);});
it('prioritizes unanswered unread customer updates before newer staff replies and closed tickets',()=>{
 expect(prioritizeInbox([newer,{...newer,id:'closed',status:'closed'},older],{}).map(row=>row.id)).toEqual(['a','b','closed']);expect(isUnread(newer,{})).toBe(false);expect(isUnread({...older,status:'closed'},{})).toBe(false);
});
it('marks only the history actually seen as read and detects a later customer update',()=>{
 const reads={a:older.last_message_at};expect(isUnread(older,reads)).toBe(false);expect(isUnread({...older,support_messages:[{sender_role:'customer',created_at:'2026-12-01T12:00:00Z'}]},reads)).toBe(true);
});
it('separates staff accounts, bounds saved markers and handles blocked storage',()=>{
 saveInboxReads('alice',{a:older.last_message_at});expect(loadInboxReads('alice')).toEqual({a:older.last_message_at});expect(loadInboxReads('bob')).toEqual({});localStorage.setItem('cv-inbox-read:bob','{"bad":true}');expect(loadInboxReads('bob')).toEqual({});
 const deny=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('Blocked');});expect(()=>saveInboxReads('alice',{})).not.toThrow();deny.mockRestore();
});
