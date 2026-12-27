// Compila la aplicación de Windows (rust/app) y la deja lista en dist/app, con su ícono y sus datos de versión. De ahí sale el instalador.
// CLS_PRUEBA=1 arma la versión de prueba: otro nombre, otra carpeta de datos y sin actualizaciones. En Linux compila cruzado (rustup target add x86_64-pc-windows-gnu y gcc-mingw-w64-x86-64)
// Uso: node scripts/build-app.js   (antes hace falta assets/motor.js: node scripts/build-motor.js)
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), rust = path.join(root, 'rust'), out = path.join(root, 'dist', 'app'), { version, productName: propio } = require('../package.json'), productName = propio + (process.env.CLS_PRUEBA ? ' Prueba' : ''), cruza = process.platform !== 'win32' ? 'x86_64-pc-windows-gnu' : null, target = path.join(rust, 'target', cruza || '', 'release');
const local = path.join(os.homedir(), '.cargo', 'bin'), cargo = path.join(local, 'cargo.exe'), env = { ...process.env }, k = Object.keys(env).find(x => x.toUpperCase() === 'PATH') || 'PATH'; env[k] = local + path.delimiter + env[k];

(async () => {
  require('./arma.js')();
  // el Rust con herramientas GNU no trae un dlltool que funcione solo, pero llvm-ar cumple esa función si se llama así (rustup component add llvm-tools)
  const enlace = []; const sys = execFileSync(fs.existsSync(cargo) ? path.join(local, 'rustc.exe') : 'rustc', ['--print', 'target-libdir'], { env, encoding: 'utf8' }).trim();
  if (cruza) enlace.push('--', '-C', 'linker=rust-lld', '-C', 'linker-flavor=ld.lld', '-C', 'link-self-contained=yes', '-L', '/usr/x86_64-w64-mingw32/lib', '-L', path.dirname(execFileSync('x86_64-w64-mingw32-gcc', ['-print-libgcc-file-name'], { encoding: 'utf8' }).trim())); else if (/-gnu[\\/]/.test(sys)) {
    const bin = path.join(sys, '..', 'bin'), h = path.join(rust, 'target', 'herramientas'); if (!fs.existsSync(path.join(bin, 'llvm-ar.exe'))) throw new Error('Falta un componente de Rust: rustup component add llvm-tools');
    fs.mkdirSync(h, { recursive: true }); fs.copyFileSync(path.join(bin, 'llvm-ar.exe'), path.join(h, 'dlltool.exe')); for (const d of fs.readdirSync(bin).filter(x => x.endsWith('.dll'))) fs.copyFileSync(path.join(bin, d), path.join(h, d)); env[k] = h + path.delimiter + env[k];
    enlace.push('--', '-C', 'linker=rust-lld', '-C', 'linker-flavor=ld.lld', '-C', 'link-self-contained=yes'); // el enlazador GNU arma mal esas bibliotecas y el programa no arranca
  }
  execFileSync(fs.existsSync(cargo) ? cargo : 'cargo', ['rustc', '--release', '-p', 'cls-simulator', '--bin', 'cls-simulator', ...(cruza ? ['--target', cruza] : []), ...enlace], { cwd: rust, env, stdio: 'inherit' });
  const PE = await import('pe-library'), RE = await import('resedit'), exe = PE.NtExecutable.from(fs.readFileSync(path.join(target, 'cls-simulator.exe'))), res = PE.NtExecutableResource.from(exe, true), L = 11274; // español de Argentina
  RE.Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, L, RE.Data.IconFile.from(fs.readFileSync(path.join(root, 'build', 'icon.ico'))).icons.map(i => i.data));
  const vi = RE.Resource.VersionInfo.createEmpty(), n = version.split('.').map(Number); vi.setFileVersion(n[0], n[1], n[2], 0, L); vi.setProductVersion(n[0], n[1], n[2], 0, L);
  vi.setStringValues({ lang: L, codepage: 1200 }, { ProductName: productName, FileDescription: productName, OriginalFilename: productName + '.exe', LegalCopyright: '' }); vi.outputToResourceEntries(res.entries); res.outputResource(exe);
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, productName + '.exe'), Buffer.from(exe.generate()));
  // con el compilador GNU el cargador de WebView2 va en un archivo aparte; con el de Microsoft queda dentro del ejecutable
  const dir = path.join(target, 'build'), dll = fs.readdirSync(dir, { recursive: true }).map(String).filter(f => f.startsWith('webview2-com-sys') && f.endsWith(path.join('x64', 'WebView2Loader.dll'))).map(f => path.join(dir, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
  if (dll) fs.copyFileSync(dll, path.join(out, 'WebView2Loader.dll'));
  for (const f of fs.readdirSync(out)) console.log(`dist/app/${f}: ${(fs.statSync(path.join(out, f)).size / 1048576).toFixed(1)} MB`);
})().catch(e => { console.error(e); process.exit(1); });
