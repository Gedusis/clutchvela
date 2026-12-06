/** Bound read-only requests even if the underlying transport ignores cancellation. */
export function boundedRead<T>(run:(signal:AbortSignal)=>PromiseLike<T>,external?:AbortSignal,timeoutMs=12000):Promise<T>{
 return new Promise((resolve,reject)=>{
  const controller=new AbortController();let settled=false;
  const finish=(ok:boolean,value:unknown)=>{if(settled)return;settled=true;clearTimeout(timer);controller.signal.removeEventListener('abort',cancelled);external?.removeEventListener('abort',externalCancelled);if(ok)resolve(value as T);else reject(value);};
  const cancelled=()=>finish(false,controller.signal.reason||new DOMException('Cancelled','AbortError'));
  const externalCancelled=()=>controller.abort(external?.reason||new DOMException('Cancelled','AbortError'));
  const timer=setTimeout(()=>controller.abort(new DOMException('Request timed out','TimeoutError')),timeoutMs);
  controller.signal.addEventListener('abort',cancelled,{once:true});external?.addEventListener('abort',externalCancelled,{once:true});
  if(external?.aborted){externalCancelled();return;}
  Promise.resolve().then(()=>{if(controller.signal.aborted)throw controller.signal.reason;return run(controller.signal);}).then(value=>finish(true,value),error=>finish(false,error));
 });
}
