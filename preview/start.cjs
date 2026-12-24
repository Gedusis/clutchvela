// Run "node preview/start.cjs" from the homepage worktree. Stop with Ctrl+C.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
// Use a saved main build so rebuilding this worktree cannot change the comparison.
const original = path.resolve(__dirname,'../.openai/original');
const improved = path.resolve(__dirname,'../release');
for(const folder of [original,improved]){
  if(!fs.existsSync(path.join(folder,'index.html')))throw Error('Missing build in '+folder+'. See preview/README.md.');
}
const types = {'.xml':'application/xml','.txt':'text/plain','.ttf':'font/ttf','.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.json':'application/json','.webp':'image/webp','.jpeg':'image/jpeg','.jpg':'image/jpeg','.png':'image/png','.avif':'image/avif','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.mp4':'video/mp4','.webm':'video/webm'};
function serve(label, port, folder) {
  const root = fs.realpathSync(folder);
  const server = http.createServer((req,res)=>{
    const end = status=>{res.writeHead(status); res.end()};
    if (!['GET','HEAD'].includes(req.method)) return end(405);
    try {
      const url = new URL(req.url,'http://127.0.0.1');
      const name = decodeURIComponent(url.pathname);
      if (/[\\:\0]/.test(name) || name.split('/').some(s=>s.startsWith('.'))) return end(403);
      if (port === 4279 && !['/', '/index.html'].includes(name)) return end(404);
      const file = fs.realpathSync(path.resolve(root,path.extname(name) ? '.'+name : 'index.html'));
      const type = types[path.extname(file).toLowerCase()];
      if(!file.startsWith(root+path.sep) || !type) return end(404);
      const size = fs.statSync(file).size;
      let start=0, last=size-1;
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
      if(range) {
        start=Number(range[1]);
        if(range[2]) last=Math.min(last,Number(range[2]));
        if(start>last) return end(416);
        res.setHeader('content-range','bytes '+start+'-'+last+'/'+size);
      }
      res.writeHead(range?206:200,{'content-type':type,'cache-control':'no-store','content-length':last-start+1,'accept-ranges':'bytes'});
      if(req.method==='HEAD') return res.end();
      const stream=fs.createReadStream(file,{start,end:last});
      res.on('close',()=>stream.destroy());
      stream.on('error',()=>res.destroy()).pipe(res);
    } catch {end(404)}
  });
  server.listen(port,'127.0.0.1',()=>console.log(label+' → http://127.0.0.1:'+port+'/'));
}
serve('Original',4277,original);
// Use the project's local origin approved by the live Discord preview.
serve('Homepage v2',8175,improved);
// Keep previously shared preview links working, including paths, queries and fragments.
http.createServer((req,res)=>{
  if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405);res.end();return}
  if (!req.url.startsWith('/')) {res.writeHead(400);res.end();return}
  res.writeHead(302,{Location:'http://127.0.0.1:8175'+req.url,'Cache-Control':'no-store'});
  res.end();
}).listen(4278,'127.0.0.1');
serve('Comparison',4279,__dirname);
