//! Almacén en la página: cada objeto es una referencia numerada a un objeto vivo de la interfaz.
use super::{Clave, Unico, K, S, U, V};

pub struct Ref(u32);
/// Valor en tránsito: tipo y contenido (número, texto internado o referencia)
#[repr(C)] #[derive(Clone, Copy)]
pub struct Cruda { pub t: u32, _r: u32, pub x: f64 }
impl Cruda { pub const CERO: Cruda = Cruda { t: 0, _r: 0, x: 0.0 }; }

#[link(wasm_import_module = "h")]
extern "C" {
    fn get(h: u32, a: u32) -> u32; fn geti(h: u32, i: u32) -> u32;
    fn set(h: u32, a: u32, t: u32, x: f64); fn seti(h: u32, i: u32, t: u32, x: f64);
    fn del(h: u32, a: u32); fn con(h: u32, a: u32) -> u32; fn len(h: u32) -> u32; fn lista(h: u32, p: *mut Cruda);
    fn nk(h: u32) -> u32; fn claves(p: *mut u32); fn mete(h: u32, i: u32, t: u32, x: f64); fn corta(h: u32, i: u32, n: u32);
    fn arr(p: *const Cruda, n: u32) -> u32; fn obj() -> u32; fn suelta(h: u32); fn dup(h: u32) -> u32; fn igual(a: u32, b: u32) -> u32; fn es_arr(h: u32) -> u32;
    fn txt(p: *const u8, n: u32, fijo: u32) -> u32; fn txt_n(a: u32) -> u32; fn txt_c(a: u32, p: *mut u8);
    fn alfa(a: u32, b: u32) -> f64; fn pide(a: u32, p: *const Cruda, n: u32) -> u32; fn hora() -> f64;
    fn valores(h: u32) -> u32; fn columnas(h: u32, p: *const u32, n: u32) -> u32; fn filas(p: *mut Cruda);
    fn pot(x: f64, y: f64) -> f64; fn asigna(h: u32, o: u32); fn copia(h: u32) -> u32; fn busca(h: u32, a: u32, t: u32, x: f64) -> u32;
}
static NUM: Unico<f64> = Unico::new(0.0);
static TX: Unico<Vec<Option<&'static str>>> = Unico::new(Vec::new());
#[no_mangle] pub extern "C" fn p_num() -> *const f64 { NUM.get() }
/// La página vació los textos de paso: se sueltan también acá
#[no_mangle] pub extern "C" fn olvida(i: u32) { if let Some(x) = TX.get().get_mut(i as usize) { if let Some(t) = x.take() { unsafe { drop(Box::from_raw(t as *const str as *mut str)); } } } }

/// Math.pow de la página: es el mismo cálculo de siempre y mucho más rápido que hacerlo acá
#[inline] pub fn pow(x: f64, y: f64) -> f64 { unsafe { pot(x, y) } }

impl S {
    pub fn de(x: &str) -> S { S(unsafe { txt(x.as_ptr(), x.len() as u32, 0) }) }
    pub fn fijo(x: &str) -> S { S(unsafe { txt(x.as_ptr(), x.len() as u32, 1) }) }
    pub fn txt(self) -> &'static str { let t = TX.get(); let i = self.0 as usize; if i >= t.len() { t.resize(i + 256, None); } if let Some(x) = t[i] { return x; }
        unsafe { let n = txt_n(self.0) as usize; let mut b = Vec::<u8>::with_capacity(n); txt_c(self.0, b.as_mut_ptr()); b.set_len(n); let l: &'static str = Box::leak(String::from_utf8_unchecked(b).into_boxed_str()); TX.get()[i] = Some(l); l } }
}
impl Ref { #[inline] pub fn es_arr(&self) -> bool { unsafe { es_arr(self.0) != 0 } } pub fn mismo(&self, o: &Ref) -> bool { self.0 == o.0 || unsafe { igual(self.0, o.0) != 0 } } }
impl Clone for Ref { fn clone(&self) -> Ref { Ref(unsafe { dup(self.0) }) } }
impl Drop for Ref { fn drop(&mut self) { unsafe { suelta(self.0) } } }

#[inline] pub fn entra(r: u32) -> V { let x = r >> 3; match r & 7 { 0 => U, 1 => V::Nul, 2 => V::B(false), 3 => V::B(true), 4 => V::N(*NUM.get()), 5 => V::S(S(x)), _ => V::O(Ref(x)) } }
#[inline] fn sale(v: &V) -> (u32, f64) { match v { U => (0, 0.0), V::Nul => (1, 0.0), V::B(b) => (2 + *b as u32, 0.0), V::N(n) => (4, *n), V::S(s) => (5, s.0 as f64), V::O(r) => (6, r.0 as f64) } }
pub fn cruda(v: &V) -> Cruda { let (t, x) = sale(v); Cruda { t, _r: 0, x } }
pub fn de_cruda(c: Cruda) -> V { match c.t { 4 => V::N(c.x), t => entra(t | (c.x as u32) << 3) } }
/// Devuelve un valor a la página; la referencia pasa a ser suya
pub fn devuelve(v: V) -> u32 { let (t, x) = sale(&v); if t == 4 { *NUM.get() = x; return 4; } std::mem::forget(v); t | (x as u32) << 3 }
fn falla(v: &V, k: &str) -> ! { panic!("no se puede leer «{k}» de {}", v.txt()) }

impl V {
    #[inline] fn h(&self, k: &str) -> u32 { match self { V::O(r) => r.0, _ => falla(self, k) } }
    pub fn arr(l: Vec<V>) -> V { let c: Vec<Cruda> = l.iter().map(cruda).collect(); V::O(Ref(unsafe { arr(c.as_ptr(), c.len() as u32) })) }
    pub fn obj() -> V { V::O(Ref(unsafe { obj() })) }
    pub fn get(&self, k: impl Clave) -> V {
        let k = k.clave();
        match self { V::O(r) => entra(unsafe { match k { K::S(s) => get(r.0, s.0), K::I(i) => geti(r.0, i as u32) } }),
            V::S(t) => if let K::I(i) = k { t.txt().chars().nth(i).map_or(U, |c| c.to_string().into()) } else { U },
            V::N(_) | V::B(_) => U, _ => falla(self, &match k { K::S(s) => s.txt().to_string(), K::I(i) => i.to_string() }) }
    }
    pub fn set(&self, k: impl Clave, v: V) { let h = self.h("asignar"); let (t, x) = sale(&v); unsafe { match k.clave() { K::S(s) => set(h, s.0, t, x), K::I(i) => seti(h, i as u32, t, x) } } }
    pub fn borra(&self, k: impl Clave) { if let V::O(r) = self { let s = match k.clave() { K::S(s) => s, K::I(i) => S::de(&i.to_string()) }; unsafe { del(r.0, s.0) } } }
    pub fn con(&self, k: impl Clave) -> bool { let V::O(r) = self else { return false }; let s = match k.clave() { K::S(s) => s, K::I(i) => S::de(&i.to_string()) }; unsafe { con(r.0, s.0) != 0 } }
    pub fn len(&self) -> usize { match self { V::O(r) => unsafe { len(r.0) as usize }, V::S(s) => s.txt().encode_utf16().count(), _ => falla(self, "length") } }
    pub fn lista(&self) -> Vec<V> { let h = self.h("recorrer"); let n = self.len(); let mut b = Vec::<Cruda>::with_capacity(n); unsafe { lista(h, b.as_mut_ptr()); b.set_len(n); } b.into_iter().map(de_cruda).collect() }
    pub fn claves(&self) -> Vec<S> { let h = self.h("claves"); unsafe { let n = nk(h) as usize; let mut b = Vec::<u32>::with_capacity(n); claves(b.as_mut_ptr()); b.set_len(n); b.into_iter().map(S).collect() } }
    pub fn pares(&self) -> Vec<(S, V)> { self.claves().into_iter().map(|k| (k, self.get(k))).collect() }
    pub fn vals(&self) -> Vec<V> { V::O(Ref(unsafe { valores(self.h("valores")) })).lista() }
    /// Lee de una vez los mismos campos de todos los valores del objeto o la lista: `columnas([(k!("h"), None), (k!("r"), Some(k!("hg")))])`
    pub fn columnas<const N: usize>(&self, q: [(S, Option<S>); N]) -> Vec<[V; N]> {
        let h = self.h("columnas"); let c: Vec<u32> = q.iter().flat_map(|(a, b)| [a.0, b.map_or(u32::MAX, |x| x.0)]).collect();
        let mut b: Vec<Cruda>; unsafe { let n = columnas(h, c.as_ptr(), N as u32) as usize * N; b = Vec::with_capacity(n); filas(b.as_mut_ptr()); b.set_len(n); }
        b.chunks_exact(N).map(|r| std::array::from_fn(|i| de_cruda(r[i]))).collect()
    }
    /// Asigna todos los campos de `o`
    pub fn asigna(&self, o: &V) -> &V { if let V::O(r) = o { unsafe { asigna(self.h("asignar"), r.0) } } self }
    /// Copia de un solo nivel
    pub fn clona(&self) -> V { let o = V::obj(); o.asigna(self); o }
    /// Copia independiente (como pasar por JSON)
    pub fn copia(&self) -> V { match self { V::N(n) if !n.is_finite() => V::Nul, V::O(r) => V::O(Ref(unsafe { copia(r.0) })), o => o.clone() } }
    /// Primer elemento de la lista con ese valor en el campo `k`
    pub fn busca(&self, k: S, v: &V) -> V { let (t, x) = sale(v); entra(unsafe { busca(self.h("buscar"), k.0, t, x) }) }
    pub fn mete(&self, i: usize, v: V) { let (t, x) = sale(&v); unsafe { mete(self.h("agregar"), i as u32, t, x) } }
    pub fn corta(&self, i: usize, n: usize) { if let V::O(r) = self { unsafe { corta(r.0, i as u32, n.min(0x7fff_ffff) as u32) } } }
}
pub fn alfabeto(a: &str, b: &str) -> f64 { unsafe { alfa(S::de(a).0, S::de(b).0) } }
/// Pide algo a la página (avisos, guardado)
pub fn pagina(q: &str, a: &[V]) -> V { let c: Vec<Cruda> = a.iter().map(cruda).collect(); entra(unsafe { pide(S::de(q).0, c.as_ptr(), c.len() as u32) }) }
pub fn ahora() -> f64 { unsafe { hora() } }
