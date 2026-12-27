//! Un mundo con historia: clásicos vivos, asamblea de reglas, ídolos que vuelven al club y la época dorada.
//!
//! Lo que se activa por campeonato no hace nada, ni usa el azar, mientras está apagado.
//! y.vivos clásicos vivos · y.pica `{ "club|club": intensidad de 0 a 5 }`, solo los que se movieron de la rivalidad del editor · y.picaH `[{ s, y, a, b, de, al, m }]` cada cambio de nivel, el más nuevo primero
//! y.asam asamblea · y.asamC cada cuántas temporadas (3) · y.pide la propuesta sin votar `{ s, cid, k, de, a, t }` · y.asamH `[{ …la propuesta, y, ok }]`
//! y.epoca `[{ c, s, p: [[jugador, nombre]], nom, log, f }]`: la camada única de cada club. Sin `nom` es un secreto: la interfaz no la muestra
//! ídolo: ret año del retiro, rs temporada del retiro, cargo `{ k: dt | pres | oj, s }`
use crate::{azar::*, base::*, economia::*, sistema::*, valor::*};
use crate::{arr, g, k, obj, s};
use std::collections::HashSet;

/* ---------- Clásicos vivos ---------- */
fn vivos(y: &V) -> bool { y.t() && g!(y.vivos).t() }
fn pica(y: &V, a: &V, b: &V) -> f64 { let v = g!(y.pica).sub(&V::from(h2h_clave(a, b))); if v.hay() { v.n() } else { rivalidad(a, b) } }
/// Rivalidad de dos clubes en un campeonato, de 0 a 5: la del editor o, con clásicos vivos, la que se fue armando
pub fn rivalidad_en(y: &V, a: &V, b: &V) -> f64 { if vivos(y) { red(pica(y, a, b)) } else { rivalidad(a, b) } }
/// Desde este nivel es un clásico
const CLASICO: f64 = 3.0;
fn mueve(y: &V, a: &V, b: &V, d: f64, por: &str) {
    let k: V = h2h_clave(a, b).into(); let v = pica(y, a, b); let n = red(entre(v + d, 0.0, 5.0) * 100.0) / 100.0; if n == v { return; }
    let p = y.crea(k!("pica"), || obj! {}); if n == 0.0 && rivalidad(a, b) == 0.0 { p.borra(&k); } else { p.set(&k, n.into()); }
    let (de, al) = (red(v), red(n)); if de == al { return; } let h = y.crea(k!("picaH"), || arr![]); let ya = h.halla(|x| g!(x.al) == CLASICO && ((g!(x.a) == *a && g!(x.b) == *b) || (g!(x.a) == *b && g!(x.b) == *a))).t();
    h.ante(obj! { s: g!(y.season), y: anio(y), a: a, b: b, de: de, al: al, m: por }); if h.len() > 300 { h.corta(300, usize::MAX); }
    let (na, nb) = (nom(a), nom(b)); let tx = if de < CLASICO && al >= CLASICO && rivalidad(a, b) < CLASICO && !ya { format!("Nace un clásico: {na} contra {nb}. {por}.") } else if al > de && al >= 4.0 { format!("Sube la pica entre {na} y {nb}. {por}.") } else if al < de && de >= CLASICO { format!("Se enfría el clásico entre {na} y {nb}. {por}.") } else { return };
    noticia(y, tx, "🔥", U);
}
/// Lo que deja un partido: las finales y las goleadas suben la intensidad
pub fn clasico_partido(y: &V, t: &V, m: &V) {
    if !vivos(y) { return; } let (h, a, r) = (g!(m.h), g!(m.a), g!(m.r)); let d = (g!(r.hg).n() - g!(r.ag).n()).abs(); let tn = g!(t.name); let fin = g!(m.ko).t() && g!(m.dist) == 0.0 && g!(m.leg) != 1.0;
    if fin { mueve(y, &h, &a, 0.9, &if g!(t.promoTie).t() { "Se jugaron la categoría".into() } else { format!("Definieron {tn} en una final") }); } if d >= 4.0 { mueve(y, &h, &a, 0.4, &format!("Quedó una goleada {}-{} en {tn}", g!(r.hg), g!(r.ag))); }
}
/// Un pase polémico: entre rivales, o el de una figura
pub fn clasico_pase(y: &V, de: &V, a: &V, p: &V, nivel: f64) {
    if !vivos(y) { return; } let fig = g!(p.ovr).n() >= nivel + 4.0; let riv = pica(y, de, a) >= 2.0; if !fig && !riv { return; }
    mueve(y, de, a, if fig && riv { 0.9 } else { 0.5 }, &format!("{} pasó de {} a {}", g!(p.name), nom(de), nom(a)));
}
/// Al cerrar la temporada: los descensos suben la intensidad y el tiempo la baja
fn clasicos_cierre(y: &V) {
    if !vivos(y) { return; } let h = g!(y.history).ult(); let te = g!(h.season); let baja: Vec<V> = g!(h.moves).lista().into_iter().filter(|m| g!(m.t) == "down").collect(); let baj: HashSet<S> = baja.iter().map(|m| g!(m.id).s()).collect();
    for m in &baja {
        let t = por_id(&torneos(), &g!(h.res).sub(&g!(m.from)).sub(k!("tid"))); if !t.t() { continue; } let id = g!(m.id); let rk = clasificacion(&t); let salvo = rk.iter().rev().find(|x| !baj.contains(&x.s())).cloned();
        for x in &rk { if *x == id || baj.contains(&x.s()) { continue; } let riv = pica(y, &id, x) >= 2.0; if riv || salvo.as_ref() == Some(x) { let por = if riv { format!("{} festejó el descenso de {}", nom(x), nom(&id)) } else { format!("{} se salvó y {} descendió", nom(x), nom(&id)) }; mueve(y, &id, x, 0.6, &por); } }
    }
    let id = g!(y.id); let mut jug: HashSet<S> = HashSet::new(); for t in torneos().filtra(|t| g!(t.sys) == id && g!(t.snum) == te) { let l = g!(t.hlog); if l.t() { for x in l.lista() { jug.insert(V::from(h2h_clave(&x.get(0), &x.get(1))).s()); } } }
    let ids = clubes(y); let mut pares: Vec<(V, V)> = vec![]; let mut ya: HashSet<S> = HashSet::new(); let mut suma = |a: V, b: V| if ya.insert(V::from(h2h_clave(&a, &b)).s()) { pares.push((a, b)); };
    for a in &ids { let r = club(a).sub(k!("rivals")); if r.t() { for x in r.lista() { let b = g!(x.id); if ids.contains(&b) { suma(a.clone(), b); } } } } let p = g!(y.pica); if p.t() { for q in p.claves() { if let Some((a, b)) = q.txt().split_once('|') { suma(a.into(), b.into()); } } }
    for (a, b) in pares { let v = pica(y, &a, &b); let base = rivalidad(&a, &b); let piso = if base > 0.0 { mx(1.0, base - 2.0) } else { 0.0 }; let j = jug.contains(&V::from(h2h_clave(&a, &b)).s()); let d = mn(if j { 0.15 } else { 0.3 }, mx(0.0, v - piso)); if d > 0.0 { mueve(y, &a, &b, -d, if j { "Hace rato que no pasa nada entre los dos" } else { "Hace rato que no se cruzan" }); } }
}

/* ---------- Asamblea de reglas ---------- */
const PERFILES: [(&str, &str); 3] = [("", "un reglamento equilibrado, con unos 2,5 goles por partido"), ("ofensiva", "premiar el juego de ataque, con unos 3 goles por partido"), ("cerrada", "permitir más roce y marca, con unos 2 goles por partido")];
fn fechas(n: f64) -> String { format!("{n} fecha{}", if n == 1.0 { "" } else { "s" }) }
/// Cambios que puede proponer la liga con el reglamento de hoy
fn posibles(y: &V) -> Vec<V> {
    let r = rnd(); let mut o = vec![]; let links = g!(y.links).lista();
    for c in g!(y.comps).lista() {
        let (id, f, n) = (g!(c.id), g!(c.cfg), g!(c.name)); let mut mas = |k: &str, de: V, a: V, t: String| o.push(obj! { cid: &id, c: &n, k: k, de: de, a: a, t: format!("{n}: {t}") }); let otro = |v: f64, lo: f64, hi: f64| if v <= lo { lo.max(v + 1.0) } else if v >= hi { hi.min(v - 1.0) } else if r.si(0.5) { v + 1.0 } else { v - 1.0 };
        let am = g!(f.susAm).nd(5.0); let x = otro(am, 3.0, 8.0); mas("susAm", am.into(), x.into(), if am == 0.0 { format!("una fecha de suspensión cada {x} amarillas; hoy no hay") } else { format!("una fecha de suspensión cada {x} amarillas en vez de cada {am}") });
        let yy = g!(f.susYY).nd(1.0); let x = otro(yy, 1.0, 3.0); mas("susYY", yy.into(), x.into(), format!("{} por doble amarilla en vez de {yy}", fechas(x)));
        let r2 = g!(f.susR2).nd(3.0); let x = otro(r2, 2.0, 8.0); mas("susR2", r2.into(), x.into(), format!("hasta {} por roja directa en vez de {r2}", fechas(x)));
        let p = g!(f.perfil).o("").txt(); let l: Vec<&(&str, &str)> = PERFILES.iter().filter(|x| x.0 != p).collect(); let q = r.uno(&l); mas("perfil", p.as_str().into(), q.0.into(), q.1.into());
        if es_copa(&c) { if g!(f.format) == "copa" { let l = g!(f.koLegs).no(1.0); mas("koLegs", l.into(), (3.0 - l).into(), if l == 1.0 { "cruces a ida y vuelta en vez de a partido único" } else { "cruces a partido único en vez de a ida y vuelta" }.into()); } continue; }
        let n = g!(c.teams).len(); if g!(f.format) == "liga" { let d = g!(f.double).t(); if d || n <= 24 { mas("double", d.into(), (!d).into(), if d { "todos contra todos a una sola rueda en vez de ida y vuelta" } else { "todos contra todos a ida y vuelta en vez de una sola rueda" }.into()); } }
        // cupos: solo entre dos divisiones unidas por un ascenso y un descenso directos, sin puestos elegidos a mano
        let ab: Vec<&V> = links.iter().filter(|l| g!(l.from) == id && g!(l.type) != "clas").collect(); let to = ab.first().map_or(U, |l| g!(l.to)); let de = |t: &str| ab.iter().find(|l| g!(l.type) == t); let (Some(d), Some(u)) = (de("desc"), de("asc")) else { continue }; let v = g!(d.n).no(1.0);
        if ab.len() != 2 || ab.iter().any(|l| g!(l.to) != to || g!(l.n).no(1.0) != v || g!(l.posU).t()) || (g!(u.posL).t() && g!(u.posL).txt() != tope_puestos(v)) { continue; } let m = mn(n as f64, comp(y, &to).sub(k!("teams")).cant() as f64); let hi = (m / 4.0).floor(); if hi < 1.0 { continue; } let x = otro(v, 1.0, hi); if x == v || x > hi || x < 1.0 { continue; }
        mas("cupo", v.into(), x.into(), format!("{x} ascenso{} y {x} descenso{} por temporada en vez de {v}", if x == 1.0 { "" } else { "s" }, if x == 1.0 { "" } else { "s" }));
    } o
}
fn tope_puestos(n: f64) -> String { if n == 1.0 { "1".into() } else { format!("1-{n}") } }
fn propone(y: &V) {
    if !g!(y.asam).t() || g!(y.pide).t() || (g!(y.season).n() - 1.0) % g!(y.asamC).no(3.0) != 0.0 { return; }
    let u = { let h = g!(y.asamH); if h.t() { h.get(0) } else { U } }; let l: Vec<V> = posibles(y).into_iter().filter(|x| !u.t() || g!(x.k) != g!(u.k) || g!(x.cid) != g!(u.cid)).collect(); let Some(p) = rnd().quiza(&l) else { return }; s!(p.s = g!(y.season)); s!(y.pide = p); noticia(y, format!("La asamblea de {} propone un cambio de reglamento. {}.", g!(y.name), g!(p.t)), "📜", U);
}
/// Vota la propuesta. Si se aprueba, vale desde la temporada que está por empezar
pub fn vota(y: &V, si: bool) -> V {
    let p = g!(y.pide); y.borra("pide"); let c = if p.t() { comp(y, &g!(p.cid)) } else { U }; if !c.t() { return Nul; } let (q, a) = (g!(p.k), g!(p.a));
    if si { if q == "cupo" { for l in g!(y.links).lista() { if g!(l.from) == g!(p.cid) && (g!(l.type) == "desc" || g!(l.type) == "asc") { s!(l.n = &a); if g!(l.posL).t() { s!(l.posL = tope_puestos(a.n())); } } } } else { g!(c.cfg).set(&q, a); if q == "koLegs" { s!(c.cfg.finalLegs = g!(p.a)); } } }
    s!(p.y = anio(y)); s!(p.ok = si); y.crea(k!("asamH"), || arr![]).ante(&p); noticia(y, format!("La asamblea de {} {} el cambio de reglamento. {}.", g!(y.name), if si { "aprobó" } else { "rechazó" }, g!(p.t)), "📜", U); guarda(); p
}

/* ---------- Herencia de los ídolos ---------- */
/// Un jugador deja el fútbol: si es ídolo de algún club, queda anotado
pub fn se_retira(y: &V, p: &V) { let i = g!(p.id); for c in clubes(y) { let l = club(&c).sub(k!("idols")); if l.t() { let x = l.halla(|x| g!(x.pid) == i); if x.t() { s!(x.ret = anio(y)); s!(x.rs = g!(y.season)); s!(x.age = g!(p.age)); s!(x.ovr = mx(g!(x.ovr).n(), g!(p.ovr).n())); } } } }
const CARGOS: [(&str, &str); 3] = [("dt", "director técnico"), ("pres", "presidente"), ("oj", "ojeador")];
/// Dónde está el técnico que dirige: con técnicos automáticos, en el campeonato; si no, en el club
fn dt_de(y: &V, c: &V) -> V { let q = if y.t() { g!(y.coaches).sub(&g!(c.id)) } else { U }; if q.t() { q } else { g!(c.coach) } }
/// Cargo que ocupa hoy un ídolo en su club, o nada
pub fn cargo(y: &V, c: &V, x: &V) -> V {
    let i = g!(x.id); if g!((dt_de(y, c)).idolo) == i { return "dt".into(); } if c.sub(k!("eco")).sub(k!("pres")).sub(k!("idolo")) == i { return "pres".into(); } let l = c.sub(k!("acad")).sub(k!("scouts")); if l.t() && l.halla(|o| g!(o.idolo) == i).t() { return "oj".into(); } Nul
}
/// Un ídolo retirado vuelve al club con un cargo. Su nivel depende de lo que fue como jugador, pero nadie nace sabiendo
pub fn vuelve(y: &V, c: &V, x: &V, q: &str) -> bool {
    let Some((_, cg)) = CARGOS.iter().find(|z| z.0 == q) else { return false }; if cargo(y, c, x).t() { return false; } let r = rnd(); let (i, n) = (g!(x.id), g!(x.name)); let nv = g!(x.ovr).no(75.0); let te = if y.t() { g!(y.season).n() } else { 0.0 }; let edad = entre(g!(x.age).no(38.0) + if g!(x.rs).t() { mx(0.0, te - g!(x.rs).n()) } else { 0.0 }, 36.0, 76.0); let ne = entre(red(2.6 + (nv - 72.0) / 11.0 + r.norm() * 0.8), 1.0, 5.0);
    let nat = g!(x.nat).o("AR"); let sale = match q {
        "dt" => { let v = dt_de(y, c); let o = obj! { name: &n, age: edad, nat: nat, exp: ne, prof: match g!(x.pos).s().txt() { "DEL" => "ofensivo", "MED" => "equilibrado", _ => *r.uno(&["defensivo", "equilibrado"]) }, idolo: i }; let id = g!(c.id); if y.t() && (g!(y.coachAuto).t() || g!(y.coaches).sub(&id).t()) { y.crea(k!("coaches"), || obj! {}).set(&id, o); } else { s!(c.coach = o); } v.sub(k!("name")) }
        "pres" => { let e = cuentas(c); let v = g!(e.pres.name); s!(e.pres = obj! { name: &n, age: edad, years: 0, how: "Ídolo del club: ganó las elecciones con el voto de la tribuna", q: mx(2.0, ne), idolo: i }); v }
        _ => { let l = cantera(c).crea(k!("scouts"), || arr![]); let mut v = U; if l.len() >= 3 { let z = l.lista(); let w = (0..z.len()).min_by(|a, b| g!((z[*a]).lv).n().total_cmp(&g!((z[*b]).lv).n())).unwrap(); v = g!((l.saca(w)).name); } l.push(obj! { name: &n, lv: ne, idolo: i }); v }
    };
    s!(x.cargo = obj! { k: q, s: if y.t() { anio(y) } else { Nul } }); if y.t() { noticia(y, format!("{n}, ídolo de {}, vuelve al club como {cg}.{}", g!(c.name), if sale.t() { format!(" Reemplaza a {sale}.") } else { String::new() }), "⭐", obj! { p: x, cid: g!(c.id) }); } guarda(); true
}
/// Cada temporada, algún ídolo retirado puede volver solo: de técnico si los DT cambian solos, de presidente u ojeador si hay economía
fn herencia(y: &V) {
    let (dt, eco) = (g!(y.coachAuto).t(), g!(y.eco).t()); if !dt && !eco { return; } let r = rnd(); let te = g!(y.season).n();
    for id in clubes(y) {
        let c = club(&id); let l = g!(c.idols); if l.cant() == 0 { continue; } let l = l.filtra(|x| g!(x.ret).t() && te > g!(x.rs).n() + 1.0 && !g!(x.cargo).t()); if l.is_empty() || !r.si(0.2) { continue; } let ocupa = |q: &str| { let i = g!(c.idols).lista(); i.iter().any(|x| cargo(y, &c, x) == q) };
        let op: Vec<(&str, f64)> = [("dt", 5.0, dt), ("oj", 3.0, eco), ("pres", 2.0, eco)].into_iter().filter(|q| q.2 && !ocupa(q.0)).map(|q| (q.0, q.1)).collect(); if let Some(q) = r.de(&op) { let x = r.uno(&l).clone(); vuelve(y, &c, &x, q); }
    }
}

/* ---------- La época dorada ---------- */
const RUMORES: [&str; 6] = ["un representante canceló un viaje para quedarse a ver un entrenamiento. No quiso decir de quién", "vieron tres domingos seguidos a un ojeador rival en la cancha auxiliar. Nadie explicó por qué", "cuando se pregunta por los más chicos, cambian de tema. Algunos lo leen como una buena señal y otros, como nada", "dicen que con los más chicos algo se está cocinando. También lo dijeron otras veces", "un viejo socio jura que no veía algo así desde hace décadas. El mismo socio lo dijo hace dos años", "pidieron cambiar el horario de las inferiores para que vaya menos gente. O eso cuentan"];
const DE_OJEADOR: [&str; 4] = ["contestó con una sonrisa cuando le preguntaron por los juveniles", "pidió paciencia y dijo que todavía es temprano para hablar", "aseguró que vio cosas interesantes, pero que ya se equivocó antes", "borró un mensaje sobre los pibes del club a los cinco minutos"];
fn rumor(y: &V, id: &V) { let r = rnd(); let o = club(id).sub(k!("acad")).sub(k!("scouts")); let o = if o.cant() > 0 && r.si(0.5) { o.get(r.n(o.len())) } else { U }; let n = nom(id); noticia(y, if o.t() { format!("Rumor en {n}: {}, ojeador del club, {}.", g!(o.name), r.uno(&DE_OJEADOR)) } else { format!("Rumor en {n}: {}.", r.uno(&RUMORES)) }, "🤫", obj! { cid: id }); }
/// Apellido para el apodo de la camada
fn apellido(n: &str) -> String { n.split(' ').rfind(|x| !x.is_empty() && !x.contains(['“', '”'])).unwrap_or(n).into() }
/// Anota la camada nueva, deja rumores (también falsos) y, años después, le pone un nombre según lo que logró
fn epoca(y: &V) {
    if !g!(y.eco).t() && !g!(y.dynamic).t() { return; } let ge = g!(y.gems).o(arr![]); let te = g!(y.season).n(); let ep = y.crea(k!("epoca"), || arr![]);
    for id in ge.lista() {
        if ep.halla(|e| g!(e.c) == id).t() || !club(&id).t() { continue; } let l: Vec<[V; 3]> = g!((plantel_de(y, &id)).players).columnas([(k!("id"), None), (k!("name"), None), (k!("gem"), None)]).into_iter().filter(|x| x[2].t()).collect(); if l.len() < 4 { continue; }
        let s = mn(te, l.iter().map(|x| x[2].n()).fold(0.0, mx) - 5.0); ep.push(obj! { c: id, s: s, p: l.iter().map(|x| arr![&x[0], &x[1]]).collect::<Vec<V>>() });
    }
    let r = rnd(); let sin: Vec<V> = ep.filtra(|e| !g!(e.nom).t());
    for e in &sin {
        let (c, s) = (g!(e.c), g!(e.s).n()); if te < s + 6.0 { if te < s + 4.0 && r.si(0.6) { rumor(y, &c); } continue; }
        let (mut li, mut co, mut asc, mut ult) = (0, 0, 0, U); for h in g!(y.history).filtra(|h| g!(h.season).n() >= s) { for (q, x) in g!(h.res).pares() { if g!(x.cid) != c { continue; } if es_copa(&comp(y, &q.into())) { co += 1; } else { li += 1; ult = g!(h.year).o(g!(h.season)); } } asc += g!(h.moves).filtra(|m| g!(m.id) == c && g!(m.t) == "up").len(); }
        let ids: HashSet<S> = g!(e.p).lista().iter().map(|x| x.get(0).s()).collect(); let mut fig = (0.0, g!(e.p).get(0).get(1).txt()); for q in g!(y.sq).vals() { for [i, o, n] in g!(q.players).columnas([(k!("id"), None), (k!("ovr"), None), (k!("name"), None)]) { if ids.contains(&i.s()) && o.n() > fig.0 { fig = (o.n(), n.txt()); } } } let ap = apellido(&fig.1);
        let nm = if li >= 3 { format!("La Dinastía de {ap}") } else if li > 0 && co > 0 { format!("Los Dueños de Todo, con {ap}") } else if li > 0 { if g!(y.year).t() { format!("Los Campeones de {ult}") } else { format!("Los Campeones de {ap}") } } else if co > 1 { format!("Los Coperos de {ap}") } else if co == 1 { "La Copa de los Pibes".into() } else if asc > 1 { "Los del Doble Ascenso".into() } else if asc == 1 { "La Camada del Ascenso".into() } else if fig.0 >= 85.0 { "Los Cracks sin Corona".into() } else { "La Generación que No Fue".into() };
        let cu = |n: usize, a: &str, b: &str| if n == 0 { None } else { Some(format!("{n} {}", if n == 1 { a } else { b })) }; let l: Vec<String> = [cu(li, "liga", "ligas"), cu(co, "copa", "copas"), cu(asc, "ascenso", "ascensos")].into_iter().flatten().collect(); let log = match l.len() { 0 => "ningún título ni ascenso".to_string(), 1 => l[0].clone(), n => format!("{} y {}", l[..n - 1].join(", "), l[n - 1]) };
        s!(e.nom = &nm); s!(e.log = &log); s!(e.f = anio(y)); s!(e.fig = &fig.1); noticia(y, format!("Con los años, la prensa le puso nombre a una camada de {}: «{nm}». Su balance: {log}.", nom(&c)), "🌟", obj! { cid: c });
    }
    // también se habla de clubes donde no hay nada: un rumor nunca alcanza para estar seguro
    let l: Vec<V> = clubes(y).into_iter().filter(|c| !sin.iter().any(|e| g!(e.c) == *c)).collect(); if r.si(0.4) { if let Some(c) = r.quiza(&l) { rumor(y, c); } }
}

/// Lo que pasa al cerrar una temporada, con los ascensos y las carreras ya resueltos
pub fn cierra_historia(y: &V) { clasicos_cierre(y); herencia(y); epoca(y); propone(y); }
