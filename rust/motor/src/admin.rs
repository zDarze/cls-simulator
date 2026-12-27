//! Decisiones del administrador sobre un torneo: quita de puntos, resultado de escritorio y reprogramación. Siempre con un motivo.
//!
//! Cada una queda en t.intv, la más nueva primero: `{ k: "pts" | "esc" | "rep", m: motivo, s: temporada, f: fecha en que se tomó, … }`
//! pts: c club, n puntos (negativo si se devuelven) · esc: h, a, r: [hg, ag], o: [hg, ag] si ya se había jugado · rep: h, a, de, al (fechas).
//! Cada función devuelve el problema, o un texto vacío si se aplicó.
use crate::{avance::*, base::*, registro, sistema::*, valor::*};
use crate::{arr, g, k, obj, s};

/// Lo que no permite ninguna intervención. Los torneos internacionales son oficiales de la CLS
fn no_va(t: &V, motivo: &V) -> Option<&'static str> {
    if g!(t.intl).t() { return Some("Los torneos internacionales son oficiales: no admiten intervenciones"); }
    if g!(t.done).t() { return Some("El torneo ya terminó"); }
    if !motivo.es_s() || motivo.txt().trim().is_empty() { return Some("Escribí el motivo"); } None
}
fn fase(t: &V) -> V { g!(t.stages).get(&g!(t.si)) }
fn con_tabla(st: &V) -> bool { let q = g!(st.type); q == "league" || q == "groups" || q == "swiss" }
fn anota(t: &V, st: &V, motivo: &V, o: V, txt: String) {
    let m = motivo.txt().trim().to_string(); s!(o.m = &m); s!(o.s = g!(t.season)); s!(o.f = ronda_actual(st) + 1); t.crea(k!("intv"), || arr![]).ante(o);
    let y = sistema_de(t); if y.t() { let fin = if m.ends_with(['.', '!', '?', '…']) { "" } else { "." }; noticia(&y, format!("Tribunal de {}: {txt}. Motivo: {m}{fin}", g!(t.name)), "⚖️", U); } guarda();
}
/// Cambia un resultado ya jugado en los historiales
pub fn corrige(t: &V, (h, a): (&V, &V), (vh, va): (&V, &V), (hg, ag): (f64, f64)) {
    if let Some(x) = g!(t.hlog).o(arr![]).lista().into_iter().rev().find(|x| x.get(0) == *h && x.get(1) == *a && x.get(2) == *vh && x.get(3) == *va) { x.set(2usize, hg.into()); x.set(3usize, ag.into()); }
    if g!(t.official) != false { h2h_suma(h, a, "o", vh.n(), va.n(), -1.0); h2h_suma(h, a, "o", hg, ag, 1.0); } registro::corrige(h, a, (vh, va), (hg, ag), &g!(t.id));
}
fn puntos_txt(n: f64) -> String { format!("{n} punto{}", if n == 1.0 { "" } else { "s" }) }

/// Quita puntos a un club en la fase que se está jugando. Con un número negativo se los devuelve
pub fn quita(t: &V, id: &V, n: f64, motivo: &V) -> V {
    if let Some(e) = no_va(t, motivo) { return e.into(); } let st = fase(t); if !con_tabla(&st) { return "Esta fase no tiene tabla de posiciones".into(); } if !g!(st.teams).tiene(id) { return "Ese club no juega esta fase".into(); }
    let n = red(n); if n == 0.0 || !n.is_finite() || n.abs() > 99.0 { return "Elegí entre 1 y 99 puntos".into(); } let adj = g!(st.adj).o(obj! {}); let v = adj.get(id).no(0.0) + n; if v == 0.0 { adj.borra(id); } else { adj.set(id, v.into()); } s!(st.adj = adj);
    anota(t, &st, motivo, obj! { k: "pts", c: id, n: n }, format!("{} {} a {}", if n > 0.0 { "le quitan" } else { "le devuelven" }, puntos_txt(n.abs()), nom(id))); "".into()
}

/// Resultado de escritorio. En una tabla vale para un partido sin jugar o para cambiar uno jugado; en una llave, solo sin jugar.
/// Los goles de los jugadores no cambian y nadie cumple fechas de suspensión
pub fn escritorio(t: &V, mid: &V, hg: f64, ag: f64, motivo: &V) -> V {
    if let Some(e) = no_va(t, motivo) { return e.into(); } let st = fase(t); let m = g!(st.M).get(mid); if !m.t() { return "Ese partido no es de la fase que se está jugando".into(); } let (hg, ag) = (entre(red(hg).max(0.0), 0.0, 99.0), entre(red(ag).max(0.0), 0.0, 99.0));
    let (h, a, r) = (g!(m.h), g!(m.a), g!(m.r)); let mut w: V = if hg > ag { "h".into() } else if ag > hg { "a".into() } else { Nul }; let cuenta = g!(t.official) != false;
    if r.t() {
        if !con_tabla(&st) { return "En una llave no se puede cambiar un partido ya jugado: el cruce siguiente depende de él".into(); } let (vh, va) = (g!(r.hg), g!(r.ag)); if vh == hg && va == ag { return "Ese ya es el resultado".into(); }
        corrige(t, (&h, &a), (&vh, &va), (hg, ag));
        s!(m.r = obj! { hg: hg, ag: ag, w: w, z: 1, esc: 1 }); anota(t, &st, motivo, obj! { k: "esc", h: &h, a: &a, r: arr![hg, ag], o: arr![&vh, &va] }, format!("el {} {vh}-{va} {} pasa a ser {hg}-{ag}", nom(&h), nom(&a))); return "".into();
    }
    if !se_juega(t, &st, &m) { return "Ese partido todavía no se puede definir".into(); }
    if g!(m.ko).t() && g!(m.leg) != 1.0 { let (mut x, mut z) = (hg, ag); if g!(m.leg) == 2.0 { let p = ida(&st, &m); x += g!(p.r.ag).n(); z += g!(p.r.hg).n(); } if x == z { return if g!(m.leg) == 2.0 { "Con ese resultado el global queda igualado: tiene que haber un ganador" } else { "Tiene que haber un ganador" }.into(); } w = if x > z { "h" } else { "a" }.into(); }
    s!(m.r = obj! { hg: hg, ag: ag, w: w, z: 1, esc: 1 }); t.mas(k!("played"), 1.0); t.crea(k!("hlog"), || arr![]).push(arr![&h, &a, hg, ag]); if cuenta { h2h_suma(&h, &a, "o", hg, ag, 1.0); } registro::anota(&obj! { hid: &h, aid: &a, hg: hg, ag: ag, pens: Nul }, &g!(t.name), &g!(t.season), &g!(t.id), crate::historia::rivalidad_en(&sistema_de(t), &h, &a));
    anota(t, &st, motivo, obj! { k: "esc", h: &h, a: &a, r: arr![hg, ag] }, format!("{} {hg}-{ag} {}, por escritorio", nom(&h), nom(&a)));
    let q = g!(st.type); if q == "ko" { crate::torneo::avanza_ko(&st); } else if q == "de" { crate::torneo::avanza_de(&st); } avanza(t); guarda(); "".into()
}
fn ida(st: &V, m: &V) -> V { let id = g!(m.id); for r in g!(st.rounds).lista() { for c in g!(r.ties).lista() { let l = g!(c.legs); if l.tiene(&id) { return g!(st.M).get(&l.get(0)); } } } U }

/// Pasa un partido sin jugar a otra fecha de su fase, desde la que se está jugando en adelante
pub fn reprograma(t: &V, mid: &V, al: usize, motivo: &V) -> V {
    if let Some(e) = no_va(t, motivo) { return e.into(); } let st = fase(t); if !con_tabla(&st) { return "Los partidos de una llave se juegan en su ronda".into(); } let m = g!(st.M).get(mid); if !m.t() || g!(m.r).t() { return "Ese partido ya se jugó".into(); }
    let rs = g!(st.rounds).lista(); let Some(de) = rs.iter().position(|r| g!(r.ms).tiene(mid)) else { return "Ese partido no está en el calendario".into() }; if al >= rs.len() || al == de { return "Elegí otra fecha".into(); } if al < ronda_actual(&st) { return "Esa fecha ya se jugó".into(); }
    let r = &rs[de]; s!(r.ms = g!(r.ms).filtra(|x| x != mid)); g!((rs[al]).ms).push(mid); let (h, a) = (g!(m.h), g!(m.a));
    anota(t, &st, motivo, obj! { k: "rep", h: &h, a: &a, de: g!(r.name), al: g!((rs[al]).name) }, format!("{} contra {} pasa de la {} a la {}", nom(&h), nom(&a), g!(r.name).txt().to_lowercase(), g!((rs[al]).name).txt().to_lowercase())); "".into()
}
