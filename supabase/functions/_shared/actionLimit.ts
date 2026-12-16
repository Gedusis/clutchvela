export async function takeActionSlot(db: {rpc: (name:string, args:Record<string,unknown>)=>{throwOnError:()=>PromiseLike<{data:unknown}>}}, actor:string, action:string) {
 const {data} = await db.rpc("take_edge_action_slot",{_actor:actor,_action:action}).throwOnError();
 return data === true;
}
