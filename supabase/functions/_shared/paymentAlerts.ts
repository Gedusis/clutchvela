// Report only the outcome. A monitoring failure must never change a Stripe response.
export function paymentAlert(client: {rpc: (name:string, args: Record<string,unknown>)=>PromiseLike<unknown>},
  service:"checkout"|"webhook"|"failed", ok:boolean, event?:string) {
  const deliver=async()=>{
    try {
      await client.rpc("admin_payment_signal",{_service:service,_ok:ok,_event:event??null});
    } catch { /* No payment payloads in logs. */ }
  };
  const task=deliver();
  const runtime=(globalThis as typeof globalThis & { EdgeRuntime?: { waitUntil(task: Promise<void>): void } }).EdgeRuntime;
  try { runtime?.waitUntil(task); } catch { /* The alert request has already started. */ }
}
