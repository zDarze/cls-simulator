//! Versiones nuevas: baja en segundo plano la que anuncia latest.yml, comprueba que llegó entera y la instala cuando el usuario toca el botón.
//! Es el mismo latest.yml y el mismo instalador que usaban las versiones con Electron.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use sha2::{Digest, Sha512};
use std::{fs, io::{Read, Write}, os::windows::process::CommandExt, path::{Path, PathBuf}, process::Command, sync::{Arc, Mutex}, time::Duration};

const DONDE: &str = "https://github.com/zDarze/cls-simulator/releases/latest/download/";
type Res<T> = Result<T, Box<dyn std::error::Error>>;
struct Est { v: Value, pide: bool, archivo: Option<PathBuf> }
#[derive(Clone)] pub struct Version { e: Arc<Mutex<Est>>, avisa: Arc<dyn Fn(Aviso) + Send + Sync>, dir: PathBuf }
pub enum Aviso { Cambio(Value), Instala }
#[derive(Debug, PartialEq)] struct Ficha { version: String, archivo: String, sha: String, notas: String }

/// shortcut: lee solo los campos de primer nivel que escribe electron-builder; si latest.yml cambia de forma hace falta un lector de YAML
fn ficha(t: &str) -> Option<Ficha> {
    let campo = |k: &str| t.lines().find_map(|l| l.strip_prefix(k)?.strip_prefix(':')).map(|x| x.trim().trim_matches(['\'', '"']).to_string()); let archivo = campo("path")?; if archivo.contains(['/', '\\', ':']) || !archivo.ends_with(".exe") { return None; }
    let notas = t.lines().skip_while(|l| !l.starts_with("releaseNotes:")).skip(1).take_while(|l| l.is_empty() || l.starts_with(' ')).map(str::trim).collect::<Vec<_>>().join("\n"); Some(Ficha { version: campo("version")?, archivo, sha: campo("sha512")?, notas })
}
fn mayor(a: &str, b: &str) -> bool { let n = |x: &str| x.split(['.', '-']).take(3).map(|p| p.parse::<u32>().unwrap_or(0)).collect::<Vec<_>>(); n(a) > n(b) }

impl Version {
    pub fn nueva(dir: PathBuf, avisa: impl Fn(Aviso) + Send + Sync + 'static) -> Version { Version { e: Arc::new(Mutex::new(Est { v: json!({ "state": "none" }), pide: false, archivo: None })), avisa: Arc::new(avisa), dir } }
    pub fn estado(&self) -> Value { self.e.lock().unwrap().v.clone() }
    pub fn archivo(&self) -> Option<PathBuf> { self.e.lock().unwrap().archivo.clone() }
    fn cambia(&self, x: Value) { let v = { let mut e = self.e.lock().unwrap(); for (k, y) in x.as_object().unwrap() { e.v[k] = y.clone(); } e.v.clone() }; (self.avisa)(Aviso::Cambio(v)); }
    pub fn busca(&self) { let s = self.clone(); std::thread::spawn(move || if let Err(e) = s.baja() { s.cambia(json!({ "state": "error", "error": e.to_string() })); }); }
    fn baja(&self) -> Res<()> {
        let red = ureq::Agent::config_builder().timeout_connect(Some(Duration::from_secs(20))).user_agent("CLS-Simulator").tls_config(ureq::tls::TlsConfig::builder().provider(ureq::tls::TlsProvider::NativeTls).root_certs(ureq::tls::RootCerts::PlatformVerifier).build()).build().new_agent();
        let donde = std::env::var("CLS_ACTUALIZA").unwrap_or(DONDE.into()); let f = ficha(&red.get(format!("{donde}latest.yml")).call()?.body_mut().read_to_string()?).ok_or("latest.yml no se entiende")?; if !mayor(&f.version, env!("CARGO_PKG_VERSION")) { return Ok(()); }
        self.cambia(json!({ "state": "downloading", "version": f.version, "notes": f.notas, "percent": 0 })); fs::create_dir_all(&self.dir)?; let fin = self.dir.join(&f.archivo);
        if !sha(&fin).is_ok_and(|x| x == f.sha) {
            for v in fs::read_dir(&self.dir)?.flatten() { if v.path().extension().is_some_and(|x| x == "exe" || x == "parte") { let _ = fs::remove_file(v.path()); } } // instaladores de versiones anteriores
            let mut r = red.get(format!("{donde}{}", f.archivo)).call()?; let total = r.body().content_length().unwrap_or(0); let parte = self.dir.join("bajando.parte"); let mut a = fs::File::create(&parte)?; let mut l = r.body_mut().as_reader(); let mut b = vec![0; 1 << 16]; let (mut n, mut pc) = (0u64, 0);
            loop { let k = l.read(&mut b)?; if k == 0 { break; } a.write_all(&b[..k])?; n += k as u64; let p = if total > 0 { n * 100 / total } else { 0 }; if p != pc { pc = p; self.cambia(json!({ "percent": p })); } } a.sync_all()?; drop(a);
            if sha(&parte)? != f.sha { let _ = fs::remove_file(&parte); return Err("la descarga llegó dañada".into()); } fs::rename(parte, &fin)?;
        }
        let ya = { let mut e = self.e.lock().unwrap(); e.archivo = Some(fin); e.pide }; self.cambia(json!({ "state": "ready", "percent": 100 })); if ya { (self.avisa)(Aviso::Instala); } Ok(())
    }
    /// El usuario tocó el botón: instala si ya está; si había fallado, vuelve a intentar
    pub fn instala(&self) { let s = { let mut e = self.e.lock().unwrap(); e.pide = true; e.v["state"].as_str().unwrap_or("").to_string() }; match s.as_str() { "ready" => (self.avisa)(Aviso::Instala), "error" => { self.cambia(json!({ "state": "downloading", "percent": 0 })); self.busca(); } _ => {} } }
}
fn sha(f: &Path) -> std::io::Result<String> { let mut a = fs::File::open(f)?; let mut h = Sha512::new(); let mut b = vec![0; 1 << 16]; loop { let n = a.read(&mut b)?; if n == 0 { return Ok(STANDARD.encode(h.finalize())); } h.update(&b[..n]); } }
/// En silencio, y al terminar vuelve a abrir el juego. 0x208: queda aparte de este proceso, que ya se está cerrando
pub fn lanza(f: &Path) -> std::io::Result<()> { Command::new(f).args(["--updated", "/S", "--force-run"]).creation_flags(0x208).spawn().map(|_| ()) }

#[cfg(test)]
mod pruebas {
    use super::*;
    const YML: &str = "version: 1.0.9\nfiles:\n  - url: CLS-Simulator-Setup-1.0.9.exe\n    sha512: otro==\n    size: 5\npath: CLS-Simulator-Setup-1.0.9.exe\nsha512: abc+/==\nreleaseNotes: |\n  - Uno: dos\n  - Tres\nreleaseDate: '2026-12-22T00:00:00.000Z'\n";
    #[test] fn lee_ficha() { let f = ficha(YML).unwrap(); assert_eq!((f.version.as_str(), f.archivo.as_str(), f.sha.as_str(), f.notas.as_str()), ("1.0.9", "CLS-Simulator-Setup-1.0.9.exe", "abc+/==", "- Uno: dos\n- Tres")); assert_eq!(ficha("<html>"), None); assert_eq!(ficha(&YML.replace("path: ", "path: ../")), None); }
    #[test] fn compara() { assert!(mayor("1.0.10", "1.0.9") && mayor("2.0.0", "1.9.9")); assert!(!mayor("1.0.8", "1.0.8") && !mayor("1.0.7", "1.0.8")); }
}
