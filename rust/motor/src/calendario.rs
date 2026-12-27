//! Calendario de una temporada: fases de cada formato y tramos.
//! Tramo = { cid, ph, from, to }. ph = clave de la fase; from / to = n.º de fecha o clave de ronda (0 = la primera / la última).
//! En los mata-mata la clave es la cantidad de cruces de la ronda (1 = final) y PRE es la fase previa, así el tramo sigue valiendo si cambia la cantidad de clubes
use crate::{avance::*, sistema::*, torneo::*, valor::*};
use crate::{arr, g, obj, s};
use std::collections::HashSet;

const PRE: usize = 999;
const ORD: [&str; 10] = ["Primera", "Segunda", "Tercera", "Cuarta", "Quinta", "Sexta", "Séptima", "Octava", "Novena", "Décima"];
type Claves = Vec<(usize, String)>;
fn fechas(n: usize, doble: bool) -> usize { if n < 2 { 0 } else { (if n % 2 == 1 { n } else { n - 1 }) * if doble { 2 } else { 1 } } }
fn claves_ko(n: usize) -> Claves { if n < 2 { return vec![]; } let mut o = if n.is_power_of_two() { vec![] } else { vec![(PRE, nombre_ronda(0, true))] }; let mut c = (1 << n.ilog2()) / 2; while c >= 1 { o.push((c, nombre_ronda(c, false))); c /= 2; } o }
pub fn claves_llave(n: usize, ult: &str) -> Claves { (0..n).map(|i| (i + 1, if i == n - 1 && n > 1 { ult.into() } else { format!("{} ronda", ORD.get(i).map_or_else(|| format!("{}.ª", i + 1), |x| x.to_string())) })).collect() }
pub fn claves_v(l: &Claves) -> V { l.iter().map(|(a, b)| arr![*a, b]).collect::<Vec<V>>().into() }
/// Clubes que juega (o va a jugar) una competición del sistema
pub fn cuantos_clubes(y: &V, c: &V) -> usize { let id = g!(c.id); let t = torneo_de(y, &id); if t.t() { g!(t.teams).len() } else if g!(c.mode) == "links" { g!(y.links).filtra(|l| g!(l.type) == "clas" && g!(l.to) == id).iter().map(|l| puestos_clasif(l).len()).sum() } else { g!(c.teams).len() } }
#[derive(Clone)]
pub struct Fase { k: &'static str, nombre: &'static str, si: usize, n: usize, claves: Option<Claves>, gr: Option<usize>, br: Option<&'static str> }
impl Fase { pub fn v(&self) -> V { let o = obj! { k: self.k, name: self.nombre, si: self.si }; match &self.claves { Some(c) => s!(o.keys = claves_v(c)), None => s!(o.n = self.n) } if let Some(x) = self.gr { s!(o.g = x); } if let Some(b) = self.br { s!(o.br = b); } o } /// En qué etapa se juega y cuántas fechas lleva
    pub fn largo(&self) -> (usize, usize) { (self.si, self.total()) }
    fn total(&self) -> usize { self.claves.as_ref().map_or(self.n, |c| c.len()) } }
/// Fases que se pueden poner en el calendario
pub fn fases(y: &V, c: &V) -> Vec<Fase> {
    let t = torneo_de(y, &g!(c.id)); let cf = if t.t() { g!(t.cfg) } else { g!(c.cfg) }; let n = cuantos_clubes(y, c); let sz = |n: usize, g: usize| n.div_ceil(g.max(1)); let st = |i: usize| if t.t() { g!(t.stages[i]) } else { U }; let (d1, d2) = (g!(cf.double).t(), g!(cf.double2).t()); let num = |v: V| v.i();
    let d = |k, nombre, si: usize, n: usize| Fase { k, nombre, si, n: { let x = st(si); if x.t() && g!(x.rounds).t() { g!(x.rounds).len() } else { n } }, claves: None, gr: None, br: None }; let ko = |k, nombre, si: usize, n: usize| Fase { k, nombre, si, n: 0, claves: Some(claves_ko({ let x = st(si); if x.t() { g!(x.teams).len() } else { n } })), gr: None, br: None };
    let grupos = || { let gr = if g!(cf.groupSize).t() { (n as f64 / g!(cf.groupSize).n()).ceil().max(2.0) as usize } else { g!(cf.groups).no(2.0) as usize }; (gr, if g!(cf.qualTotal).t() { gr.max(num(g!(cf.qualTotal))) } else { g!(cf.advFirst).no(1.0) as usize * gr + num(g!(cf.advThirds)) }) };
    let mut l = match g!(cf.format).s().txt() {
        "liga" => vec![d("reg", "Liga", 0, fechas(n, d1))],
        "dividida" => { let h = n.div_ceil(2); let v = vuelta_dividida(&cf); let (a, b) = (fechas(h, v), fechas(n - h, v)); let m = |k, nombre, n, i| Fase { k, nombre, si: 1, n, claves: None, gr: Some(i), br: None }; vec![d("reg", "Fase regular", 0, fechas(n, d1)), d("both", "Las dos mitades", 1, a.max(b)), m("top", "Mitad superior", a, 0), m("bot", "Mitad inferior", b, 1)] }
        "copa" => vec![ko("ko", "Copa", 0, n)],
        "apcl" => { let mut l = vec![d("ap", "Apertura", 0, fechas(n, d1)), d("cl", "Clausura", 1, fechas(n, d1))]; if g!(cf.apFinal).t() { l.push(ko("ko", "Final Apertura / Clausura", 2, 2)); } l }
        "playoff" => { let z = g!(cf.zones).i().max(1); let q = num(g!(cf.qual)); vec![d("reg", if z > 1 { "Fase zonal" } else { "Fase regular" }, 0, fechas(sz(n, z), d1)), ko("ko", "Playoffs", 1, n.min(if z > 1 { (q / z).max(1) * z } else { q }))] }
        "champions" => vec![d("sw", "Liga suiza", 0, (g!(cf.swissM).no(8.0) as usize).min(n.saturating_sub(1))), ko("ko", "Mata-mata", 1, n.min(num(g!(cf.qual))))],
        "doble" => { let mut p = 4; while p < n { p *= 2; } let q = p.ilog2() as usize; let m = |k: &'static str, nombre, c| Fase { k, nombre, si: 0, n: 0, claves: Some(c), gr: None, br: Some(k) }; vec![m("W", "Rueda de ganadores", claves_llave(q, "Final de ganadores")), m("L", "Rueda de perdedores", claves_llave(2 * q - 2, "Final de perdedores")), m("F", "Final total", vec![(1, "Final total".into())])] }
        "copagrupos" => { let (x, q) = grupos(); vec![d("gr", "Fase de grupos", 0, fechas(sz(n, x), d1)), ko("ko", "Eliminación directa", 1, q)] }
        "gruposliguilla" => { let (x, q) = grupos(); vec![d("gr", "Fase de grupos", 0, fechas(sz(n, x), d1)), d("lg", "Liguilla final", 1, fechas(q, d2))] }
        "dosgrupos" => { let x = doble_grupo(&cf, n); let (g1, g2, q1, q2) = (g!(x.g1).i(), g!(x.g2).i(), g!(x.q1).i(), g!(x.q2).i()); let mut l = vec![d("gr", "Primera fase de grupos", 0, fechas(sz(n, g1), d1)), d("g2", if g2 > 1 { "Segunda fase de grupos" } else { "Grupo final" }, 1, fechas(sz(q1, g2), d2))]; if q2 > 0 { l.push(ko("ko", "Eliminación directa", 2, q2)); } l }
        _ => vec![],
    };
    if l.len() > 1 { l.push(Fase { k: "all", nombre: "Todo el torneo", si: 0, n: 0, claves: None, gr: None, br: None }); } l
}
/// Completa un tramo. Los calendarios anteriores a la 0.9.8 guardaban { stage, upTo }: se pasan a fase y fechas
pub fn completa_tramo(y: &V, e: &V) {
    if g!(e.cid) == "__promo" { return; } let c = comp(y, &g!(e.cid)); if !c.t() { return; } let l = fases(y, &c);
    if g!(e.stage).hay() { let (q, u) = (g!(e.stage), g!(e.upTo)); let p = if g!(c.cfg.format) == "doble" { None } else { l.iter().find(|x| q == x.si as f64 && x.k != "all") }; s!(e.ph = p.or(l.last()).map_or("all", |x| x.k)); s!(e.from = 0); s!(e.to = match p { Some(p) if u.t() => match &p.claves { Some(c) => V::from(c.get(u.i().wrapping_sub(1)).map_or(0, |x| x.0)), None => u }, _ => 0.into() }); e.borra("stage"); e.borra("upTo"); }
    let ph = g!(e.ph); if !l.is_empty() && !l.iter().any(|p| ph == p.k) { s!(e.ph = l[0].k); s!(e.from = 0); s!(e.to = 0); }
}
/// Tramo ubicado en su fase: total de fechas o rondas y posiciones (desde 0) que cubre. `i1` es -1 si la fase está vacía
pub struct Tramo { c: V, p: Fase, i0: i64, i1: i64, op: Claves }
impl Tramo { pub fn v(&self) -> V { obj! { c: &self.c, p: self.p.v(), n: self.op.len(), i0: self.i0 as f64, i1: self.i1 as f64, opts: claves_v(&self.op) } } }
pub fn tramo(y: &V, e: &V) -> Option<Tramo> {
    let c = comp(y, &g!(e.cid)); if !c.t() { return None; } completa_tramo(y, e); let ph = g!(e.ph); let p = fases(y, &c).into_iter().find(|x| ph == x.k)?; let op: Claves = p.claves.clone().unwrap_or_else(|| (1..=p.n).map(|i| (i, format!("Fecha {i}"))).collect()); let n = op.len() as i64; if n == 0 { return Some(Tramo { c, p, i0: 0, i1: -1, op }); }
    let baja = p.k == "ko"; let en = |v: V| { let v = v.n(); op.iter().position(|o| if baja { o.0 as f64 <= v } else { o.0 as f64 >= v }).map_or(n - 1, |i| i as i64) }; let (a, b) = (g!(e.from), g!(e.to)); let i0 = if a.t() { en(a) } else { 0 }; let i1 = i0.max(if b.t() { en(b) } else { n - 1 }); Some(Tramo { c, p, i0, i1, op })
}
/// Texto de un tramo: “Liga · fechas 1 a 10”
pub fn texto(y: &V, e: &V) -> String {
    if g!(e.cid) == "__promo" { return "Promociones".into(); } let Some(z) = tramo(y, e) else { return "?".into() }; let f = g!((z.c).cfg.format); let mut t = g!((z.c).name).txt(); if !((z.p.k == "reg" && f == "liga") || (z.p.k == "ko" && f == "copa")) { t += " · "; t += z.p.nombre; }
    let Some(a) = z.op.get(z.i0 as usize) else { return t }; let b = &z.op[z.i1 as usize]; if z.p.claves.is_some() { if z.op.len() < 2 { return t; } return format!("{t} · {}{}", a.1, if z.i0 == z.i1 { String::new() } else { format!(" a {}", b.1.to_lowercase()) }); } if z.i0 == z.i1 { format!("{t} · fecha {}", a.0) } else { format!("{t} · fechas {} a {}", a.0, b.0) }
}
/// Situación de un tramo: { blocked } si la competición no empezó, { done } si ya se jugó, o { nm: { st, M, ri, ok } } con el próximo partido.
/// ok = qué partidos de esa fecha entran en el tramo: { g } un grupo, { ids } cruces de la doble eliminación. Lo que haga falta de fases anteriores se juega antes
pub fn situacion(y: &V, e: &V) -> V {
    let c = comp(y, &g!(e.cid)); if !c.t() { return obj! { done: true }; } let z = tramo(y, e); let t = torneo_de(y, &g!(c.id)); if !t.t() { return obj! { blocked: true, c: c }; } let fin = || obj! { done: true, T: &t, c: &c }; let Some(z) = z else { return fin() }; if g!(t.done).t() { return fin(); }
    let si = g!(t.si).i(); let p = &z.p; if p.k == "all" || si < p.si { return match siguiente(&t) { Some(x) => obj! { T: &t, c: &c, nm: sig_v(Some(x)) }, None => fin() }; } if si > p.si { return fin(); } let st = g!(t.stages[p.si]);
    let busca = |a: i64, b: i64, ok: V, f: &dyn Fn(&V) -> bool| { for ri in a..=b { if let Some(m) = de_ronda(&st, ri as usize).into_iter().find(|m| f(m) && se_juega(&t, &st, m)) { return obj! { T: &t, c: &c, nm: obj! { st: &st, M: m, ri: ri as f64, ok: ok } }; } } fin() };
    if let Some(br) = p.br { // las rondas dependen de otras llaves: se juegan también los cruces de los que salen sus clubes
        let ns = g!(st.nodes).lista(); let mut n: HashSet<usize> = HashSet::new(); let mut pila: Vec<usize> = ns.iter().filter(|x| { let r = g!(x.rd).n() as i64; g!(x.br) == br && r > z.i0 && r <= z.i1 + 1 }).map(|x| g!(x.id).i()).collect(); while let Some(i) = pila.pop() { if n.insert(i) { for q in [g!((ns[i]).a.n), g!((ns[i]).b.n)] { if q.hay() { pila.push(q.i()); } } } }
        let l: Vec<V> = n.iter().map(|i| (*i).into()).collect(); return busca(0, cuantas_rondas(&st) as i64 - 1, obj! { ids: l }, &|m| n.contains(&g!(m.node).i()));
    }
    let ro = g!(st.rounds).lista(); if p.claves.is_some() { let u = z.op[z.i1 as usize].0; let b = ro.iter().rposition(|r| (if g!(r.pre).t() { PRE } else { g!(r.ties).len() }) >= u).map_or(-1, |i| i as i64); return busca(0, b, U, &|_| true); }
    busca(z.i0, z.i1.min(ro.len() as i64 - 1), p.gr.map_or(Nul, |x| obj! { g: x }), &|m| p.gr.is_none_or(|x| g!(m.g) == x as f64))
}
fn tramos_de(y: &V, c: &V) -> Vec<V> { let id = g!(c.id); let l = g!(y.cal); if l.t() { l.filtra(|e| g!(e.cid) == id) } else { vec![] } }
/// Fechas o rondas de una competición que ningún tramo cubre
pub fn sin_cubrir(y: &V, c: &V) -> Vec<V> {
    let es = tramos_de(y, c); if es.is_empty() { return vec![]; } for e in &es { completa_tramo(y, e); if g!(e.ph) == "all" { return vec![]; } } let hay = |q: &str| es.iter().any(|e| g!(e.ph) == q); let mitad = |q: &str| q == "top" || q == "bot"; let partida = hay("top") || hay("bot");
    fases(y, c).iter().filter(|p| p.k != "all" && if p.k == "both" { !partida } else { !mitad(p.k) || partida }).filter_map(|p| { let mut v = HashSet::new(); for e in &es { let q = g!(e.ph); if q == p.k || (mitad(p.k) && q == "both") { let z = tramo(y, e).unwrap(); v.extend(if z.p.k == "ko" { 0 } else { z.i0 }..=z.i1); } } let l: Vec<V> = (0..p.total() as i64).filter(|i| !v.contains(i)).map(|i| V::N(i as f64)).collect(); if l.is_empty() { None } else { Some(obj! { p: p.v(), idx: l }) } }).collect()
}
/// Tramo siguiente de una competición: sigue donde terminó el último que tiene en el calendario
pub fn tramo_nuevo(y: &V, c: &V) -> V {
    let l: Vec<Fase> = fases(y, c).into_iter().filter(|p| !["all", "top", "bot"].contains(&p.k)).collect(); let z = tramos_de(y, c).last().and_then(|e| tramo(y, e)); let nuevo = |ph: &str, de: usize| obj! { cid: g!(c.id), ph: ph, from: de, to: 0 }; if l.is_empty() { return nuevo("all", 0); }
    if let Some(z) = &z { if z.i1 < z.op.len() as i64 - 1 { return nuevo(z.p.k, z.op[(z.i1 + 1) as usize].0); } } let i = z.and_then(|z| l.iter().position(|p| p.si == z.p.si && p.br == z.p.br)).map_or(0, |i| i + 1); nuevo(l.get(i).unwrap_or(&l[0]).k, 0)
}
/// Pone el calendario en el primer tramo que todavía tiene algo por jugar
pub fn reubica(y: &V) { let l = g!(y.cal).lista(); let i = if empezo(y) { l.iter().position(|e| if g!(e.cid) == "__promo" { !g!(y.promo).t() || !pendientes(y).is_empty() } else { !g!((situacion(y, e)).done).t() }).unwrap_or(l.len()) } else { 0 }; s!(y.calI = i); }
