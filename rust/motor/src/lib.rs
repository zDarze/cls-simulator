//! Motor de CLS Simulator: partidos, competiciones, temporadas, mercado y economía.
//! Se compila para la interfaz (WebAssembly, opción `pagina`) y nativo para pruebas.
#![allow(clippy::new_ret_no_self)]
pub mod valor;
pub mod azar;
pub mod base;
pub mod partido;
pub mod registro;
#[cfg(feature = "pagina")]
mod puente;
#[cfg(feature = "pagina")]
mod tabla;
