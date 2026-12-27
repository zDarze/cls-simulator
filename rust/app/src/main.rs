//! CLS Simulator para Windows. Abre la ventana, le entrega el juego al navegador del sistema (WebView2) y atiende lo que pide: archivos, Discord y actualizaciones.
#![windows_subsystem = "windows"]
mod discord; mod guardar; mod memoria; mod recursos; mod version;
use datos::Datos;
use serde_json::Value;
use std::{borrow::Cow, path::PathBuf, sync::{Arc, Mutex}, time::{Duration, Instant}};
use tao::{dpi::LogicalSize, event::{Event, WindowEvent}, event_loop::{ControlFlow, EventLoopBuilder}, platform::windows::{IconExtWindows, WindowExtWindows}, window::{Fullscreen, Icon, WindowBuilder}};
use version::{Aviso, Version};
use wry::{http::{Request, Response}, WebContext, WebViewBuilder, WebViewBuilderExtWindows};

enum Suceso { Lista, Guardado, Version(Aviso), Pide(String), Leido(u32, std::io::Result<Option<Vec<u8>>>), Hecho(u32, std::io::Result<()>) }
struct Casa { datos: Datos, discord: Mutex<discord::Discord>, version: Version }
type Resp = Response<Cow<'static, [u8]>>;
/// Al cerrar, cuánto se espera a que termine de guardar
const CIERRE: Duration = Duration::from_secs(20);

fn responde(estado: u16, tipo: &str, x: impl Into<Cow<'static, [u8]>>) -> Resp { Response::builder().status(estado).header("content-type", tipo).header("cache-control", "no-store").body(x.into()).unwrap() }
fn descifra(s: &str) -> String { let b = s.as_bytes(); let (mut o, mut i) = (vec![], 0); while i < b.len() { if b[i] == b'%' { if let Some(x) = s.get(i + 1..i + 3).and_then(|h| u8::from_str_radix(h, 16).ok()) { o.push(x); i += 3; continue; } } o.push(b[i]); i += 1; } String::from_utf8_lossy(&o).into_owned() }

/// Pedidos del juego (puente.js) que empiezan con /_/
fn pedido(c: &Casa, r: &Request<Vec<u8>>) -> std::io::Result<Resp> {
    const J: &str = "application/json"; let (ruta, x, escribe) = (&r.uri().path()[3..], r.body(), r.method() == "POST"); let (que, id) = ruta.split_once('/').map_or((ruta, String::new()), |(a, b)| (a, descifra(b))); let hecho = |_| responde(204, J, vec![]); let json = |v: Value| responde(200, J, v.to_string().into_bytes()); let d = &c.datos;
    Ok(match (que, escribe) {
        ("partida", false) => d.partida()?.map_or_else(|| hecho(()), |x| responde(200, J, x)), ("partida", true) => hecho(d.guarda(x)?),
        ("copias", false) => json(d.copias().into()), ("copia", false) => responde(200, J, d.lee_copia(&id)?), ("copia", true) => hecho(d.copia(&id, x)?),
        ("lista", false) => json(d.lista(&id)?.into()), ("archivo", false) => d.lee(&id)?.map_or_else(|| hecho(()), |x| responde(200, "application/octet-stream", x)), ("archivo", true) => hecho(d.pon(&id, x)?), ("borra", true) => hecho(d.borra(&id)?),
        ("audio", false) => match d.audio(&id)? { Some((x, t)) => { let mut r = responde(200, "application/octet-stream", x); if let Ok(v) = t.trim().parse() { r.headers_mut().insert("x-tipo", v); } r } None => hecho(()) }, ("audio", true) => hecho(d.pon_audio(&id, x, &descifra(r.uri().query().unwrap_or("")))?), ("borra-audio", true) => hecho(d.borra_audio(&id)?),
        ("discord", true) => { c.discord.lock().unwrap().pone(serde_json::from_slice(x).unwrap_or(Value::Null)); hecho(()) } ("version", false) => json(c.version.estado()), ("instala", true) => { c.version.instala(); hecho(()) } _ => responde(404, "text/plain", &b"?"[..]),
    })
}
fn archivo(r: &Request<Vec<u8>>) -> Resp {
    let p = descifra(r.uri().path()); let p = match p.trim_start_matches('/') { "" => "index.html", p => p }; let (Some(x), t) = (recursos::busca(p), recursos::tipo(p)) else { return responde(404, "text/plain", &b"?"[..]) };
    if let Some((a, b)) = r.headers().get("range").and_then(|h| recursos::tramo(h.to_str().ok()?, x.len())) { let mut o = responde(206, t, &x[a..=b]); let h = o.headers_mut(); h.insert("accept-ranges", "bytes".parse().unwrap()); h.insert("content-range", format!("bytes {a}-{b}/{}", x.len()).parse().unwrap()); return o; }
    let mut o = responde(200, t, x); o.headers_mut().insert("accept-ranges", "bytes".parse().unwrap()); o
}
/// Aviso del sistema: solo para lo que impide abrir el juego
fn avisa(t: &str) { #[link(name = "user32")] extern "system" { fn MessageBoxW(h: *mut u8, t: *const u16, c: *const u16, k: u32) -> i32; } let w = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>(); unsafe { MessageBoxW(std::ptr::null_mut(), w(t).as_ptr(), w("CLS Simulator").as_ptr(), 0x10); } }

/// Compilada con CLS_PRUEBA: versión de prueba, con otra carpeta de datos y sin buscar actualizaciones. Convive con la instalada
const PRUEBA: bool = option_env!("CLS_PRUEBA").is_some();

fn main() {
    // las mismas carpetas de siempre. CLS_DATOS abre el juego con otra carpeta: lo usan las pruebas para no tocar las partidas reales
    let aparte = std::env::var_os("CLS_DATOS").map(PathBuf::from); let casa = aparte.clone().or_else(|| Some(PathBuf::from(std::env::var_os("APPDATA")?).join(if PRUEBA { "CLS Simulator Prueba" } else { "CLS Simulator" }))).expect("APPDATA");
    let datos = match Datos::abre(casa.join("saves")) { Ok(d) => d, Err(e) => return avisa(&format!("No se puede usar la carpeta de tus partidas:\n{}\n\n{e}", casa.display())) };
    let bucle = EventLoopBuilder::<Suceso>::with_user_event().build(); let (a, b) = (bucle.create_proxy(), bucle.create_proxy());
    let version = Version::nueva(casa.join("actualizacion"), move |x| { let _ = a.send_event(Suceso::Version(x)); }); let c = Arc::new(Casa { datos, discord: Mutex::new(discord::Discord::nuevo(std::env::var_os("CLS_SIN_DISCORD").is_none())), version });
    let ventana = WindowBuilder::new().with_title(if PRUEBA { "Simulador de Fútbol CLS (prueba)" } else { "Simulador de Fútbol CLS" }).with_inner_size(LogicalSize::new(1280.0, 800.0)).with_maximized(true).with_visible(false).with_background_color((0, 0, 0, 255)).with_window_icon(Icon::from_resource(1, None).ok()).build(&bucle).expect("ventana");
    // solo en las pruebas (con CLS_DATOS): WebView2 no lee su propia variable si el proceso es de administrador, como en GitHub
    let depura = std::env::var("CLS_DEPURA").ok().filter(|_| aparte.is_some()).and_then(|p| p.parse::<u16>().ok()).map_or(String::new(), |p| format!(" --remote-debugging-port={p}"));
    let mut ctx = WebContext::new(Some(casa.join("webview"))); let cc = c.clone(); let titulo = b.clone(); let hwnd = ventana.hwnd() as _;
    let web = WebViewBuilder::new_with_web_context(&mut ctx).with_background_color((0, 0, 0, 255)).with_initialization_script(include_str!("puente.js"))
        .with_asynchronous_custom_protocol("cls".into(), move |_, r, listo| if r.uri().path().starts_with("/_/") { let c = cc.clone(); std::thread::spawn(move || listo.respond(pedido(&c, &r).unwrap_or_else(|e| responde(500, "text/plain; charset=utf-8", e.to_string().into_bytes())))); } else { listo.respond(archivo(&r)) })
        .with_ipc_handler(move |r| { let x = r.into_body(); let _ = b.send_event(if x == "listo" { Suceso::Guardado } else { Suceso::Pide(x) }); }).with_on_page_load_handler(move |e, _| if matches!(e, wry::PageLoadEvent::Finished) { let _ = titulo.send_event(Suceso::Lista); })
        .with_download_started_handler(move |_, p| match guardar::pregunta(hwnd, p) { Some(x) => { *p = x; true } None => false })
        // la página es solo la del juego: sin preguntas del navegador, como antes (por ejemplo, al exportar varios archivos seguidos)
        .with_permission_handler(|_| wry::PermissionResponse::Allow)
        .with_navigation_handler(|u| u.starts_with("http://cls.localhost/") || u.starts_with("blob:")).with_hotkeys_zoom(false).with_browser_accelerator_keys(false).with_default_context_menus(false)
        .with_additional_browser_args(format!("--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required{depura}")).with_url("cls://localhost/").build(&ventana);
    let web = match web { Ok(w) => w, Err(e) => return avisa(&format!("Falta un componente de Windows que el juego necesita: Microsoft Edge WebView2.\nInstálalo desde https://go.microsoft.com/fwlink/p/?LinkId=2124703 y vuelve a abrir el juego.\n\n{e}")) };
    if aparte.is_none() && !PRUEBA || std::env::var_os("CLS_ACTUALIZA").is_some() { c.version.busca(); }
    let mut memoria = memoria::Memoria::nueva(&web); let avisa = bucle.create_proxy();
    let (mut limite, mut instala): (Option<Instant>, bool) = (None, false);
    bucle.run(move |ev, _, flujo| {
        // al cerrar se le pide al juego que guarde y se espera a que termine
        let cerrar = |limite: &mut Option<Instant>| if limite.is_none() { ventana.set_visible(false); *limite = Some(Instant::now() + CIERRE); let _ = web.evaluate_script("window.__cls?__cls.cierra():window.ipc.postMessage('listo')"); };
        let fin_pedido = |id: u32, e: Option<String>| { let _ = web.evaluate_script(&format!("__cls.fin({id},{})", Value::from(e))); };
        let mut fin = false;
        match ev {
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => cerrar(&mut limite),
            Event::UserEvent(Suceso::Lista) if limite.is_none() => { ventana.set_visible(true); let _ = web.focus(); }
            Event::UserEvent(Suceso::Version(Aviso::Cambio(v))) => { let _ = web.evaluate_script(&format!("window.__cls&&__cls.version({v})")); }
            Event::UserEvent(Suceso::Version(Aviso::Instala)) => { instala = true; cerrar(&mut limite); }
            // lo grande, por memoria compartida: "lee|id|ruta", "hueco|id|largo" y "graba|id|largo|ruta"
            Event::UserEvent(Suceso::Pide(x)) => {
                let p: Vec<&str> = x.splitn(4, '|').collect(); let id = p.get(1).and_then(|n| n.parse().ok()).unwrap_or(0); let largo = p.get(2).and_then(|n| n.parse().ok()).unwrap_or(0); let (c, avisa) = (c.clone(), avisa.clone());
                match (p[0], memoria.as_mut()) {
                    ("pantalla", _) => ventana.set_fullscreen((id == 1).then_some(Fullscreen::Borderless(None))),
                    ("lee", Some(_)) => { let ruta = p[2].to_string(); std::thread::spawn(move || { let d = &c.datos; let r = match ruta.strip_prefix("copia/") { Some(n) => d.lee_copia(n).map(Some), None => d.partida() }; let _ = avisa.send_event(Suceso::Leido(id, r)); }); }
                    ("hueco", Some(m)) => if let Err(e) = m.presta(id, largo) { fin_pedido(id, Some(e.to_string())); },
                    ("graba", Some(m)) => match m.recibe(id, largo) { None => fin_pedido(id, Some("la partida no llegó".into())), Some(x) => { let ruta = p[3].to_string(); std::thread::spawn(move || { let d = &c.datos; let r = match ruta.strip_prefix("copia/") { Some(n) => d.copia(n, &x), None => d.guarda(&x) }; let _ = avisa.send_event(Suceso::Hecho(id, r)); }); } },
                    _ => fin_pedido(id, Some("sin memoria compartida".into())),
                }
            }
            Event::UserEvent(Suceso::Leido(id, r)) => match r { Ok(Some(x)) => if let Err(e) = memoria.as_ref().map_or(Ok(()), |m| m.manda(id, &x)) { fin_pedido(id, Some(e.to_string())); }, Ok(None) => fin_pedido(id, None), Err(e) => fin_pedido(id, Some(e.to_string())) },
            Event::UserEvent(Suceso::Hecho(id, r)) => fin_pedido(id, r.err().map(|e| e.to_string())),
            Event::UserEvent(Suceso::Guardado) => fin = limite.is_some(), _ => {}
        }
        *flujo = match limite { _ if fin => ControlFlow::Exit, Some(l) if Instant::now() >= l => ControlFlow::Exit, Some(l) => ControlFlow::WaitUntil(l), None => ControlFlow::Wait };
        if *flujo == ControlFlow::Exit { c.discord.lock().unwrap().cierra(); if instala { if let Some(f) = c.version.archivo() { let _ = version::lanza(&f); } } }
    });
}
