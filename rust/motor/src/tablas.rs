//! Tablas de posiciones y estadísticas de los torneos.
use crate::{base::*, valor::*};
use crate::{arr, g, k, obj, s};
use std::{cell::Cell, collections::{HashMap, HashSet}};

#[derive(Clone)]
pub struct Fila { pub id: V, pub pj: f64, pub pg: f64, pub pe: f64, pub pp: f64, pub gf: f64, pub gc: f64, pub dif: f64, pub pts: f64, base: Option<f64>, adj: V, med: Cell<f64> }
impl Fila {
    fn de(id: V, pts: f64) -> Fila { Fila { id, pj: 0.0, pg: 0.0, pe: 0.0, pp: 0.0, gf: 0.0, gc: 0.0, dif: 0.0, pts, base: None, adj: U, med: Cell::new(f64::NAN) } }
    fn juega(&mut self, f: f64, c: f64) { self.pj += 1.0; self.gf += f; self.gc += c; if f > c { self.pg += 1.0; self.pts += 3.0; } else if f < c { self.pp += 1.0; } else { self.pe += 1.0; self.pts += 1.0; } }
    fn media(&self) -> f64 { if self.med.get().is_nan() { self.med.set(media_id(&self.id)); } self.med.get() }
    pub fn v(&self) -> V { let o = obj! { id: &self.id, pj: self.pj, pg: self.pg, pe: self.pe, pp: self.pp, gf: self.gf, gc: self.gc, dif: self.dif, pts: self.pts }; if let Some(b) = self.base { s!(o.base = b); } if self.adj.t() { s!(o.adj = &self.adj); } o }
}
/// Puntos, diferencia y goles a favor
pub fn mejor(a: &Fila, b: &Fila) -> f64 { criterio(&[b.pts - a.pts, b.dif - a.dif, b.gf - a.gf]) }
pub fn ids(l: &[Fila]) -> Vec<V> { l.iter().map(|r| r.id.clone()).collect() }
/// Tabla de una fase, o de uno de sus grupos
pub fn tabla(st: &V, gr: Option<usize>) -> Vec<Fila> {
    let teams = match gr { None => g!(st.teams), Some(i) => g!(st.groups[i].teams) }; let ca = g!(st.carry); let mut ix = HashMap::new(); let mut f: Vec<Fila> = vec![];
    for id in teams.lista() { if ix.contains_key(&id.s()) { continue; } let c = if ca.t() { ca.get(&id) } else { U }; let p = if c.t() { g!(c.pts).no(0.0) } else { 0.0 }; ix.insert(id.s(), f.len()); let mut r = Fila::de(id, p); r.base = Some(p); f.push(r); }
    for [h, a, gx, hg, ag] in g!(st.M).columnas([(k!("h"), None), (k!("a"), None), (k!("g"), None), (k!("r"), Some(k!("hg"))), (k!("r"), Some(k!("ag")))]) {
        if hg.nada() || gr.is_some_and(|i| gx != i as f64) || !h.es_s() || !a.es_s() { continue; } let (Some(i), Some(j)) = (ix.get(&h.s()), ix.get(&a.s())) else { continue }; f[*i].juega(hg.n(), ag.n()); f[*j].juega(ag.n(), hg.n());
    }
    let adj = g!(st.adj); for r in f.iter_mut() { r.dif = r.gf - r.gc; if adj.t() { let x = adj.get(&r.id); if x.t() { r.pts -= x.n(); r.adj = x; } } }
    ordena(&mut f, |a, b| { let x = mejor(a, b); if x != 0.0 { x } else { b.media() - a.media() } }); f
}
/// Apertura y Clausura sumados
pub fn anual(t: &V) -> Vec<Fila> {
    let mut ix = HashMap::new(); let mut f: Vec<Fila> = vec![];
    for st in g!(t.stages).lista() { if g!(st.type) != "league" || !(g!(st.tag) == "ap" || g!(st.tag) == "cl") { continue; } for r in tabla(&st, None) { let i = *ix.entry(r.id.s()).or_insert_with(|| { f.push(Fila::de(r.id.clone(), 0.0)); f.len() - 1 }); let x = &mut f[i]; x.pj += r.pj; x.pg += r.pg; x.pe += r.pe; x.pp += r.pp; x.gf += r.gf; x.gc += r.gc; x.pts += r.pts; x.dif = x.gf - x.gc; } }
    ordena(&mut f, mejor); f
}
/// Temporadas anteriores que suman para el promedio. Al terminar un torneo su temporada también queda guardada en el historial: acá se deja afuera
pub fn prom_previas(t: &V, id: &V) -> Vec<V> { let l = g!((db()).avgHist).get(&g!(t.key)).sub(id); let mut l = if l.t() { l.lista() } else { vec![] }; if g!(t.honors).t() { l.pop(); } let n = l.len(); l.split_off(n.saturating_sub(3)) }
pub struct Promedio { pub id: V, pub pts: f64, pub pj: f64, pub avg: f64, seasons: usize }
impl Promedio { pub fn v(&self) -> V { obj! { id: &self.id, pts: self.pts, pj: self.pj, avg: self.avg, seasons: self.seasons } } }
pub fn promedios(t: &V) -> Vec<Promedio> {
    let l: Vec<(f64, usize, Fila, f64)> = anual(t).into_iter().map(|r| { let p = prom_previas(t, &r.id); (r.pts + p.iter().map(|x| g!(x.pts).n()).sum::<f64>(), p.len() + 1, r.clone(), r.pj + p.iter().map(|x| g!(x.pj).n()).sum::<f64>()) }).collect();
    let a = |x: &(f64, usize, Fila, f64)| if x.3 != 0.0 { x.0 / x.3 } else { 0.0 }; ordenada(&l, |x, y| a(y) - a(x)).iter().map(|x| Promedio { id: x.2.id.clone(), pts: x.0, pj: x.3, avg: a(x), seasons: x.1 }).collect()
}
/// Orden final de una fase
pub fn orden_fase(st: &V) -> Vec<V> {
    let ty = g!(st.type); let mut out: Vec<V> = vec![]; let mas = |x: V, out: &mut Vec<V>| if !out.contains(&x) { out.push(x); };
    if ty == "league" || ty == "swiss" { return ids(&tabla(st, None)); } let ng = if ty == "groups" { g!(st.groups).len() } else { 0 };
    if g!(st.tag) == "split" { return (0..ng).flat_map(|i| ids(&tabla(st, Some(i)))).collect(); } // la mitad inferior va entera detrás de la superior
    if ty == "groups" { let tabs: Vec<_> = (0..ng).map(|i| tabla(st, Some(i))).collect(); for p in 0..tabs.iter().map(|t| t.len()).max().unwrap_or(0) { let mut l: Vec<Fila> = tabs.iter().filter_map(|t| t.get(p).cloned()).collect(); ordena(&mut l, mejor); out.extend(ids(&l)); } return out; }
    if g!(st.champ).t() { out.push(g!(st.champ)); out.push(g!(st.runner)); }
    if ty == "ko" { for r in g!(st.rounds).lista().iter().rev() { for t in g!(r.ties).lista() { let l = g!(t.l); if l.t() { mas(l, &mut out); } } } return out; }
    if ty == "de" { let ns: Vec<V> = g!(st.nodes).filtra(|n| g!(n.done).t() && g!(n.l).t() && g!(n.l) != "BYE"); let mut p: Vec<V> = ns.iter().filter(|n| g!(n.br) == "L").cloned().collect(); ordena(&mut p, |a, b| g!(b.rd).n() - g!(a.rd).n()); for n in p.iter().chain(ns.iter().filter(|n| g!(n.br) == "W")) { mas(g!(n.l), &mut out); } return out; }
    vec![]
}
/// Tabla histórica de puntos: 3 por victoria en todas las temporadas, con las quitas aplicadas
pub fn historica(ts: &[V]) -> Vec<V> {
    #[derive(Clone)] struct H { f: Fila, tm: f64, ti: f64 }
    let mut ix: HashMap<S, usize> = HashMap::new(); let mut l: Vec<H> = vec![]; fn on<'a>(ix: &mut HashMap<S, usize>, l: &'a mut Vec<H>, id: V) -> &'a mut H { let i = *ix.entry(id.s()).or_insert_with(|| { l.push(H { f: Fila::de(id, 0.0), tm: 0.0, ti: 0.0 }); l.len() - 1 }); &mut l[i] }
    for t in ts {
        let mut any = false; for st in g!(t.stages).lista() {
            for [h, a, hg, ag] in g!(st.M).columnas([(k!("h"), None), (k!("a"), None), (k!("r"), Some(k!("hg"))), (k!("r"), Some(k!("ag")))]) { if hg.nada() || !h.t() || !a.t() { continue; } any = true; on(&mut ix, &mut l, h).f.juega(hg.n(), ag.n()); on(&mut ix, &mut l, a).f.juega(ag.n(), hg.n()); }
            let adj = g!(st.adj); if adj.t() { for (id, v) in adj.pares() { on(&mut ix, &mut l, id.into()).f.pts -= v.n(); } }
        }
        if any { for id in g!(t.teams).lista() { on(&mut ix, &mut l, id).tm += 1.0; } } if g!(t.done).t() && g!(t.champion).t() { on(&mut ix, &mut l, g!(t.champion)).ti += 1.0; }
    }
    ordena(&mut l, |a, b| criterio(&[b.f.pts - a.f.pts, (b.f.gf - b.f.gc) - (a.f.gf - a.f.gc), b.f.gf - a.f.gf]));
    l.iter().map(|x| { let r = &x.f; obj! { id: &r.id, tm: x.tm, ti: x.ti, pj: r.pj, pg: r.pg, pe: r.pe, pp: r.pp, gf: r.gf, gc: r.gc, pts: r.pts } }).collect()
}

/* ---------- Estadísticas de jugadores ---------- */
const PEDIDAS: [&str; 7] = ["goles", "asist", "ga", "def", "vallas", "mvps", "penat"];
/// Ranking completo de una estadística; los empates se ordenan por puntuación media
pub fn ranking_jug(stats: &V, que: &V) -> Vec<V> {
    let q = PEDIDAS.iter().position(|x| *que == *x).expect("estadística desconocida"); let c = |x: S| (x, None); let vs = stats.vals();
    let mut l: Vec<(f64, f64, usize, String)> = vec![]; let cs = stats.columnas([c(k!("g")), c(k!("a")), c(k!("def")), c(k!("cs")), c(k!("mvp")), c(k!("rt")), c(k!("rn")), c(k!("pos")), c(k!("pa"))]);
    for (i, x) in cs.iter().enumerate() { if (q == 3 && x[7] != "DEF") || ((q == 4 || q == 6) && x[7] != "ARQ") { continue; } let v = match q { 0 => x[0].n(), 1 => x[1].n(), 2 => x[0].n() + x[1].n(), 3 => red(x[2].n() * 10.0) / 10.0, 4 => x[3].n(), 6 => x[8].no(0.0), _ => x[4].n() }; if v > 0.0 { l.push((v, if x[6].t() { x[5].n() / x[6].n() } else { 0.0 }, i, if q == 2 { format!("{}+{}", x[0], x[1]) } else { String::new() })); } }
    ordena(&mut l, |a, b| criterio(&[b.0 - a.0, b.1 - a.1]));
    let ks = stats.claves(); l.into_iter().map(|(v, _, i, sub)| { let s = &vs[i]; let ids = g!(s.pids); let pid: V = if ids.t() { ids.get(0) } else { ks[i].into() }; let o = obj! { n: g!(s.n), c: g!(s.c), pos: &cs[i][7], nat: g!(s.nat), v: v, s: s, pid: pid }; if q == 2 { s!(o.sub = sub); } o }).collect()
}
pub fn lideres(t: &V, n: usize) -> V { let o = obj! {}; for q in PEDIDAS { let mut l = ranking_jug(&g!(t.stats), &q.into()); l.truncate(n); o.set(q, l.into()); } o }
const SUMAS: [&str; 9] = ["g", "a", "mvp", "def", "cs", "pj", "rt", "rn", "pa"];
/// Suma las estadísticas de cada jugador en varias competiciones: { clave: { ...totales, by: [{ name, s }] } }.
/// Un jugador se reconoce por su id y su club. Si el plantel se recargó y cambió el id, se usa el nombre y la posición,
/// salvo que los dos hayan jugado la misma competición: en ese caso son dos jugadores con el mismo nombre.
pub fn une_stats(src: &V) -> V {
    struct J { n: V, c: V, pos: V, nat: V, pids: Vec<S>, t: [f64; 9], by: Vec<V> }
    let mut l: Vec<J> = vec![]; let mut por: HashMap<(S, S), usize> = HashMap::new(); let mut nom: HashMap<String, Vec<usize>> = HashMap::new(); let c = |x: S| (x, None);
    for x in src.lista() {
        let (name, stats) = (g!(x.name), g!(x.stats)); if !stats.t() { continue; } let (ks, vs) = (stats.claves(), stats.vals()); let aca: HashSet<S> = ks.iter().copied().collect();
        let cs = stats.columnas([c(k!("g")), c(k!("a")), c(k!("mvp")), c(k!("def")), c(k!("cs")), c(k!("pj")), c(k!("rt")), c(k!("rn")), c(k!("pa")), c(k!("n")), c(k!("c")), c(k!("pos")), c(k!("nat"))]);
        for ((pid, v), r) in ks.iter().zip(vs).zip(cs) {
            let id = (r[10].s(), *pid); let i = match por.get(&id) { Some(i) => *i, None => {
                let nk = format!("{}|{}|{}", r[10], pagina("plano", &[r[9].clone()]), r[11]); let e = nom.entry(nk).or_default();
                let i = match e.iter().find(|i| !l[**i].pids.iter().any(|p| aca.contains(p))) { Some(i) => *i, None => { l.push(J { n: r[9].clone(), c: r[10].clone(), pos: r[11].clone(), nat: r[12].clone(), pids: vec![], t: [0.0; 9], by: vec![] }); e.push(l.len() - 1); l.len() - 1 } };
                por.insert(id, i); l[i].pids.push(*pid); i } };
            let j = &mut l[i]; for q in 0..9 { j.t[q] += r[q].no(0.0); } if !j.nat.t() { j.nat = r[12].clone(); } j.by.push(obj! { name: &name, s: v });
        }
    }
    let o = obj! {}; for j in l { let clave = format!("{}|{}", j.c, j.pids[0]); let x = obj! { n: j.n, c: j.c, pos: j.pos, nat: j.nat, by: j.by, pids: j.pids }; for q in 0..9 { x.set(SUMAS[q], j.t[q].into()); } o.set(&clave, x); } o
}
/// Puntuación media de cada club en las fases dadas. Los partidos anteriores a la 0.9.4 no la guardaban: ahí se usa la media de sus jugadores en el torneo
pub fn puntajes(t: &V, fases: &V) -> V {
    let mut r: Vec<(V, f64, f64)> = vec![]; fn mas(r: &mut Vec<(V, f64, f64)>, id: V, v: f64, n: f64) { match r.iter_mut().find(|x| x.0 == id) { Some(x) => { x.1 += v; x.2 += n; } None => r.push((id, v, n)) } } let mut todo = true;
    for st in fases.lista() { for [h, a, hg, rt] in g!(st.M).columnas([(k!("h"), None), (k!("a"), None), (k!("r"), Some(k!("hg"))), (k!("r"), Some(k!("rt")))]) { if hg.nada() { continue; } if !rt.t() || rt.get(0).nada() || rt.get(1).nada() { todo = false; continue; } mas(&mut r, h, rt.get(0).n(), 1.0); mas(&mut r, a, rt.get(1).n(), 1.0); } }
    if !todo { r.clear(); for [c, rt, rn] in g!(t.stats).columnas([(k!("c"), None), (k!("rt"), None), (k!("rn"), None)]) { mas(&mut r, c, rt.no(0.0), rn.no(0.0)); } }
    let o = obj! {}; for (id, v, n) in r { if n != 0.0 { o.set(&id, (v / n).into()); } } o
}
/// Mejor once del torneo
pub fn once_ideal(t: &V) -> V {
    let st = g!(t.stats); let mut l: Vec<(f64, V, V, V)> = st.pares().into_iter().filter(|(_, x)| g!(x.pj).n() >= 1.0).map(|(k, x)| { let ids = g!(x.pids); let pid: V = if ids.t() { ids.get(0) } else { k.into() }; let pos = g!(x.pos); (g!(x.rt).n() / g!(x.rn).n() + g!(x.g).n() * 0.25 + g!(x.a).n() * 0.15 + g!(x.mvp).n() * 0.2 + if pos == "ARQ" { g!(x.cs).n() * 0.1 } else { 0.0 }, pos, x, pid) }).collect(); ordena(&mut l, |a, b| b.0 - a.0);
    let o = obj! {}; for (p, n) in [("ARQ", 1), ("DEF", 4), ("MED", 3), ("DEL", 3)] { o.set(p, l.iter().filter(|x| x.1 == p).take(n).map(|x| { let y = obj! { score: x.0 }; y.asigna(&x.2); s!(y.pid = &x.3); y }).collect::<Vec<V>>().into()); } o
}
/// Suma o descuenta (sg = -1) un partido a los ídolos en actividad de los dos clubes
pub fn idolos(sm: &V, sg: f64) {
    for (id, lado) in [(g!(sm.hid), "h"), (g!(sm.aid), "a")] {
        let c = club(&id); if !c.t() || g!(c.idols).cant() == 0 { continue; } let l = g!(c.idols); let mv = g!(sm.mvp);
        for p in g!(sm.players).lista() {
            if g!(p.s) != lado { continue; } let pid = g!(p.pid); let mut x = l.busca(k!("pid"), &pid); if !x.t() { x = l.halla(|y| !g!(y.pid).t() && g!(y.name) == g!(p.name) && g!(y.pos) == g!(p.pos)); if !x.t() { continue; } s!(x.pid = &pid); } // los guardados antes de la 0.9.5 se reconocen por nombre y posición
            let t = g!(x.st); let mas = |q: &str, v: f64| t.set(q, mx(0.0, red((t.get(q).no(0.0) + sg * v) * 10.0) / 10.0).into()); let (cs, pos) = (g!(p.cs).t(), g!(p.pos)); let def = pos == "DEF";
            mas("pj", 1.0); mas("g", g!(p.g).n()); mas("a", g!(p.a).n()); mas("cs", (cs && pos == "ARQ") as u8 as f64); if g!(p.pa).t() { mas("pa", g!(p.pa).n()); } mas("mvp", (mv.t() && g!(mv.pid) == pid) as u8 as f64); mas("def", g!(p.dfa).n() * 0.2 + if cs && def { 2.0 } else { 0.0 } + if def { g!(p.rt).n() * 0.05 } else { 0.0 });
        }
    }
}
pub fn vs(l: Vec<Fila>) -> V { l.iter().map(Fila::v).collect::<Vec<V>>().into() }
pub fn vacio() -> V { arr![] }
