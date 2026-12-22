//! Azar. Los sorteos se piden siempre en el mismo orden que en la versión anterior: con la misma semilla salen los mismos partidos.
use crate::valor::*;

#[derive(Clone, Copy)]
enum Fuente { Xs(u64, u64), Mb(u32) }
#[cfg(target_arch = "wasm32")]
static G: Unico<Fuente> = Unico::new(Fuente::Mb(1));
#[cfg(target_arch = "wasm32")]
#[inline] fn fuente() -> &'static Unico<Fuente> { &G }
#[cfg(not(target_arch = "wasm32"))]
thread_local!(static G: &'static Unico<Fuente> = Box::leak(Box::new(Unico::new(Fuente::Mb(1)))));
#[cfg(not(target_arch = "wasm32"))]
#[inline] fn fuente() -> &'static Unico<Fuente> { G.with(|g| *g) }

/// El azar general del juego (uno solo: así el orden de los sorteos queda definido)
#[derive(Clone, Copy)]
pub struct Azar;
#[inline] pub fn rnd() -> Azar { Azar }
impl Azar {
    /// Semilla chica: secuencia reproducible, para pruebas
    pub fn semilla(self, x: f64) { *fuente().get() = Fuente::Mb(x as i64 as u32); }
    pub fn libre(self, a: u64, b: u64) { *fuente().get() = Fuente::Xs(a | 1, b ^ 0x9E37_79B9_7F4A_7C15); }
    #[inline] pub fn r(self) -> f64 {
        match fuente().get() {
            Fuente::Xs(a, b) => { let mut x = *a; let y = *b; *a = y; x ^= x << 23; x ^= x >> 17; x ^= y ^ (y >> 26); *b = x; (x.wrapping_add(y) >> 11) as f64 * (1.0 / (1u64 << 53) as f64) }
            Fuente::Mb(a) => { *a = a.wrapping_add(0x6D2B79F5); let mut t = (*a ^ *a >> 15).wrapping_mul(1 | *a); t = t.wrapping_add((t ^ t >> 7).wrapping_mul(61 | t)) ^ t; (t ^ t >> 14) as f64 / 4294967296.0 }
        }
    }
    /// Entero entre a y b, los dos incluidos
    pub fn int(self, a: f64, b: f64) -> f64 { a + (self.r() * (b - a + 1.0)).floor() }
    pub fn f(self, a: f64, b: f64) -> f64 { a + self.r() * (b - a) }
    #[inline] pub fn si(self, p: f64) -> bool { self.r() < p }
    pub fn n(self, n: usize) -> usize { (self.r() * n as f64).floor() as usize }
    pub fn uno<'a, T>(self, l: &'a [T]) -> &'a T { let i = self.n(l.len()); &l[i] }
    /// Como `uno`, con lista que puede estar vacía
    pub fn quiza<'a, T>(self, l: &'a [T]) -> Option<&'a T> { let i = self.n(l.len()); l.get(i) }
    pub fn norm(self) -> f64 { let mut u = 0.0; let mut v = 0.0; while u == 0.0 { u = self.r(); } while v == 0.0 { v = self.r(); } sqrt(-2.0 * log(u)) * cos(2.0 * std::f64::consts::PI * v) }
    pub fn mezcla<T: Clone>(self, l: &[T]) -> Vec<T> { let mut a = l.to_vec(); for i in (1..a.len()).rev() { let j = self.n(i + 1); a.swap(i, j); } a }
    /// Índice elegido según su peso
    pub fn peso(self, w: &[f64]) -> Option<usize> {
        let w: Vec<f64> = w.iter().map(|x| mx(0.0, *x)).collect(); let mut tot = 0.0; for x in &w { tot += x; } if w.is_empty() { if tot <= 0.0 { return None; } }
        if tot <= 0.0 { return Some(0); } let mut x = self.r() * tot; for (i, y) in w.iter().enumerate() { x -= y; if x <= 0.0 { return Some(i); } } Some(w.len() - 1)
    }
    /// Elige de una lista de (valor, peso)
    pub fn de<T: Clone>(self, l: &[(T, f64)]) -> Option<T> { let w: Vec<f64> = l.iter().map(|x| x.1).collect(); self.peso(&w).map(|i| l[i].0.clone()) }
}

/// Identificador nuevo, con el mismo formato de siempre
pub fn uid() -> V {
    const D: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz"; let mut x = rnd().r(); let mut s = String::with_capacity(10);
    for _ in 0..7 { if x == 0.0 { break; } x *= 36.0; let d = x.floor(); s.push(D[d as usize] as char); x -= d; }
    let mut t = ahora() as u64; let mut f = [0u8; 3]; for i in (0..3).rev() { f[i] = D[(t % 36) as usize]; t /= 36; } s.push_str(std::str::from_utf8(&f).unwrap()); s.into()
}
