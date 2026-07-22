const { execFileSync } = require('node:child_process');
const path = require('node:path');

const iconsDir = __dirname;
const sourceIcon = path.join(iconsDir, 'icon.svg');
const masterIcon = path.join(iconsDir, '.icon-master.png');
const chromeBinary = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

execFileSync(chromeBinary, [
  '--headless',
  '--disable-gpu',
  '--hide-scrollbars',
  '--force-device-scale-factor=1',
  '--window-size=512,512',
  `--screenshot=${masterIcon}`,
  `file://${sourceIcon}`
], { stdio: 'inherit' });

for (const size of [16, 48, 128]) {
  const output = path.join(iconsDir, `icon-${size}.png`);
  execFileSync('sips', ['-z', String(size), String(size), masterIcon, '--out', output], {
    stdio: 'inherit'
  });
}

require('node:fs').unlinkSync(masterIcon);
console.log('Generated icon-16.png, icon-48.png and icon-128.png.');
