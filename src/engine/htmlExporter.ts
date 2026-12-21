import type { TelemetryRecord } from './types';

/**
 * Generates a self-contained single-file HTML/Canvas FunSim v3.0 Visual Debugger
 * that loads any telemetry.jsonl offline with zero dependencies.
 */
export function generateStandaloneHtmlDebugger(sampleRecords: TelemetryRecord[]): string {
  const embeddedJsonl = JSON.stringify(sampleRecords.map((r) => JSON.stringify(r)).join('\n'));
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>FunSim v3.0 — Standalone Visual Debugger</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #f8fafc; color: #0f172a; }
  header { display:flex; justify-content:space-between; align-items:center; padding:12px 20px; background:#fff; border-bottom:1px solid #e2e8f0; }
  main { max-width: 1180px; margin: 20px auto; padding: 0 16px; }
  .bar { display:flex; gap:12px; align-items:center; flex-wrap:wrap; margin-bottom:14px; }
  canvas { width:100%; height:360px; background:#fff; border:1px solid #cbd5e1; border-radius:6px; display:block; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:12px; margin-bottom:16px; }
  .card { background:#fff; border:1px solid #e2e8f0; border-radius:6px; padding:12px; }
  .k { font-size:11px; color:#64748b; text-transform:uppercase; }
  .v { font:600 22px ui-monospace, monospace; margin-top:4px; }
  button, select { padding:6px 12px; border:1px solid #cbd5e1; border-radius:5px; background:#fff; cursor:pointer; font-size:12px; }
</style>
</head>
<body>
<header>
  <strong>FunSim v3.0 Standalone Visual Debugger</strong>
  <div class="bar" style="margin:0">
    <input type="file" id="fileInput" accept=".jsonl,.ndjson,.txt" />
    <select id="personaSel">
      <option value="balanced">Balanced</option>
      <option value="novice">Novice</option>
      <option value="hardcore">Hardcore</option>
      <option value="explorer">Explorer</option>
    </select>
  </div>
</header>
<main>
  <div class="grid" id="kpis"></div>
  <canvas id="plot" width="1140" height="360"></canvas>
  <p style="font-size:12px;color:#475569;margin-top:8px;">
    Channels: Blue = F(t) Fun [0..100] · Amber = Arousal A(t) · Emerald = Go G(D1) · Red = No-Go V(D2) · Violet = Clutch min(G,V) · Cyan = Novelty N(t)
  </p>
</main>
<script>
const DEFAULT_JSONL = ${embeddedJsonl};
const PERSONAS = {
  novice:   { c1:0.20, k1:8.5, c2:0.72, k2:14, rho:1.45, frust:1.35, hab:0.65, ft:0.68, rt:0.44 },
  balanced: { c1:0.28, k1:8.5, c2:0.88, k2:14, rho:1.45, frust:1.00, hab:1.00, ft:0.78, rt:0.42 },
  hardcore: { c1:0.42, k1:8.5, c2:0.98, k2:14, rho:1.45, frust:0.65, hab:1.55, ft:0.86, rt:0.40 },
  explorer: { c1:0.25, k1:8.5, c2:0.84, k2:14, rho:1.45, frust:0.90, hab:1.70, ft:0.76, rt:0.42 },
};
const sig = x => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, x))));
const wundt = (x, p) => sig(p.k1*(x-p.c1)) - p.rho*sig(p.k2*(x-p.c2));
let currentRecords = DEFAULT_JSONL.split('\\n').filter(Boolean).map(l => JSON.parse(l));

function simulate(recs, p) {
  const sorted = [...recs].sort((a,b) => a.t - b.t);
  const dt = 0.2, t0 = sorted[0].t, t1 = sorted[sorted.length-1].t;
  const n = Math.max(1, Math.ceil((t1-t0)/dt)+1);
  let A=0.25, At=0.25, Ia=0.35, G=0.1, V=0.05, N=0.55, E=0, S=0, C=0, Rh=0, idx=0, unf=0, cath=0;
  let ls = { tempo:0.2, threat:0.1, input_rate:0.2 };
  const tl = [];
  for (let i=0; i<n; i++) {
    const t = t0 + i*dt, evs = [];
    while (idx < sorted.length && sorted[idx].t <= t + 1e-9) {
      const r = sorted[idx++];
      if (r.kind === 'sample') ls = r; else if (r.kind === 'event') evs.push(r);
    }
    const rd = 0.6*ls.tempo + 0.8*ls.threat + 0.22*ls.input_rate;
    const eff = 0.8*rd + 0.48*Math.max(0, rd - Ia);
    Ia += ((rd - Ia)/18)*dt;
    let id = Math.pow(Math.max(0, eff), 1.32);
    for (const e of evs) id += 0.82*(e.intensity ?? 0.5);
    const pA = A; A = Math.max(0, Math.min(1, A + (1.85*id*(1-A) - 0.64*A)*dt));
    const ar = (A - pA)/dt;
    At += ((A - At)/10)*dt;
    const ap = Math.max(0, A - At);
    for (const e of evs) {
      const r = e.outcome ?? 0, ag = e.agency_coherence ?? 0.85, diff = e.difficulty ?? A;
      if (r > 0) {
        const pr = Math.max(0, r*(0.25+0.75*Math.max(A,diff))*(1+1.25*S) - 0.35*Math.max(0,Rh));
        G = Math.min(1, G + 0.62*pr*(1-G));
        if (r >= 0.45 && S > 0.15) { cath = Math.min(1, cath+0.85*S); E *= 0.55; S = 0; V *= 0.42; }
        else V *= 0.88;
        unf = Math.max(0, unf - 0.6);
      } else if (r < 0) {
        const nr = Math.abs(r)*(0.78+1.45*(1-ag)) + 0.25*Math.max(0,Rh);
        V = Math.min(1, V + 0.62*nr*(1-V));
        if (ag >= 0.65) { S = Math.min(1, S+0.34*Math.abs(r)); G *= 0.9; }
        else { G *= 0.5; unf = Math.min(3, unf + 1.15*(1-ag)); }
      }
    }
    G = Math.max(0, G - 0.15*G*dt); V = Math.max(0, V - 0.06*V*dt); S = Math.max(0, S - 0.025*S*dt);
    cath = Math.max(0, cath - 0.14*cath*dt);
    const M = G - V, cl = Math.min(G, V);
    E = Math.max(0, Math.min(1, E + (0.34*Math.pow(Math.max(0, A-p.ft),1.1) + 0.28*Math.max(0, At-p.ft) - 0.68*Math.max(0, p.rt-A))*dt));
    const w = wundt(A + 0.42*E, p);
    const F = Math.max(0, Math.min(100, 47 + 62*(0.58*Math.max(0,w)*(0.35+0.65*Math.max(0,M)) + 0.28*N*(0.35+0.65*A) + 0.30*cl*Math.max(0,w) + 0.24*1.35*cath - 0.72*p.frust*Math.pow(Math.max(0,-M),1.5)*(1+0.42*unf) - 1.05*Math.max(0,-w))));
    tl.push({ t, F, A, At, G, V, cl, N, E });
  }
  return tl;
}

function render() {
  const p = PERSONAS[document.getElementById('personaSel').value];
  const tl = simulate(currentRecords, p);
  const meanF = tl.reduce((s,x)=>s+x.F,0)/tl.length;
  const maxCl = Math.max(...tl.map(x=>x.cl));
  const maxE = Math.max(...tl.map(x=>x.E));
  document.getElementById('kpis').innerHTML = [
    ['Mean Fun F(t)', meanF.toFixed(1)],
    ['Peak Clutch', maxCl.toFixed(2)],
    ['Peak Fatigue E', maxE.toFixed(2)],
    ['Duration', (tl[tl.length-1].t - tl[0].t).toFixed(1) + 's']
  ].map(([k,v]) => '<div class="card"><div class="k">'+k+'</div><div class="v">'+v+'</div></div>').join('');

  const cv = document.getElementById('plot'), ctx = cv.getContext('2d');
  ctx.clearRect(0,0,cv.width,cv.height);
  const drawLine = (fn, color, scale=1, dash=[]) => {
    ctx.beginPath(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.setLineDash(dash);
    tl.forEach((pt, i) => {
      const x = 30 + (i/(tl.length-1))*(cv.width-50);
      const y = cv.height - 25 - (fn(pt)/scale)*(cv.height-50);
      if (i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    });
    ctx.stroke(); ctx.setLineDash([]);
  };
  drawLine(x=>x.F, '#1d4ed8', 100);
  drawLine(x=>x.A, '#f59e0b', 1);
  drawLine(x=>x.G, '#059669', 1);
  drawLine(x=>x.V, '#dc2626', 1);
  drawLine(x=>x.cl, '#7c3aed', 1);
  drawLine(x=>x.E, '#be123c', 1, [4,3]);
}

document.getElementById('personaSel').addEventListener('change', render);
document.getElementById('fileInput').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(txt => { currentRecords = txt.split(/\\r?\\n/).filter(Boolean).map(l=>JSON.parse(l)); render(); });
});
render();
</script>
</body>
</html>`;
}
