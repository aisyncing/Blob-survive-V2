// Usage: node syntax_check.mjs <html>  -> extracts the inline module script and runs node --check on it
import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process';
const h = fs.readFileSync(process.argv[2], 'utf8');
const a = h.indexOf('<script type="module">') + '<script type="module">'.length, b = h.lastIndexOf('</script>');
const f = path.join(os.tmpdir(), 'wave_syntax.mjs'); fs.writeFileSync(f, h.slice(a, b));
try { execFileSync(process.execPath, ['--check', f], { stdio: 'inherit' }); console.log('SYNTAX_OK'); } catch { console.log('SYNTAX_FAIL'); process.exit(1); }
