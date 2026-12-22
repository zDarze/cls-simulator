//! Almacén en Rust.
use super::{Clave, K, S, U, V};
use std::cell::RefCell;
use std::collections::HashMap;
use std::rc::Rc;

pub struct Nodo { arr: bool, l: RefCell<Vec<V>>, k: RefCell<Vec<S>>, ix: RefCell<Option<HashMap<S, usize>>> }
#[derive(Clone)]
pub struct Ref(Rc<Nodo>);

#[derive(Default)]
struct Textos { ix: HashMap<&'static str, u32>, t: Vec<&'static str> }
thread_local!(static TX: RefCell<Textos> = RefCell::default());

impl S {
    // shortcut: los textos internados no se liberan hasta cerrar; alcanza para una simulación por bloque
    pub fn de(x: &str) -> S { TX.with(|t| { let t = &mut *t.borrow_mut(); if let Some(i) = t.ix.get(x) { return S(*i); } let l: &'static str = Box::leak(x.into()); let i = t.t.len() as u32; t.t.push(l); t.ix.insert(l, i); S(i) }) }
    pub fn fijo(x: &str) -> S { S::de(x) }
    #[inline] pub fn txt(self) -> &'static str { TX.with(|t| t.borrow().t[self.0 as usize]) }
}
impl Ref { #[inline] pub fn es_arr(&self) -> bool { self.0.arr } #[inline] pub fn mismo(&self, o: &Ref) -> bool { Rc::ptr_eq(&self.0, &o.0) } }
fn como_ix(s: S) -> Option<usize> { let t = s.txt(); let b = t.as_bytes(); if b.is_empty() || b.len() > 9 || !b.iter().all(u8::is_ascii_digit) || (b[0] == b'0' && b.len() > 1) { None } else { t.parse().ok() } }

impl Nodo {
    fn busca(&self, s: S) -> Option<usize> {
        let k = self.k.borrow(); if k.len() < 12 { return k.iter().position(|x| *x == s); }
        self.ix.borrow_mut().get_or_insert_with(|| k.iter().enumerate().map(|(i, x)| (*x, i)).collect()).get(&s).copied()
    }
}
fn falla(v: &V, k: &str) -> ! { panic!("no se puede leer «{k}» de {}", v.txt()) }

impl V {
    fn nuevo(arr: bool, l: Vec<V>) -> V { V::O(Ref(Rc::new(Nodo { arr, l: RefCell::new(l), k: RefCell::default(), ix: RefCell::default() }))) }
    pub fn arr(l: Vec<V>) -> V { V::nuevo(true, l) }
    pub fn obj() -> V { V::nuevo(false, vec![]) }
    pub fn get(&self, k: impl Clave) -> V {
        let k = k.clave();
        match self {
            V::O(r) => { let n = &r.0; if n.arr { let i = match k { K::I(i) => Some(i), K::S(s) => como_ix(s) }; match i { Some(i) => n.l.borrow().get(i).cloned().unwrap_or(U), None => { if let K::S(s) = k { if s == "length" { return V::N(n.l.borrow().len() as f64); } } U } } }
                else { let s = match k { K::S(s) => s, K::I(i) => S::de(&i.to_string()) }; n.busca(s).map_or(U, |i| n.l.borrow()[i].clone()) } }
            V::S(t) => if let K::I(i) = k { t.txt().chars().nth(i).map_or(U, |c| c.to_string().into()) } else { U },
            V::N(_) | V::B(_) => U,
            _ => falla(self, &match k { K::S(s) => s.txt().to_string(), K::I(i) => i.to_string() }),
        }
    }
    pub fn set(&self, k: impl Clave, v: V) {
        let V::O(r) = self else { falla(self, "asignar") }; let n = &r.0; let k = k.clave();
        if n.arr { let i = match k { K::I(i) => i, K::S(s) => como_ix(s).unwrap_or_else(|| falla(self, s.txt())) }; let l = &mut *n.l.borrow_mut(); if i >= l.len() { l.resize(i + 1, U); } l[i] = v; return; }
        let s = match k { K::S(s) => s, K::I(i) => S::de(&i.to_string()) };
        if let Some(i) = n.busca(s) { n.l.borrow_mut()[i] = v; return; }
        let mut ks = n.k.borrow_mut(); let mut l = n.l.borrow_mut();
        // las claves numéricas van primero y en orden, como en la interfaz
        if let Some(x) = como_ix(s) { let p = ks.iter().position(|y| como_ix(*y).is_none_or(|y| y > x)).unwrap_or(ks.len()); if p < ks.len() { ks.insert(p, s); l.insert(p, v); *n.ix.borrow_mut() = None; return; } }
        if let Some(ix) = &mut *n.ix.borrow_mut() { ix.insert(s, ks.len()); } ks.push(s); l.push(v);
    }
    pub fn borra(&self, k: impl Clave) { let V::O(r) = self else { return }; let n = &r.0; let s = match k.clave() { K::S(s) => s, K::I(i) => S::de(&i.to_string()) }; if let Some(i) = n.busca(s) { n.k.borrow_mut().remove(i); n.l.borrow_mut().remove(i); *n.ix.borrow_mut() = None; } }
    /// ¿Existe el campo?
    pub fn con(&self, k: impl Clave) -> bool { let V::O(r) = self else { return false }; match k.clave() { K::S(s) => r.0.busca(s).is_some(), K::I(i) => if r.0.arr { i < r.0.l.borrow().len() } else { r.0.busca(S::de(&i.to_string())).is_some() } } }
    pub fn len(&self) -> usize { match self { V::O(r) if r.0.arr => r.0.l.borrow().len(), V::S(s) => s.txt().encode_utf16().count(), V::O(_) => 0, _ => falla(self, "length") } }
    pub fn lista(&self) -> Vec<V> { match self { V::O(r) => r.0.l.borrow().clone(), _ => falla(self, "recorrer") } }
    pub fn claves(&self) -> Vec<S> { match self { V::O(r) if r.0.arr => (0..self.len()).map(|i| S::de(&i.to_string())).collect(), V::O(r) => r.0.k.borrow().clone(), _ => falla(self, "claves") } }
    pub fn pares(&self) -> Vec<(S, V)> { self.claves().into_iter().zip(self.lista()).collect() }
    pub fn mete(&self, i: usize, v: V) { let V::O(r) = self else { falla(self, "agregar") }; r.0.l.borrow_mut().insert(i, v) }
    pub fn corta(&self, i: usize, n: usize) { let V::O(r) = self else { return }; let l = &mut *r.0.l.borrow_mut(); let i = i.min(l.len()); let f = i.saturating_add(n).min(l.len()); l.drain(i..f); }
}

/* ---------- Lo que en la app hace la página ---------- */
/// Comparación alfabética. shortcut: sin reglas de idioma completas (ignora tildes y mayúsculas); en la app la hace la página
pub fn alfabeto(a: &str, b: &str) -> f64 {
    let f = |s: &str| s.to_lowercase().chars().map(|c| match c { 'á' | 'à' | 'ã' | 'â' | 'ä' => 'a', 'é' | 'è' | 'ê' | 'ë' => 'e', 'í' | 'ï' | 'î' => 'i', 'ó' | 'ö' | 'ô' | 'õ' => 'o', 'ú' | 'ü' | 'û' => 'u', c => c }).collect::<String>();
    match f(a).cmp(&f(b)) { std::cmp::Ordering::Less => -1.0, std::cmp::Ordering::Greater => 1.0, _ => 0.0 }
}
/// Pide algo a la página (avisos, guardado). En nativo no hay página.
pub fn pagina(_: &str, _: &[V]) -> V { U }
pub fn ahora() -> f64 { std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0.0, |d| d.as_millis() as f64) }
