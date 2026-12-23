//! Discord Rich Presence por la conexión local de Discord. Si no está abierto reintenta en silencio cada 20 s; nunca molesta al juego.
use serde_json::{json, Value};
use std::{fs::{File, OpenOptions}, io::{self, Read, Write}, os::windows::io::AsRawHandle, sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender}, thread::JoinHandle, time::{Duration, Instant, SystemTime, UNIX_EPOCH}};

/// Aplicación "CLS Simulator" en https://discord.com/developers/applications
const APP: &str = "1584445838598475826";
const REINTENTO: Duration = Duration::from_secs(20);
/// Discord acepta unos 5 cambios cada 20 s
const PAUSA: Duration = Duration::from_secs(4);
extern "system" { fn PeekNamedPipe(h: *mut std::ffi::c_void, b: *mut u8, n: u32, leido: *mut u32, hay: *mut u32, resto: *mut u32) -> i32; }

pub struct Discord { tx: Option<Sender<Value>>, hilo: Option<JoinHandle<()>> }
struct Tubo { f: File, buf: Vec<u8>, listo: bool }
impl Tubo {
    /// CLS_DISCORD: otra conexión, para las pruebas
    fn abre() -> Option<Tubo> { let base = std::env::var("CLS_DISCORD").unwrap_or(r"\\?\pipe\discord-ipc-".into()); let f = (0..10).find_map(|i| OpenOptions::new().read(true).write(true).open(format!("{base}{i}")).ok())?; let mut t = Tubo { f, buf: vec![], listo: false }; t.manda(0, &json!({ "v": 1, "client_id": APP })).ok()?; Some(t) }
    fn manda(&mut self, op: u32, x: &Value) -> io::Result<()> { let c = x.to_string(); let mut b = [op.to_le_bytes(), (c.len() as u32).to_le_bytes()].concat(); b.extend(c.as_bytes()); self.f.write_all(&b) }
    /// Atiende lo que haya llegado, sin esperar
    fn atiende(&mut self) -> io::Result<()> {
        let mut hay = 0u32; if unsafe { PeekNamedPipe(self.f.as_raw_handle() as _, std::ptr::null_mut(), 0, std::ptr::null_mut(), &mut hay, std::ptr::null_mut()) } == 0 { return Err(io::Error::last_os_error()); }
        if hay > 0 { let n = self.buf.len(); self.buf.resize(n + hay as usize, 0); self.f.read_exact(&mut self.buf[n..])?; }
        while self.buf.len() >= 8 {
            let num = |i: usize| u32::from_le_bytes(self.buf[i..i + 4].try_into().unwrap()); let (op, n) = (num(0), num(4) as usize); if self.buf.len() < 8 + n { break; }
            let m: Value = serde_json::from_slice(&self.buf[8..8 + n]).unwrap_or(Value::Null); self.buf.drain(..8 + n); match op { 3 => self.manda(4, &m)?, 2 => return Err(io::ErrorKind::ConnectionAborted.into()), _ => if m["evt"] == "READY" { self.listo = true; } }
        } Ok(())
    }
}
/// Discord rechaza textos de menos de 2 letras o más de 128
fn texto(x: &Value) -> Option<String> { let s = x.as_str()?.trim(); let n = s.encode_utf16().count(); if n < 2 { None } else if n > 128 { let mut l = 0; Some(s.chars().take_while(|c| { l += c.len_utf16(); l <= 127 }).collect::<String>() + "…") } else { Some(s.into()) } }
fn actividad(a: &Value, inicio: u64) -> Value {
    let mut r = json!({ "type": 0, "timestamps": { "start": a["start"].as_f64().filter(|x| *x > 0.0).map_or(inicio, |x| x as u64) }, "assets": { "large_image": "logo", "large_text": "CLS Simulator" }, "instance": false });
    for k in ["details", "state"] { if let Some(t) = texto(&a[k]) { r[k] = t.into(); } } if let Some(i) = a["smallImage"].as_str().filter(|i| !i.is_empty()) { r["assets"]["small_image"] = i.into(); if let Some(t) = texto(&a["smallText"]) { r["assets"]["small_text"] = t.into(); } } r
}
fn hilo(rx: Receiver<Value>) {
    let inicio = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis() as u64; let pid = std::process::id(); let (mut tubo, mut quiere, mut puesta): (Option<Tubo>, Value, Value) = (None, Value::Null, Value::Null); let mut intento: Option<Instant> = None; let mut envio: Option<Instant> = None;
    loop {
        if tubo.is_none() && intento.is_none_or(|i| i.elapsed() >= REINTENTO) { tubo = Tubo::abre(); intento = Some(Instant::now()); puesta = Value::Null; }
        let mut falta = tubo.is_some() && quiere.is_object() && quiere != puesta;
        if let Some(t) = &mut tubo {
            let mut r = t.atiende(); if r.is_ok() && t.listo && falta && envio.is_none_or(|e| e.elapsed() >= PAUSA) { r = t.manda(1, &json!({ "cmd": "SET_ACTIVITY", "args": { "pid": pid, "activity": actividad(&quiere, inicio) }, "nonce": format!("{:?}", Instant::now()) })); envio = Some(Instant::now()); puesta = quiere.clone(); falta = false; }
            if r.is_err() { tubo = None; intento = Some(Instant::now()); }
        }
        // con algo por mandar mira seguido; si no, solo cada tanto por si Discord pregunta si seguimos acá
        match rx.recv_timeout(Duration::from_millis(if falta { 500 } else { 5000 })) { Ok(a) => quiere = a, Err(RecvTimeoutError::Timeout) => {}, Err(RecvTimeoutError::Disconnected) => break }
    }
    if let Some(mut t) = tubo { if t.listo { let _ = t.manda(1, &json!({ "cmd": "SET_ACTIVITY", "args": { "pid": pid }, "nonce": "bye" })); } }
}
impl Discord {
    pub fn nuevo(activo: bool) -> Discord { let (tx, rx) = channel(); Discord { tx: Some(tx), hilo: if !activo { None } else { std::thread::Builder::new().name("discord".into()).spawn(move || hilo(rx)).ok() } } }
    pub fn pone(&self, a: Value) { if let Some(t) = &self.tx { let _ = t.send(a); } }
    /// Al salir borra la actividad
    pub fn cierra(&mut self) { self.tx = None; if let Some(h) = self.hilo.take() { let _ = h.join(); } }
}

#[cfg(test)]
mod pruebas {
    use super::*;
    #[test] fn textos() { assert_eq!(texto(&json!(" a ")), None); assert_eq!(texto(&json!("Menú")).unwrap(), "Menú"); let l = texto(&json!("ñ".repeat(200))).unwrap(); assert_eq!(l.chars().count(), 128); assert!(l.ends_with('…')); }
    #[test] fn arma() { let a = actividad(&json!({ "details": "Jugando", "state": "", "smallImage": "copa", "smallText": "Copa", "start": 5.0 }), 9); assert_eq!(a["timestamps"]["start"], 5); assert_eq!(a["details"], "Jugando"); assert!(a.get("state").is_none()); assert_eq!(a["assets"]["small_image"], "copa"); assert_eq!(actividad(&json!({}), 9)["timestamps"]["start"], 9); }
}
