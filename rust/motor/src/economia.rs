//! Economía de los clubes: valor y sueldo de los jugadores, cajas, canteras, presidentes, marcas y cuentas del año.
use crate::{avance::*, azar::*, base::*, mercado::*, sistema::*, valor::*};
use crate::{arr, g, k, obj, s};
use std::collections::{HashMap, HashSet};

fn rint(a: f64, b: f64) -> f64 { rnd().int(a, b) }
fn elige<T: Copy>(l: &[T]) -> T { *rnd().uno(l) }
/// Número fijo que sale de un texto
pub fn huella(t: &str) -> f64 { let mut h = 0i32; for c in t.chars() { let mut b = [0u16; 2]; h = h.wrapping_mul(31).wrapping_add(c.encode_utf16(&mut b)[0] as i32); } (h as i64).abs() as f64 }
/// Texto de una cantidad de plata: $1,2 M
pub fn plata(v: f64) -> String { let a = v.abs(); let s = if v < 0.0 { "-" } else { "" }; if a >= 1e9 { format!("{s}${} MM", fijo(a / 1e9, 2).replace('.', ",")) } else if a >= 1e6 { format!("{s}${} M", fijo(a / 1e6, if a >= 1e8 { 0 } else { 1 }).replace('.', ",")) } else if a >= 1e3 { format!("{s}${} K", num_txt(red(a / 1e3))) } else { format!("{s}${}", num_txt(red(a))) } }
pub fn por_nivel(l: &[V]) -> Vec<V> { let v: Vec<(V, f64)> = l.iter().map(|p| (p.clone(), g!(p.ovr).n())).collect(); ordenada(&v, |a, b| b.1 - a.1).into_iter().map(|x| x.0).collect() }
pub fn peor(l: Vec<V>) -> V { let mut m: Option<(f64, V)> = None; for p in l { let o = g!(p.ovr).n(); if m.as_ref().is_none_or(|x| o < x.0) { m = Some((o, p)); } } m.map_or(U, |x| x.1) }

/* ---------- Potencial y crecimiento ---------- */
const NIVELES: [(f64, f64, f64); 8] = [(1.0, 50.0, 0.0), (51.0, 70.0, 0.30), (71.0, 75.0, 0.25), (76.0, 80.0, 0.15), (81.0, 85.0, 0.07), (86.0, 90.0, 0.025), (91.0, 95.0, 0.001), (95.0, 99.0, 0.0001)];
/// Potencial al azar; con nivel de cantera mejoran las chances de los mejores
pub fn sortea_potencial(lvl: f64) -> f64 {
    let resto = 1.0 - NIVELES[1..].iter().fold(0.0, |a, t| a + t.2); let w: Vec<f64> = NIVELES.iter().enumerate().map(|(i, t)| { let mut x = if i == 0 { resto } else { t.2 }; if lvl != 0.0 { x *= exp((lvl - 8.0) * 0.17 * (i as f64 - 3.0)); if (lvl >= 9.0 && i == 0) || (lvl >= 14.0 && i == 1) { x = 0.0; } } x }).collect();
    let mut r = rnd().r() * w.iter().fold(0.0, |a, b| a + b); let mut n = 0; while n < w.len() - 1 { if r < w[n] { break; } r -= w[n]; n += 1; } rint(NIVELES[n].0, NIVELES[n].1)
}
/// Potencial de un jugador. Los que no lo tienen lo reciben la primera vez que hace falta
pub fn potencial(p: &V) -> f64 { let x = g!(p.pot); if x.hay() { return x.n(); } let (e, o) = (g!(p.age).n(), g!(p.ovr).n()); let v = if e >= 27.0 { o } else { mx(o, mn(sortea_potencial(0.0), o + if e <= 19.0 { 18.0 } else if e <= 22.0 { 12.0 } else { 6.0 })) }; s!(p.pot = v); v }
/// Velocidad de desarrollo de juveniles (Configuración; por defecto ×2)
fn k_juvenil() -> f64 { entre(g!((aj()).youthK).no(2.0), 0.5, 4.0) }
/// Cuánto crece un jugador en un año. Hasta los 21 se multiplica por la velocidad de desarrollo de juveniles
pub fn crece(p: &V) -> f64 { let pot = potencial(p); let (e, o) = (g!(p.age).n(), g!(p.ovr).n()); if o >= pot { return 0.0; } let mut x = if e <= 19.0 { rint(3.0, 7.0) } else if e <= 21.0 { rint(2.0, 4.0) } else if e <= 23.0 { rint(1.0, 2.0) } else { rint(0.0, 1.0) }; if e <= 21.0 { x = red(x * k_juvenil()); } if o >= 85.0 { x = red(x / 2.0); } mx(0.0, mn(x, pot - o)) }

/* ---------- Valor y sueldo ---------- */
/// media desde, media hasta, precio desde, precio hasta (millones)
const PRECIOS: [(f64, f64, f64, f64); 9] = [(1.0, 20.0, 0.05, 0.95), (21.0, 40.0, 1.0, 5.0), (41.0, 60.0, 6.0, 10.0), (61.0, 75.0, 11.0, 25.0), (76.0, 80.0, 26.0, 50.0), (81.0, 85.0, 51.0, 75.0), (86.0, 90.0, 76.0, 130.0), (91.0, 95.0, 131.0, 180.0), (96.0, 99.0, 212.0, 228.0)];
pub fn precio_base(o: f64) -> f64 { let t = PRECIOS.iter().find(|x| o <= x.1).unwrap_or(&PRECIOS[8]); 1e6 * (t.2 + (t.3 - t.2) * entre((o - t.0) / (t.1 - t.0), 0.0, 1.0)) }
/// Cuánto pesa el club en el precio: con grandeza 4 (la normal) no cambia; con 1 vale 30% menos y con 10, 60% más
fn k_club(id: &V) -> f64 { if id.t() { 0.6 + grandeza(id) * 0.1 } else { 1.0 } }
/// Valor de mercado: precio de su categoría ajustado por edad, potencial, contrato, lesión, importancia en el plantel (q, opcional) y grandeza del club (id, opcional)
pub fn valor(p: &V, q: &V, id: &V) -> f64 {
    let (e, o) = (g!(p.age).n(), g!(p.ovr).n()); let up = mx(0.0, potencial(p) - o); let mut v = precio_base(o); if g!(p.nat) != "XX" { v *= if e <= 21.0 { 1.0 + mn(0.35, up / 60.0) } else if e <= 27.0 { 1.0 + mn(0.2, up / 100.0) } else if e <= 30.0 { 0.95 } else if e <= 32.0 { 0.75 } else if e <= 34.0 { 0.5 } else { 0.3 }; }
    let c = g!(p.ctr); if c.hay() { v *= if c.n() <= 0.0 { 0.6 } else if c == 1.0 { 0.9 } else { 1.0 }; } let i = g!(p.inj).n(); if i > 0.0 { v *= mx(0.75, 1.0 - 0.03 * i); }
    if q.t() { let id = g!(p.id); v *= if g!(q.captain) == id { 1.1 } else if g!(q.starters).tiene(&id) { 1.05 } else { 0.92 }; } v *= k_club(id); mx(2e4, if v >= 1e6 { red(v / 1e5) * 1e5 } else { red(v / 1e4) * 1e4 })
}
fn sueldo_de(e: f64, o: f64) -> f64 { let f = if e <= 20.0 { 0.5 } else if e <= 22.0 { 0.75 } else if e <= 30.0 { 1.0 } else if e <= 33.0 { 0.85 } else { 0.55 }; mx(1e4, red(precio_base(o) * 0.055 * f / 1e3) * 1e3) }
/// El sueldo anual es una fracción del precio de su categoría: así sueldos, fichajes e ingresos se mueven en la misma escala en clubes chicos y grandes
pub fn sueldo(p: &V) -> f64 { sueldo_de(g!(p.age).n(), g!(p.ovr).n()) }
fn sueldos(q: &V) -> f64 { g!(q.players).columnas([(k!("age"), None), (k!("ovr"), None)]).iter().map(|x| sueldo_de(x[0].n(), x[1].n())).sum() }
/// Años de contrato que le quedan
pub fn contrato(p: &V) -> f64 { let c = g!(p.ctr); if c.hay() { return c.n(); } let n = 1.0 + huella(&g!(p.id).txt()) % 4.0; s!(p.ctr = n); n }
/// Masa salarial normal de un plantel de esa media. Todos los ingresos se miden contra esto, así cada club gana y gasta según su nivel
pub fn masa(m: f64) -> f64 { precio_base(entre(m, 1.0, 99.0)) * 0.055 * 19.5 }

/* ---------- Caja, presidente y cantera ---------- */
const LLEGO: [&str; 6] = ["Ganó las elecciones con el 62% de los votos", "Ganó por un estrecho margen (51%)", "Lista única, sin oposición", "Asumió tras la renuncia del anterior", "Ganó en segunda vuelta de socios", "Ganó con campaña de obras y estadio nuevo"];
const GESTION: [&str; 6] = ["", "Corrupto", "Malas decisiones", "Normal", "Buen presidente", "Potencia al club"];
/// Presidente al azar. Los problemas políticos (Configuración; por defecto 20%) marcan cuántos salen malos o corruptos; un club grande elige entre mejores candidatos, sobre todo después de una crisis
pub fn presidente(tam: f64, crisis: bool) -> V {
    let r = rnd(); let mal = entre(g!((aj()).polit).nd(20.0), 0.0, 100.0) / 100.0 * if tam > 0.7 { 0.7 } else { 1.0 } * if crisis { 0.5 } else { 1.0 }; let q = if r.si(mal) { if r.si(0.35) { 1.0 } else { 2.0 } } else { r.de(&[(3.0, 52.0), (4.0, 32.0), (5.0, 16.0)]).unwrap() };
    let nat = elige(&["AR", "AR", "UY", "BR", "ES"]); let n = nombre(&nat.into(), r); let e = rint(42.0, 76.0); let y = rint(0.0, 3.0); obj! { name: n, age: e, years: y, how: elige(&LLEGO), q: q }
}
fn anio_nuevo() -> V { obj! { sales: 0, buys: 0, acad: 0 } }
/// Cuentas de un club (las crea si no tiene)
pub fn cuentas(c: &V) -> V {
    let e = c.crea(k!("eco"), || obj! { cash: red(masa(media(c)) * rint(50.0, 110.0) / 100.0), debt: 0, last: Nul, hist: arr![], sponsors: arr![], status: "ok", warn: 0, ban: false, yr: anio_nuevo() });
    e.crea(k!("pres"), || presidente(f64::NAN, false)); e.crea(k!("yr"), anio_nuevo); if !(g!(e.rep).n() > 0.0) { let m = media(c); s!(e.rep = if m != 0.0 { m } else { 50.0 }); } e
}
pub fn cuentas_de(id: &V) -> V { cuentas(&club(id)) }
pub fn cantera(c: &V) -> V { c.crea(k!("acad"), || obj! { name: format!("Cantera de {}", g!(c.name)), lv: 5, youth: arr![], scouts: arr![] }) }
/// Nombre del nivel de una cantera
pub fn nivel_cantera(l: f64) -> &'static str { if l <= 3.0 { "Mala" } else if l <= 6.0 { "Básica" } else if l <= 8.0 { "Normal" } else if l <= 10.0 { "Buena" } else if l <= 13.0 { "Excelente" } else { "Élite" } }
/// Nacionalidades del plantel, sin los extraterrestres
fn nats(q: &V) -> Vec<V> { g!(q.players).columnas([(k!("nat"), None)]).into_iter().map(|[n]| n).filter(|n| *n != "XX").collect() }
/// País de un canterano nuevo, según los porcentajes elegidos en el campeonato (`cant`: { país: porcentaje }). Sin porcentajes, nada
fn de_cupos(y: &V) -> Option<V> { let c = y.sub(k!("cant")); if !c.t() { return None; } let l: Vec<(V, f64)> = c.pares().into_iter().map(|(k, v)| (k.into(), v.n())).filter(|x| x.1 > 0.0).collect(); rnd().de(&l) }
/// Lo mismo, o la nacionalidad de siempre si el campeonato no eligió porcentajes
pub fn nat_cantera(y: &V, siempre: impl FnOnce() -> V) -> V { de_cupos(y).unwrap_or_else(siempre) }
/// Campeonato con porcentajes en el que juega un club. shortcut: si juega en dos con porcentajes distintos vale el primero, porque la cantera es del club y no del campeonato
fn con_cupos(c: &V) -> V { let id = g!(c.id); g!((db()).systems).lista().into_iter().find(|y| g!(y.cant).t() && clubes(y).contains(&id)).unwrap_or(U) }
fn una_nat(l: &[V]) -> V { if l.is_empty() { "AR".into() } else { rnd().uno(l).clone() } }
pub fn juveniles(c: &V, a: &V, n: f64) -> Vec<V> {
    let y = con_cupos(c); let (ns, m, mut lv, big) = (nats(c), media(c), g!(a.lv).n(), g!(c.big).n()); let r = rnd(); let kq = k_ajuste(g!((aj()).youthQ)); if kq != 1.0 { lv += (kq - 1.0) * 6.0; if lv == 0.0 { lv = 0.01; } } let mut out = vec![]; // la calidad de Configuración equivale a mover hasta 6 niveles la cantera
    for _ in 0..mx(0.0, n) as usize {
        let nat = nat_cantera(&y, || una_nat(&ns)); let mut e = elige(&[15.0, 16.0, 16.0, 17.0, 17.0, 17.0, 18.0, 18.0, 19.0]); let pos = elige(&["ARQ", "DEF", "DEF", "DEF", "MED", "MED", "MED", "MED", "DEL", "DEL", "DEL"]);
        let mut pot = sortea_potencial(lv); if pot > m + 12.0 && r.si(0.88 - lv * 0.035) { pot = mx(1.0, m + rint(1.0, 12.0)); } // las joyas muy por encima del nivel del club son raras: cuanto mejor la cantera, menos
        let mut o = red(pot * (0.48 + 0.06 * (e - 15.0)) + lv * 0.8 + rint(-4.0, 4.0)); o = entre(mn(o, pot), 15.0, 80.0); pot = mx(pot, o);
        // en un club grande (grandeza 7 o más) algunos ya llegan listos: 10% con grandeza 7 y hasta 25% con 10
        if big >= 7.0 && r.si(0.1 + 0.05 * (big - 7.0)) { e = mx(e, 17.0); o = rint(70.0, 77.0); pot = entre(mx(pot, o + rint(4.0, 14.0)), 1.0, 95.0); }
        out.push(jugador(obj! { name: nombre(&nat, r), age: e, nat: nat, pos: pos, ovr: o, pot: pot, ctr: 3 }));
    } out
}
/// Cantidad de juveniles que aparecen (Configuración): 1 es lo normal
fn k_cantidad() -> f64 { k_ajuste(g!((aj()).youthN)) }
/// Lugares de una cantera: 14, o más si se pidió que aparezcan más juveniles
pub fn lugares() -> f64 { red(14.0 * mx(1.0, k_cantidad())) }
fn suma_juveniles(c: &V, a: &V, n: f64) { let mut y = g!(a.youth).lista(); let k = mn(n, lugares() - y.len() as f64); y.extend(juveniles(c, a, k)); s!(a.youth = y); }
/// Completa la cantera hasta lo normal para su nivel
pub fn llena_cantera(c: &V, a: &V) { let q = entre(red(6.0 + (g!(a.lv).n() - 1.0) * 8.0 / 14.0 + rint(-1.0, 1.0)), 6.0, 14.0); let q = red(q * k_cantidad()); suma_juveniles(c, a, mx(0.0, q - g!(a.youth).len() as f64)); }
/// Búsqueda de los ojeadores. Devuelve cuántos encontraron
pub fn busca_juveniles(c: &V, a: &V) -> usize { let k = 1.0 + (g!(a.scouts).lista().iter().map(|o| g!(o.lv).n()).sum::<f64>() / 3.0).floor() + rint(0.0, 1.0); let k = red(k * k_cantidad()); let n = g!(a.youth).len(); suma_juveniles(c, a, k); g!(a.youth).len() - n }
fn saca_juvenil(a: &V, y: &V) { let id = g!(y.id); s!(a.youth = g!(a.youth).filtra(|x| g!(x.id) != id)); }
/// Sube a un juvenil al plantel del editor y al del sistema
pub fn al_primero(c: &V, y: &V, sis: &V) { let p = y.copia(); p.borra("acad"); s!(p.ctr = 3); g!(c.players).push(p.copia()); let q = sis.sub(k!("sq")).sub(&g!(c.id)); if q.t() { g!(q.players).push(p.copia()); } saca_juvenil(&cantera(c), y); }
/// Juvenil que reemplaza a un jugador que se va
pub fn reemplazo_cantera(y: &V, cid: &V, viejo: &V) -> V {
    if !g!(y.eco).t() || y.crea(k!("useAcad"), || obj! {}).get(cid) == false { return Nul; } let a = club(cid).sub(k!("acad")); if !a.t() || g!(a.youth).len() == 0 { return Nul; }
    let l = por_nivel(&g!(a.youth).lista()); let pos = g!(viejo.pos); let x = l.iter().find(|x| g!(x.pos) == pos).unwrap_or(&l[0]); saca_juvenil(&a, x); let p = x.copia(); s!(p.ctr = 3); p
}

/* ---------- Tamaño y jerarquía ---------- */
/// Jerarquía de un club en el sistema: la media a la que tiende. Se mueve despacio, así que un éxito sostenido le cambia la historia
pub fn jerarquia(y: &V, id: &V) -> f64 { let b = y.crea(k!("base"), || obj! {}); let x = b.get(id); if x.hay() { return x.n(); } let m = media_sistema(y, id); b.set(id, m.into()); m }
pub type Tamano = HashMap<S, f64>;
pub fn tam(t: &Tamano, id: &V) -> f64 { t.get(&id.s()).copied().unwrap_or(f64::NAN) }
pub fn percentil(v: &[f64]) -> Vec<f64> { let mut o = v.to_vec(); o.sort_by(f64::total_cmp); let n = v.len(); v.iter().map(|x| if n < 2 { 0.5 } else { let a = o.partition_point(|y| y < x); let b = o.partition_point(|y| y <= x); (a as f64 + ((b - a) as f64 - 1.0) / 2.0) / (n as f64 - 1.0) }).collect() }
/// Tamaño de cada club (0 a 1) según jerarquía, socios y, si se editó, su Grandeza. `editor` = con los planteles del editor, antes de empezar
pub fn tamanos(y: &V, editor: bool) -> Tamano {
    let ids = clubes(y); let h = percentil(&ids.iter().map(|id| if editor { media_id(id) } else { jerarquia(y, id) }).collect::<Vec<_>>()); let cs: Vec<V> = ids.iter().map(club).collect(); let m = percentil(&cs.iter().map(|c| g!(c.members).no(0.0)).collect::<Vec<_>>());
    let kp = k_ajuste(g!((aj()).popK)); let (wh, wm) = if kp == 1.0 { (0.65, 0.35) } else { (1.0 - 0.35 * kp, 0.35 * kp) };
    ids.iter().enumerate().map(|(i, id)| { let b = g!((cs[i]).big); let z = h[i] * wh + m[i] * wm; (id.s(), if b.t() { z * 0.5 + (b.n() - 1.0) / 9.0 * 0.5 } else { z }) }).collect()
}
pub fn tamanos_v(t: &Tamano, y: &V) -> V { let o = obj! {}; for id in clubes(y) { o.set(&id, tam(t, &id).into()); } o }
/// Antes de empezar, el tamaño sale de los planteles del editor: todavía no hay jerarquía guardada en el sistema
pub fn tamano_inicial(y: &V) -> Tamano { let b = g!(y.base); tamanos(y, !b.t() || b.claves().is_empty()) }
fn nivel_inicial(t: f64) -> f64 { entre(red(2.0 + t * 10.0 + rnd().f(-1.6, 1.6)), 1.0, 15.0) }
/// Da cantera y presidente a los clubes que no tienen, al azar pero según su tamaño. inicio = la temporada está por empezar: la caja se calcula con el plantel definitivo
pub fn siembra(y: &V, inicio: bool) {
    let t = tamano_inicial(y); for id in clubes(y) {
        let c = club(&id); if !g!(c.acad).t() { s!(c.acad = obj! { name: format!("Cantera de {}", g!(c.name)), lv: nivel_inicial(tam(&t, &id)), youth: arr![], scouts: arr![] }); } let e = g!(c.eco);
        if !e.t() { let e = cuentas(&c); s!(e.pres = presidente(tam(&t, &id), false)); s!(e.fresh = true); } else if inicio && g!(e.fresh).t() { let (p, l) = (g!(e.pres), g!(e.sponsors)); c.borra("eco"); let e = cuentas(&c); s!(e.pres = p); s!(e.sponsors = l); }
    }
}
/// Vuelve a repartir canteras y presidentes
pub fn reparte(y: &V) { let t = tamano_inicial(y); for id in clubes(y) { let c = club(&id); s!(c.acad.lv = nivel_inicial(tam(&t, &id))); s!(c.eco.pres = presidente(tam(&t, &id), false)); } }

/// Premios sugeridos por competición, en millones. Se miden contra lo que cuesta una figura para los mejores clubes del torneo: ganar una liga importante paga buena parte de un fichaje caro.
/// { torneo: { v: { champ, p2, p3, base, asc, clas }, m: media de los mejores clubes } }
pub fn calibra(y: &V) -> V {
    let lindo = |v: f64| if v >= 10.0 { red(v) } else if v >= 1.0 { red(v * 2.0) / 2.0 } else { mx(0.1, red(v * 10.0) / 10.0) }; let out = obj! {};
    for c in g!(y.comps).lista() {
        let id = g!(c.id); let t = torneo_de(y, &id); let l: Vec<V> = if t.t() { g!(t.teams).lista() } else if g!(c.mode) == "links" { let mut v = HashSet::new(); g!(y.links).filtra(|l| g!(l.type) == "clas" && g!(l.to) == id).iter().flat_map(|l| { let x = comp(y, &g!(l.from)); if x.t() { g!(x.teams).lista() } else { vec![] } }).filter(|x| v.insert(x.s())).collect() } else { g!(c.teams).lista() };
        let mut l: Vec<f64> = l.iter().filter(|x| club(x).t()).map(|x| media_sistema(y, x)).collect(); if l.is_empty() { out.set(&id, Nul); continue; } l.sort_by(|a, b| b.total_cmp(a)); let m = prom(&l[..(l.len() as f64 / 4.0).ceil().max(1.0) as usize]); let q = precio_base(mn(99.0, m + 3.0)) / 1e6 * (0.7 + g!(c.imp).no(5.0) * 0.06) * if es_copa(&c) { 0.6 } else { 1.0 };
        let v = obj! {}; for (n, w) in [("champ", 0.5), ("p2", 0.3), ("p3", 0.2), ("base", 0.08), ("asc", 0.3), ("clas", 0.12)] { v.set(n, lindo(q * w).into()); } out.set(&id, obj! { m: m, v: v });
    } out
}
/// ¿Es una copa? (torneo o competición)
pub fn es_copa(t: &V) -> bool { matches!(g!(t.cfg.format).s().txt(), "copa" | "champions" | "doble" | "copagrupos" | "gruposliguilla" | "dosgrupos") }

/* ---------- Cuentas del año ---------- */
/// Ingreso anual esperado de un club en un año normal
pub fn ingreso(id: &V) -> f64 { let e = cuentas_de(id); let w = masa(g!(e.rep).n()); let l = g!(e.last); if l.t() && g!(l.inc).t() { mx(g!(l.inc).n() - g!(l.i).get("Venta de jugadores").no(0.0), w * 0.9) } else { w * 1.2 } }
/// Lo que un club puede gastar sin descuidar los sueldos
pub fn gastable(y: &V, id: &V) -> f64 { if !g!(y.eco).t() { return presupuesto(y, id); } let e = cuentas_de(id); if g!(e.ban).t() { 0.0 } else { mx(0.0, g!(e.cash).n() - sueldos(&plantel_de(y, id)) * if g!(e.pres.q).n() <= 2.0 { 0.1 } else { 0.3 }) } }
/// En una carrera (`mio`), el club que dirige el usuario: sus cuentas, contratos, canteras y ventas las maneja él
fn ajeno(y: &V, id: &V) -> bool { g!(y.mio) != *id }
fn joya(y: &V, p: &V) -> bool { g!(p.gem).n() > g!(y.season).n() }
/// Vende al jugador que más alivia las cuentas: primero dentro del sistema y, si nadie puede, al exterior
fn vende_uno(y: &V, id: &V, por: &str, rebaja: f64) -> f64 {
    let q = plantel_de(y, id); let pl = g!(q.players).lista(); let arq = pl.iter().filter(|p| g!(p.pos) == "ARQ").count(); let mut l: Vec<V> = pl.into_iter().filter(|p| !joya(y, p) && !g!(p.loan).t() && (g!(p.pos) != "ARQ" || arq > 1)).collect(); ordena(&mut l, |a, b| { let x = valor(b, &U, &U); x - valor(a, &U, &U) });
    let i = if rnd().si(0.6) { 0 } else { 1 }; let Some(p) = l.get(i.min(l.len().max(1) - 1)) else { return 0.0 }; let v = red(valor(p, &q, id) * rebaja); let o = g!(p.ovr).n();
    let mut a: Vec<(V, f64)> = clubes(y).into_iter().filter(|z| z != id && ajeno(y, z)).filter_map(|z| { let x = gastable(y, &z); if x >= v && media(&plantel_de(y, &z)) <= o + 6.0 { Some((z, x)) } else { None } }).collect(); ordena(&mut a, |a, b| b.1 - a.1);
    if let Some((z, _)) = a.first() { pase(y, id, z, &g!(p.id), v, false, por); } else { al_exterior(y, id, p, red(v * 0.85), por, ""); } v
}
fn mediana(mut a: Vec<f64>) -> f64 { a.sort_by(f64::total_cmp); a.get(a.len() / 2).copied().filter(|x| *x != 0.0).unwrap_or(1.0) }
fn suma(o: &V, sin: &[&str]) -> f64 { o.pares().into_iter().filter(|(q, _)| !sin.contains(&q.txt())).map(|x| x.1.n()).sum() }
struct Liga { c: V, t: V, ci: usize, n: usize, liga: bool, rank: Vec<V>, base: f64, socios: f64, cap: f64 }
/// Ingresos, gastos, deudas y sanciones de la temporada que se cierra
pub fn cuentas_anio(y: &V) {
    let ids = clubes(y); let tm = tamanos(y, false); let ls = g!(y.links).lista(); let ups: HashMap<usize, Vec<V>> = directos(y).1.into_iter().filter_map(|(_, i, r)| if let Destino::Sube(r) = r { Some((i, r)) } else { None }).collect();
    let cs = g!(y.comps).lista(); let mut cups: HashMap<usize, Vec<V>> = HashMap::new(); for c in &cs { let id = g!(c.id); let q = clasif(y, &id); let ix = ls.iter().enumerate().filter(|(_, l)| g!(l.type) == "clas" && g!(l.to) == id).map(|x| x.0); for (i, l) in ix.zip(q.listas) { cups.insert(i, l); } }
    s!(y.ptsAdj = obj! {}); s!(y.bank = arr![]); let te = g!(y.season); let mut xs: Vec<Liga> = vec![]; let mut todas: HashMap<S, Vec<usize>> = HashMap::new(); let mut princ: HashMap<S, usize> = HashMap::new();
    for (ci, c) in cs.iter().enumerate() {
        let t = torneo_de(y, &g!(c.id)); if !t.t() || !g!(t.rank).t() { continue; } let l = g!(t.teams).lista(); let liga = g!(c.mode) != "links" && !es_copa(&t); let i = xs.len(); xs.push(Liga { c: c.clone(), ci, n: l.len(), liga, rank: g!(t.rank).lista(), t, base: f64::NAN, socios: 1.0, cap: 1.0 });
        for id in l { todas.entry(id.s()).or_default().push(i); let m = princ.entry(id.s()).or_insert(i); if liga && !xs[*m].liga { *m = i; } }
    }
    for id in &ids { if let Some(i) = princ.get(&id.s()) { let x = &mut xs[*i]; if x.base.is_nan() { let l: Vec<V> = g!((x.t).teams).lista().iter().map(club).filter(V::t).collect(); x.base = prom(&l.iter().map(|c| masa(g!((cuentas(c)).rep).n())).collect::<Vec<_>>()) * 1.2; x.socios = mediana(l.iter().map(|c| g!(c.members).no(1.0)).collect()); x.cap = mediana(l.iter().map(|c| g!(c.stadium.cap).no(1.0)).collect()); } } }
    let kp = k_ajuste(g!((aj()).popK)); let r = rnd(); for id in &ids {
        if !ajeno(y, id) { continue; } let cl = club(id); let Some(&pi) = princ.get(&id.s()) else { continue }; let e = cuentas(&cl); let q = plantel_de(y, id); let info = &xs[pi]; let base = masa(g!(e.rep).n()) * 1.2; let pos = info.rank.iter().position(|x| x == id).map_or(0.0, |i| i as f64 + 1.0); let merito = if info.n > 1 { 1.0 - (pos - 1.0) / (info.n as f64 - 1.0) } else { 0.5 };
        let pq = g!(e.pres.q).n(); let pk = match pq as i32 { 1 => 0.85, 2 => 0.94, 3 => 1.0, 4 => 1.04, 5 => 1.08, _ => f64::NAN }; let a = cantera(&cl); let sz = tam(&tm, id); let (i, x) = (obj! {}, obj! {}); let pon = |o: &V, q: &str, v: f64| o.set(q, red(v).into()); let caja = || g!(e.cash).n();
        let hinchas = entre(pow(g!(cl.members).no(1.0) / info.socios, 0.25), 0.85, 1.2); let gradas = entre(pow(g!(cl.stadium.cap).no(1.0) / info.cap, 0.2), 0.85, 1.15); let fama = if kp == 1.0 { 1.0 } else { pow(hinchas, kp - 1.0) }; let hinchas = hinchas * fama; let sp: f64 = g!(e.sponsors).o(arr![]).lista().iter().map(|o| g!(o.amt).n()).sum();
        pon(&i, "Entradas", base * 0.23 * (0.8 + 0.4 * merito) * gradas); pon(&i, "Abonos y cuota de socios", base * 0.1 * hinchas); pon(&i, "Derechos televisivos", (base * 0.6 + info.base * 0.4) * 0.28 * (0.8 + 0.4 * merito) * fama);
        pon(&i, "Patrocinios", sp * mn(1.0, pk)); pon(&i, "Acuerdos comerciales", mx(0.0, base * 0.3 - sp) * 0.75 * pk * fama); pon(&i, "Publicidad", base * 0.05 * pk * fama); pon(&i, "Venta de camisetas", base * 0.06 * (0.7 + 0.6 * merito) * hinchas);
        let mut premio = 0.0; for z in todas.get(&id.s()).into_iter().flatten().map(|i| &xs[*i]) {
            let r = z.rank.iter().position(|x| x == id).map_or(0.0, |i| i as f64 + 1.0); let pz = g!((z.c).prize); let w = info.base * if z.liga { 1.0 } else { 0.5 }; let da = |q: &str, d: f64| { let v = pz.sub(q); if v.hay() { v.n() * 1e6 } else { w * d } };
            premio += if r == 1.0 { da("champ", 0.1) } else if r == 2.0 { da("p2", 0.06) } else if r == 3.0 { da("p3", 0.04) } else { da("base", 0.02) * (1.0 - r / z.n as f64) }; let zid = g!((cs[z.ci]).id);
            for (li, l) in ls.iter().enumerate() { if g!(l.type) == "asc" && g!(l.to) == zid && ups.get(&li).is_some_and(|x| x.contains(id)) { premio += da("asc", 0.08); } if g!(l.type) == "clas" && g!(l.from) == zid && cups.get(&li).is_some_and(|x| x.contains(id)) { premio += da("clas", 0.05); } }
        }
        pon(&i, "Premios deportivos", premio); pon(&i, "Venta de jugadores", g!(e.yr.sales).no(0.0)); let inc0 = suma(&i, &[]) - i.get("Venta de jugadores").n(); let sal = sueldos(&q); let heridos = g!(q.players).columnas([(k!("inj"), None)]).iter().filter(|p| p[0].n() > 0.0).count() as f64;
        pon(&x, "Sueldos de jugadores", sal); pon(&x, "Cuerpo técnico", base * (0.012 + 0.005 * g!(cl.coach).sub(k!("exp")).no(3.0))); pon(&x, "Estadio", base * 0.025 * gradas); pon(&x, "Instalaciones", base * 0.02); pon(&x, "Viajes y logística", base * 0.01); pon(&x, "Formación de juveniles", base * (0.004 + g!(a.lv).n() * 0.0013) + g!(a.scouts).lista().iter().map(|o| g!(o.lv).n() * 2e4).sum::<f64>());
        pon(&x, "Fichajes", g!(e.yr.buys).no(0.0)); pon(&x, "Inversión en cantera", g!(e.yr.acad).no(0.0)); pon(&x, "Gastos médicos", sal * 0.012 + heridos * 2e4); pon(&x, "Impuestos", inc0 * 0.03);
        if pq == 2.0 && r.si(0.65) { pon(&x, "Malas decisiones del presidente", inc0 * r.f(0.05, 0.13)); }
        if pq == 1.0 { pon(&x, "Desvío de fondos", inc0 * r.f(0.12, 0.28)); if r.si(0.3) { s!(e.scandal = &te); s!(e.rep = mx(1.0, g!(e.rep).n() - 2.0)); let l = g!(e.sponsors); if l.len() > 0 { l.corta(l.len() - 1, 1); } noticia(y, format!("Escándalo en {}: investigan a {} por desvío de fondos. El club pierde un sponsor.", nom(id), g!(e.pres.name)), "🕵️", U); } }
        // los socios y dueños de un club grande ponen plata antes; en uno chico la ayuda es simbólica
        let mut flujo = suma(&i, &["Venta de jugadores"]) - suma(&x, &["Fichajes", "Inversión en cantera"]); if caja() + flujo < 0.0 { let ap = mn(-(caja() + flujo) * (0.25 + 0.45 * sz), inc0 * (0.04 + 0.2 * sz)) * if pq == 1.0 { 0.15 } else if pq == 2.0 { 0.5 } else { 1.0 }; if ap > 0.0 { pon(&i, "Aportes de socios y dueños", ap); flujo += red(ap); } }
        let sobra = caja() + flujo - inc0 * 0.75; if sobra > 0.0 { pon(&x, "Obras e infraestructura", sobra * 0.4); flujo -= red(sobra * 0.4); } s!(e.cash = caja() + flujo); // la plata no se queda quieta
        // un dirigente responsable ajusta antes de endeudarse
        let cuantos = || g!(q.players).len(); for _ in 0..3 { if !(cuantos() > 15 && (caja() < 0.0 || sal > inc0 * 1.02) && (pq >= 3.0 || r.si(0.2))) { break; } let v = vende_uno(y, id, if caja() < 0.0 { "para equilibrar sus cuentas" } else { "para bajar la masa salarial" }, 1.0); if v == 0.0 || (caja() >= 0.0 && sueldos(&q) <= inc0 * 0.98) { break; } }
        s!(e.debt = mx(0.0, -caja())); i.set("Venta de jugadores", g!(e.yr.sales).no(0.0).into()); let (inc, gas) = (suma(&i, &[]), suma(&x, &[])); s!(e.last = obj! { s: &te, inc: inc, exp: gas, bal: inc - gas, i: i, x: x }); let h = e.crea(k!("hist"), || arr![]); h.push(obj! { s: &te, inc: inc, exp: gas, bal: inc - gas, cash: g!(e.cash) }); if h.len() > 60 { h.corta(0, 1); } s!(e.yr = anio_nuevo());
        let rep = g!(e.rep).n(); s!(e.rep = rep + (media_sistema(y, id) + (merito - 0.5) * 4.0 + (sz - 0.5) * 6.0 * (kp - 1.0) - rep) * if sz > 0.7 { 0.14 } else { 0.22 }); // la marca de un grande tarda más en caer
        let ratio = g!(e.debt).n() / mx(1.0, inc0); s!(e.status = "ok"); s!(e.ban = false); let mut msg = String::new(); let avisa = |t: String, ic: &str| noticia(y, t, ic, U); let n = nom(id);
        if ratio > 0.2 { s!(e.status = "warn"); msg = "Advertencia financiera de la federación.".into(); avisa(format!("{n} recibió una advertencia financiera de la federación."), "⚠️"); } if ratio > 0.4 { s!(e.ban = true); msg += " Restricción para fichar."; avisa(format!("{n} no puede fichar por su situación económica."), "⛔"); }
        if ratio > 0.55 && cuantos() > 15 && vende_uno(y, id, "de urgencia", 0.75) != 0.0 { msg += " Venta obligada de figuras."; s!(e.debt = mx(0.0, -caja())); } if ratio > 0.8 { msg += " Impagos salariales: los jugadores caros piden irse."; avisa(format!("{n} acumula impagos salariales."), "😠"); }
        if ratio > 1.0 { let p = rint(3.0, 9.0); g!(y.ptsAdj).set(id, p.into()); msg += &format!(" Pérdida de {p} puntos."); avisa(format!("La federación le resta {p} puntos a {n} la próxima temporada."), "📉"); }
        if ratio > 1.4 && info.liga && pos < info.n as f64 && sz < 0.85 { let x = &mut xs[pi]; x.rank.retain(|z| z != id); x.rank.push(id.clone()); s!((x.t).rank = x.rank.clone()); x.t.crea(k!("adm"), || arr![]).push(id); s!(e.status = "adm"); msg += " Descenso administrativo."; avisa(format!("Descenso administrativo para {n}."), "⬇️"); }
        if ratio > 1.9 { g!(y.bank).push(id); s!(e.status = "bank"); } s!(e.msg = msg);
    }
}
/// Después del cierre: contratos, marcas, canteras, elecciones, préstamos y planteles cortos
pub fn cuentas_despues(y: &V) {
    let ids = clubes(y); let tm = tamanos(y, false); let te = g!(y.season).n(); let auto = g!(y.autoNow) == te - 1.0; let r = rnd(); let avisa = |t: String, ic: &str| noticia(y, t, ic, U);
    for id in &ids {
        let cl = club(id); let e = cuentas(&cl); let q = plantel_de(y, id); let n = nom(id); for (i, [c]) in g!(q.players).columnas([(k!("ctr"), None)]).into_iter().enumerate() { let p = g!(q.players[i]); if c.hay() { s!(p.ctr = c.n() - 1.0); } else { contrato(&p); } }
        let bien = { let l = g!(e.last); l.t() && g!(l.bal).n() >= 0.0 }; s!(e.sponsors = g!(e.sponsors).o(arr![]).filtra(|o| { let a = g!(o.yrs).n() - 1.0; s!(o.yrs = a); if a > 0.0 { return true; } let b = g!(o.brand); if bien && r.si(0.7) { s!(o.yrs = rint(1.0, 3.0)); s!(o.amt = red(g!(o.amt).n() * (0.95 + r.r() * 0.2))); avisa(format!("{b} renueva con {n}."), "🤝"); return true; } avisa(format!("{b} deja de patrocinar a {n}."), "🤝"); false }));
        let a = cantera(&cl); let l = g!(a.youth).lista(); for x in &l { s!(x.age = g!(x.age).n() + 1.0); if ajeno(y, id) { s!(x.ovr = entre(g!(x.ovr).n() + crece(x), 1.0, 99.0)); } } s!(a.youth = l.into_iter().filter(|x| g!(x.age).n() <= 20.0).collect::<Vec<V>>()); llena_cantera(&cl, &a);
        if g!(y.autoAcad).t() && ajeno(y, id) { invierte(y, id, false); contrata_ojeador(y, id, false); refuerza(y, id); }
        // elecciones cada 4 años, o antes si la crisis se lleva puesto al presidente: en un club grande la presión llega antes
        let p = g!(e.pres); let ys = g!(p.years).n() + 1.0; s!(p.years = ys); let pq = g!(p.q).n(); let crisis = pq <= 2.0 && (g!(e.status) != "ok" || g!(e.scandal) == te - 1.0) && r.si(0.3 + 0.45 * tam(&tm, id));
        if crisis || (ys >= 4.0 && r.si(if pq >= 4.0 { 0.25 } else { 0.5 })) { let was = g!(p.name); let p = presidente(tam(&tm, id), crisis); s!(p.years = 0); if crisis { s!(p.how = format!("Asumió tras la caída de {was}")); } let (nn, g) = (g!(p.name), GESTION[g!(p.q).i()]); s!(e.pres = p); avisa(if crisis { format!("Cae {was} en {n}. Asume {nn} ({g}).") } else { format!("{n} elige nuevo presidente: {nn} ({g}).") }, "🏛️"); }
    }
    // jugadores sin contrato -> libres
    let mut libres = g!(y.free).o(arr![]).lista();
    for id in &ids { let q = plantel_de(y, id); for p in g!(q.players).filtra(|p| g!(p.ctr).n() <= 0.0) { let pid = g!(p.id); if !ajeno(y, id) { if g!(p.loan).t() { s!(p.ctr = 1); continue; } } else if joya(y, &p) || r.si(0.7) || g!(q.starters).tiene(&pid) { s!(p.ctr = rint(2.0, 4.0)); intenta("renewed", &[y.clone(), id.clone(), p, q.clone()]); continue; } s!(q.players = g!(q.players).filtra(|x| g!(x.id) != pid)); p.borra("ctr"); s!(p.from = id); s!(p.fs = te); libres.push(p); } }
    libres.retain(|p| { let f = g!(p.fs); f.nada() || te - f.n() < 3.0 }); let mut libres = por_nivel(&libres); libres.truncate(120); s!(y.free = libres);
    // préstamos
    for id in &ids { let q = plantel_de(y, id); for p in g!(q.players).filtra(|p| g!(p.loan).t()) { let queda = g!(p.loan.t).n(); if queda > 1.0 { s!(p.loan.t = queda - 1.0); continue; } // un préstamo de dos temporadas (solo en carrera)
        let (l, pid) = (g!(p.loan), g!(p.id)); s!(q.players = g!(q.players).filtra(|x| g!(x.id) != pid)); s!(q.starters = g!(q.starters).filtra(|z| *z != pid)); let (de, o) = (g!(l.from), g!(l.opt)); let compra = o.t() && r.si(0.4); let dest = plantel_de(y, if compra { id } else { &de }); p.borra("loan"); g!(dest.players).push(&p);
        if compra { let (b, v) = (cuentas_de(id), cuentas_de(&de)); s!(b.cash = g!(b.cash).n() - o.n()); s!(v.cash = g!(v.cash).n() + o.n()); avisa(format!("{} compra a {} tras el préstamo ({}).", nom(id), g!(p.name), plata(o.n())), "🔁"); } else { avisa(format!("{} vuelve a {} tras su préstamo.", g!(p.name), nom(&de)), "🔁"); }
    } }
    if g!(y.autoFree).t() || auto { reparte_libres(y); }
    // clubes con plantel corto: fichan libres y, si no alcanza, suben juveniles
    for id in &ids { let q = plantel_de(y, id); let e = cuentas_de(id); let m = media(&q); let l = g!(y.free); let ban = g!(e.ban).t(); for _ in 0..12 {
        if g!(q.players).len() >= 18 { break; } let i = if ban { None } else { g!(y.free).columnas([(k!("ovr"), None)]).iter().position(|p| p[0].n() <= m + 4.0) };
        let f = if let Some(i) = i { let f = l.saca(i); f.borra("from"); f.borra("fs"); s!(f.ctr = rint(1.0, 3.0)); f } else { let pos = elige(&["DEF", "MED", "DEL"]); crate::carrera::de_casa(y, id, &pos.into(), m) }; g!(q.players).push(f);
    } arregla(&q); }
    s!(y.useAcad = obj! {}); s!(y.sp = Nul); s!(y.mkt2 = Nul); s!(y.autoNow = Nul); if g!(y.sync).t() { copia_afuera(y); }
}

/* ---------- Gestión a cargo del simulador ---------- */
pub const MARCAS: &str = "Adidas,Nike,Puma,Umbro,Kappa,Macron,Joma,Hummel,Lotto,Diadora,Under Armour,New Balance,Reebok,Topper,Penalty,Kelme,Mizuno,Errea,Uhlsport,Fila,Emirates,Qatar Airways,Etihad,Rakuten,Samsung,Sony,LG,Huawei,Xiaomi,Oppo,Coca-Cola,Pepsi,Heineken,Budweiser,Carlsberg,Guinness,Quilmes,Brahma,Red Bull,Monster,Gatorade,Visa,Mastercard,PayPal,Santander,BBVA,HSBC,Banco Nación,Itaú,Bradesco,Allianz,AXA,Zurich,Chevrolet,Toyota,Ford,Fiat,Volkswagen,Renault,Peugeot,Yamaha,Honda,Hyundai,Kia,Mercedes,BMW,Audi,Shell,YPF,Petrobras,Repsol,Total,Movistar,Claro,Personal,Telefónica,Vodafone,Orange,Telecom,Betsson,Bet365,1xBet,Codere,Bwin,Unibet,McDonalds,Burger King,KFC,Pizza Hut,Dominos,Subway,Starbucks,Amazon,Google,Microsoft,Meta,Spotify,Netflix,Mercado Libre,Globant,Fly Bondi,Aerolíneas,LATAM,Ryanair,Iberia";
/// Contratos que ofrecen las marcas esta temporada
pub fn ofertas_marcas(y: &V) -> V {
    let sp = g!(y.sp); let te = g!(y.season); if sp.t() && g!(sp.season) == te { return g!(sp.offers); } let o = arr![]; let todas: Vec<&str> = MARCAS.split(',').collect();
    for id in clubes(y) { let e = cuentas_de(&id); let l = g!(e.sponsors).o(arr![]).lista(); let k = mx(1.0, mn(3.0 - l.len() as f64, if rnd().si(0.6) { 2.0 } else { 1.0 })); let mut us: Vec<String> = l.iter().map(|x| g!(x.brand).txt()).collect(); for _ in 0..k as usize {
        let b = elige(&todas.iter().copied().filter(|x| !us.iter().any(|u| u == x)).collect::<Vec<_>>()); us.push(b.into()); o.push(obj! { id: &id, brand: b, amt: red(masa(g!(e.rep).n()) * 0.08 * (0.5 + huella(b) % 21.0 / 10.0) / 1e3) * 1e3, yrs: rint(1.0, 3.0), st: "" }); } } s!(y.sp = obj! { season: te, offers: &o }); o
}
pub fn firma_marca(y: &V, o: &V) -> bool { let id = g!(o.id); let e = cuentas_de(&id); if g!(e.sponsors).cant() >= 3 { s!(o.st = "r"); return false; } g!(e.sponsors).push(obj! { brand: g!(o.brand), amt: g!(o.amt), yrs: g!(o.yrs) }); s!(o.st = "a"); noticia(y, format!("{} firma con {} ({}/año, {} año/s).", g!(o.brand), nom(&id), plata(g!(o.amt).n()), g!(o.yrs)), "🏷️", U); true }
/// Cada club decide sus marcas: los buenos dirigentes firman lo mejor, los malos dejan pasar contratos
pub fn marcas_solas(y: &V) -> usize { let l: Vec<(V, f64)> = ofertas_marcas(y).lista().into_iter().map(|o| { let a = g!(o.amt).n(); (o, a) }).collect(); let mut n = 0; for (o, _) in ordenada(&l, |a, b| b.1 - a.1) { if g!(o.st).t() { continue; } let q = g!((cuentas_de(&g!(o.id))).pres.q).n(); if rnd().si(if q <= 2.0 { 0.6 } else { 0.92 }) { n += firma_marca(y, &o) as usize; } else { s!(o.st = "r"); } } n }
/// Cuánto atrae un club por su tamaño (0 a 1), según lo que pese la popularidad en Configuración
pub fn atractivo(t: f64) -> f64 { let k = k_ajuste(g!((aj()).popK)); if k == 1.0 { t } else { mx(0.0, 0.5 + (t - 0.5) * k) } }
/// Obras del cierre: los clubes ordenados agrandan y mejoran su estadio y los que están en crisis lo pierden de a poco. La frecuencia sale de Configuración
pub fn obras(y: &V) {
    let ki = k_ajuste(g!((aj()).infraK)); let eco = g!(y.eco).t(); if ki == 0.0 || !(eco || g!(y.dynamic).t()) { return; } let tm = tamanos(y, false); let r = rnd();
    for id in clubes(y) {
        if !ajeno(y, &id) { continue; } let c = club(&id); let st = g!(c.stadium); let cap = g!(st.cap).n(); if !st.t() || !(cap > 0.0) { continue; } let t = tam(&tm, &id); let n = nom(&id); let q = g!(st.quality).no(3.0); let miles = |v: f64| { let s = num_txt(v); if s.len() > 3 { format!("{}.{}", &s[..s.len() - 3], &s[s.len() - 3..]) } else { s } };
        let (mal, costo) = if eco { let e = cuentas(&c); (g!(e.status) != "ok" || g!(e.pres.q).n() <= 1.0, masa(g!(e.rep).n()) * 0.12) } else { (false, 0.0) };
        if r.si(if mal { 0.12 } else { 0.012 } * ki) {
            let nc = mx(1000.0, red(cap * r.f(0.88, 0.96) / 100.0) * 100.0); if nc >= cap { continue; } s!(st.cap = nc); if q < 5.0 && r.si(0.35) { s!(st.quality = q + 1.0); } noticia(y, format!("Deterioro en {n}: clausuran un sector de su estadio por falta de mantenimiento. La capacidad baja de {} a {}.", miles(cap), miles(nc)), "🚧", U);
        } else if !mal && r.si((0.03 + 0.05 * t) * ki) {
            if eco { let e = cuentas(&c); if g!(e.cash).n() < costo * 3.0 { continue; } s!(e.cash = g!(e.cash).n() - costo); }
            let nc = mn(120000.0, red(cap * r.f(1.05, 1.18) / 100.0) * 100.0); if nc > cap { s!(st.cap = nc); } if q > 1.0 && r.si(0.4) { s!(st.quality = q - 1.0); } noticia(y, format!("Obras terminadas en {n}: su estadio se renueva y pasa de {} a {} lugares{}.", miles(cap), miles(mx(cap, nc)), if eco { format!(" por {}", plata(costo)) } else { String::new() }), "🏗️", U);
        }
    }
}
/// Reparte a los libres: van al club que más los necesita, que está a su nivel y que puede pagarles
pub fn reparte_libres(y: &V) -> usize {
    struct Cl { id: V, q: V, m: f64, len: usize, ban: bool, sueldos: f64, tope: f64, t: f64 } let mide = |c: &mut Cl| { c.m = media(&c.q); c.len = g!((c.q).players).len(); c.sueldos = sueldos(&c.q); }; let tm = tamanos(y, false);
    let l = por_nivel(&g!(y.free).o(arr![]).lista()); if l.is_empty() { s!(y.free = arr![]); return 0; } let mut cs: Vec<Cl> = clubes(y).into_iter().filter(|id| ajeno(y, id)).map(|id| { let q = plantel_de(y, &id); let e = cuentas_de(&id); let mut c = Cl { m: 0.0, len: 0, ban: g!(e.ban).t(), sueldos: 0.0, tope: ingreso(&id) * 0.95, t: tam(&tm, &id), q, id }; mide(&mut c); c }).collect(); let mut n = 0; let mut quedan = vec![];
    for p in l {
        let (o, sl, pos, de) = (g!(p.ovr).n(), sueldo(&p), g!(p.pos), g!(p.from)); let w: Vec<(usize, f64)> = cs.iter().enumerate().filter(|(_, c)| !c.ban && c.len < 25 && o >= c.m - 5.0 && o <= c.m + 9.0 && c.sueldos + sl < c.tope).map(|(i, c)| { let ig = g!((c.q).players).columnas([(k!("pos"), None)]).iter().filter(|x| x[0] == pos).count() as f64; (i, (0.4 + atractivo(c.t)) * mx(0.2, 9.0 - ig) * if c.id == de { 0.2 } else { 1.0 } * if c.len < 20 { 2.0 } else { 1.0 }) }).collect();
        if w.is_empty() { quedan.push(p); continue; } let c = &mut cs[rnd().de(&w).unwrap()]; p.borra("from"); p.borra("fs"); s!(p.ctr = rint(1.0, 3.0)); g!((c.q).players).push(&p); arregla(&c.q); mide(c); n += 1; noticia(y, format!("{} ficha al libre {} ({o}).", nom(&c.id), g!(p.name)), "🆓", U);
    } s!(y.free = quedan); n
}
/// Costo de subir la cantera un nivel
pub fn costo_cantera(lv: f64) -> f64 { red(0.45e6 * pow(1.27, lv) / 1e4) * 1e4 }
fn gasta_cantera(e: &V, v: f64) { s!(e.cash = g!(e.cash).n() - v); s!(e.yr.acad = g!(e.yr.acad).no(0.0) + v); }
/// El club invierte en su cantera solo si le sobra: nunca compromete más de una parte chica de su caja ni el pago de sueldos. Devuelve lo gastado
pub fn invierte(y: &V, id: &V, fuerza: bool) -> f64 {
    let c = club(id); let e = cuentas(&c); let a = cantera(&c); let lv = g!(a.lv).n(); let v = costo_cantera(lv); if lv >= 15.0 { return 0.0; } let caja = g!(e.cash).n(); let q = g!(e.pres.q).n(); let tope = caja * if q >= 4.0 { 0.2 } else if q == 3.0 { 0.14 } else { 0.07 } * k_ajuste(g!((aj()).infraK));
    if if fuerza { caja < v } else { g!(e.ban).t() || v > tope || caja - v < sueldos(&plantel_de(y, id)) * 0.2 } { return 0.0; } gasta_cantera(&e, v); s!(a.lv = lv + 1.0); noticia(y, format!("{} invierte {} en su cantera: ahora es {} (nivel {}).", nom(id), plata(v), nivel_cantera(lv + 1.0).to_lowercase(), lv + 1.0), "🧒", U); v
}
/// Contrata un ojeador acorde a la caja; con los 3 lugares ocupados reemplaza al peor si consigue uno mejor
pub fn contrata_ojeador(y: &V, id: &V, fuerza: bool) -> f64 {
    let c = club(id); let e = cuentas(&c); let a = cantera(&c); let costo = |l: f64| l * l * 1.2e5; let caja = g!(e.cash).n(); let mut lv = 5.0; while lv > 0.0 && costo(lv) > caja * if fuerza { 1.0 } else { 0.04 } { lv -= 1.0; } if lv == 0.0 || (g!(e.ban).t() && !fuerza) { return 0.0; }
    let l = g!(a.scouts); if l.len() >= 3 { let x = l.lista(); let mut w = 0; for i in 1..x.len() { if g!((x[i]).lv).n() < g!((x[w]).lv).n() { w = i; } } if g!((x[w]).lv).n() >= lv { return 0.0; } l.corta(w, 1); }
    let nat = elige(&["AR", "UY", "ES", "IT", "BR"]); let n = nombre(&nat.into(), rnd()); l.push(obj! { name: &n, lv: lv }); gasta_cantera(&e, costo(lv)); noticia(y, format!("{} contrata al ojeador {n} ({}).", nom(id), "★".repeat(lv as usize)), "🔭", U); costo(lv)
}
/// Sube a los juveniles que ya están para el primer equipo o que prometen más que el peor suplente de su puesto. El que sale queda libre
pub fn refuerza(y: &V, id: &V) -> usize {
    let c = club(id); let a = g!(c.acad); let q = plantel_de(y, id); if !a.t() || g!(a.youth).len() == 0 { return 0; } let m = media(&q); let mut n = 0; let l: Vec<(V, f64)> = g!(a.youth).filtra(|x| g!(x.age).n() >= 17.0).into_iter().map(|x| { let v = g!(x.ovr).n() * 2.0 + g!(x.pot).n(); (x, v) }).collect();
    for (x, _) in ordenada(&l, |a, b| b.1 - a.1) {
        if n >= 3 { break; } let (pos, o, pot) = (g!(x.pos), g!(x.ovr).n(), g!(x.pot).n()); let st = g!(q.starters).lista(); let w = peor(g!(q.players).filtra(|p| g!(p.pos) == pos && !st.contains(&g!(p.id)) && !g!(p.gem).t() && !g!(p.loan).t())); let bajo = if w.t() { g!(w.ovr).n() } else { m - 8.0 };
        if !(o >= bajo + 1.0 || (pot >= bajo + 5.0 && o >= bajo - 13.0)) { continue; } let p = x.copia(); s!(p.ctr = 3); saca_juvenil(&a, &x); n += 1;
        if g!(q.players).len() >= 22 && w.t() { reemplaza(&q, &w, &p); if g!(w.ovr).n() >= 45.0 && g!(y.eco).t() { s!(w.from = id); s!(w.fs = g!(y.season)); y.crea(k!("free"), || arr![]).push(&w); } } else { g!(q.players).push(&p); } noticia(y, format!("{} sube de su cantera a {} ({pos}, {} años, {o}).", nom(id), g!(p.name), g!(p.age)), "⬆️", U);
    } if n > 0 { arregla(&q); } n
}
fn salda(e: &V, k: f64) { s!(e.debt = 0); s!(e.status = "ok"); s!(e.ban = false); s!(e.cash = masa(g!(e.rep).n()) * k); }
/// Resuelve la quiebra de un club: 1 = colecta de hinchas, 2 = se vuelve SAD, 3 = desafiliación, 0 = decide el simulador
pub fn quiebra(y: &V, id: &V, op: f64) {
    let c = club(id); let e = cuentas(&c); let n = g!(c.name); let t = match op as i32 {
        0 => { let t = tamanos(y, false).get(&id.s()).copied().unwrap_or(0.0) > 0.6; s!(e.pres = presidente(1.0, true)); s!(e.pres.years = 0); salda(&e, if t { 0.4 } else { 0.15 }); if t { ("🏢", format!("{n} quiebra y lo compra un grupo inversor: arranca de nuevo con las deudas saldadas.")) } else { ("❤️", format!("Colecta de hinchas: {n} se salva de la quiebra.")) } }
        1 => { salda(&e, 0.1); ("❤️", format!("Colecta de hinchas: {n} se salva de la quiebra.")) }
        2 => { salda(&e, 0.4); let p = presidente(f64::NAN, false); s!(p.q = elige(&[3.0, 4.0, 5.0])); s!(p.years = 0); s!(e.pres = p); s!(e.sponsors = arr![]); ("🏢", format!("{n} es vendido a una empresa y se convierte en SAD.")) }
        _ => { for x in g!(y.comps).lista() { s!(x.teams = g!(x.teams).o(arr![]).filtra(|z| z != id)); } ("🚫", format!("{n} es desafiliado de la liga.")) }
    }; noticia(y, t.1, t.0, U);
}
/// Fichaje a mano desde la ventana de economía: compra, intercambio (con `otro`) o préstamo. Devuelve falso si el club tiene prohibido fichar
pub fn ficha_mano(y: &V, tipo: &V, a: &V, de: &V, pid: &V, precio: f64, otro: &V) -> V {
    let (be, se) = (cuentas_de(a), cuentas_de(de)); let p = g!((plantel_de(y, de)).players).busca(k!("id"), pid); if g!(be.ban).t() || !p.t() { return false.into(); } let (na, nd, np) = (nom(a), nom(de), g!(p.name));
    let mueve = |p: &V, de: &V, a: &V| { let (f, t) = (plantel_de(y, de), plantel_de(y, a)); let id = g!(p.id); s!(f.players = g!(f.players).filtra(|x| g!(x.id) != id)); s!(f.starters = g!(f.starters).filtra(|z| *z != id)); if g!(f.captain) == id { s!(f.captain = Nul); } g!(t.players).push(p); let st = g!(f.starters); for x in por_nivel(&g!(f.players).filtra(|x| !st.tiene(&g!(x.id)))) { if st.len() >= 11 { break; } st.push(g!(x.id)); } };
    if *tipo == "buy" { let v = if g!(be.pres.q).n() <= 2.0 { red(precio * 1.3) } else { precio }; for (e, q, d) in [(&be, "buys", -v), (&se, "sales", v)] { s!(e.cash = g!(e.cash).n() + d); g!(e.yr).mas(q, v); } mueve(&p, de, a); noticia(y, format!("{na} ficha a {np} ({}) de {nd} por {}.", g!(p.ovr), plata(v)), "💸", U); }
    else if *tipo == "swap" { let w = g!((plantel_de(y, a)).players).busca(k!("id"), otro); if !w.t() { return Nul; } mueve(&p, de, a); mueve(&w, a, de); noticia(y, format!("Intercambio: {np} ({nd}) ⇄ {} ({na}).", g!(w.name)), "🔁", U); }
    else { let op = *tipo == "loanopt"; s!(p.loan = obj! { from: de, opt: if op { precio } else { 0.0 } }); mueve(&p, de, a); noticia(y, format!("{na} toma a préstamo a {np} de {nd}{}.", if op { format!(" con opción de compra ({})", plata(precio)) } else { String::new() }), "📤", U); } true.into()
}
/// Un libre firma con el club elegido
pub fn ficha_libre(y: &V, i: usize, a: &V) { let p = g!(y.free).saca(i); p.borra("from"); s!(p.ctr = rint(2.0, 4.0)); g!((plantel_de(y, a)).players).push(&p); noticia(y, format!("{} ficha al libre {} ({}).", nom(a), g!(p.name), g!(p.ovr)), "🆓", U); }
/// Potencial que estiman los ojeadores: cuanto mejor el mejor de ellos, menos margen de error
pub fn estimado(j: &V, a: &V) -> f64 { let b = g!(a.scouts).o(arr![]).lista().iter().map(|o| g!(o.lv).i()).max().unwrap_or(0); let e = [12.0, 9.0, 7.0, 5.0, 3.0, 1.0][b.min(5)]; entre(g!(j.pot).n() + huella(&g!(j.id).txt()) % (2.0 * e + 1.0) - e, 1.0, 99.0) }
