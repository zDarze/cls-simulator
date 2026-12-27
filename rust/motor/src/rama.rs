//! Universos paralelos: volver una copia de la partida a otra temporada y cambiar algo de lo que pasó.
//!
//! Trabaja siempre sobre la partida activa, que la interfaz reemplaza antes por una copia: la original no pasa por acá.
//! De las temporadas viejas se guardan los torneos completos, pero no los planteles. Al volver a una, los clubes juegan con los de hoy, con la media y la edad que tenían entonces.
use crate::{admin, avance::*, azar::*, base::*, registro, sistema::*, tablas::*, torneo::{avanza_de, avanza_ko}, valor::*};
use crate::{arr, g, k, obj, s};
use std::collections::HashSet;

/* ---------- Deshacer ---------- */
/// Saca del palmarés del club el título que sumó este torneo
fn resta_titulo(c: &V, se: &str, clave: &str) {
    let l = g!(c.trophies); if !l.t() { return; } let Some(i) = l.lista().iter().position(|x| g!(x.name).txt().to_lowercase().trim() == clave) else { return }; let x = l.get(i); let n = g!(x.n).no(1.0) - 1.0; if n <= 0.0 { l.corta(i, 1); return; }
    s!(x.n = n); let mut a: Vec<String> = g!(x.years).o("").txt().split(", ").map(String::from).collect(); if let Some(j) = a.iter().rposition(|z| z == se) { a.remove(j); s!(x.years = a.join(", ")); }
}
/// Un torneo terminado vuelve a estar en juego: salen del historial su campeón, su figura y sus títulos
fn reabre(t: &V) {
    if !g!(t.done).t() { return; } let (key, se, c) = (g!(t.key), g!(t.season), g!(t.cfg)); let apcl = g!(c.format) == "apcl"; let h = g!((db()).hist).sub(&key); let y = sistema_de(t); let co = if y.t() { comp(&y, &g!(t.comp)) } else { U }; let palm = if co.t() { g!(co.palm) != false } else { g!(c.linkTrophy).t() };
    if h.t() { for (q, l) in [("champs", g!(h.champs)), ("mvps", g!(h.mvps))] { if l.t() { h.set(q, l.filtra(|x| g!(x.season) != se).into()); } } }
    if palm { let (k2, s2) = (key.txt(), se.txt()); for x in if apcl { g!(t.honorCount).o(arr![]).lista() } else { vec![g!(t.champion)] } { let cc = club(&x); if cc.t() { resta_titulo(&cc, &s2, &k2); } } let cc = club(&g!(t.regChamp)); if cc.t() { resta_titulo(&cc, &s2, &format!("{k2} (fase regular)")); } }
    if apcl { let a = g!((db()).avgHist).sub(&key); if a.t() { for r in anual(t) { let l = a.get(&r.id); if l.t() { l.saca(l.len().saturating_sub(1)); } } } } for q in ["champion", "runner", "third", "mvp", "rank", "honors", "honorCount", "regChamp"] { t.borra(q); } s!(t.done = false);
}
/// Los goles, las asistencias y las figuras de un partido se suman a las estadísticas, o se restan. Los guardados solo con el resultado no cambian nada
fn cuenta(t: &V, m: &V, sg: f64) {
    let r = g!(m.r); let st = g!(t.stats).vals(); let de = |n: &V, c: &V| st.iter().find(|x| g!(x.n) == *n && g!(x.c) == *c); let suma = |n: &V, c: &V, q: &str| { if let Some(x) = de(n, c) { x.set(q, mx(0.0, x.get(q).no(0.0) + sg).into()); } };
    if g!(r.goals).t() { for x in g!(r.goals).lista() { if g!(x.og).t() { continue; } let c = if g!(x.s) == "h" { g!(m.h) } else { g!(m.a) }; suma(&g!(x.name), &c, "g"); if g!(x.ast).t() { suma(&g!(x.ast), &c, "a"); } } } let v = g!(r.mvp); if v.t() { suma(&g!(v.name), &if g!(v.s) == "h" { g!(m.h) } else { g!(m.a) }, "mvp"); }
}
/// Un partido jugado deja de existir en los historiales. Los minutos y las puntuaciones de los jugadores quedan
/// shortcut: el resumen de un partido no guarda quiénes lo jugaron; si algún día lo guarda, restar también partidos y puntuaciones
fn olvida(t: &V, m: &V) {
    let r = g!(m.r); if !r.t() { return; } let (h, a, hg, ag, id) = (g!(m.h), g!(m.a), g!(r.hg), g!(r.ag), g!(t.id)); cuenta(t, m, -1.0); t.mas(k!("played"), -1.0); if g!(t.official) != false { h2h_suma(&h, &a, "o", hg.n(), ag.n(), -1.0); }
    let l = g!(t.hlog); if l.t() { if let Some(i) = l.lista().iter().rposition(|x| x.get(0) == h && x.get(1) == a && x.get(2) == hg && x.get(3) == ag) { l.corta(i, 1); } } registro::olvida(&h, &a, (&hg, &ag), &id); s!(m.r = U);
}
/// Borra lo que se jugó después de la ronda `ri` de una llave
fn poda(t: &V, st: &V, ri: usize) { let (rs, m) = (g!(st.rounds), g!(st.M)); for r in rs.lista().into_iter().skip(ri + 1) { for c in g!(r.ties).lista() { for i in g!(c.legs).lista() { let x = m.get(&i); if x.t() { olvida(t, &x); m.borra(&i); } } } } rs.corta(ri + 1, usize::MAX); }
fn poda_de(t: &V, st: &V, n: &V) {
    let ns = g!(st.nodes).lista(); let m = g!(st.M); let mut mal: HashSet<usize> = HashSet::from([n.i()]); loop { let q = mal.len(); for x in &ns { if [g!(x.a), g!(x.b)].iter().any(|l| (g!(l.t) == "w" || g!(l.t) == "l") && mal.contains(&g!(l.n).i())) { mal.insert(g!(x.id).i()); } } if mal.len() == q { break; } }
    for x in &ns { let i = g!(x.id).i(); if !mal.contains(&i) { continue; } s!(x.done = false); s!(x.w = Nul); s!(x.l = Nul); if i != n.i() { let q = g!(x.mid); if q.t() { let p = m.get(&q); if p.t() { olvida(t, &p); m.borra(&q); } } s!(x.mid = Nul); } }
}

/* ---------- Volver a una temporada ---------- */
fn borra_torneo(t: &V) { reabre(t); borra_historial(t); let (id, l) = (g!(t.id), torneos()); js("unlogTourn", &[id.clone()]); if let Some(i) = l.lista().iter().position(|x| g!(x.id) == id) { l.corta(i, 1); } }
/// Deja el campeonato en la temporada `se`: con sus torneos ya jugados y sin cerrar (`jugada`) o lista para empezar
pub fn rebobina(y: &V, se: f64, jugada: bool) {
    let hoy = g!(y.season).n(); let id = g!(y.id); let hist = g!(y.history); let hs = hist.halla(|h| g!(h.season) == se); let cur = g!(y.cur).copia(); if se >= hoy && (jugada || cur.claves().is_empty()) { return; }
    let res = if hs.t() { g!(hs.res) } else { U }; let ids = if se >= hoy { cur } else { let o = obj! {}; if res.t() { for (c, r) in res.pares() { o.set(c, g!(r.tid)); } } o }; let mut de: std::collections::HashMap<S, f64> = Default::default(); for h in hist.lista() { for r in g!(h.res).vals() { de.insert(g!(r.tid).s(), g!(h.season).n()); } } let act: HashSet<S> = g!(y.cur).vals().iter().map(|x| x.s()).collect();
    // los clubes de cada competición son los que la jugaron
    for (c, tid) in ids.pares() { let t = por_id(&torneos(), &tid); let co = comp(y, &c.into()); if t.t() && co.t() && g!(co.mode) != "links" { s!(co.teams = g!(t.teams).lista()); } }
    let mut fuera: Vec<(f64, V)> = torneos().filtra(|t| g!(t.sys) == id).into_iter().map(|t| { let i = g!(t.id).s(); let n = g!(t.snum).no(if act.contains(&i) { hoy } else { de.get(&i).copied().unwrap_or(0.0) }); (n, t) }).filter(|x| if jugada { x.0 > se } else { x.0 >= se }).collect(); fuera.sort_by(|a, b| b.0.total_cmp(&a.0)); for (_, t) in &fuera { borra_torneo(t); }
    let d = hoy - se; let an = g!(y.year); let anio_de = if an.t() { an.n() - d } else { se }; s!(y.season = se); if an.t() { s!(y.year = anio_de); }
    s!(y.history = hist.filtra(|h| g!(h.season).n() < se)); s!(y.cur = if jugada { ids } else { obj! {} }); s!(y.promo = if jugada && hs.t() && g!(hs.defs).t() { g!(hs.defs) } else { Nul }); s!(y.pend = obj! {}); s!(y.promPick = Nul); s!(y.calI = 0); s!(y.calMode = false); s!(y.log = if g!(y.history).cant() > 0 { g!((g!(y.history).ult()).log) } else { arr![] });
    for q in ["mkt", "bud", "sp", "retDone", "autoNow", "late", "pide", "gala", "can", "canN"] { y.borra(q); } let dis = g!(y.disc); if dis.t() { s!(dis.les = arr![]); s!(dis.sus = arr![]); s!(dis.juv = obj! {}); }
    for (q, c) in [("galas", "s"), ("asamH", "s"), ("picaH", "s"), ("epoca", "s"), ("xfers", "season")] { let l = y.get(q); if l.t() { y.set(q, l.filtra(|x| x.get(c).n() < se).into()); } } let nw = g!(y.news); if nw.t() { s!(y.news = nw.filtra(|n| g!(n.s).n() < anio_de)); }
    let pre = format!("{id}|"); for c in g!((db()).clubs).lista() { let l = g!(c.moves); if l.t() { s!(c.moves = l.filtra(|m| !g!(m.k).txt().starts_with(&pre) || g!(m.season).n() < anio_de)); } } if d <= 0.0 { return; }
    let ev = g!(y.ev); if ev.t() { for (p, e) in ev.pares() { let n = se - g!(e.n).n(); if n <= 0.0 { ev.borra(&p); } else if n < g!(e.v).len() as f64 { g!(e.v).corta(n as usize, usize::MAX); } } }
    let (mh, sq) = (g!(y.mh), g!(y.sq)); if sq.t() { for (c, q) in sq.pares() {
        let l = if mh.t() { mh.get(&c) } else { U }; let n = l.cant() as f64; let i = n - 1.0 - d; let ps = g!(q.players).lista(); let dif = if n > 0.0 { red(l.get(mx(0.0, i) as usize).n() - prom(&medias(&g!(q.players)))) } else { 0.0 };
        for p in &ps { s!(p.age = mx(16.0, g!(p.age).n() - d)); s!(p.ovr = entre(g!(p.ovr).n() + dif, 1.0, 99.0)); if g!(p.gem).t() { p.borra("gem"); } if g!(p.inj).t() { s!(p.inj = 0); } } if n > 0.0 { l.corta(mx(1.0, i + 1.0) as usize, usize::MAX); }
    } } y.borra("evol");
}

/* ---------- Cambiar lo que pasó ---------- */
/// Agrega o saca goles del partido para que coincidan con el resultado nuevo. Los que faltan los hace alguien del plantel
fn acomoda_goles(y: &V, t: &V, m: &V, r: &V) {
    if !g!(r.goals).t() { return; } let rd = rnd(); let mut l = g!(r.goals).lista(); for (lado, n, id) in [("h", g!(r.hg).i(), g!(m.h)), ("a", g!(r.ag).i(), g!(m.a))] {
        let mut q = 0; l.retain(|x| { if g!(x.s) != lado { return true; } q += 1; q <= n }); let c = club(&id); let pl = if y.t() { g!((plantel_de(y, &id)).players) } else { g!(c.players) }.filtra(|p| g!(p.pos) != "ARQ"); if pl.is_empty() { continue; } let w: Vec<(V, f64)> = pl.into_iter().map(|p| { let f = match g!(p.pos).s().txt() { "DEL" => 5.0, "MED" => 2.0, _ => 0.6 }; (p, f) }).collect();
        while q < n { q += 1; let p = rd.de(&w).unwrap(); let st = g!(t.stats).crea(&g!(p.id), || obj! { nat: g!(p.nat), n: g!(p.name), c: &id, pos: g!(p.pos), g: 0, a: 0, mvp: 0, def: 0, cs: 0, pj: 0, rt: 0, rn: 0 }); if g!(st.pj).n() == 0.0 { s!(st.pj = 1); } l.push(obj! { min: rd.int(3.0, 90.0), s: lado, name: g!(p.name), ast: Nul, type: "jugada", og: false }); }
    } let min = |x: &V| g!(x.min).txt().chars().take_while(char::is_ascii_digit).collect::<String>().parse::<f64>().unwrap_or(0.0); s!(r.goals = ordenada(&l, |a, b| min(a) - min(b)));
}
/// Cambia el resultado de un partido jugado y rehace lo que dependía de él: las llaves siguientes se vuelven a jugar; en una tabla, los demás resultados quedan
fn resultado(y: &V, t: &V, mid: &V, hg: f64, ag: f64, w: &V) -> &'static str {
    let es = g!(t.stages); let Some(si) = es.lista().iter().position(|st| g!(st.M).get(mid).t()) else { return "Ese partido ya no está guardado" }; let st = es.get(si); let m = g!(st.M).get(mid); let r = g!(m.r); if !r.t() { return "Ese partido todavía no se jugó"; } let (h, a) = (g!(m.h), g!(m.a)); let q = g!(st.type); let ko = q == "ko" || q == "de";
    let mut vuelta = U; let mut ri = 0; if q == "ko" { for (i, x) in g!(st.rounds).lista().iter().enumerate() { for c in g!(x.ties).lista() { let l = g!(c.legs); if l.tiene(mid) { ri = i; if g!(m.leg) == 1.0 { vuelta = g!(st.M).get(&l.get(1)); } } } } }
    // quién pasa: por el global y, si queda igualado, por penales
    let gana = |x: &V, hg: f64, ag: f64, pide: &V| -> (V, V) { let (mut p, mut z) = (hg, ag); if g!(x.leg) == 2.0 { for q in g!(st.rounds).lista() { for c in g!(q.ties).lista() { let l = g!(c.legs); if l.tiene(&g!(x.id)) { let i = g!(st.M).get(&l.get(0)); p += g!(i.r.ag).n(); z += g!(i.r.hg).n(); } } } } if p > z { ("h".into(), Nul) } else if z > p { ("a".into(), Nul) } else { let l = if pide.t() { *pide == "h" } else { rnd().si(0.5) }; (if l { "h" } else { "a" }.into(), if l { arr![5, 4] } else { arr![4, 5] }) } };
    let decide = ko && g!(m.leg) != 1.0; if decide && hg == ag && !w.t() && g!(m.leg) != 2.0 { return "Elegí quién gana por penales"; }
    reabre(t); for x in es.lista().iter().skip(si + 1) { for p in g!(x.M).vals() { olvida(t, &p); } } es.corta(si + 1, usize::MAX); s!(t.si = si); t.borra("finalAwarded"); cuenta(t, &m, -1.0);
    let n = r.clona(); s!(n.hg = hg); s!(n.ag = ag); s!(n.pens = Nul); s!(n.et = false); s!(n.w = if hg > ag { "h".into() } else if ag > hg { "a".into() } else { Nul }); s!(m.r = &n); admin::corrige(t, (&h, &a), (&g!(r.hg), &g!(r.ag)), (hg, ag)); if decide { let (x, p) = gana(&m, hg, ag, w); s!(n.w = x); s!(n.pens = p); }
    if n.sub(k!("mvp")).t() && g!(n.mvp.s) != g!(n.w) && g!(n.w).t() { s!(n.mvp = Nul); } acomoda_goles(y, t, &m, &n); cuenta(t, &m, 1.0); if vuelta.t() && g!(vuelta.r).t() { let v = g!(vuelta.r); let (x, p) = gana(&vuelta, g!(v.hg).n(), g!(v.ag).n(), &U); s!(v.w = x); s!(v.pens = p); }
    s!(st.done = false); if ko { st.borra("champ"); st.borra("runner"); } if q == "ko" { poda(t, &st, ri); for c in g!(st.rounds[ri].ties).lista() { if g!(c.legs).tiene(mid) { c.borra("w"); c.borra("l"); } } avanza_ko(&st); } else if q == "de" { poda_de(t, &st, &g!(m.node)); avanza_de(&st); }
    avanza(t); guarda(); ""
}
/// Otro campeón: en una final gana el que la perdió; en una tabla, suma los puntos que le faltaron
fn campeon(y: &V, t: &V, id: &V) -> &'static str {
    if !g!(t.done).t() { return "Ese torneo todavía no terminó"; } if g!(t.champion) == *id { return "Ya es el campeón"; } let st = g!(t.stages).ult(); let q = g!(st.type);
    if q == "ko" || q == "de" {
        if g!(st.runner) != *id { return "En una final solo puede ganar el otro finalista"; } let mid = if q == "ko" { g!((g!(st.rounds).ult()).ties[0].legs).ult() } else { g!(st.nodes).get(&g!(st.final)).get(k!("mid")) }; let m = g!(st.M).get(&mid); if !m.t() { return "El detalle de esa final ya no está guardado"; } let h = g!(m.h) == *id; let (mut a, mut b) = (g!(m.r.hg).n(), g!(m.r.ag).n());
        if g!(m.leg) == 2.0 { let i = g!(st.M).get(&g!((g!(st.rounds).ult()).ties[0].legs[0])); let (p, z) = (g!(i.r.ag).n(), g!(i.r.hg).n()); if h { a = mx(a, b + z - p + 1.0); } else { b = mx(b, a + p - z + 1.0); } } else if a != b { std::mem::swap(&mut a, &mut b); }
        return resultado(y, t, &mid, a, b, &if h { "h" } else { "a" }.into());
    }
    let l = if g!(t.cfg.format) == "apcl" { anual(t) } else { tabla(&st, if q == "groups" { Some(0) } else { None }) }; let Some(f) = l.iter().find(|r| r.id == *id) else { return "Ese club no peleaba el título" }; let falta = l[0].pts - f.pts + 1.0; reabre(t); let adj = g!(st.adj).o(obj! {}); let v = adj.get(id).no(0.0); adj.set(id, V::N(v - falta)); s!(st.adj = adj); s!(st.done = false); avanza(t); guarda(); if g!(t.champion) == *id { "" } else { "Con este formato no se puede elegir al campeón" }
}
/// Otro ascenso (o descenso): `id` ocupa el lugar de `por` en el cierre de la última temporada
fn ascenso(y: &V, por: &V, id: &V) -> &'static str {
    let h = g!(y.history).ult(); if !h.t() { return "Todavía no se cerró ninguna temporada"; } let m = g!(h.moves).o(arr![]).halla(|m| g!(m.id) == *por); if !m.t() || g!(h.moves).halla(|m| g!(m.id) == *id).t() { return "Ese cambio de categoría ya no está guardado"; }
    let (a, b) = (g!((comp(y, &g!(m.from))).teams), g!((comp(y, &g!(m.to))).teams)); let (Some(i), Some(j)) = (a.pos(id), b.pos(por)) else { return "Ese club no jugaba en la misma categoría" }; a.set(i, por.clone()); b.set(j, id.clone()); s!(m.id = id);
    let pre = format!("{}|", g!(y.id)); let (cp, ci) = (club(por), club(id)); let l = g!(cp.moves); if l.t() { if let Some(i) = l.lista().iter().rposition(|x| g!(x.k).txt().starts_with(&pre)) { let x = l.saca(i); if ci.t() { ci.crea(k!("moves"), || arr![]).push(x); } } } guarda(); ""
}
/// Aplica un cambio `{ k: partido | campeon | ascenso | pase | lesion, … }`. Devuelve el problema, o un texto vacío
pub fn cambia(y: &V, o: &V) -> V {
    let t = || por_id(&torneos(), &g!(o.t)); match g!(o.k).s().txt() {
        "partido" => { let t = t(); if !t.t() { return "Ese torneo ya no está guardado".into(); } let q = |v: V| entre(red(v.no(0.0)), 0.0, 99.0); resultado(y, &t, &g!(o.m), q(g!(o.hg)), q(g!(o.ag)), &g!(o.w)) }
        "campeon" => { let t = t(); if !t.t() { return "Ese torneo ya no está guardado".into(); } campeon(y, &t, &g!(o.c)) }
        "ascenso" => ascenso(y, &g!(o.por), &g!(o.c)),
        "pase" => { let (d, a) = (g!(o.de), g!(o.a)); for x in [&d, &a] { if g!(y.eco).t() { let e = crate::economia::cuentas_de(x); if g!(e.ban).t() { s!(e.ban = false); } } } if crate::mercado::pase(y, &d, &a, &g!(o.p), 0.0, false, "") { "" } else { "Ese jugador ya no está en el club" } }
        "lesion" => { let p = por_id(&g!((plantel_de(y, &g!(o.c))).players), &g!(o.p)); if !p.t() { return "Ese jugador ya no está en el club".into(); } crate::disciplina::lesiona(y, &g!(o.c), &p, g!(o.n).no(0.0)); guarda(); "" }
        _ => "Elegí qué cambia"
    }.into()
}
