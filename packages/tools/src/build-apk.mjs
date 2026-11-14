#!/usr/bin/env node
// `pnpm mobile:apk`: build web con overlay y commit → cap sync → gradlew assembleDebug → dist-apk/.
// El APK va firmado con la clave de debug: se instala a mano (orígenes desconocidos), sin USB.
// JAVA_HOME y ANDROID_HOME se respetan si están definidos; si no, las rutas de Homebrew.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

const root = path.resolve(import.meta.dirname, '../../..');
const androidDir = path.join(root, 'apps/mobile/android');
const apkOut = path.join(androidDir, 'app/build/outputs/apk/debug/app-debug.apk');
const env = {
  ...process.env,
  JAVA_HOME: process.env.JAVA_HOME ?? '/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home',
  ANDROID_HOME: process.env.ANDROID_HOME ?? '/opt/homebrew/share/android-commandlinetools',
};

const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const commit = git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain') === '' ? '' : '-dirty');

function step(label, cmd, args, cwd = root, extraEnv = {}) {
  process.stdout.write(`mobile:apk · ${label}… `);
  const t0 = performance.now();
  const r = spawnSync(cmd, args, { cwd, env: { ...env, ...extraEnv }, encoding: 'utf8' });
  if (r.status !== 0) {
    console.log('falló');
    const out = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.trim().split('\n');
    console.error(out.slice(-40).join('\n'));
    process.exit(1);
  }
  console.log(`${((performance.now() - t0) / 1000).toFixed(1)} s`);
}

if (!existsSync(androidDir)) {
  console.error('mobile:apk: falta apps/mobile/android (pnpm --filter @barbecho/mobile exec cap add android)');
  process.exit(1);
}

step('build web', 'pnpm', ['-s', 'build'], root, { VITE_DEVTOOLS: '1', VITE_COMMIT: commit });
step('cap sync', 'pnpm', ['--filter', '@barbecho/mobile', 'exec', 'cap', 'sync', 'android']);
step('gradle assembleDebug', './gradlew', ['assembleDebug', '-q', '--console=plain'], androidDir);

const dest = path.join(root, 'dist-apk', `barbecho-${commit}.apk`);
mkdirSync(path.dirname(dest), { recursive: true });
copyFileSync(apkOut, dest);
console.log(`mobile:apk · ${path.relative(root, dest)} (${(statSync(dest).size / 1e6).toFixed(1)} MB)`);
