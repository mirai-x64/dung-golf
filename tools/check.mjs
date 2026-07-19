// レベル設計の検算。index.html の assertWindow() と同じ規則を、盤面を起動せずに確かめる。
//   node tools/check.mjs
const R0=10, GROW=1.15, SAND_MIN=15, R_HOLE=26, SINK_K=0.6;
const VMAX=150*0.105, FR_SAND_STOP=0.45, SAND_W=140;

// 打数 n を打つ瞬間の半径（止まるたびに太るので n-1 乗）
const r=n=>R0*Math.pow(GROW,n-1);

const rows=[];
for(let n=1;n<=12;n++){
  const rr=r(n);
  rows.push({
    打数:n,
    半径:rr.toFixed(2),
    '砂を抜ける>=15': rr>=SAND_MIN,
    '巣穴に入る<26' : rr<R_HOLE,
    '許容ズレpx'    : rr<R_HOLE ? (R_HOLE-rr*SINK_K).toFixed(1) : '-',
  });
}
console.table(rows);

let bad=0;
const win=rows.filter(x=>x['砂を抜ける>=15']&&x['巣穴に入る<26']).map(x=>x.打数);
console.log(`窓: ${win[0]}〜${win[win.length-1]}打 (${win.length}打ぶん)`);
if(win.length<3){ console.error('NG: 成功しうる打数の窓が3打未満'); bad++; }

// 砂の封じ込め: しきい値未満の球が反対側へ抜けられないこと
const reach=VMAX/(1-FR_SAND_STOP);                        // 砂の中での一打の最大移動距離
let small=0; for(let x=R0; x<SAND_MIN; x*=GROW) small++;   // 半径15未満でいられる打数
console.log(`砂: 一打 <= ${reach.toFixed(1)}px × 最大${small}打 = ${(reach*small).toFixed(1)}px  /  砂幅 ${SAND_W}px`);
if(reach*small>=SAND_W){ console.error('NG: しきい値未満の球が砂を抜けられてしまう'); bad++; }

console.log(bad?'--- 検算 NG ---':'--- 検算 OK ---');
process.exit(bad?1:0);
