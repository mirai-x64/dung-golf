import {ev,logs,send,wait,proc,ws} from './cdp.mjs';
const P=[],F=[];
const ok=(c,m)=>(c?P:F).push(m);
const settle=async(max=1200)=>{ for(let i=0;i<max;i++){ if(await ev('__debug.phase')!=='roll') return; await wait(16);} };
const st=()=>ev('({x:__debug.ball.x,y:__debug.ball.y,r:__debug.ball.r,n:__debug.shots,p:__debug.phase})');
const shoot=async(vx,vy)=>{ await ev(`__debug.shoot(${vx},${vy})`); await settle(); return st(); };

// --- 1) 起動 ---
ok(logs.some(l=>/レベル設計OK/.test(l)), '起動時の検算: '+logs.find(l=>/レベル設計/.test(l)));
ok(!logs.some(l=>/NG|rror/.test(l)), 'コンソールにエラーが無い');

// --- 2) 実ドラッグ（本物のポインタ入力）---
const box=await ev('(()=>{const r=cv.getBoundingClientRect();return{l:r.left,t:r.top,w:r.width,h:r.height}})()');
const toScr=(x,y)=>({x:box.l+x*box.w/900, y:box.t+y*box.h/600});
const drag=async(fx,fy,tx,ty)=>{
  const a=toScr(fx,fy), b=toScr(tx,ty);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:a.x,y:a.y,button:'left',buttons:1,clickCount:1});
  for(let i=1;i<=8;i++){ const p={x:a.x+(b.x-a.x)*i/8,y:a.y+(b.y-a.y)*i/8};
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x,y:p.y,button:'left',buttons:1}); }
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:b.x,y:b.y,button:'left',buttons:0,clickCount:1});
};
const before=await st();
await drag(110,300, 20,300);                    // 左へ90px引く → 右へ飛ぶ
await settle();
const after=await st();
ok(after.n===1, `ドラッグ→離すで1打 (打数=${after.n})`);
ok(after.x-before.x>150, `右へ転がって止まった (x ${before.x.toFixed(0)}→${after.x.toFixed(0)})`);
ok(after.p==='aim', '止まって次の狙いに戻る');
ok(Math.abs(after.r-10*1.15)<1e-9, `1打で半径が1.15倍 (10→${after.r.toFixed(3)})`);
await drag(300,300, 302,301);
ok((await st()).n===1, '微小ドラッグは空打ちにならない');

// 引っ張り量と初速が比例しているか（手に馴染むこと＝線形であること）
await ev('__debug.reset()');
const dist=async pull=>{ await ev('__debug.reset()'); const x0=(await st()).x;
  await drag(110,300, 110-pull,300); await settle(); return (await st()).x-x0; };
const d40=await dist(40), d80=await dist(80), d150=await dist(150);
ok(d40<d80 && d80<d150, `引っ張るほど遠くへ飛ぶ (40px:${d40|0} 80px:${d80|0} 150px:${d150|0})`);
const d200=await dist(200);
ok(Math.abs(d200-d150)<8, `引っ張りは150pxで頭打ち (150px:${d150|0} 200px:${d200|0})`);

// --- 3) 目に見えて太るか ---
await ev('__debug.reset()');
const rs=[10];
// 巣穴に届かないよう左のフィールドで上下に打って育てる
for(let i=0;i<5;i++) rs.push(+(await shoot(0,i%2?-6:6)).r.toFixed(2));
ok(rs[5]/rs[0]>1.9, `5打で半径 ${rs[0]}→${rs[5]}・見た目の面積は約${Math.round((rs[5]/rs[0])**2)}倍`);
ok(rs.every((v,i)=>!i||v>rs[i-1]), '単調増加: '+rs.join(' → '));

// --- 4) 砂地（540〜680）---
// 小さい球はしきい値15に育つまで反対側へ抜けられない
await ev('__debug.reset(); __debug.ball.x=480; __debug.ball.y=300;');
let s, log=[], leaked=null;
for(let i=0;i<6;i++){
  const rBefore=(await st()).r;
  s=await shoot(15.75,0);
  log.push(`r=${rBefore.toFixed(1)}→x=${s.x.toFixed(0)}`);
  if(s.x>680){ leaked=rBefore; break; }
}
ok(leaked!==null && leaked>=15, leaked===null?'砂を抜けられなかった(要確認)':
   `砂を抜けた時の半径は ${leaked.toFixed(2)} (>=15 が必要) — ${log.join(' / ')}`);
await ev('__debug.reset(); __debug.ball.x=480; __debug.ball.y=300; __debug.ball.r=10;');
s=await shoot(15.75,0);
ok(s.x>540 && s.x<680, `小さい球は砂に埋まって止まる (x=${s.x.toFixed(0)})`);
await ev('__debug.reset(); __debug.ball.x=480; __debug.ball.y=300; __debug.ball.r=15.21;');
s=await shoot(15.75,0);
ok(s.x>680, `しきい値以上(r=15.21)なら一打で砂を押し通る (x=${s.x.toFixed(0)})`);

// --- 5) 巣穴: 窓の内側4打ぶんは入り、窓の外は縁で弾かれる ---
const tryHole=async(r,vy=0)=>{ await ev(`__debug.reset(); __debug.ball.x=690; __debug.ball.y=300; __debug.ball.r=${r};`);
  await ev(`__debug.shoot(6,${vy})`); await settle(); return ev('__debug.phase'); };
for(const [n,r] of [[4,15.21],[5,17.49],[6,20.11],[7,23.13]])
  ok(await tryHole(r)==='sunk', `窓の内側 ${n}打目 (r=${r}) は巣穴に落ちる`);
for(const [n,r] of [[8,26.60],[9,30.59],[12,46.5]])
  ok(await tryHole(r)!=='sunk', `窓の外 ${n}打目 (r=${r}) は落ちない`);
await tryHole(26.60);
ok(await ev('__debug.phase')==='aim', '弾かれた後も aim に戻っていて再度打てる');
const n1=await ev('__debug.shots'); await ev('__debug.shoot(-5,0)'); await settle();
ok(await ev('__debug.shots')>n1, '弾かれた状態から次の一打が打てた');

// 通しで: 実ドラッグだけで窓内クリアできるか
await ev('__debug.reset()');
let cleared=null;
for(let i=0;i<9 && cleared===null;i++){
  const b=await st();
  const tgt = b.r>=15 ? {x:800,y:300} : {x:500,y:300};
  const ang=Math.atan2(tgt.y-b.y, tgt.x-b.x);
  const pull = b.r>=15 ? 150 : 45;
  await drag(b.x,b.y, b.x-Math.cos(ang)*pull, b.y-Math.sin(ang)*pull);
  await settle();
  if(await ev('__debug.phase')==='sunk') cleared=await ev('__debug.shots');
}
ok(cleared!==null && cleared>=4 && cleared<=7, cleared===null?'通しクリアできず':`通しプレイでクリア: ${cleared}打（窓は4〜7打）`);

// --- 6) リトライ ---
await send('Input.dispatchKeyEvent',{type:'keyDown',key:'r',code:'KeyR',windowsVirtualKeyCode:82});
const r0=await st();
ok(r0.r===10&&r0.n===0&&r0.p==='aim', `R キーで初期サイズ・0打に戻る (r=${r0.r}, 打数=${r0.n})`);
await shoot(6,0);
await ev('document.getElementById("retry").click()');
ok((await st()).r===10, 'リトライボタンが効く');

console.log('--- PASS ---'); P.forEach(x=>console.log(' ✓',x));
const fails=F.filter(Boolean);
if(fails.length){ console.log('\n--- FAIL ---'); fails.forEach(x=>console.log(' ✗',x)); }
console.log(`\n${P.length} passed, ${fails.length} failed`);
ws.close(); proc.kill(); process.exit(fails.length?1:0);
