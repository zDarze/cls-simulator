//! Vida de un torneo: qué partido sigue, cómo se prepara, qué deja al terminar y quién sale campeón.
use crate::{azar::*, base::*, partido, registro, sistema::*, tablas::*, torneo::*, valor::*};
use crate::{arr, g, k, obj, s};
use std::collections::HashSet;

fn completa(st: &V) -> bool { let ty = g!(st.type); if ty == "ko" || ty == "de" { g!(st.done).t() } else { g!(st.M).columnas([(k!("r"), Some(k!("hg")))]).iter().all(|x| x[0].hay()) } }
fn actual(t: &V) -> V { g!(t.stages).get(&g!(t.si)) }
pub fn avanza(t: &V) {
    for _ in 0..6 {
        let st = actual(t); if !completa(&st) { return; } s!(st.done = true); let n = intenta("nextStage", &[t.clone(), st]); if !n.t() { termina(t); return; } g!(t.stages).push(n); t.mas(k!("si"), 1.0);
        let y = sistema_de(t); if y.t() { intenta("sysActivate", &[y]); } // una copa puede depender solo del Apertura
    }
}
/// Títulos posibles de una liga Apertura/Clausura
pub fn honores(t: &V) -> Vec<V> {
    let mut out = vec![]; let es = g!(t.stages); let mut mas = |l: &str, f: &str, c: V, r: V| out.push(obj! { label: l, flag: f, c: c, r: r }); let dos = |l: Vec<Fila>| (l[0].id.clone(), l.get(1).map_or(U, |x| x.id.clone()));
    for (tag, l, f) in [("ap", "Apertura", "titleAp"), ("cl", "Clausura", "titleCl")] { let st = es.busca(k!("tag"), &tag.into()); if st.t() { let (c, r) = dos(tabla(&st, None)); mas(l, f, c, r); } } let (c, r) = dos(anual(t)); mas("Tabla anual", "titleAnnual", c, r);
    let f = es.busca(k!("type"), &"ko".into()); if !f.t() && g!(t.finalAwarded).t() { mas("Final Apertura vs Clausura (campeón de ambos)", "titleFinal", g!(t.finalAwarded), Nul); } if f.t() && g!(f.done).t() { mas("Final Apertura vs Clausura", "titleFinal", g!(f.champ), g!(f.runner)); } out
}
/// Suma un título al palmarés del club; si no tiene ese trofeo, lo crea
pub fn suma_titulo(c: &V, t: &V, nombre: &str, clave: &str) {
    let l = c.crea(k!("trophies"), || arr![]); let im = g!(t.cfg.trophyImg); let se = g!(t.season); let x = l.halla(|x| g!(x.name).txt().to_lowercase().trim() == clave);
    if x.t() { s!(x.n = g!(x.n).no(0.0) + 1.0); let y = g!(x.years); s!(x.years = if y.t() { format!("{y}, {se}") } else { se.txt() }); if im.t() { s!(x.img = im); } } else { let x = obj! { id: uid(), name: nombre, emoji: g!(t.cfg.trophy).o("🏆"), n: 1, years: se.txt() }; if im.t() { s!(x.img = im); } l.push(x); }
}
/// Trofeo de un torneo: en un sistema manda lo que tenga cargado la competición ahora; si no, lo que se guardó al crearlo
pub fn trofeo(t: &V) -> V { let y = sistema_de(t); let c = if y.t() { por_id(&g!(y.comps), &g!(t.comp)) } else { U }; let img = c.sub(k!("trophyImg")).o(g!(t.cfg.trophyImg)); obj! { logo: c.sub(k!("logo")).o(&img), img: img, emoji: c.sub(k!("trophy")).o(g!(t.cfg.trophy).o("🏆")) } }
/// Trofeo más reciente entre las temporadas de un torneo con esa clave
pub fn trofeo_clave(key: &V) -> V { let l = torneos(); let ks = l.columnas([(k!("key"), None)]); for i in (0..ks.len()).rev() { if ks[i][0] == *key { let t = trofeo(&l.get(i)); if g!(t.img).t() || g!(t.emoji) != "🏆" { return t; } } } obj! { emoji: "🏆" } }
pub fn termina(t: &V) {
    if g!(t.done).t() { return; } s!(t.done = true); cierra_bendicion(t); let es = g!(t.stages); let st = es.ult(); let ty = g!(st.type); let c = g!(t.cfg); let (se, key) = (g!(t.season), g!(t.key)); let apcl = g!(c.format) == "apcl"; let en = |l: &[V], i: usize| l.get(i).cloned().unwrap_or(U);
    let (ch, ru, mut th) = if ty == "ko" || ty == "de" { (g!(st.champ), g!(st.runner), U) } else { let l = if ty == "groups" && g!(st.tag) == "split" { ids(&tabla(&st, Some(0))) } else if ty == "groups" { orden_fase(&st) } else if apcl { ids(&anual(t)) } else { ids(&tabla(&st, None)) }; (l[0].clone(), en(&l, 1), en(&l, 2)) };
    s!(t.champion = &ch); s!(t.runner = &ru); let rk = clasificacion(t); s!(t.rank = rk.clone());
    if !th.t() { let ro = g!(st.rounds); let n = if ty == "ko" { ro.len() } else { 0 }; if n > 1 { let l: Vec<V> = g!((ro.get(n - 2)).ties).lista().iter().map(|x| g!(x.l)).filter(V::t).collect(); th = en(&por_media(&l), 0); } if !th.t() { th = en(&rk, 2); } } s!(t.third = &th);
    let mut mv: Option<(f64, f64, V, V)> = None; for [m, rt, rn, n, c] in g!(t.stats).columnas([(k!("mvp"), None), (k!("rt"), None), (k!("rn"), None), (k!("n"), None), (k!("c"), None)]) { let (m, p) = (m.n(), rt.n() / mx(1.0, rn.n())); if mv.as_ref().is_none_or(|x| criterio(&[m - x.0, p - x.1]) > 0.0) { mv = Some((m, p, n, c)); } }
    let mv = mv.filter(|x| x.0 > 0.0).map(|x| (x.2, nom(&x.3))); s!(t.mvp = mv.as_ref().map(|(n, c)| obj! { n: n, c: *c }));
    let h = g!((db()).hist).crea(&key, || obj! { champs: arr![], mvps: arr![] }); let hc = g!(h.champs); let nm = |x: &V| if x.t() { V::S(nom(x)) } else { "".into() }; let nombre = g!(t.name).txt(); let ktx = key.txt();
    // las casillas de títulos valen como están ahora en la competición, aunque se hayan cambiado con la temporada empezada
    let sy = sistema_de(t); let co = if sy.t() { por_id(&g!(sy.comps), &g!(t.comp)) } else { U }; let (fl, palm) = if co.t() { (g!(co.cfg), g!(co.palm) != false) } else { (c.clone(), g!(c.linkTrophy).t()) };
    if apcl { let hs = honores(t); s!(t.honors = hs.clone()); let mut v = vec![]; for x in &hs { if fl.get(&g!(x.flag)) != false { let w = g!(x.c); hc.push(obj! { season: &se, champ: nom(&w), runner: nm(&g!(x.r)), third: "", cid: &w, kind: g!(x.label) }); v.push(w); } } s!(t.honorCount = v); }
    else { hc.push(obj! { season: &se, champ: nom(&ch), runner: nm(&ru), third: nm(&th), cid: &ch }); }
    if g!(c.format) == "playoff" && g!(c.poTitle).t() { let r = es.busca(k!("tag"), &"reg".into()); let l = if r.t() { en(&orden_fase(&r), 0) } else { U }; if l.t() { s!(t.regChamp = &l); hc.push(obj! { season: &se, champ: nom(&l), runner: "", third: "", cid: &l, kind: "Fase regular" }); let cc = club(&l); if palm && cc.t() { suma_titulo(&cc, t, &format!("{nombre} (fase regular)"), &format!("{ktx} (fase regular)")); } } }
    if let Some((n, c)) = mv { g!(h.mvps).push(obj! { season: &se, n: n, c: c }); }
    if palm { for x in if apcl { g!(t.honorCount).lista() } else { vec![ch.clone()] } { let cc = club(&x); if cc.t() { suma_titulo(&cc, t, &nombre, &ktx); } } }
    if apcl { let h = g!((db()).avgHist).crea(&key, || obj! {}); for r in anual(t) { let l = h.crea(&r.id, || arr![]); l.push(obj! { pts: r.pts, pj: r.pj }); let n = l.len(); if n > 4 { l.corta(0, n - 4); } } }
    let y = sistema_de(t); if y.t() { if g!(t.promoTie).t() { promo_siguiente(&y); } let sub = if ru.t() { format!(" (subcampeón {})", nom(&ru)) } else { String::new() }; noticia(&y, format!("{nombre}: {} es el campeón{sub}.", nom(&ch)), "🏆", obj! { k: "champ", T: t }); intenta("sysActivate", &[y]); }
    guarda();
}

/* ---------- Partidos ---------- */
/// Cruce al que pertenece un partido
fn cruce_de(st: &V, m: &V) -> V { let id = g!(m.tie); for r in g!(st.rounds).lista() { let t = por_id(&g!(r.ties), &id); if t.t() { return t; } } U }
pub fn se_juega(t: &V, st: &V, m: &V) -> bool { if g!(m.r).t() || g!(st.pick).t() || *st != actual(t) { return false; } if g!(m.leg) == 2.0 { let c = cruce_de(st, m); return c.t() && g!(st.M).get(&g!(c.legs[0])).get(k!("r")).t(); } g!(m.h).t() && g!(m.a).t() }
/// Partidos de una jornada o ronda
pub fn de_ronda(st: &V, ri: usize) -> Vec<V> {
    let ty = g!(st.type); let m = g!(st.M); if ty == "de" { return rondas_de(st)[ri].1.iter().map(|n| g!(n.mid)).filter(V::t).map(|i| m.get(&i)).collect(); } let r = g!(st.rounds[ri]); if ty != "ko" { return g!(r.ms).lista().iter().map(|i| m.get(i)).collect(); }
    let l: Vec<V> = g!(r.ties).lista().iter().map(|t| g!(t.legs)).collect(); let mut o: Vec<V> = l.iter().map(|x| m.get(&x.get(0))).collect(); o.extend(l.iter().map(|x| x.get(1)).filter(V::t).map(|i| m.get(&i))); o
}
pub fn cuantas_rondas(st: &V) -> usize { if g!(st.type) == "de" { rondas_de(st).len() } else { g!(st.rounds).len() } }
pub fn ronda_actual(st: &V) -> usize { let n = cuantas_rondas(st); (0..n).find(|i| de_ronda(st, *i).iter().any(|m| !g!(m.r).t())).unwrap_or(n.saturating_sub(1)) }
pub fn siguiente(t: &V) -> Option<(V, V, usize)> { let st = actual(t); if !st.t() || g!(t.done).t() || g!(st.pick).t() { return None; } (0..cuantas_rondas(&st)).find_map(|i| de_ronda(&st, i).into_iter().find(|m| se_juega(t, &st, m)).map(|m| (st.clone(), m, i))) }
pub fn sig_v(x: Option<(V, V, usize)>) -> V { x.map_or(Nul, |(st, m, i)| obj! { st: st, M: m, ri: i }) }
/// Cuánto lleva jugado un torneo, de 0 a 1. En las copas cuenta rondas porque los partidos que faltan todavía no existen
pub fn progreso(t: &V) -> f64 {
    if g!(t.done).t() { return 1.0; } let st = actual(t); let ty = g!(st.type); let parte = |j: usize, n: usize| j as f64 / mx(1.0, n as f64);
    let x = if ty != "ko" && ty != "de" { let l = g!(st.M).columnas([(k!("r"), Some(k!("hg")))]); parte(l.iter().filter(|x| x[0].hay()).count(), l.len()) } else { let est = if ty == "ko" { libm::log2(g!(st.teams).len() as f64).ceil() } else { cuantas_rondas(&st) as f64 }; let ri = ronda_actual(&st); let l = de_ronda(&st, ri); (ri as f64 + parte(l.iter().filter(|m| g!(m.r).t()).count(), l.len())) / mx(1.0, est) };
    let c = g!(t.cfg); let tot = match g!(c.format).s().txt() { "apcl" => if g!(c.apFinal).t() { 3 } else { 2 }, "liga" | "copa" | "doble" => 1, "dosgrupos" if g!(c.q2).t() => 3, _ => 2 }; mn(0.99, (g!(t.si).n() + mn(1.0, x)) / tot.max(g!(t.stages).len()) as f64)
}
pub fn prepara_partido(t: &V, st: &V, m: &V, o: &V) -> V {
    let (hi, ai) = (g!(m.h), g!(m.a)); let (h, a) = (con_fuerza(t, &club(&hi)), con_fuerza(t, &club(&ai))); let ko = g!(m.ko).t(); let fin = ko && g!(m.dist) == 0.0; let leg = g!(m.leg);
    let ctx = obj! { classic: rivalidad(&hi, &ai), decider: fin || ((g!(st.type) == "league" || g!(st.type) == "groups") && { let id = g!(m.id); definitorios(t).iter().any(|x| g!(x.id) == id) }), final: fin, needWinner: ko && leg != 1.0 };
    if leg == 2.0 { let c = cruce_de(st, m); let p = g!(st.M).get(&g!(c.legs[0])); s!(ctx.agg = obj! { h: g!(p.r.ag), a: g!(p.r.hg) }); }
    let (mut kind, mut est) = ("home", g!(h.stadium)); if g!(m.neutral).t() { kind = "neutral"; est = g!(t.venue); if !est.t() { let mut b: Option<(f64, V)> = None; for id in g!(t.teams).lista() { let c = club(&id); if !c.t() { continue; } let e = g!(c.stadium); let q = g!(e.cap).n(); if b.as_ref().is_none_or(|x| q > x.0) { b = Some((q, e)); } } est = b.unwrap().1; } }
    let x = partido::prepara(&h, &a, &obj! { kind: kind, st: est, ctx: ctx, susp: o.sub(k!("susp")).t() }); s!(x.h.club = h); s!(x.a.club = a); s!(x.h.useClub = true); s!(x.a.useClub = true); s!(x.force = fuerza(t, st, m)); let kv = k_ajuste(g!((aj()).varK)); if kv != 1.0 { s!(x.sorp = kv); } x
}
/// Media con la que arranca la temporada siguiente: la actual más lo acumulado por las estadísticas dinámicas
pub fn fuerza_siguiente(t: &V, keep: &V, dy: &V) -> V {
    let (keep, dy) = if keep.es_u() { (true, g!(t.cfg.dynamic).t()) } else { (keep.t(), dy.t()) }; let o = obj! {}; let (dt, pw) = (g!(t.dyn), g!(t.power)); let tope = tope_dinamico();
    for id in g!(t.teams).lista() { let b = media_id(&id); let c = if keep { media_torneo(t, &id) } else { b }; let v = c + if dy && dt.t() { dt.get(&id).no(0.0) } else { 0.0 }; if keep || dy || (pw.t() && pw.get(&id).hay()) { o.set(&id, entre(red(v * 10.0) / 10.0, mx(1.0, b - tope), mn(99.0, b + tope)).into()); } } o
}
/// Media actual del club dentro de un sistema: la de su plantel propio, si ya lo tiene
pub fn media_sistema(y: &V, id: &V) -> f64 { let q = if y.t() { g!(y.sq).sub(id) } else { U }; if q.t() { media(&q) } else { media_id(id) } }
/// Media del club en este torneo
pub fn media_torneo(t: &V, id: &V) -> f64 { let p = g!(t.power).sub(id); if p.hay() { p.n() } else { media_sistema(&sistema_de(t), id) } }
pub fn pone_fuerza(t: &V, id: &V, v: &V) { let p = t.crea(k!("power"), || obj! {}); if v.nada() { p.borra(id); } else { p.set(id, entre(red(v.n() * 10.0) / 10.0, 1.0, 99.0).into()); } }
/// Los clubes grandes dedican menos esfuerzo a las competiciones poco importantes
fn ajuste_importancia(t: &V, id: &V) -> f64 { let i = g!(t.cfg.imp).no(5.0); if i == 5.0 { return 0.0; } let b = grandeza(id); red(if i < 6.0 { if b >= 5.0 { -(b - 4.0) / 6.0 * (6.0 - i) * 0.9 } else { (5.0 - b) / 4.0 * (6.0 - i) * 0.5 } } else if b >= 5.0 { (b - 4.0) / 6.0 * (i - 6.0) * 0.4 } else { 0.0 }) }
/// Club tal como juega este torneo: plantel del sistema, TEAM POWER, importancia, lesionados y técnico
fn con_fuerza(t: &V, c: &V) -> V {
    let y = sistema_de(t); let id = g!(c.id); let de = |x: V| x.sub(&id); let (sq, co) = if y.t() { (de(g!(y.sq)), de(g!(y.coaches))) } else { (U, U) }; let q = if sq.t() { &sq } else { c }; let (mut pl, st) = (g!(q.players), g!(q.starters));
    let mut tarde = false; if !sq.t() && y.t() { let la = de(g!(y.late)); if la.t() { let l = pl.filtra(|p| !la.get(&g!(p.id)).t()); if l.len() >= 11 { pl = l.into(); tarde = true; } } } // los que se sumaron con la temporada empezada esperan a la siguiente
    let pw = g!(t.power).sub(&id); let d = if pw.hay() { red(pw.n()) - if pl.len() > 0 { red(prom(&medias(&pl))) } else { 0.0 } } else { 0.0 }; let a = ajuste_importancia(t, &id); let ga = if y.t() { de(g!(y.gala)) } else { U }; if !sq.t() && !ga.t() && !tarde && d == 0.0 && a == 0.0 && !co.t() && !(y.t() && g!(y.eco).t()) { return c.clone(); }
    let r = c.clona(); if ga.t() { s!(r.once = &ga); } if tarde { s!(r.players = &pl); s!(r.starters = st.filtra(|i| por_id(&pl, i).t())); } if sq.t() { s!(r.players = &pl); s!(r.starters = &st); s!(r.captain = g!(sq.captain)); }
    if d != 0.0 || a != 0.0 { pl = pl.lista().iter().map(|p| { let x = p.clona(); s!(x.ovr = entre(entre(g!(p.ovr).n() + d, 1.0, 99.0) + a, 1.0, 99.0)); x }).collect::<Vec<V>>().into(); s!(r.players = &pl); }
    if y.t() && g!(y.eco).t() {
        let l: Vec<[V; 4]> = pl.columnas([(k!("id"), None), (k!("inj"), None), (k!("ovr"), None), (k!("pos"), None)]); let mut ti = st.lista(); let mal = |x: &V| x.n() > 0.0; let inj: Vec<&[V; 4]> = l.iter().filter(|p| mal(&p[1]) && ti.contains(&p[0])).collect(); let hay = !inj.is_empty();
        for p in inj { let mut b: Vec<&[V; 4]> = l.iter().filter(|b| !ti.contains(&b[0]) && !mal(&b[1])).collect(); ordena(&mut b, |x, y| y[2].n() - x[2].n()); if let Some(x) = b.iter().find(|x| x[3] == p[3]).or(b.first()) { let i = ti.iter().position(|z| *z == p[0]).unwrap(); ti[i] = x[0].clone(); } } if hay { s!(r.starters = ti); }
    }
    if co.t() { s!(r.coach = co); } r
}
/// Dinamismo (0 a 1): cuánto mueven los resultados a los clubes. Se elige en Configuración; por defecto 40%
pub fn dinamismo() -> f64 { entre(g!((aj()).dynK).nd(40.0), 0.0, 100.0) / 100.0 }
fn tope_dinamico() -> f64 { entre(g!((aj()).dynCap).no(10.0), 3.0, 30.0) }
fn dinamica(t: &V, sm: &V) {
    if !g!(t.cfg.dynamic).t() { return; } let dt = t.crea(k!("dyn"), || obj! {}); let tope = tope_dinamico(); let (h, a) = (g!(sm.hid), g!(sm.aid)); let (hg, ag) = (g!(sm.hg).n(), g!(sm.ag).n()); let de = |id: &V| dt.get(id).no(0.0);
    // estilo Elo: ganarle a un fuerte vale más y perder con un débil resta más
    let ph = media_torneo(t, &h) + de(&h); let pa = media_torneo(t, &a) + de(&a); let eh = 1.0 / (1.0 + pow(10.0, -(ph - pa) / 14.0)); let sh = if hg > ag { 1.0 } else if hg < ag { 0.0 } else { 0.5 };
    let d = 1.1 * dinamismo() / 0.4 * (sh - eh) * (1.0 + 0.12 * mn(4.0, (hg - ag).abs())); for (id, x) in [(h, d), (a, -d)] { dt.set(&id, entre(red((de(&id) + x) * 100.0) / 100.0, -tope, tope).into()); }
}
/// Lo que se guarda de un partido
pub fn resumen(sm: &V) -> V {
    let am = |c: &V| g!(c.kind) == "Y"; let cs = g!(sm.cards).lista(); let r = obj! { hg: g!(sm.hg), ag: g!(sm.ag), pens: g!(sm.pens), et: g!(sm.et), w: g!(sm.w) };
    s!(r.goals = g!(sm.goals).lista().iter().map(|x| obj! { min: g!(x.min), s: g!(x.s), name: g!(x.name), ast: g!(x.ast), type: g!(x.type), og: g!(x.og) }).collect::<Vec<V>>()); s!(r.cards = cs.iter().filter(|c| !am(c)).map(|c| obj! { min: g!(c.min), s: g!(c.s), name: g!(c.name), kind: g!(c.kind) }).collect::<Vec<V>>());
    s!(r.ycards = cs.iter().filter(|c| am(c)).count()); s!(r.yl = cs.iter().filter(|c| am(c)).map(|c| arr![g!(c.min), g!(c.s), g!(c.name)]).collect::<Vec<V>>()); s!(r.sb = g!(sm.subs).lista().iter().map(|x| arr![g!(x.min), g!(x.s), g!(x.out), g!(x.inn)]).collect::<Vec<V>>());
    let mv = g!(sm.mvp); s!(r.mvp = if mv.t() { obj! { name: g!(mv.name), club: g!(mv.club), rt: g!(mv.rt), s: g!(mv.s) } } else { mv }); for q in ["att", "stad", "ref", "weather", "kind", "stats"] { r.set(q, sm.get(q)); }
    let l = g!(sm.players).columnas([(k!("s"), None), (k!("rt"), None)]); s!(r.rt = ["h", "a"].map(|q| { let v: Vec<f64> = l.iter().filter(|p| p[0] == q && p[1].n() > 0.0).map(|p| p[1].n()).collect(); if v.is_empty() { Nul } else { V::N(red(prom(&v) * 1000.0) / 1000.0) } }).to_vec()); r
}
/* Historiales: un torneo no oficial no suma a los enfrentamientos oficiales */
fn suma_historial(t: &V, d: f64) { let h = g!(t.hlog); if h.t() { for x in h.lista() { h2h_suma(&x.get(0), &x.get(1), "o", x.get(2).n(), x.get(3).n(), d); } } }
pub fn oficial(t: &V, si: bool) { if (g!(t.official) != false) == si { return; } s!(t.official = si); suma_historial(t, if si { 1.0 } else { -1.0 }); guarda(); }
pub fn borra_historial(t: &V) { if g!(t.official) != false { suma_historial(t, -1.0); } s!(t.hlog = arr![]); }
pub fn aplica(t: &V, st: &V, m: &V, sm: &V) {
    let r = resumen(sm); let (hg, ag) = (g!(r.hg).n(), g!(r.ag).n()); s!(m.r = r); t.mas(k!("played"), 1.0); let es = g!(t.stats); let (hid, aid) = (g!(sm.hid), g!(sm.aid)); let mvp = g!(sm.mvp).sub(k!("pid"));
    for p in g!(sm.players).lista() {
        let (pid, pos) = (g!(p.pid), g!(p.pos)); let x = es.crea(&pid, || obj! { nat: g!(p.nat), n: g!(p.name), c: if g!(p.s) == "h" { &hid } else { &aid }, pos: &pos, g: 0, a: 0, mvp: 0, def: 0, cs: 0, pj: 0, rt: 0, rn: 0 }); let (rt, cs) = (g!(p.rt).n(), g!(p.cs).t()); let def = pos == "DEF";
        for (q, v) in [(k!("pj"), 1.0), (k!("g"), g!(p.g).n()), (k!("a"), g!(p.a).n()), (k!("rt"), rt), (k!("rn"), 1.0), (k!("cs"), (cs && pos == "ARQ") as u8 as f64), (k!("pa"), g!(p.pa).no(0.0)), (k!("def"), g!(p.dfa).n() * 0.2 + if cs && def { 2.0 } else { 0.0 } + if def { rt * 0.05 } else { 0.0 })] { if v != 0.0 { x.set(q, V::N(x.get(q).no(0.0) + v)); } }
    }
    if mvp.t() { let x = es.get(&mvp); if x.t() { s!(x.mvp = g!(x.mvp).n() + 1.0); } } idolos(sm, 1.0);
    let (h, a) = (g!(m.h), g!(m.a)); let tn = g!(t.name); t.crea(k!("hlog"), || arr![]).push(arr![&h, &a, hg, ag]); if g!(t.official) != false { h2h_suma(&h, &a, "o", hg, ag, 1.0); } registro::anota(sm, &tn, &g!(t.season), &g!(t.id));
    let ty = g!(st.type); if ty == "ko" { avanza_ko(st); } else if ty == "de" { avanza_de(st); } dinamica(t, sm); avanza(t); js("onMatch", &[t.clone(), m.clone(), sm.clone()]);
    let y = sistema_de(t); if y.t() {
        let res = format!("{} {hg}-{ag} {}", nom(&h), nom(&a)); if rivalidad(&h, &a) >= 4.0 { noticia(&y, format!("Clásico en {tn}: {res}."), "🔥", U); } else if (hg - ag).abs() >= 5.0 { noticia(&y, format!("Goleada en {tn}: {res}."), "💥", U); }
        if g!(y.eco).t() { lesiones(&y, m, sm); } intenta("newsMatch", &[y, t.clone(), m.clone(), sm.clone()]);
    }
    guarda();
}
/// Lesiones: descuenta un partido a los lesionados y puede lesionar a los que jugaron
fn lesiones(y: &V, m: &V, sm: &V) {
    let l = g!(sm.players).columnas([(k!("s"), None), (k!("pid"), None)]); let r = rnd();
    for id in [g!(m.h), g!(m.a)] {
        if !club(&id).t() { continue; } let jug: HashSet<S> = l.iter().filter(|p| (if p[0] == "h" { g!(sm.hid) } else { g!(sm.aid) }) == id).map(|p| p[1].s()).collect(); let pl = g!((plantel_de(y, &id)).players);
        for (i, [pid, inj]) in pl.columnas([(k!("id"), None), (k!("inj"), None)]).into_iter().enumerate() { if inj.n() > 0.0 { s!((pl.get(i)).inj = inj.n() - 1.0); } else if jug.contains(&pid.s()) && r.r() < 0.018 * k_lesiones() { let p = pl.get(i); let n = *r.uno(&[1, 1, 2, 2, 3, 3, 4, 5, 6, 8, 10]); s!(p.inj = n); noticia(y, format!("{} ({}) se lesionó: {n} partido(s) afuera.", g!(p.name), nom(&id)), "🩹", U); } }
    }
}
pub fn juega_ya(t: &V, st: &V, m: &V) -> V { let sm = partido::al_toque(&prepara_partido(t, st, m, &U)); aplica(t, st, m, &sm); sm }
pub fn juega_todo(t: &V) -> V { let mut n = 0; while !g!(t.done).t() && n < 5000 { n += 1; let Some((st, m, _)) = siguiente(t) else { break }; juega_ya(t, &st, &m); } t.clone() }
/// Posibles definidores de campeonato (pantalla dividida)
pub fn definitorios(t: &V) -> Vec<V> {
    let st = actual(t); if !st.t() || g!(t.done).t() { return vec![]; } let (ty, tag) = (g!(st.type), g!(st.tag)); let ko = ty == "ko" || ty == "de"; let falta = |l: Vec<V>| l.into_iter().filter(|m| !g!(m.r).t()).collect::<Vec<V>>();
    if ko { let l: Vec<V> = falta(de_ronda(&st, ronda_actual(&st))).into_iter().filter(|m| se_juega(t, &st, m)).collect(); return if l.iter().all(|m| g!(m.dist) == 0.0) { l } else { vec![] }; }
    let split = ty == "groups" && tag == "split"; let sirve = if ty == "groups" { split } else { tag == "cl" || tag == "liguilla" || tag == "ap" || (tag == "reg" && g!(t.cfg.format) == "liga") }; if !sirve { return vec![]; }
    let resta = g!(st.M).columnas([(k!("r"), Some(k!("hg")))]).iter().filter(|x| x[0].nada()).count(); if resta == 0 || resta > g!(st.teams).len() { return vec![]; } let mut l = falta(de_ronda(&st, ronda_actual(&st))); if resta != l.len() { return vec![]; } // solo si es la última jornada
    if split { l.retain(|m| g!(m.g) == 0.0); } let tb = tabla(&st, if split { Some(0) } else { None }); let par: Vec<(V, V)> = l.iter().map(|m| (g!(m.h), g!(m.a))).collect();
    let con: Vec<&V> = tb.iter().enumerate().filter(|(i, r)| { let q = par.iter().filter(|p| p.0 == r.id).count() + par.iter().filter(|p| p.1 == r.id).count(); r.pts + 3.0 * q as f64 >= tb.iter().enumerate().filter(|x| x.0 != *i).map(|x| x.1.pts).fold(f64::NEG_INFINITY, f64::max) }).map(|x| &x.1.id).collect();
    let d: Vec<V> = l.iter().zip(&par).filter(|(_, p)| con.iter().any(|x| **x == p.0 || **x == p.1)).map(|x| x.0.clone()).collect(); if d.len() >= 2 && (split || con.len() >= 2) { d } else { vec![] }
}

/* ---------- Bendición (admin) ---------- */
/// Bendiciones: registro general que se adjunta a cada torneo nuevo donde juegue el club.
/// Existen para poder reproducir un torneo ya jugado: si se pierden los datos guardados, se vuelve a simular con el mismo campeón
pub fn adjunta_bendicion(t: &V) {
    let l = arr![]; let b = g!((db()).bless); if b.t() { let te = g!(t.teams); let cup = matches!(g!(t.cfg.format).s().txt(), "copa" | "doble" | "copagrupos" | "champions" | "gruposliguilla" | "dosgrupos"); for x in b.lista() { if te.tiene(&g!(x.cid)) { l.push(obj! { gid: g!(x.id), cid: g!(x.cid), target: g!(x.target), pos: g!(x.pos), cup: cup }); } } } s!(t.bless = l);
}
fn cierra_bendicion(t: &V) { let d = db(); let b = g!(d.bless); if !b.t() { s!(d.bless = arr![]); return; } let l = g!(t.bless); if l.t() { for x in l.lista() { let y = por_id(&b, &g!(x.gid)); if y.t() { s!(y.left = g!(y.left).n() - 1.0); } } } s!(d.bless = b.filtra(|x| g!(x.left).n() > 0.0)); }
const GANA: Option<&str> = Some("win");
const PIERDE: Option<&str> = Some("lose");
/// Decisión por posición en tabla: gana si va por debajo del puesto buscado, pierde si va por encima, nada si está bien
fn por_puesto(st: &V, m: &V, cid: &V, quiere: f64) -> Option<&'static str> {
    let gr = g!(st.type) == "groups"; let gi = g!(m.g); let tb = tabla(st, if gr { Some(gi.i()) } else { None }); let q = mx(1.0, mn(tb.len() as f64, quiere)); let va = tb.iter().position(|r| r.id == *cid).map_or(0.0, |i| i as f64 + 1.0);
    let (mut n, mut falta) = (0.0, 0.0); for [h, a, x, w] in g!(st.M).columnas([(k!("h"), None), (k!("a"), None), (k!("g"), None), (k!("r"), Some(k!("hg")))]) { if (!gr || x == gi) && (h == *cid || a == *cid) { n += 1.0; if w.nada() { falta += 1.0; } } } if n == 0.0 { n = 1.0; }
    let tarde = 1.0 - falta / n; let duro = if falta <= 3.0 { 1.0 } else { mn(1.0, 0.55 + tarde * 1.2) }; let r = rnd(); if va == q { return if r.r() < 0.2 * tarde && r.r() < 0.5 { GANA } else { None }; }
    let cerca = (va - q).abs() <= 1.0 && tarde < 0.5; if r.r() < if cerca { duro * 0.6 } else { duro } { if va > q { GANA } else { PIERDE } } else { None }
}
fn decide(t: &V, st: &V, m: &V, b: &V) -> Option<&'static str> {
    let tg = g!(b.target).s().txt(); let r = rnd().r(); let ty = g!(st.type); let cid = g!(b.cid);
    if ty == "league" || ty == "swiss" { let tag = g!(st.tag); if !(ty == "league" || tag == "ap" || tag == "cl" || tag == "reg") { return None; } let p = g!(b.pos); return por_puesto(st, m, &cid, if p == "last" { f64::MAX } else if p.hay() { p.n() } else { match tg { "champion" => 1.0, "runner" => 2.0, "semi" => 4.0, "quarter" => 8.0, "r16" => 12.0, _ => f64::MAX } }); }
    if ty == "groups" { let q = pasan_de(t, st).0.max(1) as f64; return por_puesto(st, m, &cid, if tg == "out" { f64::MAX } else if tg == "champion" { 1.0 } else { mn(q, 2.0) }); }
    let d = match tg { "champion" => -1.0, "runner" => 0.0, "semi" => 1.0, "quarter" => 2.0, "r16" => 3.0, _ => 99.0 }; let gana = tg == "champion" || (tg != "out" && g!(m.dist).n() > d && !(ty == "de" && tg != "runner" && g!(m.br) == "L"));
    if g!(m.leg) == 1.0 { return if r < 0.5 { if gana { GANA } else { PIERDE } } else if r < 0.8 { None } else if gana { PIERDE } else { GANA }; } // ida: no siempre se gana, a veces hay que remontar
    if gana { GANA } else { PIERDE }
}
/// Resultado que pide una bendición para este partido. Con dos clubes bendecidos, ninguno tiene prioridad
fn fuerza(t: &V, st: &V, m: &V) -> V {
    let l = g!(t.bless); if l.cant() == 0 { return Nul; } let (h, a) = (g!(m.h), g!(m.a)); let (mut x, mut y) = (None, None); for b in l.lista() { let c = g!(b.cid); if c == h { x = Some(b); } else if c == a { y = Some(b); } }
    let (dh, da) = match (x, y) { (Some(b), None) => (decide(t, st, m, &b), None), (None, Some(b)) => (None, decide(t, st, m, &b)), _ => return Nul }; if dh.is_none() && da.is_none() { Nul } else { obj! { h: dh, a: da } }
}
