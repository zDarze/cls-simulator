//! Valores del juego. La forma de los guardados es libre (la definió la interfaz a lo largo de los años),
//! así que el motor trabaja con valores de forma abierta en lugar de estructuras fijas: ningún campo desconocido se pierde.
//!
//! Hay dos almacenes con la misma interfaz:
//! - `pagina`: los objetos viven en la página y el motor los lee y modifica en el lugar (WebAssembly).
//! - sin la opción: los objetos viven en Rust (pruebas y simulaciones en bloque).

use std::cell::UnsafeCell;

#[cfg(not(feature = "pagina"))]
mod nativo;
#[cfg(not(feature = "pagina"))]
pub use nativo::*;
#[cfg(feature = "pagina")]
mod pagina;
#[cfg(feature = "pagina")]
pub use pagina::*;

/// Estado global de un solo hilo. En nativo cada hilo tiene el suyo (ver `global!`).
pub struct Unico<T>(UnsafeCell<T>);
unsafe impl<T> Sync for Unico<T> {}
impl<T> Unico<T> {
    pub const fn new(v: T) -> Self { Unico(UnsafeCell::new(v)) }
    /// # Safety
    /// El motor corre en un solo hilo y no guarda la referencia entre llamadas.
    #[allow(clippy::mut_from_ref)]
    #[inline(always)]
    pub fn get(&self) -> &mut T { unsafe { &mut *self.0.get() } }
}

/// Texto internado: comparar dos textos es comparar dos números.
#[derive(Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct S(pub u32);

#[derive(Clone)]
pub enum V { U, Nul, B(bool), N(f64), S(S), O(Ref) }
pub use V::{Nul, U};

/// Nombre de campo internado una sola vez por lugar de uso.
#[macro_export]
macro_rules! k {
    ($s:expr) => {{
        #[cfg(target_arch = "wasm32")]
        { static C: $crate::valor::Unico<u32> = $crate::valor::Unico::new(u32::MAX); let c = C.get(); if *c == u32::MAX { *c = $crate::valor::S::fijo($s).0; } $crate::valor::S(*c) }
        #[cfg(not(target_arch = "wasm32"))]
        { thread_local!(static C: std::cell::Cell<u32> = const { std::cell::Cell::new(u32::MAX) }); C.with(|c| { if c.get() == u32::MAX { c.set($crate::valor::S::fijo($s).0); } $crate::valor::S(c.get()) }) }
    }};
}
/// Lee un camino: `g!(t.cfg.format)`, `g!(st.M[id].r)`.
#[macro_export]
macro_rules! g {
    (@ ($e:expr)) => { $e };
    (@ ($e:expr) . $k:ident $($r:tt)*) => { $crate::g!(@ ($e.get($crate::k!(stringify!($k)))) $($r)*) };
    (@ ($e:expr) [$i:expr] $($r:tt)*) => { $crate::g!(@ ($e.get(&$i)) $($r)*) };
    (($b:expr) $($r:tt)+) => { $crate::g!(@ ($b) $($r)+) };
    ($b:ident $($r:tt)+) => { $crate::g!(@ ($b) $($r)+) };
}
/// Escribe un camino: `s!(t.cfg.format = "liga")`.
#[macro_export]
macro_rules! s {
    (@ ($e:expr) . $k:ident = $v:expr) => {{ let v: $crate::valor::V = $v.into(); $e.set($crate::k!(stringify!($k)), v) }};
    (@ ($e:expr) [$i:expr] = $v:expr) => {{ let v: $crate::valor::V = $v.into(); $e.set(&$i, v) }};
    (@ ($e:expr) . $k:ident $($r:tt)+) => { $crate::s!(@ ($e.get($crate::k!(stringify!($k)))) $($r)+) };
    (@ ($e:expr) [$i:expr] $($r:tt)+) => { $crate::s!(@ ($e.get(&$i)) $($r)+) };
    (($b:expr) $($r:tt)+) => { $crate::s!(@ ($b) $($r)+) };
    ($b:ident $($r:tt)+) => { $crate::s!(@ ($b) $($r)+) };
}
#[macro_export]
macro_rules! obj {
    () => { $crate::valor::V::obj() };
    ($($k:ident : $v:expr),+ $(,)?) => {{ let o = $crate::valor::V::obj(); $( { let v: $crate::valor::V = $v.into(); o.set($crate::k!(stringify!($k)), v); } )+ o }};
}
#[macro_export]
macro_rules! arr {
    () => { $crate::valor::V::arr(Vec::new()) };
    ($($v:expr),+ $(,)?) => { $crate::valor::V::arr(vec![$($v.into()),+]) };
}

impl From<f64> for V { fn from(x: f64) -> V { V::N(x) } }
impl From<i32> for V { fn from(x: i32) -> V { V::N(x as f64) } }
impl From<usize> for V { fn from(x: usize) -> V { V::N(x as f64) } }
impl From<bool> for V { fn from(x: bool) -> V { V::B(x) } }
impl From<&str> for V { fn from(x: &str) -> V { V::S(S::de(x)) } }
impl From<String> for V { fn from(x: String) -> V { V::S(S::de(&x)) } }
impl From<&String> for V { fn from(x: &String) -> V { V::S(S::de(x)) } }
impl From<S> for V { fn from(x: S) -> V { V::S(x) } }
impl From<&V> for V { fn from(x: &V) -> V { x.clone() } }
impl From<Vec<V>> for V { fn from(x: Vec<V>) -> V { V::arr(x) } }
impl From<Vec<S>> for V { fn from(x: Vec<S>) -> V { V::arr(x.into_iter().map(V::S).collect()) } }
impl<T: Into<V>> From<Option<T>> for V { fn from(x: Option<T>) -> V { x.map_or(Nul, Into::into) } }

/// Clave de un campo o posición de una lista.
pub enum K { S(S), I(usize) }
pub trait Clave { fn clave(self) -> K; }
impl Clave for S { fn clave(self) -> K { K::S(self) } }
impl Clave for &S { fn clave(self) -> K { K::S(*self) } }
impl Clave for &str { fn clave(self) -> K { K::S(S::de(self)) } }
impl Clave for &&str { fn clave(self) -> K { K::S(S::de(self)) } }
impl Clave for &String { fn clave(self) -> K { K::S(S::de(self)) } }
impl Clave for usize { fn clave(self) -> K { K::I(self) } }
impl Clave for &usize { fn clave(self) -> K { K::I(*self) } }
impl Clave for i32 { fn clave(self) -> K { if self < 0 { K::S(S::de(&self.to_string())) } else { K::I(self as usize) } } }
impl Clave for &i32 { fn clave(self) -> K { (*self).clave() } }
impl Clave for f64 { fn clave(self) -> K { if self >= 0.0 && self.fract() == 0.0 && self < 4e9 { K::I(self as usize) } else { K::S(S::de(&num_txt(self))) } } }
impl Clave for &f64 { fn clave(self) -> K { (*self).clave() } }
impl Clave for &V { fn clave(self) -> K { match self { V::S(s) => K::S(*s), V::N(n) => n.clave(), o => K::S(o.s()) } } }
impl Clave for V { fn clave(self) -> K { (&self).clave() } }

impl S {
    pub fn is_empty(self) -> bool { self.txt().is_empty() }
}
impl std::fmt::Display for S { fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result { f.write_str(self.txt()) } }
impl std::fmt::Display for V { fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result { match self { V::S(s) => f.write_str(s.txt()), o => f.write_str(&o.txt()) } } }
impl PartialEq<&str> for V { fn eq(&self, o: &&str) -> bool { matches!(self, V::S(s) if s.txt() == *o) } }
impl PartialEq<&str> for S { fn eq(&self, o: &&str) -> bool { self.txt() == *o } }
impl PartialEq<S> for V { fn eq(&self, o: &S) -> bool { matches!(self, V::S(s) if s == o) } }
impl PartialEq<f64> for V { fn eq(&self, o: &f64) -> bool { matches!(self, V::N(n) if n == o) } }
impl PartialEq<bool> for V { fn eq(&self, o: &bool) -> bool { matches!(self, V::B(n) if n == o) } }
/// Igualdad estricta: dos objetos son iguales solo si son el mismo.
impl PartialEq for V {
    fn eq(&self, o: &V) -> bool { match (self, o) { (U, U) | (Nul, Nul) => true, (V::B(a), V::B(b)) => a == b, (V::N(a), V::N(b)) => a == b, (V::S(a), V::S(b)) => a == b, (V::O(a), V::O(b)) => a.mismo(b), _ => false } }
}

impl V {
    /// ¿Vale como verdadero?
    #[inline] pub fn t(&self) -> bool { match self { U | Nul => false, V::B(b) => *b, V::N(n) => *n != 0.0 && !n.is_nan(), V::S(s) => !s.is_empty(), V::O(_) => true } }
    /// ¿No tiene valor?
    #[inline] pub fn nada(&self) -> bool { matches!(self, U | Nul) }
    #[inline] pub fn hay(&self) -> bool { !self.nada() }
    #[inline] pub fn es_u(&self) -> bool { matches!(self, U) }
    /// Número (como Number(x))
    pub fn n(&self) -> f64 { match self { V::N(n) => *n, U => f64::NAN, Nul => 0.0, V::B(b) => *b as u8 as f64, V::S(s) => { let t = s.txt().trim(); if t.is_empty() { 0.0 } else { t.parse().unwrap_or(f64::NAN) } } V::O(_) => f64::NAN } }
    /// Número, o `d` si vale cero, no es número o falta
    #[inline] pub fn no(&self, d: f64) -> f64 { let x = self.n(); if x == 0.0 || x.is_nan() { d } else { x } }
    /// Número, o `d` si falta
    #[inline] pub fn nd(&self, d: f64) -> f64 { if self.nada() { d } else { self.n() } }
    #[inline] pub fn i(&self) -> usize { let n = self.n(); if n > 0.0 { n as usize } else { 0 } }
    pub fn s(&self) -> S { match self { V::S(s) => *s, o => S::de(&o.txt()) } }
    pub fn txt(&self) -> String { match self { U => "undefined".into(), Nul => "null".into(), V::B(b) => b.to_string(), V::N(n) => num_txt(*n), V::S(s) => s.txt().into(), V::O(_) if self.es_arr() => self.lista().iter().map(|x| if x.nada() { String::new() } else { x.txt() }).collect::<Vec<_>>().join(","), V::O(_) => "[object Object]".into() } }
    #[inline] pub fn o(self, d: impl Into<V>) -> V { if self.t() { self } else { d.into() } }
    #[inline] pub fn si_no(self, d: impl Into<V>) -> V { if self.nada() { d.into() } else { self } }
    #[inline] pub fn es_num(&self) -> bool { matches!(self, V::N(_)) }
    pub fn es_fin(&self) -> bool { matches!(self, V::N(n) if n.is_finite()) }
    #[inline] pub fn es_s(&self) -> bool { matches!(self, V::S(_)) }
    pub fn es_arr(&self) -> bool { matches!(self, V::O(r) if r.es_arr()) }
    pub fn es_obj(&self) -> bool { matches!(self, V::O(r) if !r.es_arr()) }
    /// Suma a un campo numérico (falta = 0)
    pub fn mas(&self, k: impl Clave, x: f64) { let k = k.clave(); match k { K::S(s) => { let v = self.get(s).nd(0.0); self.set(s, V::N(v + x)) } K::I(i) => { let v = self.get(i).nd(0.0); self.set(i, V::N(v + x)) } } }
    /// Campo `k`, creándolo si no vale nada
    pub fn crea(&self, k: impl Clave, f: impl FnOnce() -> V) -> V { let k = match k.clave() { K::S(s) => V::S(s), K::I(i) => V::N(i as f64) }; let v = self.get(&k); if v.t() { v } else { let n = f(); self.set(&k, n.clone()); n } }
    pub fn tiene(&self, x: &V) -> bool { self.pos(x).is_some() }
    pub fn pos(&self, x: &V) -> Option<usize> { if !matches!(self, V::O(_)) { return None; } self.lista().iter().position(|y| y == x) }
    pub fn push(&self, x: impl Into<V>) { self.mete(self.len(), x.into()) }
    /// Mete al principio
    pub fn ante(&self, x: impl Into<V>) { self.mete(0, x.into()) }
    pub fn saca(&self, i: usize) -> V { let v = self.get(i); self.corta(i, 1); v }
    pub fn ult(&self) -> V { let n = self.len(); if n == 0 { U } else { self.get(n - 1) } }
    /// Asigna todos los campos de `o`
    pub fn asigna(&self, o: &V) -> &V { if let V::O(_) = o { for (k, v) in o.pares() { self.set(k, v); } } self }
    pub fn vals(&self) -> Vec<V> { self.pares().into_iter().map(|x| x.1).collect() }
    /// Lista de textos (ids)
    pub fn ids(&self) -> Vec<S> { if !matches!(self, V::O(_)) { return vec![]; } self.lista().iter().map(|x| x.s()).collect() }
    /// Primero que cumple
    pub fn halla(&self, f: impl Fn(&V) -> bool) -> V { if !matches!(self, V::O(_)) { return U; } self.lista().into_iter().find(|x| f(x)).unwrap_or(U) }
    pub fn filtra(&self, f: impl Fn(&V) -> bool) -> Vec<V> { self.lista().into_iter().filter(|x| f(x)).collect() }
    /// Copia independiente (como pasar por JSON)
    pub fn copia(&self) -> V {
        match self { V::N(n) if !n.is_finite() => Nul, V::O(_) if self.es_arr() => V::arr(self.lista().iter().map(|x| if x.es_u() { Nul } else { x.copia() }).collect()),
            V::O(_) => { let o = V::obj(); for (k, v) in self.pares() { if !v.es_u() { o.set(k, v.copia()); } } o } o => o.clone() }
    }
}

/* ---------- Números y orden, con las mismas reglas que la versión anterior ---------- */
/// Redondeo al entero más cercano; los medios van hacia arriba
#[inline] pub fn red(x: f64) -> f64 { let f = x.floor(); if x - f >= 0.5 { f + 1.0 } else { f } }
#[inline] pub fn entre(x: f64, a: f64, b: f64) -> f64 { mx(a, mn(b, x)) }
#[inline] pub fn mx(a: f64, b: f64) -> f64 { if a.is_nan() || b.is_nan() { f64::NAN } else { a.max(b) } }
#[inline] pub fn mn(a: f64, b: f64) -> f64 { if a.is_nan() || b.is_nan() { f64::NAN } else { a.min(b) } }
#[inline] pub fn prom(a: &[f64]) -> f64 { if a.is_empty() { 0.0 } else { a.iter().sum::<f64>() / a.len() as f64 } }
pub use libm::{cos, exp, log, pow, sqrt};

/// Texto de un número, igual que en la interfaz
pub fn num_txt(n: f64) -> String {
    if n.is_nan() { return "NaN".into(); } if n.is_infinite() { return if n > 0.0 { "Infinity" } else { "-Infinity" }.into(); } if n == 0.0 { return "0".into(); }
    let a = n.abs(); if (1e-6..1e21).contains(&a) { return format!("{n}"); }
    let t = format!("{n:e}"); match t.split_once('e') { Some((m, e)) if !e.starts_with('-') => format!("{m}e+{e}"), _ => t }
}
/// Decimales fijos; los medios exactos van hacia arriba
pub fn fijo(x: f64, d: usize) -> String {
    let p = 10f64.powi(d as i32); let y = x.abs() * p;
    if y.fract() == 0.5 && y / p == x.abs() { let r = (y.floor() + 1.0) / p; return format!("{}{:.*}", if x < 0.0 { "-" } else { "" }, d, r); }
    format!("{x:.d$}")
}
/// Ordena por el signo de `f(a, b)`. Hasta 63 elementos compara en el mismo orden que el motor anterior, porque hay criterios que usan azar.
pub fn ordena<T: Clone>(v: &mut [T], mut f: impl FnMut(&T, &T) -> f64) {
    let n = v.len(); if n < 2 { return; }
    if n >= 64 { v.sort_by(|a, b| { let x = f(a, b); if x < 0.0 { std::cmp::Ordering::Less } else if x > 0.0 { std::cmp::Ordering::Greater } else { std::cmp::Ordering::Equal } }); return; }
    // menos de 8: inserción directa; desde 8 aprovecha el tramo inicial ya ordenado
    let mut run = if n < 8 { 1 } else { 2 }; let desc = n >= 8 && f(&v[1], &v[0]) < 0.0;
    while n >= 8 && run < n { let o = f(&v[run], &v[run - 1]); if desc != (o < 0.0) { break; } run += 1; }
    if desc { v[..run].reverse(); }
    for st in run..n { let (mut l, mut r) = (0, st); let p = v[st].clone(); while l < r { let m = l + ((r - l) >> 1); if f(&p, &v[m]) < 0.0 { r = m; } else { l = m + 1; } } v[l..=st].rotate_right(1); }
}
/// Copia ordenada
pub fn ordenada<T: Clone>(v: &[T], f: impl FnMut(&T, &T) -> f64) -> Vec<T> { let mut o = v.to_vec(); ordena(&mut o, f); o }
