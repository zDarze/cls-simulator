//! Registro de partidos: últimos enfrentamientos, forma reciente y rachas anímicas.
use crate::{base::*, valor::*};
use crate::{arr, g, obj, s};

fn pone(o: &V, k: &V, v: V, max: usize) { let l = o.crea(k, || arr![]); l.ante(v); if l.len() > max { l.corta(max, usize::MAX); } }
#[allow(clippy::too_many_arguments)]
fn agrega(l: &V, h: &V, a: &V, hg: &V, ag: &V, pens: V, tn: &V, se: &V, cl: f64, tid: V) {
    let r = |x: &V, y: &V| { let (x, y) = (x.n(), y.n()); if x > y { "V" } else if x < y { "D" } else { "E" } }; let c = if cl != 0.0 { 1 } else { 0 }; let f = g!(l.form);
    pone(&f, h, arr![r(hg, ag), a, hg, ag, tn, se, c, &tid], 10); pone(&f, a, arr![r(ag, hg), h, ag, hg, tn, se, c, &tid], 10); pone(&g!(l.vs), &h2h_clave(h, a).into(), arr![h, hg, ag, pens.o(0), tn, se, tid], 5);
}
/// Registro; la primera vez se arma con los torneos que ya estaban guardados
pub fn registro() -> V {
    let d = db(); let l = g!(d.matchLog); if l.t() { return l; } let l = obj! { form: obj! {}, vs: obj! {} }; s!(d.matchLog = &l);
    for t in ordenada(&g!(d.tourns).lista(), |a, b| g!(a.created).no(0.0) - g!(b.created).no(0.0)) { let h = g!(t.hlog); if h.t() { for x in h.lista() { let (a, b) = (x.get(0), x.get(1)); agrega(&l, &a, &b, &x.get(2), &x.get(3), 0.into(), &g!(t.name), &g!(t.season), rivalidad(&a, &b), g!(t.id)); } } } l
}
pub fn anota(sm: &V, tn: &V, se: &V, tid: &V, pica: f64) { let (h, a) = (g!(sm.hid), g!(sm.aid)); agrega(&registro(), &h, &a, &g!(sm.hg), &g!(sm.ag), g!(sm.pens), tn, se, pica, tid.clone().o(0)); }
/// Cambia el resultado de un partido ya anotado
pub fn corrige(h: &V, a: &V, (vh, va): (&V, &V), (hg, ag): (f64, f64), tid: &V) {
    let l = registro(); let de = |o: V, k: &V| { let x = o.get(k); if x.t() { x.lista() } else { vec![] } };
    for (yo, el, v, n) in [(h, a, (vh, va), (hg, ag)), (a, h, (va, vh), (ag, hg))] { if let Some(x) = de(g!(l.form), yo).iter().find(|x| x.get(1) == *el && x.get(2) == *v.0 && x.get(3) == *v.1 && x.get(7) == *tid) { x.set(0usize, if n.0 > n.1 { "V" } else if n.0 < n.1 { "D" } else { "E" }.into()); x.set(2usize, n.0.into()); x.set(3usize, n.1.into()); } }
    if let Some(x) = de(g!(l.vs), &h2h_clave(h, a).into()).iter().find(|x| x.get(0) == *h && x.get(1) == *vh && x.get(2) == *va && x.get(6) == *tid) { x.set(1usize, hg.into()); x.set(2usize, ag.into()); }
}
/// Saca un partido del registro
pub fn olvida(h: &V, a: &V, (hg, ag): (&V, &V), tid: &V) {
    let l = registro(); let quita = |o: V, k: &V, f: &dyn Fn(&V) -> bool| { let x = o.get(k); if x.t() { if let Some(i) = x.lista().iter().position(f) { x.corta(i, 1); } } };
    quita(g!(l.form), h, &|x| x.get(1) == *a && x.get(2) == *hg && x.get(3) == *ag && x.get(7) == *tid); quita(g!(l.form), a, &|x| x.get(1) == *h && x.get(2) == *ag && x.get(3) == *hg && x.get(7) == *tid); quita(g!(l.vs), &h2h_clave(h, a).into(), &|x| x.get(0) == *h && x.get(1) == *hg && x.get(2) == *ag && x.get(6) == *tid);
}
/// Racha anímica (puntos de probabilidad, cantidad, resultado, con clásico). Desde 4 victorias o derrotas seguidas; un clásico la activa enseguida
pub fn racha(id: &V) -> (f64, usize, V, bool) {
    let f = g!((registro()).form).get(id); let f = if f.t() { f.lista() } else { vec![] }; let r = f.first().map_or(U, |x| x.get(0)); if !r.t() || r == "E" { return (0.0, 0, r.o(""), false); }
    let mut n = 0; let mut cl = false; while n < f.len() && f[n].get(0) == r { if f[n].get(6).t() { cl = true; } n += 1; } let mut p = if n >= 4 { mn(3.0, 2.0 + (n as f64 - 4.0) * 0.5) } else if cl { 2.0 } else { 0.0 }; if n >= 4 && cl { p += 1.0; } (if r == "V" { p } else { -p }, n, r, cl)
}
