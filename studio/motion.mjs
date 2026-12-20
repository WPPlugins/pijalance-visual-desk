export const motionGroups = {
  "Bulletins": [
    ["shutter-open", "Shutter Open"], ["edge-cascade", "Edge Cascade"],
    ["dispatch-bars", "Dispatch Bars"], ["corner-lift", "Corner Lift"],
    ["twin-sweep", "Twin Sweep"]
  ],
  "Documentaries": [
    ["scan-window", "Scan Window"], ["film-edges", "Film Edges"],
    ["paper-crease", "Paper Crease"], ["soft-aperture", "Soft Aperture"],
    ["moving-matte", "Moving Matte"]
  ],
  "Business and explainers": [
    ["baseline-rise", "Baseline Rise"], ["index-tiles", "Index Tiles"],
    ["segment-shift", "Segment Shift"], ["grid-reveal", "Grid Reveal"],
    ["slope-pass", "Slope Pass"]
  ]
};
const available = new Set(Object.values(motionGroups).flat().map(([id]) => id));
const clamp = value => Math.max(0, Math.min(1, value));

export function paintMotion(ctx, w, h, time, id, palette) {
  if (!available.has(id) || time < 0 || time >= 1.1) return;
  const p = time / 1.1;
  const enter = 1 - (1 - clamp(p * 2.6)) ** 3;
  const leave = clamp((p - .36) / .64) ** 2;
  const pulse = enter * (1 - leave);
  const { accent, ink } = palette;
  const u = Math.min(w, h);
  const fill = (x, y, width, height, colour = accent) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x * w, y * h, width * w, height * h);
  };
  const line = points => {
    ctx.beginPath();
    points.forEach(([x,y], i) => i ? ctx.lineTo(w * x, h * y) : ctx.moveTo(w * x, h * y));
    ctx.stroke();
  };
  ctx.save();
  ctx.globalAlpha *= Math.min(.94, (1 - p) * 2.1);
  ctx.strokeStyle = accent;
  ctx.lineWidth = u * .008;
  switch (id) {
    case "shutter-open":
      fill(0, 0, 1, .45 * (1 - leave), ink);
      fill(0, .55 + .45 * leave, 1, .45 * (1 - leave), ink);
      fill(.08, .47 - .46 * leave, .84 * enter, .009);
      break;
    case "edge-cascade":
      [0,1,2,3,4,5].forEach(i => fill(i / 6, 0, .166, clamp(enter - i * .13) * (1 - leave) * .66, i % 2 ? ink : accent));
      break;
    case "dispatch-bars":
      fill(0, .12, pulse * .85, .09);
      fill(.2, .25, pulse * .73, .035, ink);
      fill(1 - pulse * .55, .79, pulse * .55, .06);
      break;
    case "corner-lift":
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.lineTo(w * .63 * pulse,0);
      ctx.lineTo(0,h * .73 * pulse);
      ctx.fill();
      line([[1,.76],[1 - .25 * pulse,.99],[1,.99]]);
      break;
    case "twin-sweep":
      fill(enter - .52, .09, .5, .27, ink);
      fill(1 - enter, .67, .41, .24);
      break;
    case "scan-window":
      ctx.strokeRect(w * .12, h * (.12 + .30 * leave), w * .76, h * .42 * enter);
      line([[.12,.14 + .41 * enter],[.88,.14 + .41 * enter]]);
      break;
    case "film-edges":
      fill(0, 0, 1, .095 * pulse, ink);
      fill(0, 1 - .095 * pulse, 1, .095 * pulse, ink);
      [.12,.32,.52,.72,.92].forEach(x => fill(x, .038 * pulse, .04, .018 * pulse));
      break;
    case "paper-crease":
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(0, h * (.26 + .41 * leave));
      ctx.lineTo(w * enter, h * .04);
      ctx.lineTo(w * enter, h * .31 * pulse);
      ctx.lineTo(0, h * (.52 + .41 * leave));
      ctx.fill();
      line([[0,.52 + .41 * leave],[enter,.31 * pulse]]);
      break;
    case "soft-aperture":
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, u * (.12 + .61 * enter), 0, Math.PI * 2);
      ctx.stroke();
      break;
    case "moving-matte":
      fill(.05, .05, .91 * pulse, .02, ink);
      fill(.05, .05, .02, .89 * pulse, ink);
      fill(.95 - .91 * pulse, .95, .91 * pulse, .02);
      fill(.95, .95 - .89 * pulse, .02, .89 * pulse);
      break;
    case "baseline-rise":
      line([[.10,.86],[.10 + .80 * enter,.86]]);
      [.18,.36,.54,.72].forEach((x,i) => fill(x, .86 - (i + 1) * .13 * pulse, .09, (i + 1) * .13 * pulse, i % 2 ? ink : accent));
      break;
    case "index-tiles":
      for (let i=0;i<8;i++) fill(.08 + (i % 4) * .22, .12 + Math.floor(i / 4) * .33, .14 * clamp(enter * 1.35 - i * .06), .21 * (1 - leave), i % 3 ? ink : accent);
      break;
    case "segment-shift":
      [0,1,2].forEach(i => fill(.11 + i * .27, .20 + i * .19 - .12 * pulse, .22 * enter, .065, i === 1 ? ink : accent));
      break;
    case "grid-reveal":
      for (let i=1;i<6;i++) {
        line([[i/6,.08],[i/6,.08 + .84 * enter]]);
        line([[.08,i/6],[.08 + .84 * enter,i/6]]);
      }
      break;
    case "slope-pass":
      line([[.08,.83],[.22,.68],[.38,.72],[.54,.51],[.72,.55],[.78 + enter * .14,.40 - .17 * enter]]);
      fill(.17,.13,.56 * pulse,.035,ink);
      break;
  }
  ctx.restore();
}
