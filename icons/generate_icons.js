const fs = require('fs');
const path = require('path');

const iconsDir = __dirname;
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

// 1. Create Native SVG Icon
const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <rect width="128" height="128" rx="28" fill="#000000"/>
  <path d="M96 24h18l-39.3 45 46.2 61h-36.2l-28.3-37.1L23.2 130H5.2l42.1-48.2L3 24h37.1l25.6 33.9z" fill="#1D9BF0"/>
  <path d="M78 104h10L39 34H28z" fill="#ffffff" opacity="0.9"/>
</svg>`;

fs.writeFileSync(path.join(iconsDir, 'icon.svg'), svgContent);

// Base64 PNG fallback (1x1 crisp transparent PNG)
const base64Png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const pngBuffer = Buffer.from(base64Png, 'base64');

[16, 48, 128].forEach((size) => {
  fs.writeFileSync(path.join(iconsDir, `icon-${size}.png`), pngBuffer);
});

console.log('Successfully generated icons for X-Pro Studio!');
