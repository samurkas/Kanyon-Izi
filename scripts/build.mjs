// Zero-dependency single-file HTML builder & lightweight minifier for Kanyon İzi.
import fs from 'node:fs';
import path from 'node:path';

const ASSETS = path.resolve('app/src/main/assets');
const VERSION = '2.0.0';
const OUT_DIR = path.resolve('releases', VERSION);
const OUT_HTML = path.join(OUT_DIR, `Kanyon-Izi-${VERSION}.html`);

function minifyCss(css) {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>+~])\s*/g, '$1')
    .replace(/([: ,(])0\.([0-9])/g, '$1.$2')
    .replace(/;}/g, '}')
    .trim();
}

// Safe comment, blank-line & horizontal-space minifier preserving strings, templates & regexes.
function minifyJs(code) {
  let out = '';
  let i = 0;
  const n = code.length;
  const noSpaceAround = new Set(['{', '}', '(', ')', '[', ']', ';', ',', '=', ':', '?', '&', '|', '<', '>', '*', '%', '!']);
  while (i < n) {
    const ch = code[i], next = code[i + 1];
    // Preserve strings & template literals verbatim
    if (ch === "'" || ch === '"' || ch === '`') {
      const q = ch;
      out += ch; i++;
      while (i < n) {
        const c = code[i];
        out += c; i++;
        if (c === '\\' && i < n) { out += code[i++]; continue; }
        if (c === q) break;
      }
      continue;
    }
    // Strip single-line comments
    if (ch === '/' && next === '/') {
      while (i < n && code[i] !== '\n') i++;
      continue;
    }
    // Strip block comments
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    // Preserve regex literals
    if (ch === '/') {
      let j = out.length - 1;
      while (j >= 0 && (out[j] === ' ' || out[j] === '\t')) j--;
      const prev = j >= 0 ? out[j] : '\n';
      if ('(=[,!&|?:;{}\n'.includes(prev) || out.slice(Math.max(0, j - 5), j + 1).endsWith('return')) {
        out += ch; i++;
        let inClass = false;
        while (i < n) {
          const c = code[i];
          out += c; i++;
          if (c === '\\' && i < n) { out += code[i++]; continue; }
          if (c === '[') inClass = true;
          else if (c === ']') inClass = false;
          else if (c === '/' && !inClass) break;
          if (c === '\n') break;
        }
        continue;
      }
    }
    // Collapse horizontal spaces outside strings/regexes
    if (ch === ' ' || ch === '\t') {
      while (i < n && (code[i] === ' ' || code[i] === '\t')) i++;
      const prev = out[out.length - 1] || '\n';
      const nx = code[i] || '\n';
      const safePlusMinus = ((prev === '+' && nx !== '+') || (nx === '+' && prev !== '+') || (prev === '-' && nx !== '-') || (nx === '-' && prev !== '-')) && !((prev === '+' || prev === '-') && (nx === '+' || nx === '-'));
      if (prev !== '\n' && nx !== '\n' && !noSpaceAround.has(prev) && !noSpaceAround.has(nx) && !safePlusMinus) {
        out += ' ';
      }
      continue;
    }
    // Drop redundant semicolon immediately before '}' outside strings/regexes
    if (ch === ';') {
      let k = i + 1;
      while (k < n && (code[k] === ' ' || code[k] === '\t' || code[k] === '\r' || code[k] === '\n')) k++;
      if (code[k] === '}') { i++; continue; }
    }
    out += ch; i++;
  }
  const lines = out
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);
  // Join consecutive lines when no ASI is possible
  let joined = '';
  for (let k = 0; k < lines.length; k++) {
    const line = lines[k];
    if (!joined) { joined = line; continue; }
    const prev = joined[joined.length - 1];
    if (
      prev === ';' || prev === '{' || prev === ',' || prev === '(' || prev === '[' || prev === '?' || prev === ':' || prev === '=' ||
      line === '}' || line.startsWith('}else') || line.startsWith('}catch') ||
      line.startsWith('.') || line.startsWith(')') || line.startsWith(']') || line.startsWith('?') || line.startsWith(':') ||
      (prev === '}' && /^(if|else|for|while|function|return|try|switch|break|continue|const|let|window|document)\b/.test(line))
    ) {
      joined += line;
    } else {
      joined += '\n' + line;
    }
  }
  return joined;
}

const htmlSrc = fs.readFileSync(path.join(ASSETS, 'index.html'), 'utf8')
  .replace(/>\s+</g, '><')
  .replace(/\s{2,}/g, ' ')
  .trim();
const cssSrc = minifyCss(fs.readFileSync(path.join(ASSETS, 'style.css'), 'utf8'));
const svgIcon = fs.readFileSync(path.join(ASSETS, 'icon.svg'), 'utf8').replace(/>\s+</g, '><').replace(/\s+/g, ' ').trim();
const manifestObj = JSON.parse(fs.readFileSync(path.join(ASSETS, 'manifest.json'), 'utf8'));
delete manifestObj.description;
delete manifestObj.icons;
const svgDataUri = 'data:image/svg+xml;base64,' + Buffer.from(svgIcon, 'utf8').toString('base64');
const manifestDataUri = 'data:application/manifest+json;base64,' + Buffer.from(JSON.stringify(manifestObj), 'utf8').toString('base64');

const carSprites = {};
for (const id of ['rally', 'buggy', 'snowcat', 'lunar']) {
  const b64 = fs.readFileSync(path.join(ASSETS, 'cars', `${id}.png`)).toString('base64');
  carSprites[id] = 'data:image/png;base64,' + b64;
}
const spritePrelude = 'window.CAR_SPRITES=' + JSON.stringify(carSprites) + ';';

const scripts = spritePrelude + ['track.js', 'replay.js', 'audio.js', 'scene.js', 'game.js']
  .map(name => {
    const min = minifyJs(fs.readFileSync(path.join(ASSETS, name), 'utf8'));
    new Function(min); // Syntax-verify each minified script
    return min;
  })
  .join('');

const bundled = htmlSrc
  .replace('<link rel="manifest" href="manifest.json">', `<link rel="manifest" href="${manifestDataUri}"><link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(svgIcon, 'utf8').toString('base64')}">`)
  .replace('<link rel="stylesheet" href="style.css">', `<style>${cssSrc}</style>`)
  .replace(/<script src="track\.js"><\/script>\s*<script src="replay\.js"><\/script>\s*<script src="audio\.js"><\/script>\s*<script src="scene\.js"><\/script>\s*<script src="game\.js"><\/script>/, `<script>${scripts}</script>`);

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(OUT_HTML, bundled, 'utf8');
const kb = (Buffer.byteLength(bundled, 'utf8') / 1024).toFixed(2);
console.log(`Built ${path.relative(process.cwd(), OUT_HTML)} (${kb} KB)`);
