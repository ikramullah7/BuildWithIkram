import { readFile } from "node:fs/promises";
import sharp from "sharp";
const mark = (await readFile("src/app/icon.svg", "utf8"))
  .replace("<svg ", '<svg x="78" y="61" ')
  .replace('width="112" height="112"', 'width="56" height="56"');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#fafaf7"/>${mark}<text x="153" y="104" font-family="Arial,sans-serif" font-size="28" fill="#202c3b">BuildWithIkram</text><text x="85" y="265" font-family="Arial,sans-serif" font-weight="600" font-size="64" fill="#202c3b">AI &amp; automation.</text><text x="85" y="345" font-family="Arial,sans-serif" font-weight="600" font-size="64" fill="#202c3b">Results as a</text><text x="85" y="425" font-family="Arial,sans-serif" font-weight="600" font-size="64" fill="#2656bb">Service.</text><path d="M85 513h1030" stroke="#dfe3e5"/><text x="85" y="556" font-family="Arial,sans-serif" font-size="21" fill="#606b78">AI · Automation · DevOps · MLOps</text></svg>`;
await sharp(Buffer.from(svg)).png().toFile("public/images/social.png");

// Keep the home-screen icon derived from the same source as the favicon.
await sharp("src/app/icon.svg")
  .resize(180, 180)
  .png()
  .toFile("src/app/apple-icon.png");
