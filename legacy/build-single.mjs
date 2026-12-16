// 把 index.html + style.css + game.js 合并成一个自包含的单文件 HTML。
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, 'index.html'), 'utf8');
const css = readFileSync(join(here, 'style.css'), 'utf8');
const js = readFileSync(join(here, 'game.js'), 'utf8');

const out = html
  .replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '\n</style>')
  .replace('<script src="game.js"></script>', '<script>\n' + js + '\n</script>');

writeFileSync(join(here, '深潜.html'), out);
console.log('wrote 深潜.html', out.length, 'bytes');
