//! Registro de partidos: últimos enfrentamientos, forma reciente y rachas anímicas.
use crate::{base::*, valor::*};
use crate::{arr, g, k, obj, s};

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
pub fn anota(sm: &V, tn: &V, se: &V, tid: &V) { let (h, a) = (g!(sm.hid), g!(sm.aid)); agrega(&registro(), &h, &a, &g!(sm.hg), &g!(sm.ag), g!(sm.pens), tn, se, rivalidad(&h, &a), tid.clone().o(0)); }
/// Racha anímica (puntos de probabilidad, cantidad, resultado, con clásico). Desde 4 victorias o derrotas seguidas; un clásico la activa enseguida
pub fn racha(id: &V) -> (f64, usize, V, bool) {
    let f = g!((registro()).form).get(id); let f = if f.t() { f.lista() } else { vec![] }; let r = f.first().map_or(U, |x| x.get(0)); if !r.t() || r == "E" { return (0.0, 0, r.o(""), false); }
    let mut n = 0; let mut cl = false; while n < f.len() && f[n].get(0) == r { if f[n].get(6).t() { cl = true; } n += 1; } let mut p = if n >= 4 { mn(3.0, 2.0 + (n as f64 - 4.0) * 0.5) } else if cl { 2.0 } else { 0.0 }; if n >= 4 && cl { p += 1.0; } (if r == "V" { p } else { -p }, n, r, cl)
}
