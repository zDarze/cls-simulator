//! Cansancio entre partidos. Se guarda en el campeonato (y.can) o, si el torneo es suelto, en el torneo (t.can):
//! `{ jugador: [cansancio al terminar su último partido, día en que lo jugó] }`, de 0 (entero) a 100 (agotado).
//! Los días salen del calendario: la competición más larga juega una fecha por semana y las demás se reparten en la misma temporada, así una copa entre semana deja menos descanso.
use crate::{avance::*, calendario, sistema::*, valor::*};
use crate::{arr, g, k, obj, s};

/// Se activa o desactiva por campeonato; en un torneo suelto, en su configuración
pub fn activo(t: &V) -> bool { let y = sistema_de(t); (if y.t() { g!(y.fatiga) } else { g!(t.cfg.fatiga) }) != false }
/// Fechas que ya pasaron en un torneo, contando ida y vuelta por separado
fn fecha(t: &V, st: &V, m: &V) -> f64 {
    let ko = |st: &V| { let ty = g!(st.type); ty == "ko" || ty == "de" }; let doble = |st: &V| if ko(st) && g!(st.legs) == 2.0 { 2.0 } else { 1.0 }; let i = g!(t.si).i() as usize; let antes: f64 = g!(t.stages).lista().iter().take(i).map(|s| cuantas_rondas(s) as f64 * doble(s)).sum();
    antes + if ko(st) { ronda_actual(st) as f64 * doble(st) + if g!(m.leg) == 2.0 { 1.0 } else { 0.0 } } else { let l = g!(st.M).columnas([(k!("r"), Some(k!("hg")))]); let j = l.iter().filter(|x| x[0].hay()).count(); (j * cuantas_rondas(st) / l.len().max(1)) as f64 }
}
/// Día de la temporada en que se juega un partido
pub fn dia(t: &V, st: &V, m: &V) -> f64 {
    let y = sistema_de(t); if y.t() { let h = g!(y.hoy); if h.hay() { return h.n(); } } /* en una carrera cada partido tiene su día */ let f = fecha(t, st, m); if !y.t() { return f * if cuantas_rondas(st) > 10 { 7.0 } else { 4.0 }; }
    let n = { let x = g!(y.canN); if x.t() { x } else { let x = obj! {}; let mut top = 1.0; for c in g!(y.comps).lista() { let mut por: Vec<f64> = vec![0.0; 8]; for f in calendario::fases(&y, &c) { let (i, n) = f.largo(); if i < 8 { por[i] = mx(por[i], n as f64); } } let n: f64 = por.iter().sum(); top = mx(top, n); x.set(&g!(c.id), V::N(mx(1.0, n))); } x.set("top", V::N(top)); s!(y.canN = &x); x } };
    let top = g!(n.top).n(); let c = g!(t.comp); if !c.t() { return (top + f) * 7.0; } red(f / mx(f + 1.0, n.get(&c).no(top)) * top * 70.0) / 10.0
}
fn donde(t: &V) -> V { let y = sistema_de(t); if y.t() { y } else { t.clone() } }
/// Lo que queda del cansancio después de unos días. En una carrera (`real`) los días son los del calendario. Los jóvenes se recuperan antes que los veteranos
fn queda(c: f64, dias: f64, edad: f64, real: bool) -> f64 { let d = if real { mx(0.0, dias) } else if dias < 2.0 { 3.0 } else { dias }; let x = c * exp(-0.14 * entre(1.0 - (edad - 25.0) * 0.02, 0.7, 1.15) * d); if x < 1.0 { 0.0 } else { red(x * 10.0) / 10.0 } }
/// Cansancio de un plantel en un día: { jugador: cansancio }. Sin día, en la última fecha jugada
pub fn de(t: &V, pl: &V, dia: Option<f64>) -> V {
    let o = obj! {}; let y = donde(t); let m = g!(y.can); if !m.t() || !activo(t) { return o; } let real = g!(y.hoy).hay(); let hoy = dia.or(if real { Some(g!(y.hoy).n()) } else { None }).unwrap_or_else(|| m.pares().iter().map(|x| x.1.get(1).n()).fold(0.0, mx) + 3.0);
    for [id, edad] in pl.columnas([(k!("id"), None), (k!("age"), None)]) { let x = m.get(&id); if x.t() { let c = queda(x.get(0).n(), hoy - x.get(1).n(), edad.no(25.0), real); if c > 0.0 { o.set(&id, V::N(c)); } } } o
}
/// Anota el esfuerzo del partido: minutos por la intensidad de la actitud
pub fn registra(t: &V, sm: &V) {
    let hoy = g!(sm.ctx.dia); if hoy.nada() || !activo(t) { return; } let hoy = hoy.n(); let real = g!((donde(t)).hoy).hay(); let m = donde(t).crea(k!("can"), || obj! {});
    for [p, car, edad] in g!(sm.players).columnas([(k!("pid"), None), (k!("car"), None), (k!("age"), None)]) { let x = m.get(&p); let antes = if x.t() { queda(x.get(0).n(), hoy - x.get(1).n(), edad.no(25.0), real) } else { 0.0 }; m.set(&p, arr![red(mn(100.0, antes + car.n() * 0.45) * 10.0) / 10.0, hoy]); }
}
/// La pretemporada deja a todos enteros
pub fn temporada_nueva(y: &V) { y.borra("can"); y.borra("canN"); }
