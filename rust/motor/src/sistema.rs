//! Campeonato libre: competiciones enlazadas, clasificados, ascensos, descensos, reducidos, promociones y cierre de temporada.
use crate::{avance::*, azar::*, base::*, calendario::cuantos_clubes, tablas::*, torneo::*, valor::*};
use crate::{arr, g, k, obj, s};
use std::collections::{HashMap, HashSet};

pub fn nuevo(nombre: &V) -> V { obj! { id: uid(), name: nombre.clone().o("Mi sistema"), comps: arr![], links: arr![], season: 1, cur: obj! {}, log: arr![], history: arr![], dynamic: true, archive: true, lv: 10 } }
/// Sistema al que pertenece un torneo
pub fn sistema_de(t: &V) -> V { if !t.t() { return Nul; } let i = g!(t.sys); if !i.t() { return Nul; } por_id(&g!((db()).systems), &i).o(Nul) }
/// Temporada en curso: el año si se definió, si no el número
pub fn anio(y: &V) -> V { let a = g!(y.year); if a.t() { a } else { g!(y.season) } }
pub fn temporada(y: &V) -> String { let a = g!(y.year); if a.t() { a.txt() } else { format!("T{}", g!(y.season)) } }
pub fn pone_anio(y: &V, a: &V) { s!(y.year = a); let c = g!(y.cur).vals(); let id = g!(y.id); for t in torneos().filtra(|t| g!(t.sys) == id && c.contains(&g!(t.id))) { let x = temporada(y); s!(t.cfg.season = &x); s!(t.season = x); } }
/// Publica una noticia del sistema
pub fn noticia(y: &V, txt: String, ic: &str, x: V) { js("news", &[y.clone(), txt.into(), ic.into(), x]); }
/// Plantel propio del sistema (copia del club la primera vez que se necesita)
pub fn plantel_de(y: &V, id: &V) -> V { y.crea(k!("sq"), || obj! {}).crea(id, || { let c = club(id); obj! { players: g!(c.players).copia(), starters: g!(c.starters).lista(), captain: g!(c.captain) } }) }
/// Torneo en juego de una competición
pub fn torneo_de(y: &V, cid: &V) -> V { let i = g!(y.cur).get(cid); if i.t() { por_id(&torneos(), &i) } else { U } }
pub fn comp(y: &V, cid: &V) -> V { por_id(&g!(y.comps), cid) }
/// Clubes de todas las competiciones, sin repetir
pub fn clubes(y: &V) -> Vec<V> { let mut v = HashSet::new(); let mut o = vec![]; for c in g!(y.comps).lista() { let t = torneo_de(y, &g!(c.id)); let l = if t.t() { g!(t.teams) } else { g!(c.teams) }; if l.t() { for id in l.lista() { if v.insert(id.s()) && club(&id).t() { o.push(id); } } } } o }
pub fn agrega_comp(y: &V, o: &V) -> V { let c = obj! { id: uid(), name: "Competición", cfg: obj! { format: "liga", double: true, koLegs: 1, finalLegs: 1, prelim: "random" }, teams: arr![], mode: "fixed" }; c.asigna(o); g!(y.comps).push(c.clone()); c }
fn es(l: &V, t: &str) -> bool { g!(l.type) == t }
fn vinculos(y: &V, t: &str) -> Vec<(usize, V)> { g!(y.links).lista().into_iter().enumerate().filter(|x| es(&x.1, t)).collect() }

/* ---------- Arranque de las competiciones ---------- */
/// ¿Hay que preguntar quiénes juegan la fase previa antes de crear esta copa?
fn pregunta_previa(c: &V, te: &[V]) -> bool { let f = g!(c.cfg); g!(f.format) == "copa" && g!(f.prelim) == "manual" && cuantos_previa(te.len()) > 0 && !sirve_previa(te, &g!(f.prePairs)) }
fn arma(y: &V, c: &V, te: &[V], extra: &V) -> V {
    let f = g!(c.cfg).clona(); let bc = g!(c.cfg.format); for (q, v) in [("name", g!(c.name)), ("teams", te.to_vec().into()), ("season", temporada(y).into()), ("format", bc), ("dynamic", g!(y.dynamic).t().into()), ("trophyImg", g!(c.trophyImg).o(Nul)), ("trophy", g!(c.trophy).o("🏆")), ("linkTrophy", (g!(c.palm) != false).into())] { f.set(q, v); } f.asigna(extra);
    for q in ["hl", "hl4", "hl3", "imp"] { let v = c.get(q); if v.t() { f.set(q, v); } } let n = te.len() as f64; let bf = g!(f.format); if bf == "copagrupos" || bf == "gruposliguilla" { s!(f.groups = mx(2.0, mn(g!(f.groups).no((n / 4.0).ceil()), (n / 2.0).floor()))); }
    let t = crea(&f); s!(t.sys = g!(y.id)); s!(t.comp = g!(c.id)); s!(t.snum = g!(y.season)); torneos().push(t.clone()); g!(y.cur).set(&g!(c.id), g!(t.id));
    let pa = g!(y.ptsAdj); if g!(y.eco).t() && pa.t() { let st = g!(t.stages[0]); let ty = g!(st.type); if ty == "league" || ty == "swiss" || ty == "groups" { let a = obj! {}; let mut hay = false; for id in te { let v = pa.get(id); if v.t() { a.set(id, v); hay = true; } } if hay { s!(st.adj = a); } } } t
}
fn espera(y: &V, c: &V, te: &[V], previa: bool) { let p = obj! { wait: true, cand: te.to_vec() }; if previa { s!(p.pre = true); } g!(y.pend).set(&g!(c.id), p); }
/// Jugadores que se agregaron desde el editor de clubes con la temporada empezada (y.late = { club: { jugador: temporada } }): al arrancar la siguiente entran al plantel del sistema
fn suma_tardios(y: &V) {
    let l = g!(y.late); if !l.t() { return; } for (id, js) in l.pares() { let q = g!(y.sq).sub(&V::S(id)); if !q.t() { continue; } let c = club_s(id); if !c.t() { continue; }
        for p in g!(c.players).lista() { let i = g!(p.id); if js.get(&i).t() && !por_id(&g!(q.players), &i).t() { g!(q.players).push(p.copia()); } } } y.borra("late");
}
pub fn arranca(y: &V) {
    suma_tardios(y);
    s!(y.pend = obj! {}); s!(y.promo = Nul); s!(y.promPick = Nul); if g!(y.eco).t() { crate::economia::siembra(y, true); } crate::cansancio::temporada_nueva(y); crate::disciplina::temporada_nueva(y); crate::carrera::medias_a_planteles(y);
    for c in g!(y.comps).lista() { if g!(c.mode) == "links" { continue; } let te = g!(c.teams).lista(); if te.len() < 2 { continue; } if pregunta_previa(&c, &te) { espera(y, &c, &te, true); } else { arma(y, &c, &te, &U); } } activa(y); guarda();
}
/// Competiciones que dependen de otras: arrancan cuando sus clasificados están definidos
fn clasificados_a(y: &V, c: &V) -> Option<Clasif> { let id = g!(c.id); let mut n = 0; for (_, l) in vinculos(y, "clas") { if g!(l.to) != id { continue; } n += 1; let t = torneo_de(y, &g!(l.from)); if !t.t() || !tabla_lista(&t, &g!(l.refU)) { return None; } } if n == 0 { None } else { Some(clasif(y, &id)) } }
pub fn activa(y: &V) -> bool {
    let pe = y.crea(k!("pend"), || obj! {}); let mut hubo = false;
    for c in g!(y.comps).lista() {
        let id = g!(c.id); if g!(c.mode) != "links" || g!(y.cur).get(&id).t() { continue; } let p = pe.get(&id); if p.t() && g!(p.wait).t() { continue; } let Some(q) = clasificados_a(y, &c) else { continue };
        let te: Vec<V> = (0..q.listas.iter().map(|x| x.len()).max().unwrap_or(0)).flat_map(|i| q.listas.iter().filter_map(move |l| l.get(i).cloned())).collect(); let mano = g!(c.manualQual).t(); if te.len() < 2 && !mano { continue; }
        for (out, id, de, pos) in &q.huecos { noticia(y, format!("{} ya estaba en {}: su segundo lugar es para {} ({pos}.º de {}).", nom(out), g!(c.name), nom(id), comp(y, de).sub(k!("name"))), "🎟️", U); }
        if mano { espera(y, &c, &te, false); } else if pregunta_previa(&c, &te) { espera(y, &c, &te, true); } else { arma(y, &c, &te, &obj! { xsrc: q.listas.iter().map(|l| V::from(l.clone())).collect::<Vec<V>>() }); hubo = true; }
    } hubo
}
pub fn confirma_clasif(y: &V, cid: &V, te: &V, pares: &V) -> V {
    let c = comp(y, cid); let l = te.lista(); if l.len() < 2 { return Nul; } if !pares.t() && pregunta_previa(&c, &l) { espera(y, &c, &l, true); return Nul; } g!(y.pend).borra(cid);
    let e = obj! { xsrc: arr![te] }; if pares.t() { s!(e.prePairs = pares); } arma(y, &c, &l, &e)
}
fn en_espera(y: &V, cid: &V) -> bool { g!(y.pend).sub(cid).sub(k!("wait")).t() }
pub fn empezo(y: &V) -> bool { !g!(y.cur).claves().is_empty() || { let p = g!(y.pend); p.t() && p.vals().iter().any(|x| x.sub(k!("wait")).t()) } }
/// ¿Ya terminaron todas las competiciones de la temporada?
pub fn terminado(y: &V) -> bool {
    let cur = g!(y.cur); if cur.claves().is_empty() { return false; } let cl: Vec<V> = vinculos(y, "clas").iter().map(|x| g!((x.1).to)).collect(); let mut n = 0;
    for c in g!(y.comps).lista() { let id = g!(c.id); if !(cur.get(&id).t() || en_espera(y, &id) || (g!(c.mode) == "links" && cl.contains(&id))) { continue; } n += 1; let t = torneo_de(y, &id); if !t.t() || !g!(t.done).t() { return false; } } n > 0
}

/* ---------- Puestos y tablas que miran los vínculos ---------- */
/// Puestos escritos a mano: "1-4, 7" → [1, 2, 3, 4, 7]. Nada = automático
pub fn lee_puestos(v: &V) -> Option<Vec<usize>> {
    if !v.t() { return None; } let c: Vec<char> = v.txt().chars().collect(); let mut t: Vec<char> = vec![]; let esp = |c: &char| c.is_whitespace() || *c == '\u{feff}'; let let_ = |c: Option<&char>| c.is_some_and(|c| c.is_ascii_alphanumeric() || *c == '_'); let mut i = 0;
    while i < c.len() { // todo separador (guiones, "a" o "al") pasa a ser un guion pegado
        let mut j = i; while j < c.len() && esp(&c[j]) { j += 1; } let n = match c.get(j) { Some('-' | '–' | '—') => 1, Some('a' | 'A') if !(j > 0 && let_(c.get(j - 1))) => if matches!(c.get(j + 1), Some('l' | 'L')) && !let_(c.get(j + 2)) { 2 } else if !let_(c.get(j + 1)) { 1 } else { 0 }, _ => 0 };
        if n > 0 { t.push('-'); i = j + n; while i < c.len() && esp(&c[i]) { i += 1; } } else { t.push(c[i]); i += 1; }
    }
    let mut out = std::collections::BTreeSet::new(); let num = |i: &mut usize| { let a = *i; while *i < t.len() && t[*i].is_ascii_digit() { *i += 1; } if a == *i { None } else { t[a..*i].iter().collect::<String>().parse::<f64>().ok() } }; let mut i = 0;
    while i < t.len() { let Some(a) = num(&mut i) else { i += 1; continue }; let mut b = 0.0; if t.get(i) == Some(&'-') { let mut j = i + 1; if let Some(x) = num(&mut j) { b = x; i = j; } } if b == 0.0 { b = a; } for p in a.min(b).max(1.0) as usize..=a.max(b).min(200.0) as usize { out.insert(p); } } if out.is_empty() { None } else { Some(out.into_iter().collect()) }
}
/// [1, 2, 3, 7] → [(1, 3), (7, 7)]
pub fn tramos(l: &[f64]) -> Vec<(f64, f64)> { let mut r: Vec<(f64, f64)> = vec![]; for p in l { match r.last_mut() { Some(z) if z.1 == p - 1.0 => z.1 = *p, _ => r.push((*p, *p)) } } r }
pub fn escribe_puestos(l: &[f64]) -> String { tramos(l).iter().map(|(a, b)| if a == b { num_txt(*a) } else { format!("{}-{}", num_txt(*a), num_txt(*b)) }).collect::<Vec<_>>().join(", ") }
fn txt_puestos(l: &[usize]) -> String { escribe_puestos(&l.iter().map(|x| *x as f64).collect::<Vec<_>>()) }
/// Puestos que clasifican por un vínculo
pub fn puestos_clasif(l: &V) -> Vec<usize> { lee_puestos(&g!(l.pos)).unwrap_or_else(|| (1..=g!(l.n).no(1.0) as usize).collect()) }
pub struct Clasif { pub links: Vec<V>, pub listas: Vec<Vec<V>>, pub huecos: Vec<(V, V, V, usize)> }
impl Clasif { pub fn v(self) -> V { obj! { links: self.links, lists: self.listas.into_iter().map(V::from).collect::<Vec<V>>(), fills: self.huecos.into_iter().map(|(o, i, f, p)| obj! { out: o, id: i, from: f, pos: p }).collect::<Vec<V>>() } } }
/// Clasificados a una competición. Si un club entra por dos vínculos, ocupa el lugar del torneo más importante y el otro se reasigna según l.fb:
/// 'top' (mejor no clasificado del torneo más importante), 'same' (el que sigue en ese mismo torneo), el id de un torneo, o 'none' (vacante)
pub fn clasif(y: &V, cid: &V) -> Clasif {
    let links: Vec<V> = vinculos(y, "clas").into_iter().map(|x| x.1).filter(|l| g!(l.to) == *cid).collect(); let imp: Vec<f64> = links.iter().map(|l| comp(y, &g!(l.from)).sub(k!("imp")).no(5.0)).collect(); let ord = ordenada(&(0..links.len()).collect::<Vec<_>>(), |a, b| imp[*b] - imp[*a]);
    let rk: Vec<Vec<V>> = links.iter().map(|l| orden_ref(&torneo_de(y, &g!(l.from)), &g!(l.refU), true)).collect(); let ps: Vec<Vec<usize>> = links.iter().map(puestos_clasif).collect(); let mut listas = vec![vec![]; links.len()]; let mut us: HashSet<S> = HashSet::new(); let mut faltan = vec![]; let mut huecos = vec![];
    for &i in &ord { for p in &ps[i] { if let Some(id) = rk[i].get(p - 1) { if us.insert(id.s()) { listas[i].push(id.clone()); } else { faltan.push((i, id.clone())); } } } }
    for (i, out) in faltan {
        let fb = g!((links[i]).fb).o("top"); if fb == "none" { continue; } let src: Vec<usize> = if fb == "top" { ord.clone() } else if fb == "same" { vec![i] } else { ord.iter().copied().filter(|x| g!((links[*x]).from) == fb).collect() };
        // se busca desde el primer puesto que clasifica: los de más arriba pueden estar en otra copa
        for x in src { if let Some(n) = (ps[x][0] - 1..rk[x].len()).find(|n| !us.contains(&rk[x][*n].s())) { let id = rk[x][n].clone(); us.insert(id.s()); listas[i].push(id.clone()); huecos.push((out, id, g!((links[x]).from), n + 1)); break; } }
    }
    Clasif { links, listas, huecos }
}
/// ¿Ya está definida la tabla que mira el vínculo? El Apertura y el Clausura se definen antes de que termine el torneo
fn tabla_lista(t: &V, r: &V) -> bool { let si = g!(t.si).n(); g!(t.done).t() || (g!(t.cfg.format) == "apcl" && ((*r == "ap" && si > 0.0) || ((*r == "cl" || *r == "an") && si > 1.0))) }
fn tabla_baja(cf: &V) -> V { if g!(cf.relBase) == "avg" { "av" } else { "an" }.into() }
fn ref_l(l: &V) -> V { g!(l.refL).o("an") }
/// Puestos que ocupa cada vínculo entre divisiones: (vínculo, puestos de la superior, puestos de la inferior).
/// Los que no se escribieron a mano son los últimos de arriba o los primeros de abajo que no usa otro vínculo. Si no se sabe cuántos clubes hay, los de arriba quedan vacíos
pub fn mapa_puestos(y: &V) -> Vec<(V, Vec<usize>, Vec<usize>)> {
    let mut us: HashMap<String, HashSet<usize>> = HashMap::new(); let mut out = vec![];
    let mut lado = |l: &V, abajo: bool, auto: usize| -> Vec<usize> {
        let c = comp(y, &if abajo { g!(l.to) } else { g!(l.from) }); if !c.t() { return vec![]; } let f = g!(c.cfg); let r = if g!(f.format) != "apcl" { "".into() } else if abajo { ref_l(l) } else { g!(l.refU).o(tabla_baja(&f)) }; let u = us.entry(format!("{}{r}", g!(c.id))).or_default(); let n = cuantos_clubes(y, &c);
        let p = lee_puestos(&if abajo { g!(l.posL) } else { g!(l.posU) }).unwrap_or_else(|| if abajo { (1..=if n > 0 { n } else { 200 }).filter(|i| !u.contains(i)).take(auto).collect() } else { let mut p: Vec<usize> = (1..=n).rev().filter(|i| !u.contains(i)).take(auto).collect(); p.reverse(); p }); u.extend(&p); p };
    for (_, l) in vinculos(y, "desc") { let p = lado(&l, false, g!(l.n).i()); out.push((l, p, vec![])); } for (_, l) in vinculos(y, "asc") { let p = lado(&l, true, g!(l.n).i()); out.push((l, vec![], p)); }
    for (_, l) in vinculos(y, "redu") { let b = lado(&l, true, 4); let a = if g!(l.dest) == "prom" { lado(&l, false, 1) } else { vec![] }; out.push((l, a, b)); }
    for (_, l) in vinculos(y, "prom") { let n = cuantos_prom(&l); let a = lado(&l, false, n); let b = lado(&l, true, n); out.push((l, a, b)); } out
}
fn cuantos_prom(l: &V) -> usize { let n = lee_puestos(&g!(l.posU)).or_else(|| lee_puestos(&g!(l.posL))).map_or(0, |x| x.len()); if n > 0 { n } else { g!(l.n).i() } }
/// Hasta la 0.9.8 un vínculo movía a los que subían y a los que bajaban a la vez, y cada reducido sumaba un descenso. Ahora cada cosa es un vínculo aparte.
/// Los descensos se agregan al final para no correr los índices que guardan las promociones en juego
pub fn arregla_vinculos(y: &V) -> V {
    if g!(y.lv).n() >= 10.0 { return y.clone(); } let mut add: Vec<V> = vec![]; let vac = |v: V| v.o("");
    let mut baja = |l: &V, n: f64, pu: String| { let r = vac(g!(l.refU)); if pu.is_empty() { if let Some(d) = add.iter().find(|x| g!(x.from) == g!(l.from) && g!(x.to) == g!(l.to) && !g!(x.posU).t() && g!(x.refU) == r) { s!(d.n = g!(d.n).n() + n); return; } } add.push(obj! { type: "desc", from: g!(l.from), to: g!(l.to), n: n, posU: pu, refU: r }); }; let links = g!(y.links);
    for (_, l) in vinculos(y, "asc") { let (u, d) = (lee_puestos(&g!(l.posU)), lee_puestos(&g!(l.posL))); let n = u.iter().chain(&d).map(|x| x.len()).min().map_or_else(|| g!(l.n).no(1.0) as usize, |n| n.min(99)); baja(&l, n as f64, u.map_or(String::new(), |u| txt_puestos(&u[u.len() - n..]))); s!(l.n = n); s!(l.posL = d.map_or(String::new(), |d| txt_puestos(&d[..n]))); l.borra("posU"); l.borra("refU"); }
    for (i, l) in links.lista().into_iter().enumerate() {
        if es(&l, "redu") { let (a, b) = (g!(l.x).no(1.0), g!(l.y).no(4.0)); s!(l.posL = txt_puestos(&(a.min(b) as usize..=a.max(b) as usize).collect::<Vec<_>>())); s!(l.dest = "asc"); s!(l.fmt = "copa"); baja(&l, 1.0, String::new()); l.borra("x"); l.borra("y"); }
        else if es(&l, "prom") && g!(l.pool).n() > 1.0 { // el “reducido previo” de la promoción es un reducido que lleva a la promoción
            let up: HashSet<usize> = vinculos(y, "asc").iter().map(|x| &x.1).filter(|a| g!(a.from) == g!(l.from) && g!(a.to) == g!(l.to)).flat_map(|a| lee_puestos(&g!(a.posL)).unwrap_or_else(|| (1..=g!(a.n).i()).collect())).collect(); let p: Vec<usize> = (1..=200).filter(|p| !up.contains(p)).take(g!(l.pool).i()).collect(); let u = lee_puestos(&g!(l.posU));
            l.asigna(&obj! { type: "redu", dest: "prom", fmt: "copa", legs: 2, n: 1, posL: txt_puestos(&p), posU: u.map_or(String::new(), |u| u[u.len() - 1].to_string()) }); l.borra("man"); let pp = g!(y.promPick); if pp.t() { pp.borra(i); }
        }
        if !es(&l, "clas") { l.borra("pool"); }
    }
    for d in add { links.push(d); } y.borra("poolW"); s!(y.lv = 10); y.clone()
}
/// Clubes de un torneo ordenados por la tabla de referencia. Sin referencia, un Apertura / Clausura usa la tabla que define sus descensos;
/// `final_` = la clasificación final, con el campeón primero. Si el torneo sigue en juego, es el orden de este momento
pub fn orden_ref(t: &V, r: &V, final_: bool) -> Vec<V> {
    if !t.t() { return vec![]; } let c = g!(t.cfg); let ap = g!(c.format) == "apcl"; let q = r.clone().o(tabla_baja(&c));
    let l: Vec<V> = if !ap || (final_ && !r.t()) { let k = g!(t.rank); if k.t() { k.lista() } else { clasificacion(t) } } else if q == "an" { ids(&anual(t)) } else if q == "av" { promedios(t).into_iter().map(|x| x.id).collect() } else { let st = g!(t.stages).busca(k!("tag"), &q); if st.t() { ids(&tabla(&st, None)) } else { g!(t.teams).lista() } };
    let ad = g!(t.adm); if ad.cant() == 0 { return l; } let ad = ad.lista(); let (a, b): (Vec<V>, Vec<V>) = l.into_iter().partition(|x| !ad.contains(x)); [a, b].concat() // el descenso administrativo manda al último puesto
}
/// Clasificación completa de un torneo
pub fn clasificacion(t: &V) -> Vec<V> {
    let mut v: HashSet<S> = HashSet::new(); let mut out: Vec<V> = vec![]; let mut mas = |l: Vec<V>| for x in l { if v.insert(x.s()) { out.push(x); } }; let es = g!(t.stages);
    // Apertura / Clausura: primero los finalistas (si hubo final) y el resto según la tabla que define los descensos, no según el Clausura
    if g!(t.cfg.format) == "apcl" { let f = es.busca(k!("type"), &"ko".into()); if f.t() { mas(orden_fase(&f)); } else if g!(t.finalAwarded).t() { mas(vec![g!(t.finalAwarded)]); } mas(orden_ref(t, &U, false)); } else { for st in es.lista().iter().rev() { mas(orden_fase(st)); } } mas(g!(t.teams).lista()); out
}

/* ---------- Ascensos y descensos ---------- */
/// Reparte los puestos vínculo por vínculo: cada uno mira su tabla de referencia (refU: división superior, refL: inferior) y, si se escribieron, los puestos exactos (posU, posL).
/// El club que ya tiene destino no vuelve a contar en el siguiente
pub struct Reparto { y: V, usados: HashSet<S> }
impl Reparto {
    pub fn de(y: &V, usados: &V) -> Reparto { Reparto { y: y.clone(), usados: usados.ids().into_iter().collect() } }
    pub fn usados_v(&self) -> V { self.usados.iter().map(|x| V::S(*x)).collect::<Vec<V>>().into() }
    fn libre(&self, l: Vec<V>) -> Vec<V> { l.into_iter().filter(|x| !self.usados.contains(&x.s())).collect() }
    fn toma(&mut self, l: &[V]) { self.usados.extend(l.iter().map(|x| x.s())); }
    fn tabla(&self, l: &V, abajo: bool) -> Vec<V> { let (c, r) = if abajo { (g!(l.to), ref_l(l)) } else { (g!(l.from), g!(l.refU)) }; orden_ref(&torneo_de(&self.y, &c), &r, false) }
    pub fn arriba(&self, l: &V) -> Vec<V> { self.libre(self.tabla(l, false)) }
    pub fn abajo(&self, l: &V) -> Vec<V> { self.libre(self.tabla(l, true)) }
    fn escritos(&self, l: &V, abajo: bool) -> Option<Vec<V>> { lee_puestos(&if abajo { g!(l.posL) } else { g!(l.posU) }).map(|p| { let r = self.tabla(l, abajo); self.libre(p.iter().filter_map(|i| r.get(i - 1).cloned()).collect()) }) }
    /// Candidatos de cada lado: los puestos elegidos o, si no, los n últimos de arriba y los n primeros de abajo
    fn u(&self, l: &V, n: usize) -> Vec<V> { self.escritos(l, false).unwrap_or_else(|| { let mut a = self.arriba(l); a.split_off(a.len().saturating_sub(n)) }) }
    fn l(&self, l: &V, n: usize) -> Vec<V> { self.escritos(l, true).unwrap_or_else(|| { let mut a = self.abajo(l); a.truncate(n); a }) }
    /// Clubes del reducido y el de la división superior que espera al ganador si lleva a una promoción
    fn reducido(&mut self, l: &V) -> Option<(Vec<V>, V)> { let te = self.l(l, 4); let pr = g!(l.dest) == "prom"; let rv = if pr { self.u(l, 1).pop().unwrap_or(Nul) } else { Nul }; if te.is_empty() || (pr && !rv.t()) { return None; } self.toma(&te); if rv.t() { self.toma(std::slice::from_ref(&rv)); } Some((te, rv)) }
    /// Cruces [superior, inferior]: los que eligió el usuario o, si no, los que salen de las tablas
    pub fn promocion(&mut self, l: &V, li: usize, log: Option<&V>) -> Vec<Cruce> {
        let el = g!((self.y).promPick).sub(li); let p: Vec<Cruce> = if el.t() { let (a, b) = (self.arriba(l), self.abajo(l)); cruces(&el).into_iter().filter(|(x, z)| { let ok = a.contains(x) && b.contains(z); if let (false, Some(g)) = (ok, log) { g.push(format!("🔀 La promoción {} vs {} no se juega: uno de los dos ya tiene su lugar definido", nom(x), nom(z))); } ok }).collect() }
            else { let n = cuantos_prom(l); let mut a = self.u(l, n); a.reverse(); a.into_iter().zip(self.l(l, n)).collect() }; for (a, b) in &p { self.toma(&[a.clone(), b.clone()]); } p
    }
}
pub enum Destino { Baja(Vec<V>), Sube(Vec<V>), Redu(Option<(Vec<V>, V)>) }
/// Descensos, ascensos y reducidos según las tablas de este momento. El reparto queda listo para calcular las promociones
pub fn directos(y: &V) -> (Reparto, Vec<(V, usize, Destino)>) {
    let mut z = Reparto { y: y.clone(), usados: HashSet::new() }; let mut d = vec![]; for (i, l) in vinculos(y, "desc") { let r = z.u(&l, g!(l.n).i()); z.toma(&r); d.push((l, i, Destino::Baja(r))); } for (i, l) in vinculos(y, "asc") { let r = z.l(&l, g!(l.n).i()); z.toma(&r); d.push((l, i, Destino::Sube(r))); } for (i, l) in vinculos(y, "redu") { let r = z.reducido(&l); d.push((l, i, Destino::Redu(r))); } (z, d)
}
pub fn directos_v(y: &V) -> V { let (z, d) = directos(y); obj! { gone: z.usados_v(), D: d.into_iter().map(|(l, i, r)| obj! { l: l, li: i, r: match r { Destino::Baja(x) | Destino::Sube(x) => x.into(), Destino::Redu(None) => Nul, Destino::Redu(Some((t, v))) => obj! { teams: t, rv: v } } }).collect::<Vec<V>>() } }
/// Entre qué puestos puede terminar cada club, o nada si el formato no deja saberlo antes del final.
/// Es una cota segura (compara puntos posibles de a dos clubes): puede tardar en confirmar a alguien, pero nunca se equivoca
fn puestos_posibles(t: &V, r: &V) -> Option<HashMap<S, (usize, usize)>> {
    type R = Vec<(S, usize, usize)>; let c = g!(t.cfg); let f = g!(c.format).s(); let es = g!(t.stages); let s0 = es.get(0); let apcl = f == "apcl"; let r = if apcl { r.clone().o(tabla_baja(&c)) } else { r.clone() };
    if tabla_lista(t, &r) { return Some(orden_ref(t, &r, false).iter().enumerate().map(|(i, x)| (x.s(), (i + 1, i + 1))).collect()); }
    let mut falta: HashMap<S, f64> = HashMap::new(); let mut cuenta = |st: &V, todos: bool| for [h, a, w] in g!(st.M).columnas([(k!("h"), None), (k!("a"), None), (k!("r"), Some(k!("hg")))]) { if todos || w.nada() { *falta.entry(h.s()).or_default() += 1.0; *falta.entry(a.s()).or_default() += 1.0; } };
    fn cotas(l: Vec<(V, f64, f64)>, falta: &HashMap<S, f64>, avg: bool) -> R { let r: Vec<(S, bool, f64, f64)> = l.iter().map(|(id, pts, pj)| { let q = falta.get(&id.s()).copied().unwrap_or(0.0); let d = if avg { mx(1.0, pj + q) } else { 1.0 }; (id.s(), q > 0.0, pts / d, (pts + 3.0 * q) / d) }).collect(); r.iter().enumerate().map(|(i, x)| (x.0, 1 + r.iter().enumerate().filter(|(j, y)| y.2 > x.3 || (*j < i && !y.1 && !x.1)).count(), r.len() - r.iter().enumerate().filter(|(j, y)| y.3 < x.2 || (*j > i && !y.1 && !x.1)).count())).collect() }
    let fl = |l: Vec<Fila>| l.into_iter().map(|r| (r.id, r.pts, r.pj)).collect::<Vec<_>>(); let si = g!(t.si).n(); let mapa = |r: R| r.into_iter().map(|x| (x.0, (x.1, x.2))).collect::<HashMap<_, _>>();
    match f.txt() {
        "liga" => { cuenta(&s0, false); Some(mapa(cotas(fl(tabla(&s0, None)), &falta, false))) }
        "apcl" => {
            let (a, b) = (es.busca(k!("tag"), &"ap".into()), es.busca(k!("tag"), &"cl".into())); if r == "ap" || r == "cl" { let st = if r == "ap" { a } else { b }; if !st.t() { return None; } cuenta(&st, false); return Some(mapa(cotas(fl(tabla(&st, None)), &falta, false))); }
            cuenta(&a, false); if b.t() { cuenta(&b, false); } else { cuenta(&a, true); } let av = r == "av"; Some(mapa(cotas(if av { promedios(t).into_iter().map(|x| (x.id, x.pts, x.pj)).collect() } else { fl(anual(t)) }, &falta, av)))
        }
        _ if (f == "playoff" && !(g!(c.zones).n() > 1.0)) || f == "champions" => { // los que no entran al mata-mata conservan su puesto de la tabla
            let q = g!(c.qual).i(); let tb = tabla(&s0, None); if si > 0.0 { return Some(tb.iter().enumerate().map(|(i, r)| (r.id.s(), if i < q { (1, q) } else { (i + 1, i + 1) })).collect()); } cuenta(&s0, false); Some(cotas(fl(tb), &falta, false).into_iter().map(|(id, a, b)| (id, if a > q { (a, b) } else { (1, b.max(q)) })).collect())
        }
        "dividida" => {
            let n = g!(t.teams).len(); let h = n.div_ceil(2); if si == 0.0 { cuenta(&s0, false); return Some(cotas(fl(tabla(&s0, None)), &falta, false).into_iter().map(|(id, a, b)| (id, if a > h { (h + 1, n) } else if b <= h { (1, h) } else { (1, n) })).collect()); }
            let st = es.get(1); cuenta(&st, false); Some((0..g!(st.groups).len()).flat_map(|i| cotas(fl(tabla(&st, Some(i))), &falta, false).into_iter().map(move |(id, a, b)| (id, (a + i * h, b + i * h)))).collect())
        }
        _ => None,
    }
}
pub struct Suerte { l: V, abajo: bool, total: f64, ids: Vec<V> }
/// Ascensos y descensos directos con los clubes ya confirmados. `abajo` = vínculo de ascenso (mira la división inferior)
pub fn definidos(y: &V) -> Vec<Suerte> {
    let mp = mapa_puestos(y); directos(y).1.into_iter().filter_map(|(l, _, r)| {
        let (abajo, r) = match r { Destino::Baja(r) => (false, r), Destino::Sube(r) => (true, r), _ => return None }; let t = torneo_de(y, &if abajo { g!(l.to) } else { g!(l.from) }); let rf = if abajo { ref_l(&l) } else { g!(l.refU) }; let m = mp.iter().find(|x| x.0 == l).unwrap(); let p: HashSet<usize> = if abajo { &m.2 } else { &m.1 }.iter().copied().collect(); let mut v = vec![];
        if t.t() && tabla_lista(&t, &rf) { v = r; } else if t.t() && !p.is_empty() { if let Some(q) = puestos_posibles(&t, &rf) { let mut x: Vec<(V, f64)> = g!(t.teams).lista().into_iter().filter_map(|id| q.get(&id.s()).filter(|z| (z.0..=z.1).all(|i| p.contains(&i))).map(|z| (id, z.0 as f64))).collect(); ordena(&mut x, |a, b| a.1 - b.1); v = x.into_iter().map(|x| x.0).collect(); } }
        Some(Suerte { total: if p.is_empty() { g!(l.n).n() } else { p.len() as f64 }, l, abajo, ids: v })
    }).collect()
}
impl Suerte { pub fn v(self) -> V { obj! { l: self.l, low: self.abajo, total: self.total, ids: self.ids } } }
fn mov(id: V, sube: bool, l: &V) -> V { let (a, b) = if sube { (g!(l.to), g!(l.from)) } else { (g!(l.from), g!(l.to)) }; obj! { id: id, t: if sube { "up" } else { "down" }, from: a, to: b } }
fn promos(y: &V) -> Vec<V> { let p = g!(y.promo); if p.t() { p.lista() } else { vec![] } }
fn torneo_promo(x: &V) -> V { por_id(&torneos(), &g!(x.tid)) }
/// Torneo ya terminado de una promoción o reducido
fn jugado(x: &V) -> Option<V> { let t = torneo_promo(x); if t.t() && g!(t.done).t() { Some(t) } else { None } }
/// Promociones y reducidos que faltan jugar
pub fn pendientes(y: &V) -> Vec<V> { promos(y).iter().map(torneo_promo).filter(|t| t.t() && !g!(t.done).t()).collect() }
/// Movimientos ya definidos de la temporada en curso, con la misma forma que los del historial
pub fn movimientos(y: &V) -> Vec<V> {
    let mut out: Vec<V> = definidos(y).into_iter().flat_map(|f| { let (l, a) = (f.l, f.abajo); f.ids.into_iter().map(move |id| mov(id, a, &l)) }).collect(); let ps = promos(y); let ls = g!(y.links);
    for (i, l) in vinculos(y, "redu") { if g!(l.dest) != "prom" { if let Some(t) = ps.iter().find(|x| g!(x.li) == i as f64).and_then(jugado) { out.push(mov(g!(t.champion), true, &l)); } } }
    for p in &ps { let i = g!(p.pl); let l = if i.hay() { ls.get(&i) } else { U }; if !l.t() { continue; } if let Some(t) = jugado(p) { if g!(t.champion) == g!(p.lo) { out.push(mov(g!(p.lo), true, &l)); out.push(mov(g!(p.up), false, &l)); } } } out
}
fn marca_promo(y: &V, t: &V) { s!(t.sys = g!(y.id)); s!(t.promoTie = true); s!(t.snum = g!(y.season)); torneos().push(t.clone()); }
/// Torneo de un reducido. Copa: mejor contra peor posicionado y, si no son 4, 8 o 16, los mejores esperan en la ronda siguiente. Liguilla: todos contra todos
fn arma_reducido(y: &V, l: &V, te: Vec<V>) -> V {
    let dos = g!(l.legs) == 2.0; let c = obj! { name: format!("Reducido por {} a {}", if g!(l.dest) == "prom" { "la promoción" } else { "el ascenso" }, comp(y, &g!(l.from)).sub(k!("name"))), teams: te, season: temporada(y), linkTrophy: false }; let n = if dos { 2 } else { 1 };
    if g!(l.fmt) == "liga" { s!(c.format = "liga"); s!(c.double = dos); } else { c.asigna(&obj! { format: "copa", koLegs: n, finalLegs: n, seeded: "order", prelim: "worst" }); } let t = crea(&c); marca_promo(y, &t); t
}
/// Cruce de promoción a ida y vuelta. li = índice de su vínculo
fn arma_promocion(y: &V, up: &V, lo: &V, li: &V) -> V { let t = crea(&obj! { format: "copa", name: format!("Promoción {} vs {}", nom(up), nom(lo)), teams: arr![up, lo], season: temporada(y), koLegs: 2, finalLegs: 2, seeded: false, prelim: "random" }); marca_promo(y, &t); obj! { up: up, lo: lo, tid: g!(t.id), pl: li } }
/// Crea los torneos que definen el resto de los ascensos: reducidos y promociones
pub fn arma_promos(y: &V) -> V {
    let (mut z, d) = directos(y); let out = arr![]; for (l, li, r) in d { let Destino::Redu(Some((te, rv))) = r else { continue }; if te.len() > 1 { let t = arma_reducido(y, &l, te); out.push(obj! { li: li, tid: g!(t.id), rv: rv }); } else if rv.t() { out.push(arma_promocion(y, &rv, &te[0], &li.into())); } }
    for (i, l) in vinculos(y, "prom") { for (a, b) in z.promocion(&l, i, None) { out.push(arma_promocion(y, &a, &b, &i.into())); } } out
}
/// Cuando termina un reducido que lleva a una promoción, arma el cruce de su ganador
pub fn promo_siguiente(y: &V) { let l = promos(y); for x in &l { if !g!(x.rv).t() || l.iter().any(|z| g!(z.pl) == g!(x.li)) { continue; } if let Some(t) = jugado(x) { g!(y.promo).push(arma_promocion(y, &g!(x.rv), &g!(t.champion), &g!(x.li))); } } }
/// Cruce rápido a doble partido (promociones)
fn cruce_rapido(y: &V, a: &V, b: &V) -> (V, String) {
    let t = obj! { sys: g!(y.id), promoTie: true, played: 1, cfg: obj! {} }; let (h, w) = (club(a), club(b)); let pica = crate::historia::rivalidad_en(y, a, b); let j = |x: &V, z: &V, c: V| { s!(c.classic = pica); let (x, z) = (crate::disciplina::disponibles(&t, x), crate::disciplina::disponibles(&t, z)); let q = crate::partido::prepara(&x, &z, &obj! { ctx: c }); s!(q.h.club = x); s!(q.a.club = z); s!(q.h.useClub = true); s!(q.a.useClub = true); let r = crate::partido::al_toque(&q); crate::disciplina::registra(&t, &r); r }; let r1 = j(&w, &h, obj! { needWinner: false }); let r2 = j(&h, &w, obj! { needWinner: true, agg: obj! { h: g!(r1.ag), a: g!(r1.hg) } }); let p = g!(r2.pens);
    (if g!(r2.w) == "h" { a.clone() } else { b.clone() }, format!("{}-{} / {}-{}{}", g!(r1.hg), g!(r1.ag), g!(r2.hg), g!(r2.ag), if p.t() { format!(" pen. {}-{}", p.get(0), p.get(1)) } else { String::new() }))
}
/// Aplica los resultados de la temporada: ascensos, descensos y clasificados, y deja el sistema listo para la siguiente
fn cierra_tablas(y: &V) -> V {
    let cs = g!(y.comps).lista(); let res = obj! {}; let log = arr![]; let mut sig: HashMap<S, Vec<V>> = HashMap::new(); let mut movs: Vec<V> = vec![]; let nombres = |l: &[V]| l.iter().map(|x| nom(x).txt()).collect::<Vec<_>>().join(", "); let nc = |id: V| comp(y, &id).sub(k!("name")).txt();
    for c in &cs { let t = torneo_de(y, &g!(c.id)); if t.t() { let w = g!(t.champion); res.set(&g!(c.id), obj! { champ: nom(&w), tid: g!(t.id), cid: w }); } sig.insert(g!(c.id).s(), g!(c.teams).lista()); }
    let mut mueve = |id: &V, sube: bool, l: &V| { let m = mov(id.clone(), sube, l); let (a, b) = (g!(m.from).s(), g!(m.to).s()); movs.push(m); for q in [a, b] { sig.entry(q).or_default().retain(|x| x != id); } sig.get_mut(&b).unwrap().push(id.clone()); }; let ps = promos(y); let li_de = |x: &V, i: usize, q: S| x.get(q) == i as f64;
    // promoción: si ya se jugó vale ese resultado
    let duelo = |a: &V, b: &V, t: Option<V>, l: &V, mueve: &mut dyn FnMut(&V, bool, &V)| { let (w, x) = t.map_or_else(|| cruce_rapido(y, a, b), |t| (g!(t.champion), g!(t.name).txt())); log.push(format!("🔀 Promoción: {} vs {} → pasa {} ({x})", nom(a), nom(b), nom(&w))); if w == *b { mueve(a, false, l); mueve(b, true, l); } };
    let (mut z, d) = directos(y);
    for (l, li, r) in d { match r {
        Destino::Baja(r) => { if !r.is_empty() { log.push(format!("⬇️ Descienden a {}: {}", nc(g!(l.to)), nombres(&r))); } for id in &r { mueve(id, false, &l); } }
        Destino::Sube(r) => { if !r.is_empty() { log.push(format!("⬆️ Ascienden a {}: {}", nc(g!(l.from)), nombres(&r))); } for id in &r { mueve(id, true, &l); } }
        Destino::Redu(None) => {}
        Destino::Redu(Some((te, rv))) => {
            let pm = ps.iter().find(|x| li_de(x, li, k!("li"))); let tie = || promos(y).into_iter().find(|x| li_de(x, li, k!("pl"))); let pr = g!(l.dest) == "prom"; let mut w = te[0].clone();
            if te.len() > 1 && (pm.is_some() || tie().is_none()) { let mut t = pm.map_or(U, torneo_promo); if !t.t() { t = arma_reducido(y, &l, te); } w = g!((juega_todo(&t)).champion); log.push(format!("🎯 Reducido: {} gana {}", nom(&w), if pr { "el lugar en la promoción".into() } else { format!("el ascenso a {}", nc(g!(l.from))) })); }
            if !pr { mueve(&w, true, &l); continue; } match tie() { Some(t) => duelo(&g!(t.up), &g!(t.lo), jugado(&t), &l, &mut mueve), None => { let r = pm.map_or(U, |x| g!(x.rv)).o(rv); duelo(&r, &w, None, &l, &mut mueve); } }
        }
    } }
    // si las promociones ya se jugaron valen esos cruces: no se vuelven a calcular con las tablas
    for (i, l) in vinculos(y, "prom") {
        let p: Vec<Cruce> = promos(y).iter().filter(|x| li_de(x, i, k!("pl"))).map(|x| (g!(x.up), g!(x.lo))).collect(); let c = if p.is_empty() { z.promocion(&l, i, Some(&log)) } else { let ok: Vec<Cruce> = p.into_iter().filter(|(a, b)| z.libre(vec![a.clone(), b.clone()]).len() == 2).collect(); for (a, b) in &ok { z.toma(&[a.clone(), b.clone()]); } ok };
        for (a, b) in c { let t = promos(y).iter().find(|x| g!(x.up) == a && g!(x.lo) == b).and_then(jugado); duelo(&a, &b, t, &l, &mut mueve); }
    }
    let q: Vec<Option<Vec<V>>> = cs.iter().map(|c| { let x = clasif(y, &g!(c.id)); if x.links.is_empty() { return None; } let t = x.listas.concat(); log.push(format!("🎟️ Clasifican a {}: {}", g!(c.name), nombres(&t))); Some(t) }).collect();
    for (c, q) in cs.iter().zip(q) { let mut l = sig.remove(&g!(c.id).s()).unwrap(); if g!(c.mode) == "links" { l.clear(); } else if let Some(q) = q { l.extend(q); let mut v = HashSet::new(); l.retain(|x| v.insert(x.s())); } s!(c.teams = l); }
    g!(y.history).push(obj! { season: g!(y.season), year: g!(y.year).o(Nul), res: res, log: &log, moves: movs }); if g!(y.promo).cant() > 0 { s!((g!(y.history).ult()).defs = g!(y.promo)); } s!(y.calI = 0); s!(y.calMode = false); s!(y.log = &log); y.mas(k!("season"), 1.0); if g!(y.year).t() { y.mas(k!("year"), 1.0); } s!(y.cur = obj! {}); s!(y.pend = obj! {}); s!(y.promo = Nul); s!(y.promPick = Nul); log
}
/// Anota en cada club los ascensos y descensos de la temporada que se cierra: exactamente los que produjeron los vínculos
fn anota_movimientos(y: &V, se: &V) {
    let n = |id: &V| g!((comp(y, id)).name); for m in g!((g!(y.history).ult()).moves).lista() { let c = club(&g!(m.id)); if !c.t() { continue; } let baja = g!(m.t) == "down"; let sup = if baja { g!(m.from) } else { g!(m.to) }; c.crea(k!("moves"), || arr![]).push(obj! { season: se, t: g!(m.t), k: format!("{}|{sup}", g!(y.id)), kn: format!("{} · {}", g!(y.name), n(&sup)), from: n(&g!(m.from)), to: n(&g!(m.to)) }); }
}
/// Cierre de temporada: gestión automática → técnicos → economía → ascensos → registro de movimientos → carrera de los jugadores → vínculo con el editor → contratos
pub fn cierra(y: &V) -> V {
    let paso = |n: &str| intenta(n, &[y.clone()]); let eco = g!(y.eco).t(); if eco && (g!(y.autoSpon).t() || g!(y.autoNow) == g!(y.season)) { paso("autoSponsors"); }
    paso("gala"); paso("noteOvr"); let datos = paso("careerData"); paso("closeStaff"); if eco { paso("ecoPre"); } paso("newsSeason"); let lab = anio(y); let log = cierra_tablas(y); anota_movimientos(y, &lab); for l in log.lista() { noticia(y, l.txt(), "🔁", obj! { ss: &lab, w: "Cierre" }); }
    if datos.t() && (eco || g!(y.dynamic).t()) { intenta("careers", &[y.clone(), datos]); } y.borra("power"); if g!(y.archive).t() { paso("archive"); }
    if g!(y.sync).t() { sincroniza_etiquetas(y); copia_afuera(y); }
    if eco { paso("ecoPost"); } paso("infra"); paso("historia"); guarda(); log
}
/// Pone a cada club la categoría y las etiquetas de su competición. Un club solo cambia de categoría entre las que usa el sistema: el que viene de otra
/// (un invitado, o el original de un club duplicado) se queda en la suya, con sus etiquetas. En las copas mandan las etiquetas de su liga
fn sincroniza_etiquetas(y: &V) {
    let cats = g!((db()).cats); let vin = |c: &V| -> Vec<V> { let mas = g!(c.tagMore); let mut l = vec![g!(c.tagLink)]; if mas.t() { l.extend(mas.lista()); } l.retain(|l| l.t() && g!(l.catId).t() && por_id(&cats, &g!(l.catId)).t()); l };
    let igual = |a: &V, b: &V| g!(a.name).txt().trim().to_lowercase() == g!(b.name).txt().trim().to_lowercase(); let lista = |v: V| if v.t() { v.lista() } else { vec![] };
    let mut cs: Vec<(V, Vec<V>)> = g!(y.comps).lista().into_iter().map(|c| { let l = vin(&c); (c, l) }).filter(|x| !x.1.is_empty()).collect(); cs.sort_by_key(|x| crate::economia::es_copa(&x.0)); let usa: Vec<V> = cs.iter().flat_map(|x| x.1.iter().map(|l| g!(l.catId))).collect(); let mut en_liga: HashSet<S> = HashSet::new();
    for (c, ls) in &cs {
        let copa = crate::economia::es_copa(c);
        for id in g!(c.teams).lista() {
            let x = club(&id); if !x.t() { continue; } if copa { if en_liga.contains(&id.s()) { continue; } } else { en_liga.insert(id.s()); }
            let de = por_id(&cats, &g!(x.catId)); if de.t() && !usa.contains(&g!(x.catId)) { continue; }
            // entre los vínculos de su categoría: primero el de su división y, si hay varios, el de su etiqueta secundaria
            let punto = |l: &V, k: S| { let v = l.get(k); if !v.t() { 1 } else if v == x.get(k) { 2 } else { 0 } }; let mut lk: Option<(i32, &V)> = None; for l in ls { if g!(l.catId) != g!(x.catId) { continue; } let n = punto(l, k!("tagId")) * 3 + punto(l, k!("tagId2")); if lk.map_or(true, |q| n > q.0) { lk = Some((n, l)); } }
            let l = lk.map_or(&ls[0], |q| q.1); let a = por_id(&cats, &g!(l.catId));
            if lk.is_none() { for (k, q) in [(k!("tagId"), k!("tags")), (k!("tagId2"), k!("tags2"))] { let o = if de.t() { por_id(&lista(de.get(q)).into(), &x.get(k)) } else { U }; let n = if o.t() { lista(a.get(q)).into_iter().find(|t| igual(t, &o)) } else { None }; x.set(k, n.map_or(Nul, |t| g!(t.id))); } s!(x.catId = g!(l.catId)); }
            for (k, q) in [(k!("tagId"), k!("tags")), (k!("tagId2"), k!("tags2"))] { let v = l.get(k); if v.t() && lista(a.get(q)).iter().any(|t| g!(t.id) == v) { x.set(k, v); } }
        }
    }
}
/// Copia los planteles del sistema a “Clubes y categorías”
pub fn copia_afuera(y: &V) { let sq = g!(y.sq); if !sq.t() { return; } for (id, q) in sq.pares() { let c = club_s(id); if !c.t() || !q.t() { continue; } s!(c.players = g!(q.players).copia()); s!(c.starters = g!(q.starters).lista()); s!(c.captain = g!(q.captain)); } }
/// Los partidos de hace más de 3 temporadas guardan solo el resultado: así un sistema de décadas sigue liviano. Tablas, goleadores e historiales no se tocan
pub fn archiva(y: &V) {
    let mut de: HashMap<S, f64> = HashMap::new(); for h in g!(y.history).lista() { for r in g!(h.res).vals() { de.insert(g!(r.tid).s(), g!(h.season).n()); } } let (id, tope) = (g!(y.id), g!(y.season).n() - 4.0);
    for t in torneos().filtra(|t| g!(t.sys) == id && !g!(t.arc).t() && g!(t.done).t()) { let n = g!(t.snum).no(de.get(&g!(t.id).s()).copied().unwrap_or(0.0)); if n == 0.0 || n > tope { continue; } for st in g!(t.stages).lista() { for m in g!(st.M).vals() { let r = g!(m.r); if !r.t() { continue; } let x = obj! { hg: g!(r.hg), ag: g!(r.ag), w: g!(r.w), z: 1 }; if g!(r.pens).t() { s!(x.pens = g!(r.pens)); } if g!(r.et).t() { s!(x.et = g!(r.et)); } s!(m.r = x); } } s!(t.arc = 1); }
}
