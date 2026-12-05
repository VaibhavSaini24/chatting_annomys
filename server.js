const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const rooms = new Map();
const MAX_BODY=14*1024*1024, MAX_FILE=8*1024*1024, MAX_ROOM=32*1024*1024, MAX_TOTAL=96*1024*1024;
const TTL=60*60*1000;
let total=0;
const assets = {'/':'index.html','/style.css':'style.css','/app.js':'app.js'};
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));}
function emit(res,type,data){if(!res.destroyed) res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);}
function broadcast(r,type,data){for(const client of r.clients) emit(client,type,data);}
function presence(r){broadcast(r,'presence',r.clients.size);}
function getRoom(id){let r=rooms.get(id);if(!r){if(rooms.size>=150)return null;r={messages:[],clients:new Set(),bytes:0,last:Date.now()};rooms.set(id,r);}r.last=Date.now();return r;}
function clear(r){total-=r.bytes;r.bytes=0;r.messages=[];}
function body(req){return new Promise((resolve,reject)=>{let size=0,chunks=[];req.on('data',chunk=>{size+=chunk.length;if(size>MAX_BODY){reject(new Error('Message is too large.'));req.destroy();}else chunks.push(chunk);});req.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(chunks).toString()));}catch{reject(new Error('Invalid message.'));}});req.on('error',reject);});}
function add(r,m){const bytes=Buffer.byteLength(JSON.stringify(m));if(bytes>MAX_ROOM||total+bytes>MAX_TOTAL)return false;while(r.messages.length>=120||r.bytes+bytes>MAX_ROOM){const old=r.messages.shift();const n=Buffer.byteLength(JSON.stringify(old));r.bytes-=n;total-=n;}r.messages.push(m);r.bytes+=bytes;total+=bytes;broadcast(r,'message',m);return true;}
const server=http.createServer(async(req,res)=>{
res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob: data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
const url=new URL(req.url,'http://localhost');const p=url.pathname;
if(req.method==='GET'&&assets[p]){const file=path.join(__dirname,'public',assets[p]);res.writeHead(200,{'Content-Type':types[path.extname(file)],'Cache-Control':'no-store'});return fs.createReadStream(file).pipe(res);}
const match=p.match(/^\/api\/rooms\/([a-f0-9]{32})\/(events|messages|clear)$/);if(!match)return json(res,404,{error:'Not found'});
const [,id,action]=match;
if(action==='events'&&req.method==='GET'){
 const r=getRoom(id);if(!r||r.clients.size>=12)return json(res,503,{error:'Room is full.'});
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});res.flushHeaders();r.clients.add(res);emit(res,'history',r.messages);presence(r);const heartbeat=setInterval(()=>res.write(': heartbeat\n\n'),15000);res.on('close',()=>{clearInterval(heartbeat);r.clients.delete(res);r.last=Date.now();presence(r);});return;
}
if(req.method!=='POST'||!['messages','clear'].includes(action))return json(res,405,{error:'Method not allowed'});
if(!String(req.headers['content-type']).startsWith('application/json'))return json(res,415,{error:'JSON required'});
try{const b=await body(req);const r=getRoom(id);if(!r)return json(res,503,{error:'Server is busy.'});
if(action==='clear'){clear(r);broadcast(r,'clear',null);return json(res,200,{ok:true});}
if(!b||!['text','file','voice'].includes(b.kind)||!(/^[a-f0-9]{32}$/).test(b.sender||''))return json(res,400,{error:'Invalid message.'});
const m={id:crypto.randomUUID(),sender:b.sender,name:String(b.name||'Guest').slice(0,32),kind:b.kind,time:Date.now()};
if(b.kind==='text'){m.text=String(b.text||'').trim().slice(0,4000);if(!m.text)return json(res,400,{error:'Empty message.'});}
else {m.filename=String(b.filename||'attachment').slice(0,150);m.mime=String(b.mime||'application/octet-stream').slice(0,100);if(!/^[\w.+-]+\/[\w.+-]+(?:;[\w=.+-]+)*$/.test(m.mime))m.mime='application/octet-stream';m.data=b.data;if(typeof m.data!=='string'||m.data.length>Math.ceil(MAX_FILE/3)*4||! /^[A-Za-z0-9+/]*={0,2}$/.test(m.data)||!m.data.length||m.data.length%4!==0||Buffer.from(m.data,'base64').length>MAX_FILE)return json(res,400,{error:'Invalid file or file exceeds 8 MB.'});}
if(!add(r,m))return json(res,503,{error:'Temporary storage full. Clear the room and try again.'});return json(res,200,{ok:true});
}catch(e){if(!res.destroyed)json(res,400,{error:e.message});}
});
setInterval(()=>{for(const [id,r] of rooms)if(!r.clients.size&&Date.now()-r.last>TTL){clear(r);rooms.delete(id);}},60000).unref();
server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Whisper is listening on port '+(process.env.PORT||3000)));
