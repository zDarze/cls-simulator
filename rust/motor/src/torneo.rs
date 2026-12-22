//! Formatos de torneo: sorteos, fixtures, llaves y paso de una fase a la siguiente.
use crate::{azar::*, base::*, tablas::*, valor::*};
use crate::{arr, g, k, obj, s};
use std::collections::{HashMap, HashSet};

pub type Cruce = (V, V);
pub fn cruces(v: &V) -> Vec<Cruce> { v.lista().iter().map(|p| (p.get(0), p.get(1))).collect() }
pub fn cruces_v(p: &[Cruce]) -> V { p.iter().map(|(a, b)| arr![a, b]).collect::<Vec<V>>().into() }
fn distintos(l: &[V]) -> usize { l.iter().map(|x| x.s()).collect::<HashSet<S>>().len() }
fn potencia(n: usize) -> bool { n.is_power_of_two() }
/// Mayor potencia de 2 que no pasa de `n`
fn piso2(n: usize) -> usize { if n == 0 { 0 } else { 1 << n.ilog2() } }
/// Tamaño de la llave de doble eliminación
fn llave_de(n: usize) -> usize { let mut p = 4; while p < n { p *= 2; } p }

/* ---------- Generadores de fixture ---------- */
/// Todos contra todos con el método canónico de Werra: cada club alterna local y visitante y nunca repite más de 2 seguidos.
/// La segunda rueda invierte las localías y arranca desde la fecha 2, para que nadie juegue ida y vuelta en fechas seguidas
fn todos(teams: &[V], doble: bool) -> Vec<Vec<Cruce>> {
    if teams.is_empty() { return vec![]; } let mut t: Vec<V> = rnd().mezcla(teams); if t.len() % 2 == 1 { t.push(Nul); } let n = t.len(); let m = n - 1;
    let mut f: Vec<Vec<Cruce>> = (0..m).map(|r| {
        let mut ms = vec![]; let mut pone = |x: usize, y: usize| if t[x].t() && t[y].t() { ms.push((t[x].clone(), t[y].clone())); }; if r % 2 == 1 { pone(m, r); } else { pone(r, m); }
        for i in 1..n / 2 { let (a, b) = ((r + i) % m, (r + m - i) % m); if i % 2 == 1 { pone(b, a); } else { pone(a, b); } } ms }).collect();
    if doble { let v: Vec<Vec<Cruce>> = (0..m).map(|i| f[(i + 1) % m].iter().map(|(a, b)| (b.clone(), a.clone())).collect()).collect(); f.extend(v); } f
}
fn semillas(p: usize) -> Vec<usize> { let mut a = vec![1]; while a.len() < p { let n = a.len() * 2; a = a.into_iter().flat_map(|x| [x, n + 1 - x]).collect(); } a }
fn fase(tipo: &str, nombre: &str, o: V) -> V { let st = obj! { id: uid(), type: tipo, name: nombre, M: obj! {}, rounds: arr![], done: false }; st.asigna(&o); st }
fn suma_partido(ms: &V, h: &V, a: &V, o: Option<V>) -> V { let id: V = format!("m{}", uid()).into(); let m = obj! { id: &id, h: h, a: a, r: Nul }; if let Some(o) = o { m.asigna(&o); } ms.set(&id, m); id }
fn jornada(st: &V, i: usize, ms: Vec<V>) { g!(st.rounds).push(obj! { name: format!("Jornada {}", i + 1), ms: ms }); }
fn jornadas(st: &V, r: &[Vec<Cruce>]) { let m = g!(st.M); for (i, ms) in r.iter().enumerate() { jornada(st, i, ms.iter().map(|(h, a)| suma_partido(&m, h, a, None)).collect()); } }
fn liga(nombre: &str, teams: &[V], doble: V, tag: &str) -> V { let st = fase("league", nombre, obj! { teams: teams.to_vec(), double: &doble, tag: tag }); jornadas(&st, &todos(teams, doble.t())); st }
fn grupos(nombre: &str, gs: &[Vec<V>], doble: V, nombres: &[String], tag: &str) -> V {
    let l: Vec<V> = gs.iter().enumerate().map(|(i, x)| obj! { name: nombres.get(i).cloned().unwrap_or_else(|| format!("Grupo {}", (b'A' + i as u8) as char)), teams: x.clone() }).collect();
    let st = fase("groups", nombre, obj! { groups: l, double: &doble, tag: tag }); let per: Vec<_> = gs.iter().map(|x| todos(x, doble.t())).collect(); let m = g!(st.M);
    for i in 0..per.iter().map(|r| r.len()).max().unwrap_or(0) { let mut ids = vec![]; for (gi, rs) in per.iter().enumerate() { if let Some(r) = rs.get(i) { for (h, a) in r { ids.push(suma_partido(&m, h, a, Some(obj! { g: gi }))); } } } jornada(&st, i, ids); }
    s!(st.teams = gs.concat()); st
}

/* ---------- Bombos y sorteos ---------- */
pub fn bombos(teams: &[V], n: usize, cfg: &V) -> Vec<Vec<V>> {
    let mut p: Vec<Vec<V>> = vec![vec![]; n]; let pm = g!(cfg.potsManual);
    if g!(cfg.potsManualOn).t() && pm.t() { for t in teams { p[entre(pm.get(t).no(1.0) - 1.0, 0.0, n as f64 - 1.0) as usize].push(t.clone()); } } else { let sz = teams.len().div_ceil(n); for (i, t) in por_media(teams).into_iter().enumerate() { p[(i / sz).min(n - 1)].push(t); } }
    p.iter().map(|x| por_media(x)).collect()
}
struct Suizo { pares: Vec<Cruce>, bombos: Vec<Vec<V>>, fechas: Vec<Vec<Cruce>> }
/// Jornada de la liga suiza: emparejamiento perfecto con retroceso limitado
struct Empareja<'a> { libres: Vec<usize>, ms: Vec<(usize, usize)>, resta: i32, met: &'a [Vec<bool>], cnt: &'a [Vec<f64>], pot: &'a [usize], cat: &'a [V], junta: bool }
impl Empareja<'_> {
    fn va(&mut self) -> bool {
        if self.libres.is_empty() { return true; } self.resta -= 1; if self.resta < 0 { return false; } let mut best: Option<(usize, Vec<usize>)> = None;
        for &x in &self.libres { let c: Vec<usize> = self.libres.iter().copied().filter(|&y| y != x && !self.met[x][y] && (self.junta || self.cat[x] != self.cat[y])).collect(); if best.as_ref().is_none_or(|b| c.len() < b.1.len()) { best = Some((x, c)); } }
        let (x, c) = best.unwrap(); if c.is_empty() { return false; } let mut pool: Vec<(usize, f64)> = c.into_iter().map(|v| (v, 1.0 / (1.0 + 3.0 * self.cnt[x][self.pot[v]]) / (1.0 + self.cnt[v][self.pot[x]]))).collect();
        let mut orden = vec![]; while !pool.is_empty() { let v = rnd().de(&pool).unwrap(); orden.push(v); let i = pool.iter().position(|p| p.0 == v).unwrap(); pool.remove(i); }
        for y in orden { self.libres.retain(|z| *z != x && *z != y); self.ms.push((x, y)); if self.va() { return true; } self.ms.pop(); self.libres.push(x); self.libres.push(y); } false
    }
}
fn sortea_suizo(teams: &[V], m: usize, cfg: &V) -> Option<Suizo> {
    let np = mx(1.0, mn(8.0, g!(cfg.swissPots).no(4.0))) as usize; let bs = bombos(teams, np, cfg); let n = teams.len(); let ix: HashMap<S, usize> = teams.iter().enumerate().map(|(i, t)| (t.s(), i)).collect();
    let mut pot = vec![0; n]; for (i, p) in bs.iter().enumerate() { for t in p { pot[ix[&t.s()]] = i; } } if n % 2 == 1 || m >= n { return None; } let cat: Vec<V> = teams.iter().map(cat_de).collect(); let mezcla = g!(cfg.sameCat).t();
    for at in 0..400 {
        let (mut met, mut cnt, mut casa) = (vec![vec![false; n]; n], vec![vec![0.0; np]; n], vec![0; n]); let mut fechas: Vec<Vec<(usize, usize)>> = vec![]; let mut ok = true;
        for _ in 0..m {
            let mut e = Empareja { libres: (0..n).collect(), ms: vec![], resta: 4000, met: &met, cnt: &cnt, pot: &pot, cat: &cat, junta: at > 300 || mezcla }; if !e.va() { ok = false; break; } let ms = e.ms;
            fechas.push(ms.into_iter().map(|(x, y)| { met[x][y] = true; met[y][x] = true; cnt[x][pot[y]] += 1.0; cnt[y][pot[x]] += 1.0; let hx = casa[x] <= casa[y]; casa[if hx { x } else { y }] += 1; if hx { (x, y) } else { (y, x) } }).collect());
        }
        if !ok { continue; } let mut visto = HashSet::new(); let mut pares = vec![]; let v = |p: &(usize, usize)| (teams[p.0].clone(), teams[p.1].clone());
        for x in ordenada(&(0..n).collect::<Vec<_>>(), |a, b| pot[*a] as f64 - pot[*b] as f64) { for (i, r) in fechas.iter().enumerate() { for (j, p) in r.iter().enumerate() { if (p.0 == x || p.1 == x) && visto.insert((i, j)) { pares.push(v(p)); } } } }
        return Some(Suizo { pares, bombos: bs, fechas: fechas.iter().map(|r| r.iter().map(v).collect()).collect() });
    }
    None
}
fn grilla(l: &[Vec<V>]) -> V { l.iter().map(|x| V::from(x.clone())).collect::<Vec<V>>().into() }
fn suiza(t: &V, nombre: &str, teams: &[V], m: usize) -> V {
    let st = fase("swiss", nombre, obj! { teams: teams.to_vec(), m: m }); let cfg = g!(t.cfg); let fijas = g!(cfg.rounds); if fijas.t() { jornadas(&st, &fijas.lista().iter().map(cruces).collect::<Vec<_>>()); return st; }
    match if g!(cfg.swissPots).t() { sortea_suizo(teams, m, &cfg) } else { None } {
        Some(d) => { jornadas(&st, &d.fechas); let vivo = g!(cfg.liveDraw).t(); s!(t.draw = obj! { type: "swiss", pairs: cruces_v(&d.pares), pots: grilla(&d.bombos), live: vivo, done: !vivo, step: 0 }); }
        None => { let mut r = todos(teams, false); r.truncate(m); jornadas(&st, &r); }
    } st
}

/* ---------- Eliminación directa ---------- */
fn empareja(teams: &[V], sembrado: bool) -> Vec<Cruce> {
    let n = teams.len(); let en = |i: usize| teams.get(i).cloned().unwrap_or(U);
    if sembrado && potencia(n) && n >= 2 { semillas(n).chunks(2).map(|o| (en(o[0] - 1), en(o[1] - 1))).collect() } else if sembrado { (0..n.div_ceil(2)).map(|i| (en(i), en(n - 1 - i))).collect() }
    else { rnd().mezcla(teams).chunks(2).map(|p| (p[0].clone(), p.get(1).cloned().unwrap_or(U))).collect() }
}
pub fn nombre_ronda(c: usize, previa: bool) -> String { if previa { return "Fase previa".into(); } match c { 1 => "Final".into(), 2 => "Semifinales".into(), 4 => "Cuartos de final".into(), 8 => "Octavos de final".into(), c if potencia(c) => format!("{c}avos de final"), c => format!("Ronda de {}", c * 2) } }
fn ronda_ko(st: &V, pares: Vec<Cruce>, previa: bool) {
    let (ro, o, m) = (g!(st.rounds), g!(st.o), g!(st.M)); let c = pares.len(); let fin = c == 1 && !previa; let legs = if fin { g!(o.finalLegs) } else { g!(o.legs) }; let l2 = |x: usize| red(libm::log2(x as f64));
    let dist = if previa { l2(c * 2) + if potencia(c * 2) { 0.0 } else { 1.0 } } else { l2(c) }; let (sede, rk) = (g!(o.venue), g!(o.rank));
    let ties: Vec<V> = pares.into_iter().map(|(a, b)| {
        let id = uid(); let t = obj! { id: &id, a: &a, b: &b, legs: arr![], w: Nul, l: Nul, rd: ro.len(), dist: dist, pre: previa };
        let l = if legs == 2.0 { let x = suma_partido(&m, &b, &a, Some(obj! { tie: &id, leg: 1, dist: dist, ko: 1 })); arr![x, suma_partido(&m, &a, &b, Some(obj! { tie: &id, leg: 2, dist: dist, ko: 1 }))] } else {
            // partido único: sede neutral, local el de mejor campaña (o.rank = puesto de cada club) o sorteado
            let (ra, rb) = if rk.t() { (rk.get(&a), rk.get(&b)) } else { (U, U) }; let la = if sede == "best" && ra.hay() && rb.hay() { ra.n() <= rb.n() } else { rnd().si(0.5) }; let (h, v) = if la { (&a, &b) } else { (&b, &a) };
            let e = obj! { tie: &id, leg: 0, dist: dist, ko: 1 }; if sede == "neutral" { s!(e.neutral = true); } arr![suma_partido(&m, h, v, Some(e))] };
        if fin && g!(o.finalNeutral).t() { m.get(&l.get(0)).set(k!("neutral"), true.into()); } s!(t.legs = l); t }).collect();
    ro.push(obj! { name: nombre_ronda(c, previa), ties: ties, pre: previa, legs: legs });
}
/// Cantidad de cruces de fase previa que hacen falta para llegar a 4, 8, 16… (0 si no hace falta)
pub fn cuantos_previa(n: usize) -> usize { if n < 3 || potencia(n) { 0 } else { n - piso2(n) } }
/// ¿Los cruces de fase previa elegidos a mano sirven para estos clubes?
pub fn sirve_previa(teams: &[V], p: &V) -> bool { let n = cuantos_previa(teams.len()); if n == 0 || !p.es_arr() || p.len() != n { return false; } let f: Vec<V> = p.lista().iter().flat_map(|x| x.lista()).collect(); f.len() == 2 * n && distintos(&f) == 2 * n && f.iter().all(|x| teams.contains(x)) }
/// Propuesta inicial: la fase previa la juegan los de menor media
pub fn previa_auto(teams: &[V]) -> Vec<Cruce> { let n = cuantos_previa(teams.len()); let l = por_media(teams).split_off(teams.len() - 2 * n); (0..n).map(|i| (l[i].clone(), l[2 * n - 1 - i].clone())).collect() }
fn por_categoria(l: &[V]) -> Vec<V> {
    let cats = g!((db()).cats).columnas([(k!("id"), None)]); let ci = |id: &V| { let c = club(id); if !c.t() { return 99.0; } let x = g!(c.catId); cats.iter().position(|k| k[0] == x).map_or(99.0, |i| i as f64) };
    let v: Vec<(V, f64)> = por_media(l).into_iter().map(|x| { let c = ci(&x); (x, c) }).collect(); ordenada(&v, |a, b| a.1 - b.1).into_iter().map(|x| x.0).collect()
}
pub fn llave(nombre: &str, teams: &[V], op: &V) -> V {
    let (mut teams, mut op) = (teams.to_vec(), op.clone()); if op.sub(k!("prelim")) == "worstcat" { teams = por_categoria(&teams); op = op.clona(); s!(op.prelim = "worst"); }
    let o = obj! { legs: 1, finalLegs: 1, prelim: "random", seeded: false }; o.asigna(&op); let st = fase("ko", nombre, obj! { teams: teams.clone(), o: &o }); let n = teams.len(); let p = piso2(n); let sem = g!(o.seeded).t();
    if n == 2 { ronda_ko(&st, vec![(teams[0].clone(), teams[1].clone())], false); } else if n == p { let fp = g!(o.firstPairs); let c = if fp.t() { cruces(&fp) } else { empareja(&teams, sem) }; ronda_ko(&st, c, false); } else {
        let q = n - p; let modo = g!(o.prelim); let pp = g!(o.prePairs); let mano = modo == "manual" && sirve_previa(&teams, &pp); let sin = |pre: &[V]| teams.iter().filter(|t| !pre.contains(t)).cloned().collect::<Vec<V>>(); let planos = |c: Vec<Cruce>| c.into_iter().flat_map(|(a, b)| [a, b]).collect::<Vec<V>>();
        let pre: Vec<V> = if mano { planos(cruces(&pp)) } else if modo == "manual" { planos(previa_auto(&teams)) }
            else if modo == "fewest" && g!(o.pts).t() { let pts = g!(o.pts); let l: Vec<(V, f64)> = teams.iter().map(|t| (t.clone(), pts.get(t).no(0.0))).collect(); ordenada(&l, |a, b| b.1 - a.1).split_off(n - 2 * q).into_iter().map(|x| x.0).collect() }
            else if modo == "worst" { teams[n - 2 * q..].to_vec() } else { let mut x = rnd().mezcla(&teams); x.truncate(2 * q); x };
        s!(st.byes = sin(&pre)); ronda_ko(&st, if mano { cruces(&pp) } else { empareja(&pre, sem && modo == "worst") }, true); plan_previa(&st);
    } st
}
/// Cruces de la ronda que sigue a la fase previa: cada lado es un club o { w: cruce previo del que sale }. Se sortea una sola vez
pub fn plan_previa(st: &V) -> V {
    if g!(st.plan).t() { return g!(st.plan); } let ws: Vec<V> = (0..g!(st.rounds[0].ties).len()).map(|i| obj! { w: i }).collect(); let b = g!(st.byes).lista(); let bs = if g!(st.o.seeded).t() { b } else { rnd().mezcla(&b) };
    let n = ws.len().min(bs.len()); let resto = [&bs[n..], &ws[n..]].concat(); let mut p: Vec<Cruce> = (0..n).map(|i| (bs[i].clone(), ws[i].clone())).collect(); if !resto.is_empty() { p.extend(empareja(&resto, false)); } s!(st.plan = cruces_v(&p)); g!(st.plan)
}
pub fn avanza_ko(st: &V) {
    for _ in 0..10 {
        let r = g!(st.rounds).ult(); let mut todo = true; let m = g!(st.M); let ties = g!(r.ties).lista();
        for t in &ties { if g!(t.w).t() { continue; } let ms: Vec<V> = g!(t.legs).lista().iter().map(|i| m.get(i)).collect(); if !ms.iter().all(|x| g!(x.r).t()) { todo = false; continue; } let u = ms.last().unwrap(); let w = if g!(u.r.w) == "h" { g!(u.h) } else { g!(u.a) }; s!(t.l = if w == g!(t.a) { g!(t.b) } else { g!(t.a) }); s!(t.w = w); }
        if !todo { return; } let ws: Vec<V> = ties.iter().map(|t| g!(t.w)).collect(); let pre = g!(r.pre).t();
        if ws.len() == 1 && !pre { s!(st.done = true); s!(st.champ = &ws[0]); s!(st.runner = g!((ties[0]).l)); return; }
        let de = |x: V| if x.es_s() { x } else { ws[g!(x.w).i()].clone() };
        let c = if pre { cruces(&plan_previa(st)).into_iter().map(|(a, b)| (de(a), de(b))).collect() } else { ws.chunks(2).map(|p| (p[0].clone(), p.get(1).cloned().unwrap_or(U))).collect() }; ronda_ko(st, c, false);
    }
}

/* ---------- Doble eliminación ---------- */
/// `pares` (opcional): cruces de la primera ronda de ganadores elegidos a mano, [a, b] con b vacío si a pasa libre
fn doble_elim(nombre: &str, teams: &[V], pares: Option<Vec<Cruce>>) -> V {
    let n = teams.len(); let p = llave_de(n); let q = p.ilog2() as usize; let st = fase("de", nombre, obj! { teams: teams.to_vec(), nodes: arr![], k: q }); let mut ns: Vec<V> = vec![];
    let mut mas = |br: &str, rd: usize, a: V, b: V| { ns.push(obj! { id: ns.len(), br: br, rd: rd, a: a, b: b, done: false, w: Nul, l: Nul, mid: Nul }); ns.len() - 1 }; let lado = |id: V| if id.t() { obj! { t: "team", id: id } } else { obj! { t: "bye" } }; let sale = |t: &str, n: usize| obj! { t: t, n: n };
    let o = semillas(p); let en = |x: usize| lado(teams.get(x - 1).cloned().unwrap_or(Nul)); let mut w: Vec<Vec<usize>> = vec![vec![], vec![]];
    match pares { Some(l) => for (a, b) in l { let i = mas("W", 1, lado(a), lado(b)); w[1].push(i); }, None => for i in 0..p / 2 { let i = mas("W", 1, en(o[2 * i]), en(o[2 * i + 1])); w[1].push(i); } }
    for r in 2..=q { let l = (0..p >> r).map(|i| mas("W", r, sale("w", w[r - 1][2 * i]), sale("w", w[r - 1][2 * i + 1]))).collect(); w.push(l); }
    let mut l: Vec<usize> = (0..p / 4).map(|i| mas("L", 1, sale("l", w[1][2 * i]), sale("l", w[1][2 * i + 1]))).collect(); l = (0..p / 4).map(|i| mas("L", 2, sale("w", l[i]), sale("l", w[2][i]))).collect(); let mut rd = 2;
    for j in 2..q { let c = p >> (j + 1); rd += 1; l = (0..c).map(|i| mas("L", rd, sale("w", l[2 * i]), sale("w", l[2 * i + 1]))).collect(); rd += 1; l = (0..c).map(|i| mas("L", rd, sale("w", l[i]), sale("l", w[j + 1][i]))).collect(); }
    let f = mas("F", 1, sale("w", w[q][0]), sale("w", l[0])); s!(st.final = f); s!(st.lbRounds = rd);
    for x in &ns { let (br, r) = (g!(x.br), g!(x.rd).i()); s!(x.dist = if br == "F" { 0 } else if br == "W" { q - r + 1 } else { (rd - r).div_ceil(2) + 1 }); } s!(st.nodes = ns); avanza_de(&st); st
}
pub fn avanza_de(st: &V) {
    let ns = g!(st.nodes).lista(); let m = g!(st.M); let de = |s: V| -> V { let t = g!(s.t); if t == "team" { return g!(s.id); } if t == "bye" { return "BYE".into(); } let nd = &ns[g!(s.n).i()]; if !g!(nd.done).t() { return U; } if t == "w" { g!(nd.w) } else { g!(nd.l) } };
    let mut sigue = true; let mut n = 0; while sigue && n < 50 { n += 1; sigue = false; for nd in &ns {
        if g!(nd.done).t() { continue; } let mid = g!(nd.mid); if mid.t() { let x = m.get(&mid); if g!(x.r).t() { let h = g!(x.r.w) == "h"; let (a, b) = (g!(x.h), g!(x.a)); let (w, l) = if h { (a, b) } else { (b, a) }; s!(nd.done = true); s!(nd.w = w); s!(nd.l = l); sigue = true; } continue; }
        let (a, b) = (de(g!(nd.a)), de(g!(nd.b))); if a.es_u() || b.es_u() { continue; } sigue = true; if a == "BYE" || b == "BYE" { s!(nd.done = true); s!(nd.l = "BYE"); s!(nd.w = if a == "BYE" { b } else { a }); continue; }
        s!(nd.mid = suma_partido(&m, &a, &b, Some(obj! { ko: 1, node: g!(nd.id), dist: g!(nd.dist), br: g!(nd.br), neutral: true }))); // todo a partido único en cancha neutral
    } }
    let f = &ns[g!(st.final).i()]; if g!(f.done).t() { s!(st.done = true); s!(st.champ = g!(f.w)); s!(st.runner = g!(f.l)); }
}
/// Rondas de la doble eliminación en el orden en que se muestran: ganadores, perdedores y final
pub fn rondas_de(st: &V) -> Vec<(String, Vec<V>)> {
    let mut r: Vec<(usize, usize, Vec<V>)> = vec![]; for nd in g!(st.nodes).lista() { let b = match g!(nd.br).s().txt() { "W" => 0, "L" => 1, _ => 2 }; let d = g!(nd.rd).i(); match r.iter_mut().find(|x| x.0 == b && x.1 == d) { Some(x) => x.2.push(nd), None => r.push((b, d, vec![nd])) } }
    r.sort_by_key(|x| (x.0, x.1)); r.into_iter().map(|(b, d, n)| (match b { 2 => "Final (ganadores vs perdedores)".into(), 0 => format!("Llave de ganadores · Ronda {d}"), _ => format!("Llave de perdedores · Ronda {d}") }, n)).collect()
}

/* ---------- Creación de torneos ---------- */
/// Grupos de la temporada anterior, si no hay que sortear de nuevo
fn repite_grupos(cfg: &V, tm: &[V], n: f64) -> V { let kg = g!(cfg.keepGroups); if !g!(cfg.reDraw).t() && kg.t() && g!(cfg.draw) != "manual" && tm.iter().all(|c| { let x = kg.get(c); x.hay() && x.n() < n }) { let c = cfg.clona(); s!(c.draw = "manual"); s!(c.groupManual = kg); c } else { cfg.clone() } }
pub fn crea(cfg: &V) -> V {
    let nombre = g!(cfg.name).o("Torneo"); let te = g!(cfg.teams).lista(); let t = obj! { id: uid(), cfg: cfg.copia(), name: &nombre, key: nombre.txt().to_lowercase().trim(), season: { let x = g!(cfg.season); if x.t() { x } else { pagina("anio", &[]) } }, teams: te.clone(), stages: arr![], si: 0, done: false, champion: Nul, stats: obj! {}, bless: arr![], played: 0, coinsPaid: false, created: ahora(), titles: arr![] };
    crate::avance::adjunta_bendicion(&t); let seed = por_media(&te); s!(t.seed = seed.clone()); let f = g!(cfg.format).s(); let tm = &te; let n = tm.len(); let doble = g!(cfg.double);
    let sorteo = |d: Sorteo| { let v = g!(cfg.liveDraw).t(); s!(t.draw = obj! { type: "groups", pots: grilla(&d.bombos), groups: grilla(&d.grupos), order: d.orden, live: v, done: !v, step: 0 }); };
    let st = match f.txt() {
        "liga" => liga("Liga", tm, doble, "reg"), "dividida" => liga("Fase regular", tm, doble, "reg"), "apcl" => liga("Apertura", tm, doble, "ap"),
        "copa" => {
            let p2 = n >= 4 && potencia(n); let mut fp: Option<Vec<Cruce>> = None; let sd = g!(cfg.seeded); let xs = g!(cfg.xsrc);
            let mpr = if sd == "manual" { g!(cfg.manualPairs) } else if sd == "order" && p2 { cruces_v(&orden_pares(tm)) } else if sd == "cross" && p2 && xs.t() && xs.len() == 2 { cruza_divisiones(&xs.get(0).lista(), &xs.get(1).lista(), tm).map_or(Nul, |x| cruces_v(&x)) } else if !g!(cfg.reDraw).t() { g!(cfg.keepPairs) } else { U };
            if p2 && mpr.es_arr() && sd != true { let fl: Vec<V> = mpr.lista().iter().flat_map(|x| x.lista()).collect(); if mpr.len() == n / 2 && distintos(&fl) == n && fl.iter().all(|x| tm.contains(x)) { fp = Some(cruces(&mpr)); } }
            let cd = g!(cfg.catDraw); if fp.is_none() && p2 && sd == false && cd.t() { fp = Some(pares_categoria(tm, &cd)); }
            llave("Copa", if sd == true { &seed } else { tm }, &obj! { legs: g!(cfg.koLegs), finalLegs: g!(cfg.finalLegs), prelim: g!(cfg.prelim), prePairs: g!(cfg.prePairs), seeded: sd == true, finalNeutral: g!(cfg.finalNeutral), firstPairs: fp.map(|x| cruces_v(&x)), venue: "neutral", catDraw: if sd == false { cd } else { false.into() } })
        }
        "playoff" => if g!(cfg.zones).n() > 1.0 { grupos("Fase regular (zonas)", &zonas(tm, g!(cfg.zones).i(), cfg), doble, &["A", "B", "C", "D"].map(|x| format!("Zona {x}")), "reg") } else { liga("Fase regular", tm, doble, "reg") },
        "champions" => suiza(&t, "Fase de liga", tm, (g!(cfg.swissM).no(8.0) as usize).min(n - 1)),
        "doble" => { let (o, p) = siembra_de(&t, tm, &seed); doble_elim("Doble eliminación", &o, p) }
        "copagrupos" | "gruposliguilla" => {
            if g!(cfg.groupSize).t() { s!(cfg.groups = mx(2.0, (n as f64 / g!(cfg.groupSize).n()).ceil())); } let gr = g!(cfg.groups).n();
            if g!(cfg.qualTotal).t() { let q = g!(cfg.qualTotal).n(); let a = mx(1.0, (q / gr).floor()); s!(cfg.advFirst = a); s!(cfg.advThirds = mx(0.0, q - a * gr)); }
            let c = g!(t.cfg); s!(c.groups = g!(cfg.groups)); s!(c.advFirst = g!(cfg.advFirst)); s!(c.advThirds = g!(cfg.advThirds)); let d = sortea_grupos(tm, gr as usize, &repite_grupos(cfg, tm, gr)); let st_g = d.grupos.clone(); sorteo(d); grupos("Fase de grupos", &st_g, doble, &[], "groups")
        }
        "dosgrupos" => { let c = g!(t.cfg); c.asigna(&doble_grupo(cfg, n)); let g1 = g!(c.g1).n(); let d = sortea_grupos(tm, g1 as usize, &repite_grupos(cfg, tm, g1)); let gs = d.grupos.clone(); sorteo(d); grupos("Primera fase de grupos", &gs, doble, &[], "groups") }
        _ => panic!("formato inválido"),
    };
    g!(t.stages).push(st); t
}
/// Liga dividida: la fase dividida tiene su propia casilla de ida y vuelta (los torneos viejos sin ella copian la de la fase regular)
pub fn vuelta_dividida(cfg: &V) -> bool { let d = g!(cfg.double2); if d.nada() { g!(cfg.double).t() } else { d.t() } }
/// Primera ronda de una copa sorteada según la categoría: 'avoid' = evita cruces de la misma categoría, 'same' = solo entre la misma categoría hasta donde se pueda
fn pares_categoria(teams: &[V], modo: &V) -> Vec<Cruce> {
    let mut b: Vec<(V, Vec<V>)> = vec![]; for id in rnd().mezcla(teams) { let c = cat_de(&id); match b.iter_mut().find(|x| x.0 == c) { Some(x) => x.1.push(id), None => b.push((c, vec![id])) } } let mut b: Vec<Vec<V>> = b.into_iter().map(|x| x.1).collect(); let mut out = vec![];
    if *modo == "same" { let mut resto = vec![]; for l in b.iter_mut() { while l.len() > 1 { let x = l.pop().unwrap(); out.push((x, l.pop().unwrap())); } resto.append(l); } out.extend(rnd().mezcla(&resto).chunks_exact(2).map(|p| (p[0].clone(), p[1].clone()))); return rnd().mezcla(&out); }
    // el club de la categoría más numerosa enfrenta a uno de la siguiente más numerosa: así quedan las menos repeticiones posibles
    while b.iter().any(|l| !l.is_empty()) { ordena(&mut b, |x, y| y.len() as f64 - x.len() as f64); let a = b[0].pop().unwrap(); let i = (1..b.len()).find(|i| !b[*i].is_empty()).unwrap_or(0); let o = b[i].pop().unwrap_or(U); out.push((a, o)); } rnd().mezcla(&out)
}
/// Zonas de la liga con playoff: a mano, parejas por media (en serpentina) o al azar. Si no cambia el sorteo, se repiten las de la temporada anterior
fn zonas(tm: &[V], z: usize, cfg: &V) -> Vec<Vec<V>> {
    let mut gs: Vec<Vec<V>> = vec![vec![]; z]; let ok = |m: &V| m.t() && { let v: Vec<V> = tm.iter().map(|c| m.get(c)).collect(); v.iter().all(|x| x.hay() && x.n() >= 0.0 && x.n() < z as f64) && (0..z).all(|i| v.iter().filter(|x| **x == i as f64).count() >= 2) };
    let zm = g!(cfg.zoneManual); let modo = g!(cfg.zoneDraw); let src = if modo == "manual" && ok(&zm) { zm } else { let a = g!(cfg.zoneAssign); if a.t() { a } else if !g!(cfg.reDraw).t() { g!(cfg.keepZones) } else { U } };
    if ok(&src) { for c in tm { gs[src.get(c).i()].push(c.clone()); } } else if modo == "balanced" { for (i, c) in por_media(tm).into_iter().enumerate() { let (r, q) = (i / z, i % z); gs[if r % 2 == 1 { z - 1 - q } else { q }].push(c); } } else { for (i, c) in rnd().mezcla(tm).into_iter().enumerate() { gs[i % z].push(c); } } gs
}
/// Orden de los clubes en la doble eliminación: por media (fuertes vs débiles), por la tabla histórica del torneo, al azar o con los cruces elegidos a mano
fn siembra_de(t: &V, tm: &[V], seed: &[V]) -> (Vec<V>, Option<Vec<Cruce>>) {
    let c = g!(t.cfg); let m = g!(c.deDraw).o("level"); if m == "manual" && sirve_de(tm, &g!(c.dePairs)) { return (seed.to_vec(), Some(cruces(&g!(c.dePairs)))); } if m == "random" { return (rnd().mezcla(tm), None); }
    if m == "hist" { let (co, sy, key) = (g!(t.comp), g!(t.sys), g!(t.key)); let ts = torneos().filtra(|x| x != t && g!(x.stages).t() && if co.t() { g!(x.comp) == co && g!(x.sys) == sy } else { g!(x.key) == key }); let h: Vec<V> = historica(&ts).iter().map(|r| g!(r.id)).collect();
        let l: Vec<(V, f64)> = tm.iter().map(|id| (id.clone(), h.iter().position(|x| x == id).map_or_else(|| 1e4 + seed.iter().position(|x| x == id).unwrap() as f64, |i| i as f64))).collect(); return (ordenada(&l, |a, b| a.1 - b.1).into_iter().map(|x| x.0).collect(), None); }
    (seed.to_vec(), None)
}
/// ¿Los cruces a mano de la doble eliminación sirven para estos clubes? Cada club una vez, ningún cruce vacío y los libres justos
pub fn sirve_de(teams: &[V], p: &V) -> bool { if !p.es_arr() || p.len() != llave_de(teams.len()) / 2 { return false; } let l = p.lista(); let f: Vec<V> = l.iter().flat_map(|x| x.lista()).filter(V::t).collect(); l.iter().all(|x| x.get(0).t() || x.get(1).t()) && f.len() == teams.len() && distintos(&f) == f.len() && f.iter().all(|x| teams.contains(x)) }
/// Propuesta de cruces a mano: la misma llave que arma el orden por media
pub fn de_auto(teams: &[V]) -> Vec<Cruce> { let sd = por_media(teams); let en = |x: usize| sd.get(x - 1).cloned().unwrap_or(Nul); semillas(llave_de(teams.len())).chunks(2).map(|o| { let (a, b) = (en(o[0]), en(o[1])); if a.t() { (a, b) } else { (b, Nul) } }).collect() }
/// Playoff con cruces a mano: rehace la fase con los cruces que eligió el usuario y la deja lista para jugar.
/// `sigue` = todavía está eligiendo; la llave ya muestra los cruces nuevos
pub fn confirma_cruces(t: &V, st: &V, p: &V, sigue: bool) -> V {
    let Some(i) = g!(t.stages).pos(st) else { return st.clone() }; if !g!(st.pick).t() { return st.clone(); } let o = g!(st.o).clona(); s!(o.firstPairs = cruces_v(&cruces(p))); let ns = llave(g!(st.name).s().txt(), &g!(st.teams).lista(), &o); s!(ns.id = g!(st.id));
    if sigue { s!(ns.pick = true); s!(ns.pickPairs = cruces_v(&cruces(p))); } g!(t.stages).set(i, ns.clone()); guarda(); ns
}
/// Cuántos pasan de una fase de grupos: los primeros de cada uno y los mejores del puesto siguiente
fn pasan(q: f64, g: f64) -> (usize, usize) { ((q / g).floor() as usize, (q % g) as usize) }
/// Doble fase de grupos, ajustada a la cantidad de clubes: g1 y g2 = grupos de cada ronda, q1 = pasan a la segunda, q2 = pasan al mata-mata (0 = el torneo termina en la segunda ronda)
pub fn doble_grupo(cfg: &V, n: usize) -> V {
    let n = n as f64; let mitad = mx(1.0, (n / 2.0).floor()); let g1 = entre(g!(cfg.g1).no(red(n / 4.0)), 1.0, mitad); let g2 = entre(g!(cfg.g2).no(2.0), 1.0, mitad); let q1 = entre(g!(cfg.q1).no(g1 * 2.0), mn(n, mx(g1, 2.0 * g2)), n); let q2 = if g!(cfg.q2) == 0.0 { 0.0 } else { entre(g!(cfg.q2).no(2.0), mx(2.0, g2), q1) };
    let (a, b) = pasan(q1, g1); obj! { g1: g1, g2: g2, q1: q1, q2: q2, groups: g1, advFirst: a, advThirds: b }
}
/// Reparte a los clasificados en la segunda ronda de grupos: los mejores quedan separados y se evita repetir rivales de la primera
fn sortea_segunda(st: &V, q: &[V], g2: usize) -> Vec<Vec<V>> {
    let mut de = HashMap::new(); for (i, x) in g!(st.groups).lista().iter().enumerate() { for c in g!(x.teams).lista() { de.insert(c.s(), i); } } let mut best: Option<(Vec<Vec<V>>, u32)> = None;
    for _ in 0..80 {
        if best.as_ref().is_some_and(|b| b.1 == 0) { break; } let mut gs: Vec<Vec<V>> = vec![vec![]; g2]; let mut mal = 0;
        for l in q.chunks(g2) { let mut libre = rnd().mezcla(&(0..g2).collect::<Vec<_>>()); for c in l { let j = libre.iter().position(|x| !gs[*x].iter().any(|y| de[&y.s()] == de[&c.s()])).unwrap_or_else(|| { mal += 1; 0 }); gs[libre.remove(j)].push(c.clone()); } }
        if best.as_ref().is_none_or(|b| mal < b.1) { best = Some((gs, mal)); }
    } best.unwrap().0
}
/// Mata-mata con los clasificados de una fase de grupos
fn grupos_ko(t: &V, st: &V, a: (usize, usize)) -> V {
    let c = g!(t.cfg); let q = clasificados(st, a); let pts = obj! {}; let ng = g!(st.groups).len(); for i in 0..ng { for r in tabla(st, Some(i)) { pts.set(&r.id, r.pts.into()); } } let modo = g!(c.koPair).o("cross");
    let o = obj! { legs: g!(c.koLegs), finalLegs: g!(c.finalLegs), prelim: g!(c.prelim).o("worst"), seeded: modo != "random", finalNeutral: g!(c.finalNeutral), pts: pts }; if modo == "cross" && ng > 1 { if let Some(p) = pares_cruzados(st, &q) { s!(o.firstPairs = cruces_v(&p)); } } llave("Fase final", &q, &o)
}
fn avance_cfg(c: &V) -> (usize, usize) { (g!(c.advFirst).no(1.0) as usize, g!(c.advThirds).no(0.0) as usize) }
/// Cuántos pasan de cada grupo en esta fase
pub fn pasan_de(t: &V, st: &V) -> (usize, usize) {
    let (c, tag) = (g!(t.cfg), g!(st.tag)); if tag == "groups" { avance_cfg(&c) } else if tag == "groups2" { if g!(c.q2).t() { pasan(g!(c.q2).n(), g!(st.groups).len() as f64) } else { (0, 0) } } else { (if tag == "split" || !g!(c.qual).t() { 0 } else { V::N((g!(c.qual).n() / g!(c.zones).n()).floor()).i() }, 0) }
}
struct Sorteo { grupos: Vec<Vec<V>>, orden: V, mal: u32, bombos: Vec<Vec<V>> }
/// Sorteo de grupos: por bombos o al azar, con control opcional de repetición de categoría
fn sortea_grupos(teams: &[V], n: usize, cfg: &V) -> Sorteo {
    let modo = g!(cfg.draw); let gm = g!(cfg.groupManual);
    if modo == "manual" && gm.t() { let mut gs = vec![vec![]; n]; let o = arr![]; let l = por_media(teams); for (i, c) in l.iter().enumerate() { let x = gm.get(c); let gi = entre(if x.hay() { x.n() } else { (i % n) as f64 }, 0.0, n as f64 - 1.0) as usize; gs[gi].push(c.clone()); o.push(obj! { cid: c, g: gi, pot: 0 }); } return Sorteo { grupos: gs, orden: o, mal: 0, bombos: vec![l] }; }
    let cat: HashMap<S, V> = teams.iter().map(|t| (t.s(), cat_de(t))).collect(); let con_bombos = modo == "pots"; let mezcla = g!(cfg.sameCat).t(); let mut best: Option<(Sorteo, Vec<(V, usize, usize)>)> = None;
    for _ in 0..80 {
        let mut gs: Vec<Vec<V>> = vec![vec![]; n]; let mut o: Vec<(V, usize, usize)> = vec![]; let mut mal = 0; let bs = if con_bombos { bombos(teams, teams.len().div_ceil(n), cfg) } else { vec![rnd().mezcla(teams)] };
        for (pi, b) in bs.iter().enumerate() { for c in rnd().mezcla(b) {
            let min = gs.iter().map(|x| x.len()).min().unwrap(); let mut op: Vec<usize> = (0..n).filter(|j| gs[*j].len() == min).collect();
            if con_bombos { let libres: Vec<usize> = (0..n).filter(|j| !o.iter().any(|x| x.2 == pi && x.1 == *j)).collect(); if !libres.is_empty() { let l: Vec<usize> = libres.iter().copied().filter(|j| gs[*j].len() <= min + 1).collect(); op = if l.is_empty() { libres } else { l }; } }
            if !mezcla { let x = &cat[&c.s()]; let ok: Vec<usize> = op.iter().copied().filter(|j| !gs[*j].iter().any(|y| cat[&y.s()] == *x)).collect(); if ok.is_empty() { mal += 1; } else { op = ok; } }
            let gi = *rnd().uno(&op); gs[gi].push(c.clone()); o.push((c, gi, pi));
        } }
        if best.as_ref().is_none_or(|b| mal < b.0.mal) { best = Some((Sorteo { grupos: gs, orden: Nul, mal, bombos: bs }, o)); } if mal == 0 { break; }
    }
    let (mut s, o) = best.unwrap(); s.orden = o.into_iter().map(|(c, gi, p)| obj! { cid: c, g: gi, pot: p }).collect::<Vec<V>>().into(); s
}
/// Fase que sigue a una terminada, o nada si el torneo se acabó
pub fn fase_siguiente(t: &V, st: &V) -> V {
    let c = g!(t.cfg); let f = g!(c.format).s(); let (tag, ty) = (g!(st.tag), g!(st.type)); let ko = |n: &str, q: &[V], o: V| { s!(o.legs = g!(c.koLegs)); s!(o.finalLegs = g!(c.finalLegs)); s!(o.finalNeutral = g!(c.finalNeutral)); llave(n, q, &o) };
    let corta = |mut l: Vec<V>, n: f64| { l.truncate(V::N(n).i()); l };
    match f.txt() {
        "dividida" if tag == "reg" => {
            let tb = tabla(st, None); let h = tb.len().div_ceil(2); let l = ids(&tb); let ca = obj! {}; let q = match g!(c.carry) { x if x == "full" => 1.0, x if x == "half" => 0.5, _ => 0.0 };
            let ns = grupos("Fase dividida", &[l[..h].to_vec(), l[h..].to_vec()], vuelta_dividida(&c).into(), &["Grupo campeonato".into(), "Grupo inferior".into()], "split"); if q != 0.0 { for r in &tb { ca.set(&r.id, obj! { pts: red(r.pts * q), pj: 0 }); } } s!(ns.carry = ca); ns
        }
        "apcl" if tag == "ap" => { g!(t.titles).push(obj! { name: "Apertura", cid: &tabla(st, None)[0].id }); liga("Clausura", &g!(t.teams).lista(), g!(c.double), "cl") }
        "apcl" if tag == "cl" => {
            g!(t.titles).push(obj! { name: "Clausura", cid: &tabla(st, None)[0].id }); let (a, b) = (g!(t.titles[0].cid), g!(t.titles[1].cid)); if !g!(c.apFinal).t() { return Nul; }
            let fin = |n: &str, q: &[V]| llave(n, q, &obj! { legs: 1, finalLegs: g!(c.finalLegs).o(1), finalNeutral: g!(c.finalNeutral) }); if a != b { return fin("Final Apertura vs Clausura", &[a, b]); }
            if g!(c.apSame) == "annual" { let an = anual(t); return fin("Final (2 mejores de la tabla anual)", &[an[0].id.clone(), an[1].id.clone()]); } s!(t.finalAwarded = a); Nul
        }
        "playoff" if tag == "reg" => {
            let qual = g!(c.qual).n(); let q = if ty == "groups" { let per = mx(1.0, (qual / g!(c.zones).n()).floor()); let l: Vec<Vec<V>> = (0..g!(st.groups).len()).map(|i| corta(ids(&tabla(st, Some(i))), per)).collect(); let mut q = vec![]; for i in 0..V::N(per).i() { for x in &l { if let Some(y) = x.get(i) { q.push(y.clone()); } } } q } else { corta(ids(&tabla(st, None)), qual) };
            let pp = g!(c.poPair).o("pos"); let rank = obj! {}; for (i, id) in q.iter().enumerate() { rank.set(id, i.into()); } let x = ko("Playoffs", &q, obj! { prelim: g!(c.prelim), seeded: pp != "random", venue: g!(c.koVenue).o("best"), rank: rank });
            if pp == "manual" && !g!(x.rounds[0].pre).t() && q.len() > 2 { s!(x.pick = true); } x // se juega cuando el usuario confirma los cruces
        }
        "champions" if ty == "swiss" => ko("Fase final", &corta(ids(&tabla(st, None)), g!(c.qual).n()), obj! { prelim: g!(c.prelim).o("worst"), seeded: true }),
        "copagrupos" if tag == "groups" => grupos_ko(t, st, avance_cfg(&c)),
        "gruposliguilla" if tag == "groups" => liga("Liguilla final", &clasificados(st, avance_cfg(&c)), g!(c.double2), "liguilla"),
        "dosgrupos" if tag == "groups" => { let gs = sortea_segunda(st, &clasificados(st, avance_cfg(&c)), g!(c.g2).i()); let v = gs.len() > 1; let n: Vec<String> = if v { (1..=gs.len()).map(|i| format!("Grupo {i}")).collect() } else { vec!["Grupo final".into()] }; grupos(if v { "Segunda fase de grupos" } else { "Grupo final" }, &gs, g!(c.double2), &n, "groups2") }
        "dosgrupos" if tag == "groups2" && g!(c.q2).t() => grupos_ko(t, st, pasan_de(t, st)),
        _ => Nul,
    }
}
/// 1.º Grupo A vs 2.º Grupo B, 1.º Grupo C vs 2.º Grupo D... (la llave queda ordenada para que A/B y C/D se crucen tarde)
fn pares_cruzados(st: &V, q: &[V]) -> Option<Vec<Cruce>> {
    let n = q.len(); if !potencia(n) || n < 4 { return None; } let mut pu: HashMap<S, (usize, usize)> = HashMap::new(); let ng = g!(st.groups).len(); for i in 0..ng { for (j, r) in tabla(st, Some(i)).iter().enumerate() { pu.insert(r.id.s(), (i, j)); } }
    let en = |i: usize, j: usize| q.iter().find(|x| pu.get(&x.s()) == Some(&(i, j))).cloned(); let mut us: Vec<V> = vec![]; let (mut p1, mut p2) = (vec![], vec![]);
    for i in (0..ng.saturating_sub(1)).step_by(2) { if let (Some(a1), Some(a2), Some(b1), Some(b2)) = (en(i, 0), en(i, 1), en(i + 1, 0), en(i + 1, 1)) { us.extend([a1.clone(), a2.clone(), b1.clone(), b2.clone()]); p1.push((a1, b2)); p2.push((b1, a2)); } }
    let mut lo: Vec<V> = q.iter().filter(|x| !us.contains(x)).cloned().collect(); let gr = |x: &V| pu.get(&x.s()).map(|p| p.0); while lo.len() > 1 { let a = lo.remove(0); let mut j = lo.len() - 1; while j > 0 && gr(&lo[j]) == gr(&a) { j -= 1; } p1.push((a, lo.remove(j))); } if !lo.is_empty() { return None; } p1.extend(p2); Some(p1)
}
fn clasificados(st: &V, (n, th): (usize, usize)) -> Vec<V> {
    let tabs: Vec<_> = (0..g!(st.groups).len()).map(|i| tabla(st, Some(i))).collect(); let puesto = |p: usize| { let mut l: Vec<Fila> = tabs.iter().filter_map(|t| t.get(p).cloned()).collect(); ordena(&mut l, mejor); ids(&l) };
    let n = n.max(1); let mut out: Vec<V> = (0..n).flat_map(puesto).collect(); if th > 0 { let mut l = puesto(n); l.truncate(th); out.extend(l); } out
}
/// Mejor vs peor posicionado, con el cuadro armado para que los mejores no se crucen antes
pub fn orden_pares(tm: &[V]) -> Vec<Cruce> { let en = |x: usize| tm.get(x - 1).cloned().unwrap_or(U); let mut o = semillas(tm.len().max(2)); o.truncate(tm.len().next_multiple_of(2)); o.chunks(2).map(|p| (en(p[0]), en(p[1]))).collect() }
/// Cruza divisiones: 1.º de A vs último de B y 1.º de B vs último de A, en llaves opuestas
fn cruza_divisiones(a: &[V], b: &[V], tm: &[V]) -> Option<Vec<Cruce>> {
    let f = |l: &[V]| l.iter().filter(|x| tm.contains(x)).cloned().collect::<Vec<V>>(); let (a, b) = (f(a), f(b)); let m = a.len(); if m != b.len() || m * 2 != tm.len() || m < 2 || !potencia(m) { return None; }
    let p: Vec<Cruce> = (0..m / 2).flat_map(|i| [(a[i].clone(), b[m - 1 - i].clone()), (b[i].clone(), a[m - 1 - i].clone())]).collect(); Some(semillas(p.len().max(2)).into_iter().map(|x| p[x - 1].clone()).collect()) // cada cruce tiene su prioridad: se ubican con el orden estándar de llaves
}
