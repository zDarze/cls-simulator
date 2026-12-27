//! Lo que queda en la historia al terminar una temporada: los premios de la gala y la media de cada jugador.
//!
//! Premios en y.galas: `[{ s: temporada, y: año, ju, ar, jo: { p, n, nat, pos, c, pj, g, a, cs, rt, e }, dt: { n, c, t, pos, champ }, go: { p, n, c, r, min, tp, esp, dist, t, ti, m }, pa: { h, a, hg, ag, pens, t, ti, m, fin } }]`
//! No usa el azar: con los mismos resultados salen los mismos premios.
//! Medias en y.ev: `{ jugador: { n: primera temporada, v: [media de cada una] } }`
use crate::{base::*, economia::*, sistema::*, tablas::*, valor::*};
use crate::{arr, g, k, obj, s};
use std::collections::HashMap;

/// Anota con qué media jugó cada uno la temporada que termina. Las que estuvo afuera quedan vacías
pub fn anota_medias(y: &V) {
    let ev = y.crea(k!("ev"), || obj! {}); let te = g!(y.season).n();
    for id in clubes(y) { for [p, o] in g!((plantel_de(y, &id)).players).columnas([(k!("id"), None), (k!("ovr"), None)]) {
        let e = ev.crea(&p, || obj! { n: te, v: arr![] }); let v = g!(e.v); let i = te - g!(e.n).n(); if i < 0.0 { continue; } while (v.len() as f64) < i { v.push(Nul); } v.set(i as usize, o);
    } }
}

/// El más alto de una lista. Si empatan, el primero
fn mejor_de<T>(l: impl IntoIterator<Item = (T, f64)>) -> Option<T> { let mut m: Option<(T, f64)> = None; for x in l { if m.as_ref().is_none_or(|b| x.1 > b.1) { m = Some(x); } } m.map(|x| x.0) }
fn minuto(m: &V) -> f64 { m.txt().chars().take_while(char::is_ascii_digit).collect::<String>().parse().unwrap_or(0.0) }

pub fn gala(y: &V) -> V {
    let te = g!(y.season); let ya = y.crea(k!("galas"), || arr![]).halla(|x| g!(x.s) == te); if ya.t() { return ya; }
    let ts: Vec<V> = g!(y.comps).lista().iter().map(|c| torneo_de(y, &g!(c.id))).filter(|t| t.t() && g!(t.done).t()).collect(); if ts.is_empty() { return Nul; }
    let mut niv: HashMap<S, f64> = HashMap::new(); let mut edad: HashMap<S, f64> = HashMap::new(); let mut tit: HashMap<S, f64> = HashMap::new();
    for id in clubes(y) { let q = plantel_de(y, &id); niv.insert(id.s(), media(&q)); for [p, e] in g!(q.players).columnas([(k!("id"), None), (k!("age"), None)]) { edad.insert(p.s(), e.n()); } }
    let nivel = |id: &V| niv.get(&id.s()).copied().unwrap_or(50.0) - 70.0; for t in &ts { let c = g!(t.champion); if c.t() { *tit.entry(c.s()).or_default() += 1.0; } } let ganados = |id: &V| tit.get(&id.s()).copied().unwrap_or(0.0);

    /* jugadores: la puntuación media manda; suman los goles, las figuras, los títulos y el nivel del club */
    let src: Vec<V> = ts.iter().map(|t| obj! { name: g!(t.name), stats: g!(t.stats) }).collect(); let l = une_stats(&src.into()).vals(); let minimo = l.iter().map(|x| g!(x.pj).n()).fold(0.0, mx) * 0.4;
    let nota = |x: &V| { let pj = g!(x.pj).n(); let por = |v: f64| v / pj; let c = g!(x.c); g!(x.rt).n() / g!(x.rn).n().max(1.0) + por(g!(x.g).n() + g!(x.a).n() * 0.6) + por(g!(x.mvp).n()) * 1.2 + if g!(x.pos) == "ARQ" { por(g!(x.cs).n()) * 0.8 + por(g!(x.pa).n()) * 0.5 } else { 0.0 } + mn(ganados(&c), 2.0) * 0.12 + nivel(&c) * 0.03 };
    let ed = |x: &V| edad.get(&g!(x.pids).get(0).s()).copied(); let puestos: Vec<(&V, f64)> = l.iter().filter(|x| g!(x.pj).n() >= minimo && g!(x.pj).n() > 0.0).map(|x| (x, nota(x))).collect();
    let premio = |f: &dyn Fn(&V) -> bool| mejor_de(puestos.iter().filter(|x| f(x.0)).copied()).map_or(Nul, |x| { let o = obj! { p: g!(x.pids).get(0), n: g!(x.n), nat: g!(x.nat), pos: g!(x.pos), c: g!(x.c), pj: g!(x.pj), g: g!(x.g), a: g!(x.a), cs: g!(x.cs), rt: red(g!(x.rt).n() / g!(x.rn).n().max(1.0) * 100.0) / 100.0 }; if let Some(e) = ed(x) { s!(o.e = e); } o });
    let ju = premio(&|x| g!(x.pos) != "ARQ"); let ar = premio(&|x| g!(x.pos) == "ARQ"); let jo = premio(&|x| ed(x).is_some_and(|e| e <= 21.0));

    /* técnico: cuánto rindió su equipo por encima de lo que se esperaba por su media */
    let mut dts: Vec<((V, V, usize, bool), f64)> = vec![];
    for t in ts.iter().filter(|t| !es_copa(t)) { let rk = clasificacion(t); let pm = por_media(&rk); let n = rk.len(); if n < 4 { continue; } for (i, id) in rk.iter().enumerate() { let esp = pm.iter().position(|x| x == id).unwrap_or(i); let ch = g!(t.champion) == *id; dts.push(((id.clone(), g!(t.name), i + 1, ch), (esp as f64 - i as f64) / n as f64 + if ch { 0.35 } else if i < 3 { 0.1 } else { 0.0 } + mx(0.0, ganados(id) - ch as u8 as f64) * 0.15 + nivel(id) * 0.02)); } }
    let dt = mejor_de(dts.into_iter().map(|(x, v)| { let q = g!(y.coaches).sub(&x.0); let q = if q.t() { q } else { club(&x.0).sub(k!("coach")) }; ((x, q), v) }).filter(|x| x.0.1.t())).map_or(Nul, |((id, t, pos, ch), q)| obj! { n: g!(q.name), c: id, t: t, pos: pos, champ: ch });

    /* gol y partido */
    let (mut goles, mut partidos): (Vec<(V, f64)>, Vec<(V, f64)>) = (vec![], vec![]);
    for t in &ts { for st in g!(t.stages).lista() { let ko = { let q = g!(st.type); q == "ko" || q == "de" }; for m in g!(st.M).vals() {
        let r = g!(m.r); if !r.t() || !g!(r.goals).t() { continue; } let (h, a) = (g!(m.h), g!(m.a)); let (hg, ag) = (g!(r.hg).n(), g!(r.ag).n()); let l = g!(r.goals).lista(); let fin = ko && g!(m.dist) == 0.0; let peso = if fin { 1.0 } else if ko { 0.3 } else { 0.0 } + (nivel(&h) + nivel(&a)) * 0.015; let dif = (hg - ag).abs();
        let mut sc = [0.0f64; 2]; let mut emo = 0.0; let mut peor = [0.0f64; 2];
        for (i, x) in l.iter().enumerate() {
            let q = (g!(x.s) != "h") as usize; let antes = sc[q] - sc[1 - q]; sc[q] += 1.0; peor[1 - q] = mn(peor[1 - q], sc[1 - q] - sc[q]); if antes == 0.0 || antes == -1.0 { emo += 0.6; } let mi = minuto(&g!(x.min)); let tarde = mi >= 85.0; if tarde && antes.abs() <= 1.0 && antes < 1.0 { emo += 0.8; }
            if g!(x.og).t() { continue; } let (tp, esp, d) = (g!(x.type), g!(x.esp), g!(x.dist).no(0.0)); let ultimo = i + 1 == l.len();
            let v = match esp.txt().as_str() { "maradoniano" => 9.0, "robertocarlos" => 8.5, "zlatan" => 8.0, _ => match tp.txt().as_str() { "olimpico" => 7.5, "chilena" => 6.5, "tirolibre" => 4.0 + mx(0.0, d - 17.0) * 0.08, "larga" => 3.5 + mx(0.0, d - 20.0) * 0.16, "jugada" => 2.0, "cabeza" => 1.5, "rebote" => 0.5, _ => 0.0 } } + peso + if ultimo && tarde && dif == 1.0 { 1.0 } else { 0.0 };
            let (c, rv) = if q == 0 { (&h, &a) } else { (&a, &h) }; let o = obj! { n: g!(x.name), c: c, r: rv, min: g!(x.min), tp: tp, t: g!(t.name), ti: g!(t.id), m: g!(m.id) }; if esp.t() { s!(o.esp = esp); } if d > 0.0 { s!(o.dist = d); } goles.push((o, v + huella(&format!("{}{i}", g!(m.id))) % 97.0 / 1000.0));
        }
        let gana = (ag > hg) as usize; let remonta = if hg != ag { -peor[gana] } else { -mn(peor[0], peor[1]) }; let v = mn(hg + ag, 9.0) * 0.45 + (2.0 - mn(dif, 4.0)) * 0.5 + emo + if remonta >= 2.0 { remonta * 0.7 } else { 0.0 } + if g!(r.pens).t() { 0.8 } else { 0.0 } + if g!(r.et).t() { 0.5 } else { 0.0 } + if crate::historia::rivalidad_en(y, &h, &a) >= 4.0 { 0.7 } else { 0.0 } + peso * 1.6;
        let o = obj! { h: h, a: a, hg: hg, ag: ag, t: g!(t.name), ti: g!(t.id), m: g!(m.id) }; if fin { s!(o.fin = true); } if g!(r.pens).t() { s!(o.pens = g!(r.pens)); } partidos.push((o, v));
    } } }
    let go = mejor_de(goles).unwrap_or(Nul); if go.t() { let (n, c) = (g!(go.n), g!(go.c)); for t in &ts { if g!(t.id) == g!(go.ti) { for (p, x) in g!(t.stats).pares() { if g!(x.n) == n && g!(x.c) == c { s!(go.p = p); break; } } } } }
    let pa = mejor_de(partidos).unwrap_or(Nul);

    let o = obj! { s: &te, ju: &ju, ar: &ar, jo: &jo, dt: &dt, go: &go, pa: &pa }; if g!(y.year).t() { s!(o.y = g!(y.year)); } g!(y.galas).push(&o);
    let de = |x: &V| format!("{} ({})", g!(x.n), nom(&g!(x.c))); let x = |p: V, cid: V| obj! { ss: anio(y), w: "Gala", p: p, cid: cid };
    let mas: Vec<String> = [(&ar, "arquero"), (&jo, "juvenil"), (&dt, "técnico"), (&go, "autor del mejor gol")].iter().filter(|q| q.0.t()).map(|q| format!("{}, {}", q.1, de(q.0))).collect(); if !mas.is_empty() { noticia(y, format!("Los otros premios de la gala: {}.", mas.join("; ")), "🎖️", x(U, U)); }
    if ju.t() { noticia(y, format!("Gala de la temporada: {} es el mejor jugador.", de(&ju)), "🎖️", x(obj! { id: g!(ju.p), name: g!(ju.n) }, g!(ju.c))); } o
}
