// Compila el motor (rust/motor) a WebAssembly y arma assets/motor.js, el archivo que carga index.html.
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), rust = path.join(root, 'rust'), local = path.join(os.homedir(), '.cargo', 'bin');
const env = { ...process.env }; const k = Object.keys(env).find(x => x.toUpperCase() === 'PATH') || 'PATH'; env[k] = local + path.delimiter + env[k];
execFileSync(process.platform === 'win32' && fs.existsSync(path.join(local, 'cargo.exe')) ? path.join(local, 'cargo.exe') : 'cargo', ['build', '--release', '-p', 'motor', '--features', 'pagina', '--target', 'wasm32-unknown-unknown'], { cwd: rust, env, stdio: 'inherit' });
const wasm = fs.readFileSync(path.join(rust, 'target', 'wasm32-unknown-unknown', 'release', 'motor.wasm'));
const js = fs.readFileSync(path.join(rust, 'motor', 'pagina.js'), 'utf8').replace('@WASM@', () => wasm.toString('base64'));
fs.writeFileSync(path.join(root, 'assets', 'motor.js'), js); console.log(`assets/motor.js: ${(js.length / 1024).toFixed(0)} KB`);
