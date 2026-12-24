// Three independent loopback origins. Only the two builds and report assets are served.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const types={html:'text/html; charset=utf-8',txt:'text/plain',css:'text/css',js:'text/javascript',json:'application/json',jpg:'image/jpeg',webp:'image/webp',avif:'image/avif',jpeg:'image/jpeg',webm:'video/webm',ttf:'font/ttf',png:'image/png',ico:'image/x-icon',svg:'image/svg+xml',woff2:'font/woff2',mp4:'video/mp4',xml:'text/xml',md:'text/plain; charset=utf-8'};
function serve(port,dir,report=false){
 const root=fs.realpathSync(path.resolve(__dirname,dir));
 http.createServer((req,res)=>{
  function stop(code){res.writeHead(code);res.end()}
  if(!['GET','HEAD'].includes(req.method))return stop(405);
  try{
   let name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
   if(/[\\:\0]/.test(name)||name.split('/').some(s=>s.startsWith('.')))return stop(400);
   if(name==='/')name='/index.html';
   if(report&&!/^\/(index\.html|routes\.json|[\w-]+\.md|evidence\/[\w-]+\.(jpg|json))$/.test(name))return stop(404);
   const file=fs.realpathSync(path.resolve(root,path.extname(name)?'.'+name:'index.html'));
   const ext=path.extname(file).slice(1);
   if(!file.startsWith(root+path.sep)||!Object.hasOwn(types,ext))return stop(404);
   const size=fs.statSync(file).size;
   const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
   const start=range?Number(range[1]):0,end=range&&range[2]?Math.min(+range[2],size-1):size-1;
   if(start>end)return stop(416);
   if(range)res.setHeader('content-range','bytes '+start+'-'+end+'/'+size);
   res.writeHead(range?206:200,{'content-type':types[ext],'content-length':end-start+1,'cache-control':'no-store','accept-ranges':'bytes','x-content-type-options':'nosniff'});
   if(req.method==='HEAD')return res.end();
   const stream=fs.createReadStream(file,{start,end});res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res);
  }catch{return stop(404)}
 }).listen(port,'127.0.0.1',()=>console.log(port,dir));
}
serve(8175,'../../latest-homepage-v2/release');
serve(4285,'../release');
serve(4286,'.',true);
