//! Partidas y copias por memoria compartida con la página. Un pedido común pasa de un proceso a otro en pedacitos: con una partida de 15 MB eso tardaba más que escribirla en el disco.
//! Si la versión de WebView2 no la tiene, puente.js usa los pedidos comunes.
use std::collections::HashMap;
use webview2_com::Microsoft::Web::WebView2::Win32::{ICoreWebView2Environment12, ICoreWebView2SharedBuffer, ICoreWebView2_17, COREWEBVIEW2_SHARED_BUFFER_ACCESS, COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_ONLY, COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_WRITE};
use windows_core::{Interface, Result, HSTRING};
use wry::{WebView, WebViewExtWindows};

pub struct Memoria { env: ICoreWebView2Environment12, web: ICoreWebView2_17, prestada: HashMap<u32, (ICoreWebView2SharedBuffer, usize)> }
fn dir(m: &ICoreWebView2SharedBuffer) -> Result<*mut u8> { let mut p = std::ptr::null_mut(); unsafe { m.Buffer(&mut p)?; } Ok(p) }

impl Memoria {
    pub fn nueva(w: &WebView) -> Option<Memoria> { Some(Memoria { env: w.environment().cast().ok()?, web: w.webview().cast().ok()?, prestada: HashMap::new() }) }
    fn pasa(&self, m: &ICoreWebView2SharedBuffer, modo: COREWEBVIEW2_SHARED_BUFFER_ACCESS, id: u32, largo: usize) -> Result<()> { unsafe { self.web.PostSharedBufferToScript(m, modo, &HSTRING::from(format!(r#"{{"n":{id},"largo":{largo}}}"#))) } }
    /// Le entrega a la página un contenido, solo para leer
    pub fn manda(&self, id: u32, x: &[u8]) -> Result<()> { unsafe { let m = self.env.CreateSharedBuffer(x.len().max(1) as u64)?; dir(&m)?.copy_from_nonoverlapping(x.as_ptr(), x.len()); self.pasa(&m, COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_ONLY, id, x.len())?; m.Close() } }
    /// Le presta lugar para que escriba
    pub fn presta(&mut self, id: u32, largo: usize) -> Result<()> { let n = largo.max(1); let m = unsafe { self.env.CreateSharedBuffer(n as u64)? }; self.pasa(&m, COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_WRITE, id, n)?; self.prestada.insert(id, (m, n)); Ok(()) }
    /// Lo que escribió en el lugar prestado, que queda devuelto
    pub fn recibe(&mut self, id: u32, largo: usize) -> Option<Vec<u8>> { let (m, n) = self.prestada.remove(&id)?; if largo > n { return None; } let x = unsafe { std::slice::from_raw_parts(dir(&m).ok()?, largo).to_vec() }; let _ = unsafe { m.Close() }; Some(x) }
}
