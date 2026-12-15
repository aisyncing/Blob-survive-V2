// Builds all three copies of a version from base/blob_shooter_v24.html. Usage: node build.mjs <version> [folder, default ~/Downloads]
// v24 -> patch_progress (waves, hud, camera) -> patch_lake -> patch_day -> blob_shooter_vN.html (F3 overlay), _release (clean), daynight_lab (test panel)
import { execFileSync as x } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { fileURLToPath } from 'url';
const dir = path.dirname(fileURLToPath(import.meta.url)), v = process.argv[2], out = process.argv[3] || path.join(os.homedir(), 'Downloads'); if (!/^\d+$/.test(v || '')) throw new Error('usage: node build.mjs <version>');
const run = (f, a, env = {}) => x(process.execPath, [path.join(dir, f), ...a], { stdio: 'inherit', env: { ...process.env, ...env } }), tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'blob-')), 'p.html'), f = (n) => path.join(out, n);
for (const [name, rel] of [[`blob_shooter_v${v}.html`, '0'], [`blob_shooter_v${v}_release.html`, '1']]) { run('patch_progress.mjs', [path.join(dir, 'base', 'blob_shooter_v24.html'), tmp], { PG_RELEASE: rel }); run('patch_lake.mjs', [tmp, tmp + '2']); run('patch_day.mjs', [tmp + '2', f(name)]); run('syntax_check.mjs', [f(name)]); }
run('patch_lab.mjs', [f(`blob_shooter_v${v}.html`), f(`blob_shooter_daynight_lab_v${v}.html`)]); fs.rmSync(path.dirname(tmp), { recursive: true });
