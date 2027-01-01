// The pig. One drawing for the site, the pictures and the logo.
export const INK = '#2b0a1c', PINK = '#ff6fb0', ROSE = '#f2468f', GOLD = '#ffc81e', DARK = '#d98b00';

// His colour says who gets the fees.
export const COLORS = { dev: [PINK, ROSE], split: ['#b892ff', '#8d5bf0'], social: ['#6cc4ff', '#2a92ea'], holders: ['#ff9f43', '#ee7613'], traders: ['#ff9f43', '#ee7613'], nobody: ['#c9bcc4', '#9f8f99'] };

function coinFace(c, r, sx = 1) {
  c.save(); c.scale(sx, 1);
  c.fillStyle = GOLD; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.stroke();
  c.restore();
}
export function coin(c, x, y, r, spin = 0) {
  c.save(); c.translate(x, y); c.lineWidth = Math.max(2, r * .2); c.strokeStyle = INK;
  const s = Math.max(.18, Math.abs(Math.cos(spin)));
  coinFace(c, r, s);
  c.scale(s, 1); c.strokeStyle = DARK; c.lineWidth = r * .16; c.beginPath(); c.arc(0, 0, r * .62, 0, 7); c.stroke();
  c.restore();
}
export function apple(c, x, y, r, tilt = 0) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.lineWidth = Math.max(2, r * .2); c.strokeStyle = INK; c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#e8213b'; c.beginPath(); c.moveTo(0, -r * .5); c.bezierCurveTo(r * .5, -r * 1.05, r * 1.25, -r * .5, r * .95, r * .25); c.bezierCurveTo(r * .75, r * .95, r * .3, r * 1.05, 0, r * .8); c.bezierCurveTo(-r * .3, r * 1.05, -r * .75, r * .95, -r * .95, r * .25); c.bezierCurveTo(-r * 1.25, -r * .5, -r * .5, -r * 1.05, 0, -r * .5); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(0, -r * .5); c.lineTo(r * .18, -r * 1.15); c.stroke(); c.restore();
}
// x,y is the middle of the body. r is its size. fat 0..1 makes him wider.
export function pig(c, x, y, r, o = {}) {
  const { fat = .4, mouth = 0, blink = 0, look = [0, 0], step = 0, squash = 0, mood = 'greedy', shades = false, crown = false, nose = 1, legs = true, shadow = true, kind = 'dev' } = o, [body, deep] = COLORS[kind] || COLORS.dev;
  const w = r * (1 + fat * .34) * (1 + squash * .16), h = r * (.94 + fat * .06) * (1 - squash * .16), lw = Math.max(2.5, r * .07);
  c.save(); c.translate(x, y); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = lw;
  if (shadow) { c.fillStyle = 'rgba(20,40,0,.22)'; c.beginPath(); c.ellipse(0, h + r * .2, w * .95, r * .2, 0, 0, 7); c.fill(); }
  if (legs) for (const s of [-1, 1]) {
    const lift = Math.max(0, Math.sin(step + (s > 0 ? Math.PI : 0))) * r * .14;
    c.fillStyle = deep; c.beginPath(); c.roundRect(s * w * .46 - r * .17, h * .72 - lift, r * .34, r * .46, r * .1); c.fill(); c.stroke();
  }
  c.rotate(Math.sin(step) * .05);
  for (const s of [-1, 1]) {
    c.fillStyle = deep; c.beginPath(); c.moveTo(s * w * .3, -h * .8); c.quadraticCurveTo(s * w * .5, -h * 1.34, s * w * .92, -h * 1.16); c.quadraticCurveTo(s * w * 1.0, -h * .78, s * w * .78, -h * .46); c.closePath(); c.fill(); c.stroke();
  }
  c.fillStyle = body; c.beginPath(); c.ellipse(0, 0, w, h, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = deep; c.globalAlpha = .5; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * w * .66, h * .2, r * .17, r * .11, 0, 0, 7); c.fill(); } c.globalAlpha = 1;
  const ey = -h * .28, ex = w * .4;
  if (shades) {
    c.fillStyle = INK; const u = r * .088;
    for (const s of [-1, 1]) { c.fillRect(s * ex - u * 3.4, ey - u * 1.4, u * 6.8, u * 2); c.fillRect(s * ex - u * 2.5, ey + u * .4, u * 5, u); c.fillRect(s * ex - u * 1.6, ey + u * 1.2, u * 3.2, u); }
    c.fillRect(-w * .86, ey - u * 1.4, w * 1.72, u); c.fillStyle = '#fff';
    for (const s of [-1, 1]) { c.fillRect(s * ex - u * 2.2, ey - u * .4, u, u); c.fillRect(s * ex - u * 1.2, ey + u * .5, u, u); }
  } else for (const s of [-1, 1]) {
    const shut = mood === 'sleepy' ? 1 : blink;
    if (shut > .6) { c.beginPath(); c.arc(s * ex, ey - r * .04, r * .15, .25, Math.PI - .25); c.stroke(); continue; }
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(s * ex, ey, r * .2, r * .24 * (1 - shut), 0, 0, 7); c.fill(); c.lineWidth = lw * .8; c.stroke(); c.lineWidth = lw;
    c.fillStyle = INK; c.beginPath(); c.arc(s * ex + look[0] * r * .08, ey + look[1] * r * .1, r * .1, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(s * ex + look[0] * r * .08 + r * .035, ey + look[1] * r * .1 - r * .04, r * .034, 0, 7); c.fill();
    if (mood === 'greedy') { c.beginPath(); c.moveTo(s * (ex + r * .2), ey - r * .36); c.lineTo(s * (ex - r * .16), ey - r * .22); c.stroke(); }
    if (mood === 'sad') { c.beginPath(); c.moveTo(s * (ex + r * .2), ey - r * .22); c.lineTo(s * (ex - r * .14), ey - r * .38); c.stroke(); }
  }
  const my = h * .56;
  if (mouth > .05) {
    c.fillStyle = INK; c.beginPath(); c.ellipse(0, my + r * .05, r * (.2 + .1 * mouth), r * (.06 + .24 * mouth), 0, 0, 7); c.fill();
    c.fillStyle = '#ff3d5a'; c.beginPath(); c.ellipse(0, my + r * (.1 + .14 * mouth), r * .15, r * .08 * mouth, 0, 0, 7); c.fill();
  } else { c.beginPath(); if (mood === 'sad') c.arc(0, my + r * .22, r * .2, Math.PI * 1.2, Math.PI * 1.8); else c.arc(0, my - r * .1, r * .26, .35, Math.PI - .35); c.stroke(); }
  // His nose is a coin.
  c.save(); c.translate(look[0] * r * .03, h * .12); c.scale(1.18 * nose, nose); coinFace(c, r * .31);
  c.strokeStyle = DARK; c.lineWidth = r * .045; c.beginPath(); c.arc(0, 0, r * .235, 0, 7); c.stroke();
  c.fillStyle = INK; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * r * .1, 0, r * .045, r * .1, 0, 0, 7); c.fill(); }
  c.restore();
  if (crown) {
    c.fillStyle = GOLD; c.beginPath(); const t = -h * .92, q = r * .36; c.moveTo(-q, t); c.lineTo(-q * 1.15, t - r * .42); c.lineTo(-q * .45, t - r * .2); c.lineTo(0, t - r * .52); c.lineTo(q * .45, t - r * .2); c.lineTo(q * 1.15, t - r * .42); c.lineTo(q, t); c.closePath(); c.fill(); c.stroke();
  }
  c.restore();
}
// Bigger eaters make fatter pigs. $10 a day is skinny, $100K a day is the fattest he gets.
export const fatness = (usd) => Math.max(0, Math.min(1, (Math.log10(Math.max(usd || 1, 1)) - 1) / 4));
