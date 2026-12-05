// Disposable staging-only evidence and coaching access audit. No email or payment.
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {mkdir,writeFile} from 'node:fs/promises';
const url='https://vcpbytvylxklxhqbcgdq.supabase.co',pub=process.env.CLUTCHVELA_QA_PUBLISHABLE_KEY,service=process.env.CLUTCHVELA_QA_SERVICE_KEY;
assert.ok(pub&&service,'Explicit staging credentials required');
const opts={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(url,service,opts),visitor=createClient(url,pub,opts);
const users=[],files=[],clients=[],report=[],run=crypto.randomUUID();
const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jf5kAAAAASUVORK5CYII=','base64');
const must=(r,label)=>{if(r.error)throw Error(label+': '+r.error.message);return r.data;};
const denied=r=>assert.ok(r.error||Array.isArray(r.data)&&r.data.length===0,'Unauthorized operation accepted');
async function check(label,task){try{await task();report.push({label,passed:true});console.log('PASS '+label);}catch(error){report.push({label,passed:false,reason:error.message});console.error('FAIL '+label+': '+error.message);}}
async function account(label,role){const email='cv-private-'+label+'-'+run+'@example.invalid',password='Cv!'+crypto.randomUUID()+'aZ9';const user=must(await admin.auth.admin.createUser({email,password,email_confirm:true}),'Create QA user').user;users.push(user.id);if(role)must(await admin.from('user_roles').insert({user_id:user.id,role}),'Assign QA role');const client=createClient(url,pub,opts);clients.push(client);must(await client.auth.signInWithPassword({email,password}),'QA login');return {id:user.id,client};}
async function upload(client,bucket,path,data,type){files.push([bucket,path]);return client.storage.from(bucket).upload(path,data,{contentType:type});}
try{
 const a=await account('owner'),b=await account('other'),staff=await account('staff','admin');
 const guest=createClient(url,pub,opts);clients.push(guest);const guestUser=must(await guest.auth.signInAnonymously(),'QA guest').user;users.push(guestUser.id);
 const clipPath=a.id+'/'+run+'.mp4',proofPath=a.id+'/'+run+'.png';
 await check('All customer-file buckets are private',async()=>{for(const bucket of ['coaching-clips','rank-proofs','order-attachments'])assert.equal(must(await admin.storage.getBucket(bucket),'Bucket configuration').public,false);});
 await check('The historical seed staff invitation is expired',async()=>{const row=must(await admin.from('admin_invite_codes').select('expires_at').eq('code','EKB-OWNER-2026').single(),'Historical invite state');assert.ok(row.expires_at&&Date.parse(row.expires_at)<=Date.now());});
 must(await upload(a.client,'coaching-clips',clipPath,Buffer.from('Synthetic QA video fixture'),'video/mp4'),'Upload QA clip');
 const clip=must(await a.client.from('coaching_clips').insert({user_id:a.id,title:'QA private access',game:'valorant',storage_path:clipPath,publication_consent:true}).select().single(),'Clip metadata');
 await check('Owner and staff can sign a private clip; other users and public visitors cannot',async()=>{for(const c of [a.client,staff.client])must(await c.storage.from('coaching-clips').createSignedUrl(clipPath,30),'Authorized clip signing');for(const c of [b.client,visitor])assert.ok((await c.storage.from('coaching-clips').createSignedUrl(clipPath,30)).error);assert.ok((await visitor.storage.from('coaching-clips').download(clipPath)).error);});
 await check('Publication consent does not expose clip metadata or notes to unrelated users',async()=>{for(const c of [b.client,visitor]){denied(await c.from('coaching_clips').select('id').eq('id',clip.id));denied(await c.from('coaching_notes').select('id').eq('clip_id',clip.id));}});
 await check('Clip notes reject foreign access and forged sender IDs',async()=>{denied(await b.client.from('coaching_notes').insert({clip_id:clip.id,sender_id:b.id,at_seconds:1,message:'Foreign'}));denied(await a.client.from('coaching_notes').insert({clip_id:clip.id,sender_id:staff.id,at_seconds:1,message:'Spoof'}));must(await staff.client.from('coaching_notes').insert({clip_id:clip.id,sender_id:staff.id,at_seconds:1,message:'QA staff note'}),'Authorized note');});
 await check('Only the owner can withdraw optional publication consent',async()=>{denied(await b.client.from('coaching_clips').update({publication_consent:false}).eq('id',clip.id).select('id'));must(await a.client.from('coaching_clips').update({publication_consent:false}).eq('id',clip.id),'Withdraw consent');assert.equal(must(await admin.from('coaching_clips').select('publication_consent').eq('id',clip.id).single(),'Read consent').publication_consent,false);});
 await check('Guest identities cannot upload coaching clips or submit booster applications',async()=>{assert.ok((await upload(guest,'coaching-clips',guestUser.id+'/'+run+'.mp4',Buffer.from('QA guest'),'video/mp4')).error);denied(await guest.from('booster_applications').insert({user_id:guestUser.id,display_name:'QA guest',peak_rank:'Immortal',pitch:'Temporary QA application'}).select());});
 must(await upload(a.client,'rank-proofs',proofPath,image,'image/png'),'Upload QA proof');
 await check('Rank evidence is visible only to its owner and administrators',async()=>{for(const c of [a.client,staff.client])must(await c.storage.from('rank-proofs').createSignedUrl(proofPath,30),'Authorized proof signing');for(const c of [b.client,visitor])assert.ok((await c.storage.from('rank-proofs').createSignedUrl(proofPath,30)).error);});
 await check('Rank evidence rejects HTML and files over five MiB on the server',async()=>{assert.ok((await upload(a.client,'rank-proofs',a.id+'/'+run+'.html',Buffer.from('<p>QA</p>'),'text/html')).error,'HTML proof accepted');assert.ok((await upload(a.client,'rank-proofs',a.id+'/'+run+'-large.png',Buffer.alloc(5*1024*1024+1),'image/png')).error,'Oversized proof accepted');});
 const application={user_id:a.id,display_name:'QA applicant',peak_rank:'Immortal',pitch:'Temporary QA application evidence',proof_url:proofPath};
 await check('Applicants cannot insert approved status or staff review fields',async()=>{for(const patch of [{status:'approved'},{reviewer_id:staff.id},{reviewer_note:'Forged staff approval'},{reviewed_at:new Date().toISOString()}])denied(await a.client.from('booster_applications').insert({...application,...patch}).select('id'));});
 await check('Applications cannot reference another account or missing evidence',async()=>{denied(await b.client.from('booster_applications').insert({...application,user_id:b.id}).select('id'));denied(await a.client.from('booster_applications').insert({...application,proof_url:a.id+'/missing.png'}).select('id'));});
 must(await a.client.from('booster_applications').insert(application),'Submit valid pending application');
 await check('Submitted rank evidence cannot be overwritten',async()=>{assert.ok((await a.client.storage.from('rank-proofs').upload(proofPath,image,{contentType:'image/png',upsert:true})).error,'Submitted evidence overwritten');});
 await check('Submitted rank evidence cannot be deleted while referenced',async()=>{await a.client.storage.from('rank-proofs').remove([proofPath]);must(await admin.storage.from('rank-proofs').download(proofPath),'Referenced proof still exists');});
 await check('Foreign application metadata stays private',async()=>{for(const c of [b.client,visitor])denied(await c.from('booster_applications').select('id').eq('user_id',a.id));});
 await check('Unsubmitted rank uploads can still be cleaned up by their owner',async()=>{const path=a.id+'/'+run+'-orphan.png';must(await upload(a.client,'rank-proofs',path,image,'image/png'),'Orphan upload');must(await a.client.storage.from('rank-proofs').remove([path]),'Orphan cleanup');assert.ok((await admin.storage.from('rank-proofs').download(path)).error);});
}catch(error){report.push({label:'Audit setup',passed:false,reason:error.message});console.error('FAIL '+error.message);}
finally{
 const failures=[];
 for(const table of ['booster_applications','coaching_clips'])if(users.length){const r=await admin.from(table).delete().in('user_id',users);if(r.error)failures.push(table+': '+r.error.message);}
 for(const [bucket,path] of files){const r=await admin.storage.from(bucket).remove([path]);if(r.error)failures.push('File cleanup: '+r.error.message);}
 for(const id of users){const r=await admin.auth.admin.deleteUser(id);if(r.error)failures.push('QA identity cleanup: '+r.error.message);}
 for(const client of clients)await client.removeAllChannels();
 if(failures.length)report.push({label:'Cleanup',passed:false,reason:failures.join('; ')});else console.log('Temporary identities, evidence and clips removed.');
 await mkdir('.openai/qa',{recursive:true});await writeFile(process.argv[2]||'.openai/qa/private-files.json',JSON.stringify({target:url,at:new Date().toISOString(),checks:report},null,2));
 console.log(report.length+' private-file checks, '+report.filter(r=>!r.passed).length+' failures');if(report.some(r=>!r.passed))process.exitCode=1;
}
