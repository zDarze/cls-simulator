//! Motor de CLS Simulator: partidos, competiciones, temporadas, mercado y economía.
//! Se compila a WebAssembly y corre dentro de la ventana, sobre los mismos objetos que muestra la interfaz.
#![allow(clippy::new_ret_no_self)]
pub mod valor;
pub mod azar;
pub mod base;
pub mod partido;
pub mod dt;
pub mod tactica;
pub mod registro;
pub mod tablas;
pub mod torneo;
pub mod avance;
pub mod disciplina;
pub mod cansancio;
pub mod sistema;
pub mod calendario;
pub mod economia;
pub mod mercado;
pub mod carrera;
pub mod temporada;
pub mod gala;
pub mod admin;
pub mod historia;
pub mod rama;
pub mod internacional;
mod puente;
mod tabla;
