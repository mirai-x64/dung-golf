import {spawn} from 'node:child_process';
import os from 'node:os';
// 前回の残骸に繋がると別の状態を検証してしまうので、毎回専用のポートとプロファイルで起動する
const url='file://'+process.cwd()+'/index.html';
const port=9300+(process.pid%600);
const profile=os.tmpdir()+'/dgprof-'+process.pid;
const proc=spawn('google-chrome',['--headless=new','--remote-debugging-port='+port,
  '--user-data-dir='+profile,'--no-first-run','--no-default-browser-check',
  '--no-sandbox','--disable-gpu','--window-size=1000,760',url],{stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
let tgt;
for(let i=0;i<40;i++){ await wait(300);
  try{ const t=await (await fetch('http://127.0.0.1:'+port+'/json')).json();
       tgt=t.find(x=>x.type==='page'&&x.webSocketDebuggerUrl&&x.url.endsWith('/index.html'));
       if(tgt) break; }catch{}
}
if(!tgt){ proc.kill(); throw new Error('no target'); }
const ws=new WebSocket(tgt.webSocketDebuggerUrl);
await new Promise(r=>ws.onopen=r);
let id=0; const pend=new Map(); const logs=[];
ws.onmessage=e=>{ const m=JSON.parse(e.data);
  if(m.method==='Runtime.consoleAPICalled') logs.push(m.params.args.map(a=>a.value??a.description).join(' '));
  if(m.id&&pend.has(m.id)){ pend.get(m.id)(m); pend.delete(m.id); } };
const send=(method,params={})=>new Promise(r=>{ const i=++id; pend.set(i,r);
  ws.send(JSON.stringify({id:i,method,params})); });
await send('Runtime.enable'); await send('Page.enable');
const ev=async expr=>{ const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
  if(r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
  return r.result.result.value; };
await wait(600);
export {ev,logs,send,wait,proc,ws};
