function traceBodyPath(ctx, style) {
  ctx.beginPath();
  switch (style) {
    case 'porsche':
      ctx.moveTo(30, -5);
      ctx.quadraticCurveTo(33, 0, 30, 5);
      ctx.quadraticCurveTo(25, 13.5, 13, 14);
      ctx.lineTo(2, 13);
      ctx.quadraticCurveTo(-11, 16.8, -22, 16);
      ctx.quadraticCurveTo(-29, 13.5, -28, 7);
      ctx.lineTo(-28, -7);
      ctx.quadraticCurveTo(-29, -13.5, -22, -16);
      ctx.quadraticCurveTo(-11, -16.8, 2, -13);
      ctx.lineTo(13, -14);
      ctx.quadraticCurveTo(25, -13.5, 30, -5);
      break;
    case 'gtr':
      ctx.moveTo(30, -10);
      ctx.lineTo(31, -4);
      ctx.lineTo(31, 4);
      ctx.lineTo(30, 10);
      ctx.lineTo(24, 14);
      ctx.lineTo(-24, 14.5);
      ctx.lineTo(-28, 12.5);
      ctx.lineTo(-28, -12.5);
      ctx.lineTo(-24, -14.5);
      ctx.lineTo(24, -14);
      break;
    case 'lambo':
      ctx.moveTo(32, -4.5);
      ctx.lineTo(32, 4.5);
      ctx.lineTo(19, 14);
      ctx.lineTo(5, 16.5);
      ctx.lineTo(-14, 17);
      ctx.lineTo(-27, 13.5);
      ctx.lineTo(-29, 8);
      ctx.lineTo(-29, -8);
      ctx.lineTo(-27, -13.5);
      ctx.lineTo(-14, -17);
      ctx.lineTo(5, -16.5);
      ctx.lineTo(19, -14);
      break;
    case 'f40':
      ctx.moveTo(31, -6);
      ctx.lineTo(32, 0);
      ctx.lineTo(31, 6);
      ctx.lineTo(18, 14.5);
      ctx.lineTo(-22, 16);
      ctx.lineTo(-29, 15.5);
      ctx.lineTo(-29, -15.5);
      ctx.lineTo(-22, -16);
      ctx.lineTo(18, -14.5);
      break;
    case 'bugatti':
      ctx.moveTo(32, 0);
      ctx.quadraticCurveTo(28, -12, 13, -15.5);
      ctx.lineTo(-13, -17);
      ctx.quadraticCurveTo(-28, -16, -28, -6);
      ctx.lineTo(-28, 6);
      ctx.quadraticCurveTo(-28, 16, -13, 17);
      ctx.lineTo(13, 15.5);
      ctx.quadraticCurveTo(28, 12, 32, 0);
      break;
    case 'mustang':
      ctx.moveTo(31, -9);
      ctx.lineTo(32, -4);
      ctx.lineTo(32, 4);
      ctx.lineTo(31, 9);
      ctx.lineTo(25, 14.8);
      ctx.lineTo(-19, 15.5);
      ctx.lineTo(-28, 13.5);
      ctx.lineTo(-29, 0);
      ctx.lineTo(-28, -13.5);
      ctx.lineTo(-19, -15.5);
      ctx.lineTo(25, -14.8);
      break;
    case 'supra':
      ctx.moveTo(30, -5);
      ctx.quadraticCurveTo(33, 0, 30, 5);
      ctx.quadraticCurveTo(23, 14, 10, 14.5);
      ctx.lineTo(-16, 15.2);
      ctx.quadraticCurveTo(-27, 14, -28, 6);
      ctx.lineTo(-28, -6);
      ctx.quadraticCurveTo(-27, -14, -16, -15.2);
      ctx.lineTo(10, -14.5);
      ctx.quadraticCurveTo(23, -14, 30, -5);
      break;
    case 'amg':
      ctx.moveTo(32, -7);
      ctx.quadraticCurveTo(33, 0, 32, 7);
      ctx.lineTo(18, 14.8);
      ctx.lineTo(-18, 15.5);
      ctx.lineTo(-28, 12.5);
      ctx.lineTo(-28, -12.5);
      ctx.lineTo(-18, -15.5);
      ctx.lineTo(18, -14.8);
      break;
    case 'jesko':
      ctx.moveTo(33, 0);
      ctx.quadraticCurveTo(26, -11, 10, -15.2);
      ctx.lineTo(-18, -16.8);
      ctx.lineTo(-29, -11);
      ctx.lineTo(-29, 11);
      ctx.lineTo(-18, 16.8);
      ctx.lineTo(10, 15.2);
      ctx.quadraticCurveTo(26, 11, 33, 0);
      break;
    case 'mclaren':
    default:
      ctx.moveTo(32, 0);
      ctx.quadraticCurveTo(25, -13, 10, -15.5);
      ctx.quadraticCurveTo(-2, -13.5, -10, -16.5);
      ctx.quadraticCurveTo(-26, -16, -28, -7);
      ctx.lineTo(-28, 7);
      ctx.quadraticCurveTo(-26, 16, -10, 16.5);
      ctx.quadraticCurveTo(-2, 13.5, 10, 15.5);
      ctx.quadraticCurveTo(25, 13, 32, 0);
      break;
  }
  ctx.closePath();
}

export function drawCarArt(ctx, carDef, cx, cy, scale = 1, steerAngle = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const primary = `#${carDef.primaryColor.toString(16).padStart(6, '0')}`;
  const secondary = `#${carDef.secondaryColor.toString(16).padStart(6, '0')}`;
  const accent = `#${carDef.accentColor.toString(16).padStart(6, '0')}`;

  const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, 38);
  glow.addColorStop(0, primary + '70');
  glow.addColorStop(0.55, primary + '26');
  glow.addColorStop(1, primary + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(-44, -32, 88, 64);

  ctx.fillStyle = '#05060b';
  ctx.fillRect(-21, -18.5, 13.5, 6);
  ctx.fillRect(-21, 12.5, 13.5, 6);

  for (const wy of [-15, 15]) {
    ctx.save();
    ctx.translate(15.5, wy);
    ctx.rotate(steerAngle);
    ctx.fillStyle = '#05060b';
    ctx.fillRect(-6, -2.7, 12, 5.4);
    ctx.restore();
  }

  traceBodyPath(ctx, carDef.style);
  const isLightBody = carDef.style === 'mustang' && carDef.paintId === 'factory';
  const bodyGrad = ctx.createLinearGradient(-28, -16, 32, 16);
  if (carDef.style === 'bugatti') {
    bodyGrad.addColorStop(0, secondary);
    bodyGrad.addColorStop(0.46, secondary);
    bodyGrad.addColorStop(0.52, primary);
    bodyGrad.addColorStop(1, primary);
  } else if (isLightBody) {
    bodyGrad.addColorStop(0, '#cfd8e8');
    bodyGrad.addColorStop(0.5, '#f5f8ff');
    bodyGrad.addColorStop(1, '#dce4f4');
  } else {
    bodyGrad.addColorStop(0, secondary);
    bodyGrad.addColorStop(0.4, primary);
    bodyGrad.addColorStop(1, primary);
  }
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.lineWidth = 1.9;
  ctx.strokeStyle = primary;
  ctx.stroke();

  if (carDef.style === 'mustang') {
    ctx.fillStyle = secondary;
    ctx.fillRect(-27, -5.2, 58, 3.8);
    ctx.fillRect(-27, 1.4, 58, 3.8);
  } else if (carDef.style === 'bugatti') {
    ctx.strokeStyle = accent + 'dd';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2, -16);
    ctx.quadraticCurveTo(8, 0, -2, 16);
    ctx.stroke();
  } else if (carDef.style === 'gtr') {
    ctx.fillStyle = accent + 'bb';
    ctx.fillRect(-20, -2.2, 46, 1.2);
    ctx.fillRect(-20, 1.0, 46, 1.2);
  } else if (carDef.style === 'f40') {
    ctx.fillStyle = '#100c10';
    ctx.fillRect(-23, -8.5, 13, 17);
  } else if (carDef.style === 'porsche') {
    ctx.fillStyle = '#0d1018';
    for (let x = -22; x <= -14; x += 2.6) ctx.fillRect(x, -6.5, 1.5, 13);
  } else if (carDef.style === 'lambo') {
    ctx.fillStyle = '#11141d';
    ctx.fillRect(-24, -4.5, 14, 9);
  }

  ctx.beginPath();
  ctx.moveTo(11, -9);
  ctx.quadraticCurveTo(17, 0, 11, 9);
  ctx.lineTo(-9, 9.2);
  ctx.quadraticCurveTo(-15, 0, -9, -9.2);
  ctx.closePath();
  ctx.fillStyle = '#0d223b';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 0.9;
  ctx.stroke();

  if (['porsche', 'lambo', 'gtr', 'mclaren', 'f40'].includes(carDef.style)) {
    ctx.fillStyle = carDef.style === 'f40' ? primary : '#090b12';
    ctx.fillRect(-30, -16, 6.2, 32);
  } else if (carDef.style === 'supra') {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(-25, -15);
    ctx.quadraticCurveTo(-30, 0, -25, 15);
    ctx.lineTo(-21, 14);
    ctx.quadraticCurveTo(-25, 0, -21, -14);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(24, -11.5, 5, 3.6);
  ctx.fillRect(24, 7.9, 5, 3.6);
  ctx.fillStyle = '#ff1744';
  ctx.fillRect(-28.2, -11.5, 2.8, 6.8);
  ctx.fillRect(-28.2, 4.7, 2.8, 6.8);

  ctx.restore();
}
