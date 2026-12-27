//! Datos comunes: la partida abierta, los clubes, los ajustes y las tablas del juego (formaciones, actitudes, árbitros, nombres).
use crate::valor::*;
use crate::azar::*;
use crate::{arr, g, k, obj, s};

static RAIZ: Unico<V> = Unico::new(U);
fn raiz_m() -> &'static mut V { RAIZ.get() }

/// Objeto con todo el juego: `db` es la partida y el resto son tablas fijas
pub fn raiz() -> &'static V { raiz_m() }
pub fn pone_raiz(v: V) { *raiz_m() = v; }
pub fn db() -> V { raiz().get(k!("db")) }
/// Ajustes de la partida
pub fn aj() -> V { g!((raiz()).db.set) }
pub fn torneos() -> V { g!((raiz()).db.tourns) }
/// Guarda la partida (lo hace la interfaz, agrupando los pedidos)
pub fn guarda() { pagina("save", &[]); }

/// Club por id; también los de temporadas importadas
pub fn club(id: &V) -> V { pagina("club", &[id.clone()]) }
pub fn club_s(id: S) -> V { club(&V::S(id)) }
/// Nombre del club (como lo muestra la interfaz)
pub fn nom(id: &V) -> S { let c = club(id); if c.t() { g!(c.name).s() } else { S::de("(club eliminado)") } }

pub fn medias(l: &V) -> Vec<f64> { l.columnas([(k!("ovr"), None)]).iter().map(|p| p[0].n()).collect() }
/// Media de un club por id (0 si ya no existe)
pub fn media_id(id: &V) -> f64 { let c = club(id); if c.t() { media(&c) } else { 0.0 } }
/// Los mismos clubes, de mayor a menor media
pub fn por_media(l: &[V]) -> Vec<V> { let m: Vec<(V, f64)> = l.iter().map(|x| (x.clone(), media_id(x))).collect(); ordenada(&m, |a, b| b.1 - a.1).into_iter().map(|x| x.0).collect() }
/// Categoría de un club (nada si el club ya no existe)
pub fn cat_de(id: &V) -> V { club(id).sub(k!("catId")) }
pub fn por_id(l: &V, id: &V) -> V { l.busca(k!("id"), id) }
/// Funciones de la interfaz que el motor necesita (avisos y monedas)
pub fn js(n: &str, a: &[V]) -> V { let mut l = vec![n.into()]; l.extend_from_slice(a); pagina("js", &l) }
/// Ejecuta un paso que no debe cortar al resto: si falla se anota y se sigue
pub fn intenta(n: &str, a: &[V]) -> V { let mut l = vec![n.into()]; l.extend_from_slice(a); pagina("intenta", &l) }
/// Media de un plantel
pub fn media(c: &V) -> f64 { let p = g!(c.players); if p.t() && p.len() > 0 { red(prom(&medias(&p))) } else { 0.0 } }
/// Grandeza de un club, de 1 a 10
pub fn grandeza(id: &V) -> f64 { let c = club(id); if c.t() { g!(c.big).no(4.0) } else { 4.0 } }
fn densidad(v: V) -> f64 { if v.nada() { 1.0 } else { mx(0.0, mn(3.0, v.no(0.0))) } }
pub fn k_tarjetas() -> f64 { densidad(g!((aj()).cardF)) }
pub fn k_lesiones() -> f64 { if g!((aj()).noInj).t() { 0.0 } else { densidad(g!((aj()).injF)) } }
/// Ajustes de 0 a 100 que valen 50 si no se tocaron: de 0 (nada) a 2 (el doble), con 1 en el medio
pub fn k_ajuste(v: V) -> f64 { let x = v.nd(50.0); if x.is_finite() { entre(x, 0.0, 100.0) / 50.0 } else { 1.0 } }
/// Un multiplicador con más o menos peso: con k = 0 no hace nada, con 1 queda igual y con 2 se aleja el doble del 1
pub fn pesa(x: f64, k: f64) -> f64 { if k == 1.0 { x } else { mx(0.0, 1.0 + (x - 1.0) * k) } }
pub fn h2h_clave(a: &V, b: &V) -> String { let (x, y) = (a.s(), b.s()); if u16_menor(x.txt(), y.txt()) { format!("{x}|{y}") } else { format!("{y}|{x}") } }
/// Orden de textos por unidades UTF-16, el de la interfaz
pub fn u16_menor(a: &str, b: &str) -> bool { if a.is_ascii() && b.is_ascii() { a < b } else { a.encode_utf16().lt(b.encode_utf16()) } }
pub fn h2h_get(a: &V, b: &V, tipo: &str) -> [f64; 3] { let e = g!((db()).h2h).get(&h2h_clave(a, b)); if !e.t() { return [0.0; 3]; } let v = e.get(tipo); if !v.t() { return [0.0; 3]; } let x = [v.get(0).n(), v.get(1).n(), v.get(2).n()]; if u16_menor(a.s().txt(), b.s().txt()) { x } else { [x[2], x[1], x[0]] } }
pub fn h2h_suma(a: &V, b: &V, tipo: &str, ga: f64, gb: f64, d: f64) {
    let mut v = h2h_get(a, b, tipo); let i = if ga > gb { 0 } else if ga == gb { 1 } else { 2 }; v[i] = mx(0.0, v[i] + d);
    let e = g!((db()).h2h).crea(&h2h_clave(a, b), || obj! { o: cero3(), f: cero3() }); if !u16_menor(a.s().txt(), b.s().txt()) { v.swap(0, 2); } e.set(tipo, V::arr(v.iter().map(|x| V::N(*x)).collect()));
}
fn cero3() -> V { V::arr(vec![V::N(0.0); 3]) }
/// Nivel de rivalidad entre dos clubes, de 0 a 5
pub fn rivalidad(a: &V, b: &V) -> f64 { let mut l = 0.0; for (x, y) in [(a, b), (b, a)] { let c = club(x); if c.nada() { continue; } let r = g!(c.rivals); if r.t() { for r in r.lista() { if g!(r.id) == *y { l = mx(l, g!(r.lv).n()); } } } } l }

/* ---------- Puestos y formaciones ---------- */
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Pos { Arq, Def, Med, Del }
use Pos::*;
impl Pos {
    pub fn de(v: &V) -> Option<Pos> { match v { V::S(s) => match s.txt() { "ARQ" => Some(Arq), "DEF" => Some(Def), "MED" => Some(Med), "DEL" => Some(Del), _ => None }, _ => None } }
    pub fn txt(self) -> &'static str { ["ARQ", "DEF", "MED", "DEL"][self as usize] }
}
/// Cuánto rinde un jugador fuera de su puesto
#[inline] pub fn k_puesto(pos: Option<Pos>, sl: Option<Pos>) -> f64 { let (Some(p), Some(s)) = (pos, sl) else { return 1.0 }; if p == s { return 1.0; } let d = (p as i32 - s as i32).unsigned_abs() as usize; if p == Arq || s == Arq { [1.0, 0.32, 0.25, 0.19][d] } else { [1.0, 0.82, 0.62, f64::NAN][d] } }
/// Líneas de una formación, del arco hacia adelante. Salen de su nombre: "4-2-3-1" son 4 defensores, 2 y 3 mediocampistas y 1 delantero
pub fn lineas(f: &str) -> Vec<(Pos, usize)> { let n: Vec<usize> = f.split('-').map(|x| x.parse().unwrap()).collect(); let u = n.len() - 1; std::iter::once((Arq, 1)).chain(n.into_iter().enumerate().map(|(i, n)| (if i == 0 { Def } else if i == u { Del } else { Med }, n))).collect() }
pub fn forma(form: &V) -> Option<&'static str> { crate::dt::FORMAS.iter().map(|f| f.0).find(|f| *form == *f) }
pub fn puestos(form: &V) -> Vec<Pos> { lineas(forma(form).expect("formación desconocida")).into_iter().flat_map(|(p, n)| std::iter::repeat_n(p, n)).collect() }
/// Lo que la interfaz muestra de las reglas: puestos, formaciones y actitudes. Los textos y los íconos los pone ella
pub fn reglas() -> V {
    let f = obj! {}; for x in crate::dt::FORMAS { f.set(x.0, lineas(x.0).into_iter().map(|(p, n)| arr![p.txt(), n]).collect::<Vec<V>>().into()); }
    obj! { pos: [Arq, Def, Med, Del].iter().map(|p| p.txt().into()).collect::<Vec<V>>(), formas: f, act: crate::partido::ACTS.iter().map(|a| obj! { id: a.id, n: a.n, gana: arr![a.gana[0], a.gana[1]] }).collect::<Vec<V>>() }
}

/// Elige el mejor 11 para una formación. `err`: azar y probabilidad de error del técnico
pub fn elige_xi(pl: &[V], form: &V, cap: &V, err: Option<(Azar, f64)>) -> Vec<V> { elige_con(&pl.iter().map(|p| (p.clone(), g!(p.ovr).n())).collect::<Vec<_>>(), form, cap, err) }
/// Lo lejos que está un jugador de un puesto: primero juegan los del puesto y después los de la línea más cercana
pub fn lejos(pos: Option<Pos>, sl: Pos) -> i32 { let Some(p) = pos else { return 9 }; if p == sl { 0 } else if p == Arq || sl == Arq { 5 } else { (p as i32 - sl as i32).abs() } }
/// Lo mismo, con lo que vale cada jugador para este partido
pub fn elige_con(pl: &[(V, f64)], form: &V, cap: &V, err: Option<(Azar, f64)>) -> Vec<V> {
    struct J { v: V, ov: f64, pos: Option<Pos>, us: bool, id: V }
    let mut l: Vec<J> = pl.iter().map(|(p, ov)| { let id = g!(p.id); J { ov: ov + if id == *cap { 3.0 } else { 0.0 }, pos: Pos::de(&g!(p.pos)), us: false, id, v: p.clone() } }).collect(); let mut xi = vec![];
    for sl in puestos(form) {
        let pool: Vec<usize> = ordenada(&(0..l.len()).filter(|i| !l[*i].us).collect::<Vec<_>>(), |a, b| { let (a, b) = (&l[*a], &l[*b]); let d = lejos(a.pos, sl) - lejos(b.pos, sl); if d != 0 { d as f64 } else { b.ov - a.ov } }); let mut e = pool.first().copied();
        if let Some((r, p)) = err { if p != 0.0 && pool.len() > 1 && r.si(p) { let alt: Vec<usize> = pool.iter().copied().filter(|i| l[*i].pos == Some(sl)).collect(); if alt.len() > 1 { let x = r.int(1.0, 2.0) as usize; e = Some(alt[x.min(alt.len() - 1)]); } } }
        if let Some(i) = e { let id = l[i].id.clone(); for j in l.iter_mut() { if j.id == id { j.us = true; } } xi.push(l[i].v.clone()); }
    }
    xi
}
/// Completa once titular y capitán si faltan
pub fn completa_once(c: &V) {
    let pl = g!(c.players); let ids: std::collections::HashSet<S> = pl.lista().iter().map(|p| g!(p.id).s()).collect(); let st = g!(c.starters);
    if !st.t() || st.len() != 11 || st.lista().iter().any(|i| !ids.contains(&i.s())) { let xi = elige_xi(&pl.lista(), &g!(c.formation), &g!(c.captain), None); s!(c.starters = xi.iter().map(|p| g!(p.id)).collect::<Vec<V>>()); }
    let cap = g!(c.captain); if !cap.t() || !ids.contains(&cap.s()) { let st = g!(c.starters); let n = st.len(); s!(c.captain = if n == 0 { Nul } else { st.get((n - 1).min(4)).o(Nul) }); }
}

/* ---------- Jugadores nuevos ---------- */
pub fn jugador(o: V) -> V { let p = obj! { id: uid(), name: "Jugador", age: 25, nat: "AR", pos: "MED", ovr: 50 }; p.asigna(&o); p }
/// Edad desde la que un jugador empieza a bajar
pub fn edad_vet(p: &V) -> f64 { let nat = g!(p.nat); if nat == "XX" { return 999.0; } if nat == "LCH" { return 40.0; } let o = g!(p.ovr).n(); let t = if o >= 90.0 { 35.0 } else if o >= 80.0 { 34.0 } else if o >= 70.0 { 33.0 } else if o >= 60.0 { 32.0 } else if o >= 45.0 { 31.0 } else { 30.0 }; if g!(p.pos) == "ARQ" { t + 2.0 } else { t } }

fn alien(r: Azar) -> String {
    let t = g!((raiz()).NOMB); if r.si(0.6) { return r.uno(&g!(t.ALIENS).lista()).txt(); } let syl = g!(t.SYL).ids();
    let w = || { let mut o = String::new(); let n = r.int(2.0, 3.0) as usize; for _ in 0..n { o += r.uno(&syl).txt(); } if r.si(0.3) { let k = r.int(1.0, o.len() as f64 - 1.0) as usize; let c = if r.si(0.5) { "'" } else { "-" }; o.insert_str(k, c); } let f = o[..1].to_uppercase(); f + &o[1..] };
    let a = w(); let b = w(); format!("{a} {b}")
}
fn otro(l: &V, x: S, r: Azar) -> Option<S> { let n = l.len(); for _ in 0..6 { let y = l.get(r.n(n)).s(); if y != x && !y.txt().contains(' ') { return Some(y); } } None }
/// Nombre completo al azar para una nacionalidad
pub fn nombre(nat: &V, r: Azar) -> V {
    if *nat == "XX" { return alien(r).into(); } let t = g!((raiz()).NOMB);
    let b = { let n = g!((raiz()).NAMES).get(nat); if n.t() { n } else { let a = g!(t.ALIAS).get(nat).o("AR,UY").s(); let l: Vec<&str> = a.txt().split(',').collect(); g!((raiz()).NAMES).get(*r.uno(&l)) } };
    let lang = g!(t.LANG).get(nat).o("xx").s(); let fm = { let f = g!(t.FORMAT).get(lang); if f.t() { f } else { g!(t.FORMAT.xx) } }; let w: Vec<f64> = fm.lista().iter().map(V::n).collect(); let kind = r.peso(&w).unwrap_or(0);
    let (bf, bl) = (g!(b.f), g!(b.l)); let f = bf.get(r.n(bf.len())).s(); let l = bl.get(r.n(bl.len())).s(); let fam = g!(t.FAM).tiene(nat);
    let dos = if (kind == 2 || kind == 3) && !f.txt().contains(' ') { otro(&bf, f, r) } else { None }; let ult = if (kind == 1 || kind == 3) && !l.txt().contains(' ') { otro(&bl, l, r) } else { None };
    let fnm = dos.map_or(f.txt().to_string(), |d| format!("{f} {d}")); let ln = ult.map_or(l.txt().to_string(), |u| format!("{l}{}{u}", if lang == "es" || lang == "pt" { ' ' } else { '-' }));
    let nick = if kind == 4 { let n = g!(t.NICKS).get(lang); let n = if n.t() { n } else { g!(t.NICKS.xx) }; format!(" “{}”", n.get(r.n(n.len()))) } else { String::new() };
    let out = if fam { format!("{ln}{nick} {fnm}") } else { format!("{fnm}{nick} {ln}") }; if out.encode_utf16().count() > 28 && nick.is_empty() { if fam { format!("{l} {f}") } else { format!("{f} {l}") }.into() } else { out.into() }
}
/// Nombre de una estética armada por el usuario: { f: [nombres], l: [apellidos], df: nombres dobles, dl: apellidos dobles }
fn propio(o: &V, r: Azar) -> V {
    let (bf, bl) = (g!(o.f), g!(o.l)); let uno = |b: &V, dos: bool| { let x = b.get(r.n(b.len())).s(); let y = if dos && b.len() > 1 && r.si(0.5) { (0..6).find_map(|_| { let y = b.get(r.n(b.len())).s(); if y != x { Some(y) } else { None } }) } else { None }; y.map_or(x.txt().to_string(), |y| format!("{x} {y}")) };
    let n = uno(&bf, g!(o.df).t()); format!("{n} {}", uno(&bl, g!(o.dl).t())).into()
}
fn nat_de(st: &V, r: Azar) -> V { let n = g!(st.nats); let l = if n.t() && n.len() > 0 { n } else { g!((raiz()).NAME_STYLES).get(&g!(st.id)).get(k!("nats")) }; l.get(r.n(l.len())) }
const PLANTEL: [Pos; 18] = [Arq, Def, Def, Def, Def, Med, Med, Med, Del, Del, Del, Arq, Def, Def, Med, Med, Del, Del];
/// Plantel nuevo: 11 titulares y 7 suplentes alrededor de una media
pub fn plantel(media: f64, estilos: &V, r: Azar) -> V {
    let mut us = std::collections::HashSet::new(); let es = estilos.lista(); let o = V::arr(vec![]);
    for (i, pos) in PLANTEL.iter().enumerate() {
        let st = r.uno(&es).clone(); let nat = nat_de(&st, r); let own = g!(st.own); let mut n; let mut t = 0; loop { n = if own.t() { propio(&own, r) } else { nombre(&nat, r) }; if us.contains(&n.s()) { t += 1; if t < 8 { continue; } } break; } us.insert(n.s()); let sup = i >= 11; let nat = { let x = g!(st.fija); if x.t() { x } else { nat } };
        let ovr = red(media + r.norm() * 5.0 - if sup { 4.0 } else { 0.0 } + if *pos == Arq { -1.0 } else { 0.0 }); let e = 26.0 + r.norm() * 4.5; let age = entre(red(e + if sup && r.si(0.5) { -3.0 } else { 0.0 }), 17.0, 39.0);
        o.push(jugador(obj! { name: n, age: age, nat: nat, pos: pos.txt(), ovr: entre(ovr, 1.0, 99.0) }));
    }
    o
}
pub fn tecnico(media: f64, estilos: &V, r: Azar) -> V {
    let st = r.uno(&estilos.lista()).clone(); let nat = nat_de(&st, r); let exp = entre(red(1.0 + (media - 55.0) / 9.0 + r.norm() * 0.9), 1.0, 5.0);
    let n = nombre(&nat, r); let age = r.int(36.0, 68.0); let prof = *r.uno(&["ofensivo", "equilibrado", "equilibrado", "defensivo"]); obj! { name: n, age: age, nat: nat, exp: exp, prof: prof }
}
/// Lleva un plantel a una media con un reparto natural, manteniendo el orden entre los jugadores
pub fn fuerza_media(c: &V, meta: f64) {
    let t = entre(red(meta), 1.0, 99.0); let pl = g!(c.players).lista(); let n = pl.len(); if n == 0 { return; } let r = rnd(); let st = g!(c.starters); let tit: Vec<bool> = pl.iter().map(|p| st.t() && st.tiene(&g!(p.id))).collect(); let raro = r.r() < 0.01;
    let sd = if t >= 85.0 { 3.0 } else if t >= 60.0 { 4.0 } else { 5.0 }; let span = mx(7.0, red(sd * 2.6)); let mut raw: Vec<f64> = tit.iter().map(|x| { let mut z = 0.0; for _ in 0..4 { z += r.r(); } (if *x { 2.2 } else { -3.2 }) + (z - 2.0) / 0.58 * sd * 0.8 }).collect();
    let mut ov: Vec<f64> = pl.iter().map(|p| g!(p.ovr).n()).collect();
    for q in [true, false] { let ii: Vec<usize> = (0..n).filter(|i| tit[*i] == q).collect(); let vs = ordenada(&ii.iter().map(|i| raw[*i]).collect::<Vec<_>>(), |a, b| b - a); for (k, i) in ordenada(&ii, |a, b| ov[*b] - ov[*a]).into_iter().enumerate() { raw[i] = vs[k]; } }
    for i in 0..n { ov[i] = entre(red(t + entre(raw[i], -span, span)), 1.0, 99.0); }
    let mejor = |ov: &[f64]| { let mut m = 0; for i in 1..n { if ov[i] > ov[m] { m = i; } } m };
    if raro && t >= 55.0 { let m = mejor(&ov); ov[m] = entre(mx(ov[m], red(t + 16.0 + r.r() * 8.0)), 1.0, 99.0); }
    for _ in 0..60 {
        let d = t - prom(&ov); if d.abs() < 0.4 { break; } let paso = if d > 0.0 { 1.0 } else { -1.0 }; let top = if raro { Some(mejor(&ov)) } else { None }; let pool: Vec<usize> = (0..n).filter(|i| Some(*i) != top && ov[*i] + paso >= 1.0 && ov[*i] + paso <= 99.0).collect();
        for _ in 0..mx(1.0, red(d.abs() * n as f64 / 2.0)) as usize { if let Some(i) = r.quiza(&pool) { ov[*i] = entre(ov[*i] + paso, 1.0, 99.0); } }
    }
    for (i, p) in pl.iter().enumerate() { s!(p.ovr = ov[i]); let pot = g!(p.pot); if pot.hay() && pot.n() < ov[i] { s!(p.pot = ov[i]); } }
}
