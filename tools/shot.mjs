import {ev,send,wait,proc,ws} from './cdp.mjs';
import fs from 'node:fs';
const settle=async()=>{ for(let i=0;i<900;i++){ if(await ev('__debug.phase')!=='roll') return; await wait(16);} };
const snap=async n=>{ await wait(250);
  const r=await send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(`/tmp/dg/${n}.png`,Buffer.from((r.result.data||r.result.result.data),'base64'));
};
await ev('__debug.reset()'); await snap('s1-start');
// 砂に埋まった状態
await ev('__debug.reset(); __debug.ball.x=480;'); await ev('__debug.shoot(15.75,0)'); await settle();
await snap('s2-sand');
// 大きすぎて弾かれた状態
await ev('__debug.reset(); __debug.ball.x=690; __debug.ball.r=26.6;');
await ev('__debug.shoot(6,0)'); await settle(); await snap('s3-rim');
// 引っ張り中（予測線と力メーター）
await ev('__debug.reset(); __debug.ball.r=20;');
const b=await ev('(()=>{const r=cv.getBoundingClientRect();return{l:r.left,t:r.top,w:r.width,h:r.height}})()');
const S=(x,y)=>({x:b.l+x*b.w/900,y:b.t+y*b.h/600});
let a=S(110,300), c=S(20,240);
await send('Input.dispatchMouseEvent',{type:'mousePressed',x:a.x,y:a.y,button:'left',buttons:1,clickCount:1});
await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:c.x,y:c.y,button:'left',buttons:1});
await snap('s4-aim');
console.log('ok');
ws.close(); proc.kill(); process.exit(0);
