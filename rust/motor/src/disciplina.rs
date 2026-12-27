//! Bajas: lesiones y suspensiones. Quién no puede jugar, por qué y cuántas fechas le faltan.
//!
//! El registro vive en el campeonato (y.disc) o, si el torneo es suelto, en el torneo (t.disc):
//! `{ les: [{ p, c, n, k, d, t, q }], sus: [{ p, c, n, k, m, t, q }], juv: { club: [jugadores] } }`
//! p jugador, c club, n nombre, k competición, d diagnóstico, m motivo, t fechas totales, q fechas que faltan.
//! Todo lo que pasó, también lo ya cumplido, queda en `h: { jugador: [[temporada, l | s, fechas, qué fue, competición]] }`: lo muestra la ficha.
//! En una carrera, las lesiones del club propio duran días: llevan `fin` (día del alta) y las lleva carrera-dia.js.
//! Las amarillas de cada edición se cuentan en t.am = { jugador: cantidad }.
use crate::{azar::*, base::*, economia::*, sistema::*, valor::*};
use crate::{arr, g, k, obj, s};
use std::collections::{HashMap, HashSet};

/* ---------- Reglas de cada competición ---------- */
pub struct Reglas { doble: f64, roja: (f64, f64), cada: f64, pub raras: bool }
/// Competición donde se cuentan y se cumplen las sanciones de un club: la del torneo o, en promociones y reducidos, la liga de ese club
fn clave(t: &V, id: &V) -> V { let y = sistema_de(t); let c = g!(t.comp); if !y.t() { return g!(t.key); } if c.t() { return c; } let l = liga(&y, id); if l.t() { g!(l.id) } else { g!(t.key) } }
fn liga(y: &V, id: &V) -> V { g!(y.comps).halla(|c| !es_copa(c) && { let t = torneo_de(y, &g!(c.id)); (if t.t() { g!(t.teams) } else { g!(c.teams) }).tiene(id) }) }
/// Se leen de la competición tal como está ahora, así un cambio vale desde el partido siguiente
pub fn reglas(t: &V, k: &V) -> Reglas {
    let y = sistema_de(t); let c = if y.t() { comp(&y, k) } else { U }; let f = if c.t() { g!(c.cfg) } else { g!(t.cfg) }; let de = |k: S, d: f64, tope: f64| entre(red(f.get(k).nd(d)), 0.0, tope).max(0.0); let (a, b) = (de(k!("susR1"), 1.0, 20.0), de(k!("susR2"), 3.0, 20.0));
    Reglas { doble: de(k!("susYY"), 1.0, 20.0), roja: (mn(a, b), b), cada: de(k!("susAm"), 5.0, 30.0), raras: g!(f.raras) != false }
}
pub fn reglas_v(t: &V, k: &V) -> V { let r = reglas(t, k); obj! { yy: r.doble, r1: r.roja.0, r2: r.roja.1, am: r.cada, raras: r.raras } }
/// Fechas por una roja directa según lo que la causó: juego brusco leve, juego peligroso o agresión
fn por_roja((a, b): (f64, f64), why: &str) -> f64 { red(a + (b - a) * match why { "una falta dura" | "mano deliberada" | "un empujón" => 0.0, "una plancha peligrosa" | "un rodillazo" => 0.5, _ => 1.0 }) }

/* ---------- Diagnósticos ---------- */
type Parte = [(&'static str, f64, f64); 4];
/// Por tipo de jugada, de leve a grave: diagnóstico y fechas mínimas y máximas
const PARTES: [Parte; 4] = [
    [("sobrecarga muscular", 1.0, 1.0), ("contractura", 1.0, 2.0), ("desgarro", 3.0, 5.0), ("desgarro grave", 6.0, 9.0)], [("calambres", 1.0, 1.0), ("fatiga muscular", 1.0, 2.0), ("distensión", 2.0, 4.0), ("desgarro en el gemelo", 4.0, 6.0)],
    [("contusión", 1.0, 1.0), ("traumatismo", 2.0, 3.0), ("fisura", 4.0, 6.0), ("fractura", 8.0, 14.0)], [("esguince leve", 1.0, 2.0), ("esguince de rodilla", 3.0, 5.0), ("lesión de meniscos", 6.0, 10.0), ("rotura de ligamentos cruzados", 16.0, 25.0)],
];
/// La gravedad depende de la jugada, la edad, el cansancio y si siguió jugando lesionado
fn diagnostica(tipo: usize, edad: f64, agravada: bool, can: f64) -> (&'static str, f64) {
    let q = entre(1.0 + (edad - 25.0) * 0.03, 0.75, 1.6) * (1.0 + can / 160.0) * if agravada { 2.0 } else { 1.0 }; let r = rnd(); let (d, a, b) = PARTES[tipo.min(3)][r.peso(&[46.0, 32.0 * q, 17.0 * q * q, 5.0 * q * q * q]).unwrap()]; (d, r.int(a, b))
}

/* ---------- Registro ---------- */
fn vacio() -> V { obj! { les: arr![], sus: arr![], juv: obj! {} } }
/// Registro de bajas de un torneo. Si es la primera fecha de un torneo suelto, trae las suspensiones que quedaron pendientes en su edición anterior
pub fn registro(t: &V, crea: bool) -> V {
    let y = sistema_de(t); let d = if y.t() { y.clone() } else { t.clone() }; let x = g!(d.disc); if x.t() { return x; } let nuevo = || { let n = vacio(); s!(d.disc = &n); n };
    if !y.t() && !g!(t.played).t() {
        let (key, id, te) = (g!(t.key), g!(t.id), g!(t.teams)); let l = torneos(); let f = l.columnas([(k!("key"), None), (k!("done"), None), (k!("sys"), None), (k!("id"), None)]); let i = f.iter().rposition(|x| x[0] == key && x[1].t() && !x[2].t() && x[3] != id);
        if let Some(i) = i { let s = l.get(i).get(k!("disc")).sub(k!("sus")); if s.t() { let q: Vec<V> = s.lista().iter().filter(|x| g!((x).q).n() > 0.0 && te.tiene(&g!((x).c))).map(V::clona).collect(); if !q.is_empty() { let n = nuevo(); s!(n.sus = q); return n; } } }
    } if crea { nuevo() } else { U }
}
/// El plantel del campeonato lleva una copia de las fechas de lesión: la usan el valor, los gastos médicos y las listas de jugadores
fn espejo(y: &V, club: &V, p: &V, q: f64) { if !y.t() { return; } let l = if g!(y.eco).t() { g!((plantel_de(y, club)).players) } else { g!(y.sq).sub(club).sub(k!("players")) }; if l.t() { let j = por_id(&l, p); if j.t() { s!(j.inj = q); } } }
/// Da el alta a un jugador
pub fn cura(d: &V, club: &V, p: &V) { let x = g!(d.disc); if x.t() { s!(x.les = g!(x.les).filtra(|e| g!(e.p) != *p)); } espejo(d, club, p, 0.0); }
/// Pone una lesión de `f` fechas, o le da el alta si es 0
pub fn lesiona(y: &V, id: &V, p: &V, f: f64) {
    let i = g!(p.id); cura(y, id, &i); if f <= 0.0 { return; } let d = y.crea(k!("disc"), vacio); let tx = PARTES.iter().flatten().filter(|x| x.1 <= f).max_by(|a, b| a.2.total_cmp(&b.2)).map_or("contusión", |x| x.0); let co = liga(y, id); let co = if co.t() { g!(co.id) } else { Nul };
    g!(d.les).push(obj! { p: &i, c: id, n: g!(p.name), k: &co, t: f, q: f, d: tx }); d.crea(k!("h"), || obj! {}).crea(&i, || arr![]).push(arr![anio(y), "l", f, tx, co]); espejo(y, id, &i, f);
}

/* ---------- Antes del partido ---------- */
/// Los que no pueden jugar este partido: todos los lesionados y los suspendidos en esta competición
fn fuera(t: &V, id: &V, pl: &[S]) -> HashSet<S> {
    let d = registro(t, false); let mut f = HashSet::new(); if !d.t() { return f; } let (les, sus) = (g!(d.les), g!(d.sus)); if les.len() + sus.len() == 0 { return f; } let co = clave(t, id); let en: HashSet<S> = pl.iter().copied().collect();
    for (l, todas) in [(les, true), (sus, false)] { for (i, [p, c, q, k]) in l.columnas([(k!("p"), None), (k!("c"), None), (k!("q"), None), (k!("k"), None)]).into_iter().enumerate() {
        let p = p.s(); if !en.contains(&p) || !(q.n() > 0.0) { continue; } if c != *id { s!((l.get(i)).c = id); } if todas || k == co { f.insert(p); } // cambió de club: la baja va con él
    } } f
}
/// Club con los que pueden jugar este partido. A cada titular que falta lo cubre el mejor de su puesto y, si no se llega a 11 o no queda arquero, suben juveniles
pub fn disponibles(t: &V, c: &V) -> V {
    let pl = g!(c.players); let f: Vec<[V; 3]> = pl.columnas([(k!("id"), None), (k!("ovr"), None), (k!("pos"), None)]); if f.is_empty() { return c.clone(); } let ids: Vec<S> = f.iter().map(|x| x[0].s()).collect(); let mal = fuera(t, &g!(c.id), &ids); if mal.is_empty() && f.len() >= 11 { return c.clone(); }
    let mut l: Vec<V> = pl.lista().into_iter().zip(&ids).filter(|x| !mal.contains(x.1)).map(|x| x.0).collect(); let mut ficha: Vec<[V; 3]> = f.iter().zip(&ids).filter(|x| !mal.contains(x.1)).map(|x| x.0.clone()).collect();
    let arco = !ficha.iter().any(|x| x[2] == "ARQ") && f.iter().any(|x| x[2] == "ARQ"); let huecos: Vec<V> = f.iter().zip(&ids).filter(|x| mal.contains(x.1)).map(|x| x.0[2].clone()).filter(|p| *p != "ARQ").collect();
    if arco || l.len() < 11 { for p in suben(t, c, &ids, &mal, 11usize.saturating_sub(l.len()), arco, &huecos) { ficha.push([g!(p.id), g!(p.ovr), g!(p.pos)]); l.push(p); } }
    let mut ti = g!(c.starters).lista(); for x in f.iter().zip(&ids).filter(|x| mal.contains(x.1)).map(|x| x.0) { let Some(i) = ti.iter().position(|z| *z == x[0]) else { continue }; let b = ordenada(&ficha.iter().filter(|b| !ti.contains(&b[0])).collect::<Vec<_>>(), |a, b| b[1].n() - a[1].n()); if let Some(n) = b.iter().find(|b| b[2] == x[2]).or(b.first()) { ti[i] = n[0].clone(); } }
    let r = c.clona(); s!(r.players = l); s!(r.starters = ti); s!(r.baj = mal.len()); r
}
/// Juveniles para completar el equipo: los de la cantera y, si no alcanzan, otros nuevos que quedan anotados por si hacen falta de nuevo. No pasan al plantel
fn suben(t: &V, c: &V, ids: &[S], mal: &HashSet<S>, n: usize, arco: bool, huecos: &[V]) -> Vec<V> {
    let ac = g!(c.acad); let y = ac.sub(k!("youth")); let l = registro(t, true).crea(k!("juv"), || obj! {}).crea(&g!(c.id), || arr![]); let mut q = ordenada(&if y.t() { y.lista() } else { vec![] }, |a, b| g!(b.ovr).n() - g!(a.ovr).n()); q.extend(l.lista()); q.retain(|p| { let i = g!(p.id).s(); !mal.contains(&i) && !ids.contains(&i) });
    let nuevo = |pos: V| { let j = juveniles(c, &obj! { lv: ac.sub(k!("lv")).no(5.0) }, 1.0).pop().unwrap(); s!(j.pos = pos); l.push(&j); j }; let mut o = vec![]; let mut n = n;
    if arco { let i = q.iter().position(|p| g!(p.pos) == "ARQ"); o.push(match i { Some(i) => q.remove(i), None => nuevo("ARQ".into()) }); n = n.saturating_sub(1); } q.retain(|p| g!(p.pos) != "ARQ");
    for i in 0..n { o.push(if q.is_empty() { nuevo(huecos.get(i).cloned().unwrap_or_else(|| ["DEF", "MED", "DEL"][i % 3].into())) } else { q.remove(0) }); } o
}

/* ---------- Después del partido ---------- */
fn fechas(n: f64) -> String { format!("{n} fecha{}", if n == 1.0 { "" } else { "s" }) }
/// Cumple una fecha de las bajas de los dos clubes y anota las que dejó el partido
pub fn registra(t: &V, sm: &V) {
    let y = sistema_de(t); let kl = k_lesiones(); let ta = g!(sm.cards).columnas([(k!("pid"), None), (k!("s"), None), (k!("kind"), None), (k!("why"), None), (k!("name"), None), (k!("vic"), None)]); let le = { let l = g!(sm.les); if l.t() && kl > 0.0 { l.columnas([(k!("pid"), None), (k!("s"), None), (k!("kind"), None), (k!("ag"), None), (k!("name"), None), (k!("age"), None), (k!("can"), None)]) } else { vec![] } };
    for (lado, id) in [("h", g!(sm.hid)), ("a", g!(sm.aid))] {
        let co = clave(t, &id); let re = reglas(t, &co); let d = registro(t, false);
        if d.t() { for (q, les) in [(k!("les"), true), (k!("sus"), false)] {
            let l = d.get(q); let mut ya = HashSet::new(); let mut fin = false; for (i, [p, c, n, k]) in l.columnas([(k!("p"), None), (k!("c"), None), (k!("q"), None), (k!("k"), None)]).into_iter().enumerate() { if c != id || !(les || k == co) || (les && g!((l.get(i)).fin).hay()) || !ya.insert(p.s()) { continue; } let n = mx(0.0, n.n() - 1.0); s!((l.get(i)).q = n); fin |= n == 0.0; if les { espejo(&y, &id, &p, n); } } // con dos suspensiones en la misma competición, primero cumple una y después la otra
            if fin { d.set(q, l.filtra(|e| g!(e.q).n() > 0.0).into()); }
        } }
        let anota = |q: S, p: &V, n: &V, tx: &str, f: f64| { let e = obj! { p: p, c: &id, n: n, k: &co, t: f, q: f }; e.set(if q == k!("les") { k!("d") } else { k!("m") }, tx.into()); registro(t, true).get(q).push(e); /* historial para la ficha: [temporada, l o s, fechas, qué fue, competición] */ registro(t, true).crea(k!("h"), || obj! {}).crea(p, || arr![]).push(arr![if y.t() { anio(&y) } else { g!(t.season) }, if q == k!("les") { "l" } else { "s" }, f, tx, &co]); };
        let peso = |p: &V, f: f64| f >= 4.0 || (f >= 2.0 && figura(&y, &id, p)); let torneo = || { let c = comp(&y, &co); if c.t() { g!(c.name) } else { g!(t.name) } }; let mios = ta.iter().filter(|x| x[1] == lado); let doble: HashSet<S> = mios.clone().filter(|x| x[2] == "YY").map(|x| x[0].s()).collect();
        for [p, _, kind, why, n, vic] in mios {
            let why = why.s(); let (tx, f): (String, f64) = if *kind == "Y" { if re.cada == 0.0 || doble.contains(&p.s()) { continue; } let am = t.crea(k!("am"), || obj! {}); let v = am.get(p).no(0.0) + 1.0; let llega = v >= re.cada; am.set(p, V::N(if llega { 0.0 } else { v })); if !llega { continue; } (format!("{} amarillas", re.cada), 1.0) }
                else if *kind == "YY" { ("doble amarilla".into(), re.doble) } else if why == "una mordida" { ("morder a un rival".into(), rnd().int(8.0, 12.0)) } else { (format!("roja directa por {why}"), por_roja(re.roja, why.txt())) };
            if f <= 0.0 { continue; } anota(k!("sus"), p, n, &tx, f); if !y.t() { continue; } if vic.t() { noticia(&y, format!("Mordida en {}: {n} ({}) mordió a {vic} y recibió {} de suspensión.", torneo(), nom(&id), fechas(f)), "🦷", U); } else if peso(p, f) { noticia(&y, format!("{n} ({}) fue suspendido {} en {}: {tx}.", nom(&id), fechas(f), torneo()), "🟥", U); }
        }
        for [p, _, tipo, ag, n, edad, can] in le.iter().filter(|x| x[1] == lado) { let (dx, f) = diagnostica(tipo.i(), edad.no(25.0), ag.t(), can.no(0.0)); anota(k!("les"), p, n, dx, f); espejo(&y, &id, p, f); if y.t() && peso(p, f) { noticia(&y, format!("{n} ({}) se lesionó: {dx}, {} afuera.", nom(&id), fechas(f)), "🩹", U); } }
    }
}
/// Uno de los tres mejores de su plantel
fn figura(y: &V, id: &V, p: &V) -> bool { if !y.t() { return false; } let q = g!(y.sq).sub(id); let l = if q.t() { g!(q.players) } else { club(id).sub(k!("players")) }; if !l.t() { return false; } let j = por_id(&l, p); j.t() && { let o = g!(j.ovr).n(); medias(&l).iter().filter(|x| **x > o).count() < 3 } }

/* ---------- Temporada nueva ---------- */
/// Las suspensiones pendientes siguen en la próxima edición de su competición. Si el club cambió de división, se cumplen en la liga donde juega ahora
pub fn temporada_nueva(y: &V) {
    let d = g!(y.disc); if !d.t() { return; } s!(d.juv = obj! {}); let (les, sus) = (g!(d.les), g!(d.sus)); if les.len() + sus.len() == 0 { return; }
    let mut de: HashMap<S, V> = HashMap::new(); let sq = g!(y.sq); let mut ids = clubes(y); for q in g!(y.comps).lista() { let x = g!(q.teams).lista(); ids.extend(x); } if sq.t() { ids.extend(sq.claves().into_iter().map(V::S)); } // también los de copas que todavía no arrancaron
    for id in ids { let q = if sq.t() { sq.get(&id) } else { U }; let l = if q.t() { g!(q.players) } else { club(&id).sub(k!("players")) }; if l.t() { for [p] in l.columnas([(k!("id"), None)]) { de.insert(p.s(), id.clone()); } } }
    let sigue = |e: &V| { let c = de.get(&g!(e.p).s()); if let Some(c) = c { s!(e.c = c); } c.is_some() }; s!(d.les = les.filtra(sigue)); // los retirados y los que dejaron el campeonato salen del registro
    s!(d.sus = sus.filtra(|e| { if !sigue(e) { return false; } let (id, c) = (g!(e.c), comp(y, &g!(e.k))); if c.t() && (g!(c.mode) == "links" || es_copa(&c) || g!(c.teams).tiene(&id)) { return true; } let l = liga(y, &id); if l.t() { s!(e.k = g!(l.id)); } c.t() || l.t() }));
}
