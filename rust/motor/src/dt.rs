//! Técnico: formación, actitud, once y capitán para cada partido.
use crate::partido::{act_de, cruce, ACTS};
use crate::{azar::*, base::*, valor::*};
use crate::{g, obj, s};
use Pos::*;

/// Formaciones, cuántos lleva en cada línea y cuánto ataca cada una
pub const FORMAS: [(&str, [usize; 3], f64); 8] = [("4-3-3", [4, 3, 3], 0.6), ("4-4-2", [4, 4, 2], 0.0), ("4-2-3-1", [4, 5, 1], -0.1), ("4-2-4", [4, 2, 4], 1.0), ("3-5-2", [3, 5, 2], 0.2), ("5-3-2", [5, 3, 2], -0.8), ("4-5-1", [4, 5, 1], -0.6), ("3-4-3", [3, 4, 3], 0.8)];
const K_ERR: [f64; 6] = [0.12, 0.35, 0.22, 0.12, 0.06, 0.01];
/// Probabilidad de equivocarse según la experiencia
pub fn k_err(exp: &V) -> f64 { let n = exp.n(); if n.fract() == 0.0 && (1.0..=5.0).contains(&n) { K_ERR[n as usize] } else { 0.12 } }
type Perfil = ([&'static str; 4], &'static [&'static str]);
fn perfil(p: &V) -> Perfil {
    match p { V::S(s) if s.txt() == "ofensivo" => (["4-3-3", "4-2-4", "3-4-3", "4-4-2"], &["presion", "posesion", "superp", "directo"]), V::S(s) if s.txt() == "defensivo" => (["5-3-2", "4-5-1", "4-2-3-1", "3-5-2"], &["bajo", "repliegue", "zonal", "offside", "contra"]), _ => (["4-4-2", "4-2-3-1", "4-3-3", "3-5-2"], &["posesion", "superp", "zonal", "contra"]) }
}
/// Cuánto ataca cada actitud
fn empuje(a: &str) -> f64 { match a { "presion" => 0.8, "superp" => 0.7, "posesion" => 0.5, "directo" => 0.4, "offside" => 0.2, "contra" | "zonal" => -0.3, "repliegue" => -0.8, _ => -1.0 } }
pub fn dt(c: &V) -> V { let co = g!(c.coach); if co.t() { co } else { obj! { exp: 3, prof: "equilibrado" } } }
fn ids(l: &[V]) -> V { V::arr(l.iter().map(|p| g!(p.id)).collect()) }
fn lider(p: &V) -> f64 { g!(p.ovr).n() + g!(p.age).n() * 0.5 }

/// Lo que el técnico sabe del partido: rival, localía (1 local, -1 visitante), partido decisivo, ventaja en la serie y cansancio de su plantel
#[derive(Default)]
pub struct Sit { pub riv: V, pub casa: f64, pub decide: bool, pub serie: f64, pub can: V }
impl Sit { fn can(&self, p: &V) -> f64 { if self.can.t() { self.can.get(p).no(0.0) } else { 0.0 } } }

struct J { v: V, ov: f64, pos: Option<Pos>, can: f64 }
/// Promedio de los mejores de cada línea y cuántos puestos quedan sin un jugador natural
fn calce(l: &[Vec<f64>; 3], n: &[usize; 3]) -> (f64, usize) { let (mut t, mut m, mut falta) = (0.0, 0.0, 0); for q in 0..3 { let k = n[q].min(l[q].len()); t += l[q][..k].iter().sum::<f64>(); m += k as f64; falta += n[q] - k; } (t / mx(1.0, m), falta) }
/// Lo que vale una formación para este plantel: el nivel de los titulares, las estrellas que deja afuera y el gusto del técnico
fn valora(l: &[Vec<f64>; 3], estrella: f64, fs: &[&str; 4], f: &(&str, [usize; 3], f64)) -> f64 { let (m, falta) = calce(l, &f.1); let fuera = (0..3).map(|q| l[q].iter().skip(f.1[q]).filter(|x| **x >= estrella).count()).sum::<usize>(); m - falta as f64 * 12.0 - fuera as f64 * 1.2 + fs.iter().position(|x| *x == f.0).map_or(0.0, |i| 1.6 - i as f64 * 0.25) }

/// El planteo del técnico. Primero descarta las formaciones para las que no tiene jugadores; después pesan sus jugadores, su perfil, el rival, las bajas, el cansancio, la localía y lo que se juega. Los de poca experiencia leen peor todo eso
pub fn plan(c: &V, sit: &Sit) -> V {
    let r = rnd(); let co = dt(c); let (fs, gustos) = perfil(&g!(co.prof)); let ep = k_err(&g!(co.exp)); let ojo = 1.0 - ep * 1.6; let ca = g!(c.captain);
    // quién llega mejor: el cansancio descuenta, y menos si el partido es decisivo
    let cuida = 0.13 * ojo * if sit.decide { 0.45 } else { 1.0 }; let pl: Vec<J> = g!(c.players).lista().into_iter().map(|p| { let can = sit.can(&g!(p.id)); J { ov: g!(p.ovr).n() - can * cuida, pos: Pos::de(&g!(p.pos)), can, v: p } }).collect();
    let lin = |x: &dyn Fn(&J) -> f64| { let mut l = [vec![], vec![], vec![]]; for j in &pl { if let Some(q @ (Def | Med | Del)) = j.pos { l[q as usize - 1].push(x(j)); } } for q in &mut l { ordena(q, |a, b| b - a); } l }; let todo = lin(&|j| g!((j.v).ovr).n()); let hoy = lin(&|j| j.ov);
    let mut z: Vec<f64> = todo.iter().flatten().copied().collect(); ordena(&mut z, |a, b| b - a); let estrella = mx(z.get(1).copied().unwrap_or(0.0), prom(&z[..z.len().min(11)]) + 4.0);
    // su formación base y la alternativa se eligen una vez por club y perfil, mirando el plantel completo y con algo de gusto propio
    let cl = format!("{}{}", g!(c.id), g!(co.prof)); if g!(co.fc) != cl.as_str() { let l = ordenada(&FORMAS.iter().map(|f| (f.0, valora(&todo, estrella, &fs, f) + r.norm() * 1.5)).collect::<Vec<_>>(), |a, b| b.1 - a.1); s!(co.fb = l[0].0); s!(co.fa = l[1].0); s!(co.fc = cl); } let (base, alt) = (g!(co.fb), g!(co.fa));
    // cuánto le conviene atacar: su nivel contra el del rival, la localía y la serie
    let nivel = |c: &V| { let mut l = medias(&g!(c.players)); ordena(&mut l, |a, b| b - a); prom(&l[..l.len().min(14)]) }; let dif = if sit.riv.t() { entre((nivel(c) - nivel(&sit.riv)) / 10.0, -1.0, 1.0) } else { 0.0 }; let serie = entre(-sit.serie * 0.4, -0.6, 0.9);
    let animo = ojo * (dif * 0.8 + sit.casa * 0.3 + serie) + match g!(co.prof) { x if x == "ofensivo" => 0.25, x if x == "defensivo" => -0.25, _ => 0.0 };
    let l: Vec<(usize, f64)> = FORMAS.iter().enumerate().map(|(i, f)| (i, valora(&hoy, estrella, &fs, f) + if base == f.0 { 2.6 } else if alt == f.0 { 1.4 } else { 0.0 } + f.2 * animo * 1.1 + r.norm() * (0.25 + ep * 4.0))).collect(); let form = FORMAS[ordenada(&l, |a, b| b.1 - a.1)[0].0].0;
    let xi = elige_con(&pl.iter().map(|j| (j.v.clone(), j.ov)).collect::<Vec<_>>(), &form.into(), &ca, Some((r, ep * 0.6))); let en: std::collections::HashSet<S> = xi.iter().map(|p| g!(p.id).s()).collect();
    // la actitud: lo que saben hacer sus jugadores, su perfil, lo que haría el rival, el momento y las piernas
    let ov = |f: &dyn Fn(&V) -> bool| prom(&xi.iter().filter(|p| f(p)).map(|p| g!(p.ovr).n()).collect::<Vec<_>>()); let ln = |q: &str| { ov(&|p: &V| g!(p.pos) == q) }; let all = ov(&|_| true); let age = prom(&xi.iter().map(|p| g!(p.age).n()).collect::<Vec<_>>()); let (d, m, f) = (ln("DEF") - all, ln("MED") - all, ln("DEL") - all); let can = prom(&xi.iter().map(|p| sit.can(&g!(p.id))).collect::<Vec<_>>());
    let gusto = |a: &str| match a { "presion" => (27.0 - age) * 0.6 + m * 0.5, "posesion" => m + 0.6, "superp" => d * 0.4 + f * 0.5 + 0.3, "directo" => f - m * 0.5 + 0.8, "contra" => f * 0.7 - m * 0.5 - 0.6, "zonal" => d * 0.7 + 0.4, "repliegue" => d * 0.5 - f * 0.4 + 0.8, "bajo" => d * 0.6 - f * 0.6 - 0.2, _ => d * 0.5 + (27.0 - age) * 0.2 + 0.8 };
    let riv: Vec<&str> = if !sit.riv.t() { vec![] } else if elige_solo(&sit.riv) { perfil(&g!((dt(&sit.riv)).prof)).1.to_vec() } else { let a = g!((sit.riv).attitude); if a.t() { vec![act_de(&a).id] } else { vec![] } };
    let l: Vec<(usize, f64, f64, f64)> = ACTS.iter().enumerate().map(|(i, a)| { let t = gusto(a.id); let cr = if riv.is_empty() { 0.0 } else { ojo * 3.0 * prom(&riv.iter().map(|x| cruce(a, act_de(&(*x).into()))).collect::<Vec<_>>()) }; let e = empuje(a.id) * animo * 1.2; let pi = -(a.fat - 1.0) * can * 0.12 * ojo; (i, entre(if t.is_nan() { 0.0 } else { t }, -4.0, 4.0) * 0.45 + if gustos.contains(&a.id) { 1.5 } else { 0.0 } + cr + e + pi + r.norm() * (0.3 + ep * 5.0), cr, e) }).collect();
    let el = ordenada(&l, |a, b| b.1 - a.1)[0]; let att = &ACTS[el.0]; let cap = xi.iter().find(|p| g!((p).id) == ca).cloned().or_else(|| ordenada(&xi, |a, b| lider(b) - lider(a)).first().cloned());
    // por qué: lo muestra la previa
    let fuera: Vec<&J> = pl.iter().filter(|j| !en.contains(&g!((j.v).id).s())).collect(); let rot: Vec<V> = fuera.iter().filter(|j| j.can >= 20.0 && xi.iter().any(|p| Pos::de(&g!(p.pos)) == j.pos && g!(p.ovr).n() < g!((j.v).ovr).n())).map(|j| g!((j.v).name)).collect();
    let por = obj! { f: if base == form { "base" } else if alt == form { "alt" } else { "otra" }, gana: if el.2 > 0.0 { riv.iter().find(|x| att.gana.contains(x)).copied() } else { None }, dif: dif, casa: sit.casa, serie: sit.serie, an: el.3, decide: sit.decide, rot: rot, baj: g!(c.baj).no(0.0) };
    let resto = ordenada(&fuera, |a, b| b.ov - a.ov); let gk = resto.iter().find(|j| j.pos == Some(Arq)); let mut banco: Vec<V> = resto.iter().take(9).map(|j| j.v.clone()).collect(); if let Some(gk) = gk { if !resto.iter().take(9).any(|j| j.pos == Some(Arq)) { banco[8] = gk.v.clone(); } }
    obj! { form: form, att: att.id, xi: ids(&xi), bench: ids(&banco), captain: cap.map(|p| g!(p.id)), co: co, por: por }
}
/// El técnico arma el equipo en cada partido (si no, juega con lo que dejó puesto el usuario)
fn elige_solo(c: &V) -> bool { if g!(c.once).t() { return false; } let propia = g!(c.autoForm); g!((aj()).autoForm) != false && if propia.hay() { propia != false } else { g!(c.autoSubs) != false } }
/// Planteo de un lado: el del técnico, o el que dejó puesto el usuario si maneja los cambios
pub fn planteo(c: &V, sit: &Sit) -> V {
    let cambios = g!(c.autoSubs) != false; let gala = g!(c.once); if gala.t() { return de_gala(c, &gala, cambios, sit); }
    if elige_solo(c) { return solo(c, sit, cambios); } completa_once(c);
    let st = g!(c.starters); let en: std::collections::HashSet<S> = st.ids().into_iter().collect(); let l = ordenada(&g!(c.players).lista().into_iter().filter(|p| !en.contains(&g!(p.id).s())).collect::<Vec<_>>(), |a, b| g!(b.ovr).n() - g!(a.ovr).n());
    obj! { clubId: g!(c.id), form: g!(c.formation), att: g!(c.attitude), xi: st.lista(), bench: ids(&l[..l.len().min(9)]), auto: cambios }
}
fn solo(c: &V, sit: &Sit, cambios: bool) -> V { let p = plan(c, sit); obj! { clubId: g!(c.id), form: g!(p.form), att: g!(p.att), xi: g!(p.xi), bench: g!(p.bench), por: g!(p.por), auto: cambios } }
/// Equipo de gala: el once fijado por el usuario. A los que no pueden jugar (lesionados, suspendidos o que ya no están: el plantel del partido viene sin ellos) los cubre el mejor disponible del puesto; faltan = quiénes son
fn de_gala(c: &V, ga: &V, auto: bool, sit: &Sit) -> V {
    let l: Vec<V> = ordenada(&g!(c.players).lista(), |a, b| g!(b.ovr).n() - g!(a.ovr).n()); let mut faltan: Vec<V> = vec![]; let form = g!(ga.form); let sl = puestos(&form); let quiere = g!(ga.xi).lista();
    let mut xi: Vec<Option<V>> = quiere.iter().map(|id| { let p = l.iter().find(|p| g!((p).id) == *id).cloned(); if p.is_none() { faltan.push(id.clone()); } p }).collect(); xi.resize(11, None);
    for i in 0..11 { if xi[i].is_some() { continue; } let en: Vec<V> = xi.iter().flatten().map(|p| g!(p.id)).collect(); let q: Vec<&V> = l.iter().filter(|p| !en.contains(&g!((p).id))).collect(); let ps = sl.get(i).copied(); let x = q.iter().find(|p| Pos::de(&g!((p).pos)) == ps).or(q.first()).map(|p| (*p).clone()); xi[i] = x; }
    let xi: Vec<V> = xi.into_iter().flatten().collect(); if xi.len() < 11 { let p = solo(c, sit, auto); s!(p.faltan = faltan); return p; }
    let en: Vec<V> = xi.iter().map(|p| g!(p.id)).collect(); let resto: Vec<V> = l.iter().filter(|p| !en.contains(&g!((p).id))).cloned().collect(); let mut banco: Vec<V> = resto.iter().take(9).cloned().collect(); if banco.len() == 9 && !banco.iter().any(|p| g!((p).pos) == "ARQ") { if let Some(gk) = resto.iter().find(|p| g!((p).pos) == "ARQ") { banco[8] = gk.clone(); } }
    if g!(ga.cap).t() { s!(c.captain = g!(ga.cap)); } obj! { clubId: g!(c.id), form: form, att: g!(ga.att), xi: en, bench: ids(&banco), auto: auto, gala: true, faltan: faltan }
}
