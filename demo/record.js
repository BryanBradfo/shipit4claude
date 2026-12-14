// Renders demo.html frame by frame into PNG files plus a meta.json for compose.py.
//   npx electron demo/record.js <out-dir>
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow } = require('electron');

const OUT = path.resolve(process.argv[process.argv.length - 1]);
const FPS = 30, DURATION = 15;

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({
    width: 1440, height: 900, show: false, useContentSize: true,
    webPreferences: { offscreen: true, backgroundThrottling: false },
  });
  win.webContents.setFrameRate(60);
  let resolvePaint = null;
  win.webContents.on('paint', (_e, _dirty, image) => { if (resolvePaint) { const r = resolvePaint; resolvePaint = null; r(image); } });
  const nextPaint = () => new Promise(r => { resolvePaint = r; win.webContents.invalidate(); });

  await win.loadFile(path.join(__dirname, 'demo.html'));
  await new Promise(r => setTimeout(r, 300));
  const meta = [];
  const frames = FPS * DURATION;
  for (let i = 0; i < frames; i++) {
    meta.push(await win.webContents.executeJavaScript(`demoStep(${i})`));
    await nextPaint();
    const image = await nextPaint();   // the second paint is sure to include this step
    fs.writeFileSync(path.join(OUT, `f${String(i).padStart(4, '0')}.png`), image.toPNG());
    if (i % 60 === 0) process.stdout.write(`frame ${i}/${frames}\n`);
  }
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta));
  app.exit(0);
});
