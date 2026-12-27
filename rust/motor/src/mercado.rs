//! Mercado de pases: presupuestos, movimientos de plantel y ofertas del simulador.
use crate::{azar::*, base::*, economia::*, sistema::*, valor::*};
use crate::{arr, g, k, obj, s};
use std::collections::HashMap;

/// Presupuesto por temporada cuando el sistema no tiene economía
fn bolsa(y: &V) -> V { let te = g!(y.season); let b = g!(y.bud); if !b.t() || g!(b.season) != te { s!(y.bud = obj! { season: te, b: obj! {} }); } g!(y.bud.b) }
fn huella33(t: &str) -> u32 { t.encode_utf16().fold(5381u32, |h, c| h.wrapping_mul(33) ^ c as u32) }
/// Con economía, la caja del club. Sin economía, un presupuesto por temporada según nivel y grandeza
pub fn presupuesto(y: &V, id: &V) -> f64 {
    if g!(y.eco).t() { let e = cuentas_de(id); return if g!(e.ban).t() { 0.0 } else { mx(0.0, g!(e.cash).n()) }; }
    let b = bolsa(y); let x = b.get(id); if x.hay() { return x.n(); } let q = g!(y.sq).sub(id); let m = if q.t() { media(&q) } else { media_id(id) }; let v = red(precio_base(m) * (0.6 + grandeza(id) * 0.15) * (0.8 + (huella33(&format!("{id}{}", g!(y.season))) % 50) as f64 / 100.0) / 1e5) * 1e5; b.set(id, v.into()); v
}
pub fn paga(y: &V, id: &V, v: f64) { if g!(y.eco).t() { let e = cuentas_de(id); let c = g!(e.cash).n() - v; s!(e.cash = c); g!(e.yr).mas(if v > 0.0 { "buys" } else { "sales" }, v.abs()); s!(e.debt = mx(0.0, -c)); } else { let x = presupuesto(y, id); bolsa(y).set(id, (x - v).into()); } }

/* ---------- Movimientos de plantel ---------- */
/// Juvenil del mismo puesto y país, `baja` puntos por debajo
pub fn suplente(nat: &V, pos: &V, o: f64, baja: f64) -> V { let r = rnd(); let n = nombre(nat, r); jugador(obj! { name: n, age: r.int(17.0, 21.0), nat: nat, pos: pos, ovr: entre(o - baja, 20.0, 99.0) }) }
/// Deja el plantel con 11 titulares válidos y capitán
pub fn arregla(q: &V) {
    struct J { v: V, id: V, arq: bool, o: f64 } let lee = || -> Vec<J> { let l = g!(q.players); l.lista().into_iter().zip(l.columnas([(k!("id"), None), (k!("pos"), None), (k!("ovr"), None)])).map(|(v, [id, p, o])| J { v, id, arq: p == "ARQ", o: o.n() }).collect() }; let mut pl = lee();
    if !pl.is_empty() && !pl.iter().any(|p| p.arq) { let b = rnd().int(3.0, 9.0); g!(q.players).push(suplente(&g!((pl[0].v).nat), &"ARQ".into(), media(q), b)); pl = lee(); } // se quedó sin arqueros: sube uno de la cantera
    let mut st: Vec<V> = g!(q.starters).lista().into_iter().filter(|i| pl.iter().any(|p| p.id == *i)).collect(); let resto = |st: &[V]| ordenada(&pl.iter().filter(|p| !st.contains(&p.id)).map(|p| (p.id.clone(), p.arq, p.o)).collect::<Vec<_>>(), |a, b| b.2 - a.2);
    if !pl.iter().any(|p| p.arq && st.contains(&p.id)) { if let Some(x) = resto(&st).into_iter().find(|p| p.1) { if st.len() >= 11 { st.pop(); } st.insert(0, x.0); } } while st.len() < 11 { let l = resto(&st); let Some(p) = l.iter().find(|x| !x.1).or(l.first()) else { break }; st.push(p.0.clone()); }
    if !st.contains(&g!(q.captain)) { let l = ordenada(&pl.iter().filter(|p| st.contains(&p.id)).map(|p| (p.id.clone(), p.o)).collect::<Vec<_>>(), |a, b| b.1 - a.1); s!(q.captain = l.first().map(|x| x.0.clone())); } s!(q.starters = st);
}
fn cambia_titular(q: &V, sale: &V, entra: &V) { let st = g!(q.starters); if let Some(i) = st.pos(sale) { st.set(i, entra.clone()); } }
fn sale(y: &V, q: &V, p: &V) {
    let (pl, pos, id) = (g!(q.players), g!(p.pos), g!(p.id)); let Some(i) = pl.pos(p) else { return arregla(q) }; let solo = pl.columnas([(k!("pos"), None)]).iter().filter(|x| x[0] == pos).count() <= if pos == "ARQ" { 1 } else { 3 };
    if pl.len() <= 18 || solo { let b = rnd().int(6.0, 12.0); let j = suplente(&nat_cantera(y, || g!(p.nat)), &pos, g!(p.ovr).n(), b); pl.set(i, j.clone()); cambia_titular(q, &id, &g!(j.id)); } else { pl.corta(i, 1); } arregla(q);
}
pub fn llega(q: &V, p: &V) { let st = g!(q.starters).lista(); let pos = g!(p.pos); let w = peor(g!(q.players).filtra(|x| x != p && g!(x.pos) == pos && st.contains(&g!(x.id)))); g!(q.players).push(p); if w.t() && g!(p.ovr).n() > g!(w.ovr).n() { cambia_titular(q, &g!(w.id), &g!(p.id)); } arregla(q); }
fn ficha(p: &V) -> V { obj! { name: g!(p.name), pos: g!(p.pos), age: g!(p.age), ovr: g!(p.ovr), nat: g!(p.nat) } }
fn registra(y: &V, o: V) { s!(o.season = g!(y.season)); s!(o.year = g!(y.year).o(Nul)); let l = y.crea(k!("xfers"), || arr![]); l.ante(o); let n = l.len(); if n > 1500 { l.corta(1500, n - 1500); } }
fn quien(p: &V) -> String { format!("{} ({}, {})", g!(p.name), g!(p.pos), g!(p.ovr)) }
/// Pase entre clubes del sistema. Devuelve falso si ya no se puede hacer
pub fn pase(y: &V, de: &V, a: &V, pid: &V, v: f64, prestamo: bool, por: &str) -> bool {
    let q = plantel_de(y, de); let p = por_id(&g!(q.players), pid); if !p.t() || de == a || presupuesto(y, a) < v { return false; } let nivel = media(&q); sale(y, &q, &p); if prestamo { s!(p.loan = obj! { from: de, opt: 0 }); } llega(&plantel_de(y, a), &p); paga(y, a, v); paga(y, de, -v);
    let (nd, na) = (nom(de), nom(a)); let o = ficha(&p); o.asigna(&obj! { kind: "L", from: nd, to: na, v: v, loan: prestamo }); registra(y, o);
    noticia(y, if prestamo { format!("{na} tomó a préstamo a {} de {nd}; vuelve al terminar la próxima temporada.", quien(&p)) } else { format!("{na} fichó a {} desde {nd} por {}.{}", quien(&p), plata(v), if por.is_empty() { String::new() } else { format!(" {nd} vende {por}.") }) }, "💱", U); if !prestamo { crate::historia::clasico_pase(y, de, a, &p, nivel); } true
}
/// Venta al exterior: el jugador deja el sistema
pub fn al_exterior(y: &V, de: &V, p: &V, v: f64, por: &str, nombre: &str) {
    sale(y, &plantel_de(y, de), p); paga(y, de, -v); p.borra("loan"); let nd = nom(de); let o = ficha(p); o.asigna(&obj! { kind: "S", from: nd, to: if nombre.is_empty() { "Liga extranjera" } else { nombre }, v: v }); registra(y, o);
    noticia(y, format!("{nd} vende a {} a {} por {}{}.", quien(p), if nombre.is_empty() { "una liga extranjera" } else { nombre }, plata(v), if por.is_empty() { String::new() } else { format!(" {por}") }), "🛫", U);
}
/// Pone a `nw` en el lugar de `viejo`, también como titular
pub fn reemplaza(q: &V, viejo: &V, nw: &V) { let id = g!(viejo.id); let pl = g!(q.players); if let Some(i) = pl.columnas([(k!("id"), None)]).iter().position(|x| x[0] == id) { pl.set(i, nw.clone()); } cambia_titular(q, &id, &g!(nw.id)); if g!(q.captain) == id { s!(q.captain = Nul); } arregla(q); }
/// Fichaje internacional: jugador creado por el usuario
pub fn compra_exterior(y: &V, a: &V, f: &V, v: f64) -> V {
    if presupuesto(y, a) < v { return Nul; } let o = g!(f.ovr).n(); let p = jugador(obj! { name: g!(f.name).txt().trim(), age: g!(f.age), nat: g!(f.nat), pos: g!(f.pos), ovr: o, pot: mx(g!(f.pot).n(), o), ctr: 3 }); let de = { let t = g!(f.from).txt(); let t = t.trim(); if t.is_empty() { "Liga extranjera".to_string() } else { t.into() } };
    llega(&plantel_de(y, a), &p); paga(y, a, v); let na = nom(a); let x = ficha(&p); x.asigna(&obj! { kind: "B", from: &de, to: na, v: v }); registra(y, x); noticia(y, format!("{na} ficha del exterior a {}, que llega de {de} por {}.", quien(&p), plata(v)), "🛬", U); p
}
/// Venta al exterior a mano. Con `dst`, el jugador se suma al plantel de ese club, también en los otros sistemas donde juegue
pub fn vende_exterior(y: &V, de: &V, pid: &V, v: f64, dst: &V, nombre: &V) {
    let p = por_id(&g!((plantel_de(y, de)).players), pid); if !p.t() { return; } al_exterior(y, de, &p, v, "", &nombre.txt()); if !dst.t() { return; } let c = club(dst); if !por_id(&g!(c.players), pid).t() { g!(c.players).push(p.copia()); completa_once(&c); }
    for o in g!((db()).systems).lista() { let q = g!(o.sq).sub(dst); if q.t() && !por_id(&g!(q.players), pid).t() { llega(&q, &p.copia()); } }
}

/* ---------- Ofertas del simulador ---------- */
/// Lo que se paga por una oferta: un préstamo cuesta el 15%
pub fn precio(o: &V) -> f64 { let v = g!(o.v); red(if v.hay() { v.n() } else { g!(o.fee).no(0.0) * 1e6 } * if g!(o.loan).t() { 0.15 } else { 1.0 }) }
/// Clubes con este tamaño o menos son chicos; con este o más, grandes (0 a 1)
const CHICO: f64 = 0.45; const GRANDE: f64 = 0.65;
/// División de cada club (la primera competición que no se arma con clasificados) y su tamaño comparado con los de esa división
fn divisiones(y: &V, tm: &Tamano) -> HashMap<S, (usize, f64)> {
    let mut d: HashMap<S, (usize, f64)> = HashMap::new(); for (i, c) in g!(y.comps).lista().iter().enumerate() {
        if g!(c.mode) == "links" { continue; } let t = torneo_de(y, &g!(c.id)); if !t.t() { continue; } let l: Vec<S> = g!(t.teams).lista().iter().map(|x| x.s()).filter(|x| tm.contains_key(x)).collect(); let z = percentil(&l.iter().map(|x| tm[x]).collect::<Vec<_>>()); for (x, z) in l.into_iter().zip(z) { d.entry(x).or_insert((i, z)); }
    } d
}
/// Las mejores temporadas en clubes chicos: (club, jugador, qué hizo). Cada uno se compara con los de su puesto y su división, mitad por lo propio del puesto y mitad por su nota
fn figuras(y: &V, dv: &HashMap<S, (usize, f64)>) -> Vec<(V, V, String)> {
    struct T { c: V, pos: Pos, n: [f64; 7] } let mut ix: HashMap<(S, S), usize> = HashMap::new(); let mut l: Vec<(V, T)> = vec![];
    for c in g!(y.comps).lista() { let t = torneo_de(y, &g!(c.id)); if !t.t() { continue; } for (id, x) in g!(t.stats).pares() {
        let club = g!(x.c); let Some(pos) = Pos::de(&g!(x.pos)) else { continue }; let i = *ix.entry((id, club.s())).or_insert_with(|| { l.push((V::S(id), T { c: club, pos, n: [0.0; 7] })); l.len() - 1 });
        for (k, q) in ["pj", "g", "a", "def", "cs", "rt", "rn"].into_iter().enumerate() { l[i].1.n[k] += x.get(q).no(0.0); }
    } }
    let mut tope: HashMap<S, f64> = HashMap::new(); for (_, t) in &l { let m = tope.entry(t.c.s()).or_insert(0.0); *m = mx(*m, t.n[0]); } l.retain(|(_, t)| t.n[0] >= mx(8.0, tope[&t.c.s()] * 0.5) && t.n[6] > 0.0);
    let mut out: Vec<(f64, V, V, String)> = vec![];
    let mut ds: Vec<usize> = dv.values().map(|x| x.0).collect(); ds.sort(); ds.dedup(); for (d, pos) in ds.into_iter().flat_map(|d| [Pos::Arq, Pos::Def, Pos::Med, Pos::Del].map(|p| (d, p))) {
        let g: Vec<&(V, T)> = l.iter().filter(|x| x.1.pos == pos && dv.get(&x.1.c.s()).is_some_and(|z| z.0 == d)).collect(); let propio = |[pj, g, a, def, cs, ..]: [f64; 7]| match pos { Pos::Arq => cs, Pos::Def => def + g + a, Pos::Med => a + g * 0.7 + def * 0.3, Pos::Del => g + a * 0.5 } / pj;
        let a = percentil(&g.iter().map(|x| propio(x.1.n)).collect::<Vec<_>>()); let b = percentil(&g.iter().map(|x| x.1.n[5] / x.1.n[6]).collect::<Vec<_>>());
        for (i, (id, t)) in g.into_iter().enumerate() {
            let z = (a[i] + b[i]) / 2.0; if z < 0.85 || dv[&t.c.s()].1 > CHICO { continue; } let p = por_id(&g!((plantel_de(y, &t.c)).players), id); if !p.t() || g!(p.loan).t() || g!(p.age).n() > 33.0 || g!(p.gem).n() > g!(y.season).n() { continue; }
            let v = |n: f64, uno: &str, mas: &str| if n >= 1.0 { format!("{} {}, ", num_txt(n), if n == 1.0 { uno } else { mas }) } else { String::new() }; let n = t.n;
            let txt = format!("{}{}{}{} de nota en {} partidos", if pos == Pos::Arq { v(n[4], "valla invicta", "vallas invictas") } else { String::new() }, v(n[1], "gol", "goles"), v(n[2], "asistencia", "asistencias"), fijo(n[5] / n[6], 1).replace('.', ","), num_txt(n[0])); out.push((z, t.c.clone(), p, txt));
        }
    }
    ordena(&mut out, |a, b| b.0 - a.0); out.truncate(red(entre(red(clubes(y).len() as f64 / 7.0), 2.0, 10.0) * k_ajuste(g!((aj()).mktK))) as usize); out.into_iter().map(|x| (x.1, x.2, x.3)).collect()
}
/// Hasta cuatro grandes (de su división, o de toda la liga o país) ofertan por una figura de un club chico; pagan de más porque compiten entre ellos
fn persigue(y: &V, tm: &Tamano, dv: &HashMap<S, (usize, f64)>, c: &V, p: &V, txt: &str, of: &V) -> bool {
    let r = rnd(); let (cat, o) = (cat_de(c), g!(p.ovr).n()); let base = valor(p, &plantel_de(y, c), c);
    let mut l: Vec<(V, f64)> = clubes(y).into_iter().filter(|b| b != c && (dv.get(&b.s()).is_some_and(|z| z.1 >= GRANDE && z.0 == dv[&c.s()].0) || (tam(tm, b) >= GRANDE && cat_de(b) == cat)) && media(&plantel_de(y, b)) <= o + 12.0).map(|b| { let t = tam(tm, &b); (b, t) }).collect(); let mut van: Vec<(V, f64)> = vec![]; let n = r.int(2.0, 4.0) as usize;
    while van.len() < n && !l.is_empty() { let b = r.de(&l).unwrap(); l.retain(|x| x.0 != b); let v = red(base * r.f(1.05, 1.35) / 1e4) * 1e4; if presupuesto(y, &b) * 0.8 >= v { van.push((b, v)); } } if van.is_empty() { return false; } ordena(&mut van, |a, b| b.1 - a.1);
    let ns: Vec<String> = van.iter().map(|x| nom(&x.0).to_string()).collect(); let (u, resto) = ns.split_last().unwrap(); let quienes = if resto.is_empty() { format!("{u} quiere") } else { format!("{} y {u} quieren", resto.join(", ")) };
    for (b, v) in &van { let f = ficha(p); let id = uid(); f.asigna(&obj! { id: id, buyer: b, seller: c, pid: g!(p.id), v: *v, st: "p", loan: false, fig: txt }); of.push(f); } noticia(y, format!("{quienes} a {} tras su gran temporada en {}: {txt}.", quien(p), nom(c)), "👀", U); true
}
pub fn arma_ofertas(y: &V) {
    let te = g!(y.season); let m = g!(y.mkt); if m.t() && g!(m.season) == te && (g!(m.done).t() || g!(m.offers).lista().iter().all(|o| g!(o.v).hay())) { return; } let ids = clubes(y); let hay = g!(y.market).t(); let km = k_ajuste(g!((aj()).mktK)); let n = if hay && km > 0.0 { mx(3.0, red(ids.len() as f64 * 0.7 * km)) as usize } else { 0 };
    let tm = tamanos(y, false); let r = rnd(); let compra: Vec<(usize, f64)> = ids.iter().enumerate().map(|(i, id)| (i, 0.25 + atractivo(tam(&tm, id)))).collect(); let vende: Vec<(usize, f64)> = ids.iter().enumerate().map(|(i, id)| (i, 1.2 - tam(&tm, id) * 0.6)).collect(); let mut queda: HashMap<usize, f64> = HashMap::new(); let of = arr![]; let mut pid: Vec<V> = vec![]; let mut j = 0;
    if n > 0 && g!(y.figs) != false { let dv = divisiones(y, &tm); for (c, p, txt) in figuras(y, &dv) { if persigue(y, &tm, &dv, &c, &p, &txt, &of) { pid.push(g!(p.id)); } } }
    let n = n + of.len();
    while of.len() < n && j < 600 && ids.len() > 1 {
        j += 1; let b = r.de(&compra).unwrap(); let v = r.de(&vende).unwrap(); if b == v { continue; } let q = plantel_de(y, &ids[v]); let mb = media(&plantel_de(y, &ids[b])); let pr = r.si(0.25); let caja = *queda.entry(b).or_insert_with(|| gastable(y, &ids[b])); let (cap, st) = (g!(q.captain), g!(q.starters).lista()); let kp = if pr { 0.15 } else { 1.0 };
        let l = g!(q.players); let ds = l.columnas([(k!("id"), None), (k!("age"), None), (k!("ovr"), None), (k!("gem"), None), (k!("loan"), None)]);
        let pool: Vec<(V, f64)> = l.lista().into_iter().zip(ds).filter(|(p, [id, e, o, gem, loan])| { let (e, o) = (e.n(), o.n()); *id != cap && e <= 33.0 && !(pr && st.contains(id)) && (o >= mb - 3.0 || (e <= 22.0 && o >= mb - 11.0 && potencial(p) >= mb + 3.0)) && !(gem.n() > te.n()) && !loan.t() && !pid.contains(id) && valor(p, &q, &ids[v]) * kp <= caja }).map(|(p, [_, e, o, ..])| (p, mx(1.0, o.n() - 40.0) * if e.n() <= 22.0 { 1.6 } else { 1.0 })).collect();
        if pool.is_empty() { continue; } let p = r.de(&pool).unwrap(); let o = ficha(&p); let id = uid(); o.asigna(&obj! { id: id, buyer: &ids[b], seller: &ids[v], pid: g!(p.id), v: valor(&p, &q, &ids[v]), st: "p", loan: pr }); queda.insert(b, caja - precio(&o)); pid.push(g!(p.id)); of.push(o);
    } s!(y.mkt = obj! { season: te, offers: of, done: !hay }); guarda();
}
/// El simulador responde como lo haría cada vendedor: suelta al que sobra o al que le salva las cuentas y se resiste a perder figuras. `cuales` (opcional): ids de las ofertas a responder
pub fn responde(y: &V, cuales: &V) {
    let km = (k_ajuste(g!((aj()).mktK)) - 1.0) * 0.18; for o in g!(y.mkt.offers).lista() { if cuales.t() && (g!(o.st) != "p" || !cuales.tiene(&g!(o.id))) { continue; } let ve = g!(o.seller); let q = plantel_de(y, &ve); let pid = g!(o.pid); if g!(o.fig).t() && g!(y.mkt.offers).lista().iter().any(|x| g!(x.pid) == pid && g!(x.st) == "a") { s!(o.st = "r"); continue; } // ya lo vendió a otro de los que lo buscaban
        let l = g!(q.players).columnas([(k!("id"), None), (k!("ovr"), None)]); let i = ordenada(&l, |a, b| b[1].n() - a[1].n()).iter().position(|p| p[0] == pid).map_or(-1, |i| i as i32);
        let pobre = g!(y.eco).t() && g!((cuentas_de(&ve)).cash).n() < 0.0; s!(o.st = if rnd().si(if pobre { 0.95 } else if i < 2 { 0.4 + km } else if i < 6 { 0.6 + km } else { 0.8 + km }) { "a" } else { "r" }); }
}
/// Concreta las aceptadas; las que quedaron sin responder se toman como rechazadas
pub fn confirma(y: &V) -> usize { let mut n = 0; for o in g!(y.mkt.offers).lista() { if g!(o.st) != "a" { s!(o.st = "r"); } else if pase(y, &g!(o.seller), &g!(o.buyer), &g!(o.pid), precio(&o), g!(o.loan).t(), "") { n += 1; } else { s!(o.st = "x"); } } s!(y.mkt.done = true); n }
