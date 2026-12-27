//! Partidas, copias de seguridad y audios en el disco. Usa las mismas carpetas, nombres y formato que las versiones hechas con Electron.
//!   saves/partidas/<id> y comun           la ficha de cada partida (qué partes la forman) y lo que es de todas
//!   saves/partes/<contenido>              las partes, comprimidas. Las arma y las lee el juego (src/js/guardado.js)
//!   saves/db.json                         la partida de las versiones anteriores a la 1.0.14
//!   saves/backups/<fecha y hora>-<tipo>.json   copias: se conservan las últimas de cada tipo (4, o las que se elijan en Configuración)
//!   saves/audio/<id> y <id>.type          cada audio y su tipo
use std::{fs, io::{self, Error, ErrorKind, Write}, path::PathBuf};

/// Copias que se conservan de cada tipo si no se pide otra cantidad
const COPIAS: usize = 4;
pub struct Datos { dir: PathBuf }
fn malo(que: &str) -> Error { Error::new(ErrorKind::InvalidInput, que) }
/// Si el archivo todavía no existe no es un error: no hay nada guardado
fn quiza<T>(r: io::Result<T>) -> io::Result<Option<T>> { match r { Ok(x) => Ok(Some(x)), Err(e) if e.kind() == ErrorKind::NotFound => Ok(None), Err(e) => Err(e) } }
/// `20261222180049-dia`, o con el id de la partida: `20261222180049-dia-k3x9`
fn es_copia(n: &str) -> bool { let b = n.as_bytes(); b.len() >= 17 && b.len() <= 45 && b[..14].iter().all(u8::is_ascii_digit) && b[14] == b'-' && b[15..17].iter().all(u8::is_ascii_lowercase) && b[17..].iter().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || *c == b'-') }
fn es_id(id: &str) -> bool { !id.is_empty() && id.len() <= 64 && id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-') }

impl Datos {
    pub fn abre(dir: PathBuf) -> io::Result<Datos> { fs::create_dir_all(dir.join("audio"))?; Ok(Datos { dir }) }
    /// Escribe en un archivo aparte y recién entonces reemplaza: un corte a mitad de camino nunca rompe lo que había
    fn escribe(&self, f: PathBuf, x: &[u8]) -> io::Result<()> { let mut t = f.clone().into_os_string(); t.push(".tmp"); let mut a = fs::File::create(&t)?; a.write_all(x)?; a.sync_all()?; drop(a); fs::rename(t, f) }

    pub fn partida(&self) -> io::Result<Option<Vec<u8>>> { quiza(fs::read(self.dir.join("db.json"))) }
    /// Rechaza un texto cortado o vacío: la partida que está en el disco no se pisa con algo que no se podría abrir
    pub fn guarda(&self, x: &[u8]) -> io::Result<()> { if x.first() != Some(&b'{') || x.last() != Some(&b'}') { return Err(malo("la partida llegó incompleta")); } self.escribe(self.dir.join("db.json"), x) }

    fn copia_en(&self, n: &str) -> io::Result<PathBuf> { if es_copia(n) { Ok(self.dir.join("backups").join(format!("{n}.json"))) } else { Err(malo("nombre de copia")) } }
    /// Nombres de las copias, de la más nueva a la más vieja
    pub fn copias(&self) -> Vec<String> { let mut l: Vec<String> = fs::read_dir(self.dir.join("backups")).into_iter().flatten().flatten().filter_map(|f| f.file_name().to_str()?.strip_suffix(".json").filter(|n| es_copia(n)).map(String::from)).collect(); l.sort(); l.reverse(); l }
    pub fn lee_copia(&self, n: &str) -> io::Result<Vec<u8>> { fs::read(self.copia_en(n)?) }
    /// `n` puede traer al final cuántas conservar de ese tipo: `20261222180049-dia.7`
    pub fn copia(&self, n: &str, x: &[u8]) -> io::Result<()> { let (n, quedan) = match n.split_once('.') { Some((n, q)) => (n, q.parse::<usize>().ok().filter(|q| (1..=20).contains(q)).ok_or_else(|| malo("cantidad de copias"))?), None => (n, COPIAS) }; let f = self.copia_en(n)?; fs::create_dir_all(self.dir.join("backups"))?; self.escribe(f, x)?; for v in self.copias().iter().filter(|v| v[15..] == n[15..]).skip(quedan) { let _ = fs::remove_file(self.copia_en(v)?); } Ok(()) }

    /// `partidas/<id>`, `partes/<contenido>` y, solo para borrar, `backups/<copia>`
    fn suelto(&self, ruta: &str) -> io::Result<PathBuf> { match ruta.split_once('/') { Some((d @ ("partidas" | "partes" | "paquetes"), n)) if es_id(n) => Ok(self.dir.join(d).join(n)), _ => Err(malo("nombre de archivo")) } }
    pub fn lista(&self, d: &str) -> io::Result<Vec<String>> { if d != "partidas" && d != "partes" { return Err(malo("carpeta")); } let d = self.dir.join(d); fs::create_dir_all(&d)?; Ok(fs::read_dir(d)?.collect::<io::Result<Vec<_>>>()?.into_iter().filter_map(|f| f.file_name().into_string().ok()).filter(|n| es_id(n)).collect()) }
    pub fn lee(&self, ruta: &str) -> io::Result<Option<Vec<u8>>> { quiza(fs::read(self.suelto(ruta)?)) }
    pub fn pon(&self, ruta: &str, x: &[u8]) -> io::Result<()> { let f = self.suelto(ruta)?; fs::create_dir_all(f.parent().unwrap())?; self.escribe(f, x) }
    pub fn borra(&self, ruta: &str) -> io::Result<()> { let f = match ruta.strip_prefix("backups/") { Some(n) => self.copia_en(n)?, None => self.suelto(ruta)? }; quiza(fs::remove_file(f))?; Ok(()) }

    fn audio_en(&self, id: &str) -> io::Result<(PathBuf, PathBuf)> { if !es_id(id) { return Err(malo("nombre de audio")); } let d = self.dir.join("audio"); Ok((d.join(id), d.join(format!("{id}.type")))) }
    /// El audio y su tipo (`audio/mpeg`)
    pub fn audio(&self, id: &str) -> io::Result<Option<(Vec<u8>, String)>> { let (f, t) = self.audio_en(id)?; let Some(x) = quiza(fs::read(f))? else { return Ok(None) }; Ok(quiza(fs::read_to_string(t))?.map(|t| (x, t))) }
    pub fn pon_audio(&self, id: &str, x: &[u8], tipo: &str) -> io::Result<()> { let (f, t) = self.audio_en(id)?; self.escribe(f, x)?; fs::write(t, tipo) }
    pub fn borra_audio(&self, id: &str) -> io::Result<()> { let (f, t) = self.audio_en(id)?; quiza(fs::remove_file(f))?; quiza(fs::remove_file(t))?; Ok(()) }
}

#[cfg(test)]
mod pruebas {
    use super::*;
    fn nuevo(n: &str) -> (Datos, PathBuf) { let d = std::env::temp_dir().join(format!("cls-datos-{}-{n}", std::process::id())); let _ = fs::remove_dir_all(&d); (Datos::abre(d.clone()).unwrap(), d) }
    #[test] fn partida() {
        let (d, p) = nuevo("partida"); assert!(d.partida().unwrap().is_none()); d.guarda("{\"n\":\"Ñandú ⚽\"}".as_bytes()).unwrap(); assert_eq!(d.partida().unwrap().unwrap(), "{\"n\":\"Ñandú ⚽\"}".as_bytes());
        for x in ["", "{\"clubs\":[", "null"] { assert!(d.guarda(x.as_bytes()).is_err()); } assert!(d.partida().unwrap().unwrap().len() > 5); assert!(!p.join("db.json.tmp").exists());
        fs::remove_file(p.join("db.json")).unwrap(); fs::create_dir(p.join("db.json")).unwrap(); assert!(d.partida().is_err(), "un archivo ilegible no es lo mismo que no tener partida"); fs::remove_dir_all(p).unwrap();
    }
    #[test] fn copias() {
        let (d, p) = nuevo("copias"); assert!(d.copias().is_empty()); for i in 0..7 { d.copia(&format!("2026122218004{i}-dia"), format!("{{\"i\":{i}}}").as_bytes()).unwrap(); } d.copia("20261222180040-version", b"{}").unwrap(); fs::write(p.join("backups").join("otra.json"), "x").unwrap();
        assert_eq!(d.copias(), ["20261222180046-dia", "20261222180045-dia", "20261222180044-dia", "20261222180043-dia", "20261222180040-version"]); assert_eq!(d.lee_copia("20261222180046-dia").unwrap(), b"{\"i\":6}");
        d.copia("20261222180047-dia.2", b"{}").unwrap(); assert_eq!(d.copias(), ["20261222180047-dia", "20261222180046-dia", "20261222180040-version"]); for q in ["0", "21", "x", ""] { assert!(d.copia(&format!("20261222180048-dia.{q}"), b"{}").is_err()); }
        for n in ["../db", "2026-dia", "20261222180046-DIA", "20261222180046-", "20261222180046-dia/../x"] { assert!(d.lee_copia(n).is_err() && d.copia(n, b"{}").is_err()); } fs::remove_dir_all(p).unwrap();
    }
    #[test] fn partes() {
        let (d, p) = nuevo("partes"); for c in ["partidas", "partes"] { assert!(d.lista(c).unwrap().is_empty()); } d.pon("partes/a_1", &[0, 255]).unwrap(); d.pon("partidas/k3x9", b"{}").unwrap(); d.pon("paquetes/AR", b"{}").unwrap(); assert_eq!(d.lee("paquetes/AR").unwrap().unwrap(), b"{}"); fs::write(p.join("partes").join("b.tmp"), "x").unwrap();
        assert_eq!((d.lista("partes").unwrap(), d.lista("partidas").unwrap()), (vec!["a_1".to_string()], vec!["k3x9".to_string()])); assert_eq!(d.lee("partes/a_1").unwrap().unwrap(), [0, 255]); assert!(d.lee("partes/no").unwrap().is_none());
        d.borra("partes/a_1").unwrap(); d.borra("partes/a_1").unwrap(); assert!(d.lista("partes").unwrap().is_empty()); d.copia("20261222180046-dia-k3x9", b"{}").unwrap(); d.copia("20261222180047-dia.1", b"{}").unwrap(); assert_eq!(d.copias().len(), 2, "cada partida conserva las suyas"); d.borra("backups/20261222180046-dia-k3x9").unwrap(); assert_eq!(d.copias(), ["20261222180047-dia"]);
        for r in ["db.json", "partes/../db", "partes/", "audio/x", "backups/../db", ""] { assert!(d.borra(r).is_err() && d.pon(r, b"x").is_err() && d.lee(r).is_err(), "{r}"); } assert!(d.lista("audio").is_err()); fs::remove_dir_all(p).unwrap();
    }
    #[test] fn audios() {
        let (d, p) = nuevo("audios"); assert!(d.audio("a_1-B").unwrap().is_none()); d.pon_audio("a_1-B", &[0, 255, 7], "audio/mpeg").unwrap(); assert_eq!(d.audio("a_1-B").unwrap().unwrap(), (vec![0, 255, 7], "audio/mpeg".into()));
        d.borra_audio("a_1-B").unwrap(); d.borra_audio("a_1-B").unwrap(); assert!(d.audio("a_1-B").unwrap().is_none()); assert!(d.audio("../db").is_err() && d.audio("").is_err()); fs::remove_dir_all(p).unwrap();
    }
}
