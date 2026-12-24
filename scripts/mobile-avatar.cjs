const http = require('node:http');
const fs = require('node:fs');

exports.gateway = ({hosts, peers, overview}) => http.createServer((req,res)=>{
  const h=req.headers;
  const host=h.host;
  const deny=()=>res.writeHead(403).end();
  if(!hosts.has(host) || h['x-forwarded-proto']!=='https' || !peers.has(h['x-forwarded-for'])) return deny();
  if ((h.origin!==undefined || req.method!=='GET') && h.origin!=='https://'+host) return deny();
  if (!['GET','POST'].includes(req.method) || !/^\/(?!\/)/.test(req.url)) return deny();
  if(req.url.includes('..') || req.url.includes('\\')) return deny();
  if(req.url==='/' && req.method==='GET') return res.writeHead(302,{Location:'/factory.html#/characters'}).end();
  if(req.url==='/overview.png' && req.method==='GET'){
    res.setHeader('Content-Type','image/png');
    res.setHeader('Cache-Control','private, no-store');
    return fs.createReadStream(overview).on('error',()=>res.headersSent?res.destroy():res.writeHead(404).end()).pipe(res);
  }
  const prefix=req.url.match(/^\/(projects|archive)(?=\/)/)?.[0] || '';
  const path=req.url.slice(prefix.length);
  const studio=/^\/(?:studio|(?:studio|automation|model|prompts|review)\.(?:mjs|css)|catalog\.json|review(?:\/[\w/-]+)?|export|api\/(?:project|job|references\.zip|open-inbox|inbox(?:\/(?:file|asset\/[a-f0-9]{64}))?))$/.test(path);
  const library=req.method==='GET' ? /^\/library\/(state|[a-z]+-[a-f0-9]{12}\.(js|webp))$/.test(path) : path==='/library/save';
  if(prefix && path!=='/factory.html' && !path.startsWith('/factory/')) return deny();
  if(prefix && path==='/factory/publish') return deny();
  const port=studio || prefix==='/projects' ? 4183 : prefix==='/archive' ? 4283 : 4285;
  if(!studio && !library && !/^\/(?:factory(?:-[a-z-]+)?\.(?:html|css|mjs)|rig\.mjs|reference\/[a-z]+\.webp|factory\/(?:state|thumb\/(?:(?:hd-|stage-)?\d{3}|abu|akela|nick|diego|buklya)\.png|files\/[\w./-]+|export\/[a-f0-9-]+|approve|rollback|create|control|retry|edit|publish|recheck))$/.test(path))return deny();
  const headers={};
  for(const k of ['content-type','content-length','x-factory','x-file-name','accept']) if(h[k]) headers[k]=h[k];
  if(h.origin) headers.origin='http://127.0.0.1:'+port;
  const upstream=http.request({hostname:'127.0.0.1',port,path:path==='/studio'?'/':path,method:req.method,headers},r=>{
    if(path==='/factory/state' && h['accept-encoding']?.includes('gzip')){
      delete r.headers['content-length'];
      res.writeHead(r.statusCode,{...r.headers,'content-encoding':'gzip','vary':'accept-encoding'});
      return r.pipe(require('node:zlib').createGzip({level:2})).pipe(res);
    }
    res.writeHead(r.statusCode,r.headers);
    r.pipe(res);
  });
  upstream.on('error',()=>res.headersSent?res.destroy():res.writeHead(502).end());
  req.on('aborted',()=>upstream.destroy());
  req.pipe(upstream);
});
