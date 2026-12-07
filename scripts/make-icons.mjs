// Draws the app icons from one SVG. Run again if the logo changes.
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const art = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 32 32">
<rect width="32" height="32" rx="${pad ? 0 : 7}" fill="#1F7A72"/>
<g transform="translate(16 16) scale(${pad ? 0.72 : 0.92}) translate(-16 -16)">
<path d="M6 15l10-8 10 8v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" fill="#fff"/>
<path d="M11 20h9l-3-3m3 3l-3 3" stroke="#C2462B" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;

writeFileSync("public/icons/icon.svg", art(false));
const png = (svg, size, name) => sharp(Buffer.from(svg)).resize(size, size).png().toFile(`public/icons/${name}`);
await png(art(false), 192, "icon-192.png");
await png(art(false), 512, "icon-512.png");
await png(art(true), 512, "maskable-512.png");
await png(art(true), 180, "apple-touch-icon.png");
