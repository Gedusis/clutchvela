import {afterEach,expect,it,vi} from 'vitest';
import {boundedRead} from '@/lib/boundedRead';
afterEach(()=>vi.useRealTimers());
it('times out a transport that ignores abort and does not accept a later result',async()=>{
 vi.useFakeTimers();let finish!:(value:string)=>void,signal:AbortSignal|undefined;const request=boundedRead(value=>{signal=value;return new Promise<string>(resolve=>{finish=resolve;});},undefined,10);const rejected=expect(request).rejects.toMatchObject({name:'TimeoutError'});await vi.advanceTimersByTimeAsync(11);await rejected;expect(signal?.aborted).toBe(true);finish('late');expect(vi.getTimerCount()).toBe(0);
});
it('does not start an already cancelled read',async()=>{const controller=new AbortController();controller.abort();const run=vi.fn();await expect(boundedRead(run,controller.signal)).rejects.toMatchObject({name:'AbortError'});expect(run).not.toHaveBeenCalled();});
it('cleans up after success and synchronous failure, including falsy rejection values',async()=>{vi.useFakeTimers();await expect(boundedRead(()=>Promise.resolve('ready'))).resolves.toBe('ready');await expect(boundedRead(()=>{throw Error('Failed');})).rejects.toThrow('Failed');await expect(boundedRead(()=>Promise.reject(null))).rejects.toBeNull();expect(vi.getTimerCount()).toBe(0);});
