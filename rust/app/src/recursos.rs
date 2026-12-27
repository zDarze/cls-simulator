//! El juego viaja dentro del ejecutable: index.html y todo lo de assets/. build.rs arma la lista.
include!(concat!(env!("OUT_DIR"), "/recursos.rs"));

pub fn busca(ruta: &str) -> Option<&'static [u8]> { RECURSOS.binary_search_by_key(&ruta, |r| r.0).ok().map(|i| RECURSOS[i].1) }
pub fn tipo(ruta: &str) -> &'static str { match ruta.rsplit('.').next() { Some("html") => "text/html; charset=utf-8", Some("js") => "text/javascript; charset=utf-8", Some("css") => "text/css; charset=utf-8", Some("ogg") => "audio/ogg", Some("mp3") => "audio/mpeg", Some("webp") => "image/webp", Some("png") => "image/png", Some("svg") => "image/svg+xml", Some("woff2") => "font/woff2", Some("json") => "application/json", _ => "application/octet-stream" } }
/// `bytes=0-` o `bytes=10-99`: los audios se piden por partes para poder volver al principio
pub fn tramo(pedido: &str, largo: usize) -> Option<(usize, usize)> { let (a, b) = pedido.strip_prefix("bytes=")?.split_once('-')?; let (a, b) = if a.is_empty() { (largo.checked_sub(b.parse().ok()?)?, largo - 1) } else { (a.parse().ok()?, if b.is_empty() { largo - 1 } else { b.parse::<usize>().ok()?.min(largo - 1) }) }; (a <= b).then_some((a, b)) }

#[cfg(test)]
mod pruebas {
    use super::*;
    #[test] fn encuentra() { assert!(busca("index.html").unwrap().len() > 1_000_000); assert!(busca("assets/menu.ogg").is_some() && busca("assets/sonidos/hinchada.mp3").is_some() && tipo("a.mp3") == "audio/mpeg" && busca("assets/motor.js").is_some()); assert!(busca("../main.js").is_none() && busca("").is_none()); }
    #[test] fn tramos() { assert_eq!(tramo("bytes=0-", 10), Some((0, 9))); assert_eq!(tramo("bytes=3-99", 10), Some((3, 9))); assert_eq!(tramo("bytes=-4", 10), Some((6, 9))); assert_eq!(tramo("bytes=12-", 10), None); assert_eq!(tramo("x", 10), None); }
}
