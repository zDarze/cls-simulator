//! Un año en la vida de los planteles: crecimiento, declive, retiros, camadas únicas y técnicos.
use crate::{avance::*, azar::*, base::*, economia::*, mercado::*, sistema::*, tablas::*, valor::*};
use crate::{arr, g, k, obj, s};

fn rint(a: f64, b: f64) -> f64 { rnd().int(a, b) }
/// Juvenil del club a la altura de su plantel, con margen para crecer
pub fn de_casa(y: &V, id: &V, pos: &V, m: f64) -> V {
    let nat = nat_cantera(y, || { let l: Vec<V> = g!((plantel_de(y, id)).players).columnas([(k!("nat"), None)]).into_iter().map(|[n]| n).filter(|n| *n != "XX").collect(); if l.is_empty() { "AR".into() } else { rnd().uno(&l).clone() } }); let kq = k_ajuste(g!((aj()).youthQ)) - 1.0; let o = entre(red(m - rint(4.0, 11.0) + kq * 3.0), 15.0, 88.0); let t = V::N(tam(&tamanos(y, false), id)).no(0.5);
    let n = nombre(&nat, rnd()); let e = rint(17.0, 20.0); let pot = entre(o + rint(5.0, 12.0 + red(t * 4.0)) + red(kq * 5.0), o, 94.0); jugador(obj! { name: n, age: e, nat: nat, pos: pos, ovr: o, pot: pot, ctr: 3 })
}
fn corre(y: &V, id: &V, v: f64) { if !club(id).t() { return; } let q = plantel_de(y, id); let d = red(v) - media(&q); if d == 0.0 { return; } for p in g!(q.players).lista() { let o = entre(g!(p.ovr).n() + d, 1.0, 99.0); s!(p.ovr = o); let x = g!(p.pot); if x.hay() && x.n() < o { s!(p.pot = o); } } }
/// Sistemas de la 0.9.4: la media que guardaban aparte pasa a los planteles, que desde ahora son la única fuente
pub fn medias_a_planteles(y: &V) { let p = g!(y.power); if p.t() && g!(y.dynamic).t() { for (id, v) in p.pares() { corre(y, &id.into(), v.n()); } } y.borra("power"); }
/// Lo que pasó en la temporada, leído antes de cerrarla: rendimiento de cada jugador, resultados de cada club y medias fijadas a mano
pub fn datos(y: &V) -> V {
    let ts: Vec<V> = g!(y.comps).lista().iter().map(|c| torneo_de(y, &g!(c.id))).filter(V::t).collect(); let src: Vec<V> = ts.iter().map(|t| obj! { name: g!(t.name), stats: g!(t.stats) }).collect(); let (p, prome, dy, pw, ch) = (obj! {}, obj! {}, obj! {}, obj! {}, obj! {}); let mut m: Vec<(V, f64, f64)> = vec![];
    for t in une_stats(&src.into()).vals() { let rn = g!(t.rn).n(); if rn < 5.0 { continue; } let (q, r) = (g!(t.pos), g!(t.rt).n() / rn); match m.iter_mut().find(|x| x.0 == q) { Some(x) => { x.1 += r; x.2 += 1.0; } None => m.push((q.clone(), r, 1.0)) } for i in g!(t.pids).lista() { p.set(&i, obj! { rt: r, pj: g!(t.pj), pos: &q }); } } for (q, a, n) in m { prome.set(&q, (a / n).into()); }
    for t in ts { let cup = es_copa(&t); let d = g!(t.dyn); if d.t() { for (id, v) in d.pares() { dy.set(id, (dy.get(id).no(0.0) + v.n() * if cup { 0.5 } else { 1.0 }).into()); } } let w = g!(t.power); if w.t() { pw.asigna(&w); } if g!(t.champion).t() && !cup { ch.set(&g!(t.champion), g!(t.comp)); } } obj! { P: p, mean: prome, dyn: dy, pow: pw, champ: ch }
}
fn niveles(q: &V) -> f64 { prom(&medias(&g!(q.players))) }
/// Los jóvenes crecen, los veteranos bajan, y con estadísticas dinámicas cada uno sube o baja según su temporada y la de su club
pub fn carreras(y: &V, d: &V) {
    let ids = clubes(y); let tm = tamanos(y, false); let te = g!(y.season).n(); let q = if g!(y.dynamic).t() { dinamismo() / 0.4 } else { 0.0 }; let kk = mn(1.6, q); let kv = k_ajuste(g!((aj()).varK)); let cyc = y.crea(k!("cyc"), || obj! {}); let mh = y.crea(k!("mh"), || obj! {}); let r = rnd(); for (id, v) in g!(d.pow).pares() { corre(y, &id.into(), v.n()); }
    // el nivel general del sistema se mantiene con los años: unos suben porque otros bajan
    let deriva = entre(prom(&ids.iter().map(|id| { let a = niveles(&plantel_de(y, id)); a - jerarquia(y, id) }).collect::<Vec<_>>()) * 0.6, -1.5, 1.5); struct Mov { id: V, p: V, o: f64, v: f64 } let mut movs: Vec<Mov> = vec![]; let (dp, dm) = (g!(d.P), g!(d.mean));
    for id in &ids {
        let pl = plantel_de(y, id); let m = niveles(&pl); let b = jerarquia(y, id); let falta = b - m; let sz = tam(&tm, id); let gema = |p: &V| g!(p.gem).n() > te; let l = g!(pl.players).lista(); let hot = l.iter().any(gema); let mut cansado = 0.0; let mut cy = entre(0.5 * cyc.get(id).no(0.0) + r.norm() * 0.75 * kv, -2.2, 2.2);
        let ch = g!(d.champ).get(id); if q != 0.0 && ch.t() { let h = g!(y.history).lista(); let n = h[h.len().saturating_sub(4)..].iter().filter(|h| g!(h.res).get(&ch).sub(k!("cid")) == *id).count(); if n >= 3 && r.si(0.5 * kv) { cansado = -r.f(1.2, 2.8); cy = -1.0; noticia(y, format!("Fin de ciclo en {}: tras {n} títulos en 4 temporadas, el plantel pierde el hambre.", nom(id)), "🌒", U); } } cyc.set(id, cy.into());
        let equipo = entre(g!(d.dyn).get(id).no(0.0) * 0.3 + (cy + cansado) * kk + falta * if falta > 0.0 { 0.1 + 0.12 * sz } else if hot { 0.0 } else { 0.2 } - deriva, -3.5, 3.5); let mio = g!(y.mio) == *id; let equipo = if mio { 0.0 } else { equipo }; // el club que dirige el usuario crece por lo que entrena y juega cada uno (carrera-dia.js)
        for p in &l {
            let o = g!(p.ovr).n(); let x = dp.get(&g!(p.id)); let viejo = edad_vet(p); let e = mn(45.0, g!(p.age).n() + 1.0); s!(p.age = e); let mut v = o; let mut subio = 0.0;
            if g!(p.nat) != "XX" { if e < 28.0 && !mio { subio = crece(p); v += subio; } if e > viejo { v -= mn(5.0, 1.0 + ((e - viejo - 1.0) / 2.0).floor() + if r.si(0.4) { 1.0 } else { 0.0 }); } }
            let mut z = equipo; if x.t() && q != 0.0 { z += entre((g!(x.rt).n() - dm.get(&g!(x.pos)).n()) / 0.3, -1.8, 1.8) * mn(1.0, g!(x.pj).n() / 20.0) * 0.75 * kk; } if q != 0.0 { z += r.norm() * 0.4; }
            if z > 0.0 { if v >= 88.0 { z *= 0.5; } if e >= viejo { z *= 0.4; } if subio != 0.0 { z *= 0.4; } } else if gema(p) { z *= 0.3; } let st = z.floor() + if r.si(z - z.floor()) { 1.0 } else { 0.0 }; v = entre(v + entre(st, -4.0, 4.0), 1.0, 99.0); s!(p.ovr = v); if potencial(p) < v { s!(p.pot = v); } if v != o { movs.push(Mov { id: id.clone(), p: obj! { id: id, pid: g!(p.id), n: g!(p.name), nat: g!(p.nat), pos: g!(p.pos), o: o, v: v }, o, v }); }
        }
        // nadie juega para siempre
        for p in &l { if g!(p.nat) == "XX" { continue; } if mio { if g!(p.ret).t() { se_va(y, id, &pl, p); } continue; } let (e, ev) = (g!(p.age).n(), edad_vet(p)); if e <= ev + 4.0 && !(e > ev + 1.0 && g!(p.ovr).n() < m - 14.0) { continue; } let j = reemplazo_cantera(y, id, p).o(U); let j = if j.t() { j } else { de_casa(y, id, &g!(p.pos), m) }; reemplaza(&pl, p, &j); aviso_retiro(y, id, p, &j); }
        let a = club(id).sub(k!("acad")); if a.t() && g!(a.lv).n() > 5.0 + sz * 8.0 && r.si(0.3 * k_ajuste(g!((aj()).infraK))) { s!(a.lv = g!(a.lv).n() - 1.0); } // una cantera de élite hay que sostenerla
        arregla(&pl); let nm = niveles(&pl); g!(y.base).set(id, (b + (nm - b) * if hot { 0.12 } else { 0.05 }).into()); let h = mh.crea(id, || arr![]); h.push(red(nm * 10.0) / 10.0); if h.len() > 80 { h.corta(0, 1); }
    }
    let ba = g!(y.base); let m0 = prom(&ids.iter().map(|id| ba.get(id).n()).collect::<Vec<_>>()); let ini = y.crea(k!("mean0"), || m0.into()).n(); for id in &ids { ba.set(id, (ba.get(id).n() - (m0 - ini) * 0.5).into()); }
    movs.sort_by(|a, b| ((b.v - b.o) - (a.v - a.o)).partial_cmp(&0.0).unwrap_or(std::cmp::Ordering::Equal)); let ver = |x: &Mov| { s!((x.p).c = nom(&x.id)); x.p.clone() }; let n = movs.len();
    s!(y.evol = obj! { season: te - 1.0, up: movs.iter().take(5).filter(|x| x.v > x.o).map(ver).collect::<Vec<V>>(), down: movs[n.saturating_sub(5)..].iter().rev().filter(|x| x.v < x.o).map(ver).collect::<Vec<V>>() }); if (te - 1.0) % 4.0 == 0.0 { camada(y, &tm); }
}
/// Cada 4 temporadas un club chico saca una camada única. No se anuncia en ningún lado: el usuario la tiene que descubrir
fn camada(y: &V, tm: &Tamano) {
    let ge = y.crea(k!("gems"), || arr![]); let l: Vec<V> = clubes(y).into_iter().filter(|id| tam(tm, id) < 0.5 && !ge.tiene(id) && g!(y.mio) != *id).collect(); if l.is_empty() { return; } let r = rnd(); let id = r.uno(&l).clone(); let q = plantel_de(y, &id); let m = media(&q); let ns: Vec<V> = g!(q.players).columnas([(k!("nat"), None)]).into_iter().map(|[n]| n).filter(|n| *n != "XX").collect(); ge.push(&id); let te = g!(y.season).n(); let u = if r.si(0.5) { "ARQ" } else { "MED" };
    for pos in ["DEF", "DEF", "MED", "MED", "DEL", "DEL", u] { let w = peor(g!(q.players).filtra(|p| g!(p.pos) == pos && !g!(p.gem).t())); let nat = nat_cantera(y, || if ns.is_empty() { "AR".into() } else { r.uno(&ns).clone() }); let n = nombre(&nat, r); let j = jugador(obj! { name: n, age: rint(17.0, 19.0), nat: nat, pos: pos, ovr: entre(m + rint(-2.0, 5.0), 30.0, 84.0), pot: rint(84.0, 94.0), ctr: 6, gem: te + rint(4.0, 6.0) }); if w.t() { reemplaza(&q, &w, &j); } else { g!(q.players).push(j); } } arregla(&q);
}

/* ---------- Retiros ---------- */
/// En el club del usuario el que se retira deja su lugar libre
fn se_va(y: &V, id: &V, q: &V, p: &V) { let i = g!(p.id); s!(q.players = g!(q.players).filtra(|x| g!(x.id) != i)); s!(q.starters = g!(q.starters).o(arr![]).filtra(|z| *z != i)); crate::historia::se_retira(y, p); noticia(y, format!("{} ({}) se retira en {}.", g!(p.name), g!(p.age), nom(id)), "👴", obj! { p: p, cid: id }); }
fn aviso_retiro(y: &V, id: &V, p: &V, j: &V) { crate::historia::se_retira(y, p); noticia(y, format!("{} ({}) se retira de {}. Llega el juvenil {} ({}, {}).", g!(p.name), g!(p.age), nom(id), g!(j.name), g!(j.age), g!(j.ovr)), "👴", obj! { p: p, cid: id }); }
/// Veteranos que quieren dejar el fútbol
pub fn quieren_retirarse(y: &V) -> Vec<V> { clubes(y).iter().flat_map(|id| g!((plantel_de(y, id)).players).filtra(|p| { if g!(p.nat) == "XX" { return false; } let (e, v) = (g!(p.age).n(), edad_vet(p)); e > v - 1.0 && (g!(p.ovr).n() < 72.0 || e >= v + 3.0) }).into_iter().map(move |p| obj! { id: id, p: p })).collect() }
/// Retira a un jugador y pone en su lugar a un juvenil de la cantera (o uno nuevo). Sus estadísticas quedan en el historial del sistema
pub fn retira(y: &V, id: &V, p: &V) { let j = reemplazo_cantera(y, id, p); let j = if j.t() { j } else { let b = rint(-2.0, 6.0); suplente(&nat_cantera(y, || g!(p.nat)), &g!(p.pos), g!(p.ovr).n(), b) }; reemplaza(&plantel_de(y, id), p, &j); aviso_retiro(y, id, p, &j); }

/* ---------- Técnicos, préstamos y refuerzos del cierre ---------- */
pub fn cierre_tecnicos(y: &V) {
    let sq = g!(y.sq).o(obj! {}); let eco = g!(y.eco).t(); let r = rnd();
    if !eco { for q in sq.vals() { let l = g!(q.players); if !l.t() { continue; } for p in l.filtra(|p| g!(p.loan).t()) { let (pid, de) = (g!(p.id), g!(p.loan.from)); s!(q.players = g!(q.players).filtra(|x| g!(x.id) != pid)); s!(q.starters = g!(q.starters).o(arr![]).filtra(|z| *z != pid)); p.borra("loan"); let t = sq.get(&de); if t.t() { g!(t.players).push(p); } } } }
    if g!(y.coachAuto).t() {
        let cs = y.crea(k!("coaches"), || obj! {}); let avisa = |t: String| noticia(y, t, "👔", U);
        for c in g!(y.comps).lista() {
            let t = torneo_de(y, &g!(c.id)); if !t.t() || !g!(t.done).t() { continue; } let rk = clasificacion(&t); let n = rk.len(); if n < 4 { continue; } let pm = por_media(&rk);
            for (pos, id) in rk.iter().enumerate() {
                let cl = club(id); if !cl.t() { continue; } let co = cs.crea(id, || { let o = obj! {}; let b = g!(cl.coach); o.asigna(&if b.t() { b } else { tecnico(media(&cl), &arr![obj! { id: "rio" }], r) }); o }); let esp = pm.iter().position(|x| x == id).unwrap(); let d = (esp as f64 - pos as f64) / n as f64; let e = g!(co.exp).no(3.0); let (na, nc) = (g!(co.name), nom(id));
                if (pos == 0 && r.si(0.7)) || (d >= 0.3 && r.si(0.55)) { if e < 5.0 { s!(co.exp = e + 1.0); avisa(format!("{na} ({nc}) sube a {}★ por su campaña.", e + 1.0)); } }
                else if (d <= -0.3 && r.si(0.6)) || (pos as f64 >= n as f64 - 2.0 && r.si(0.35)) {
                    let mut x = e; if e > 1.0 { x = e - 1.0; s!(co.exp = x); avisa(format!("{na} ({nc}) baja a {x}★ tras una mala campaña.")); }
                    if x <= 2.0 && r.si(0.5 + if d < -0.4 { 0.3 } else { 0.0 }) { let m = media(&cl); let st = r.uno(&js("COACH_STYLES", &[]).lista()).clone(); let nw = tecnico(m, &arr![obj! { id: st }], r); avisa(format!("{nc} despide a {na} y contrata a {} ({}★).", g!(nw.name), g!(nw.exp))); cs.set(id, nw); }
                }
            }
        }
    }
    if g!(y.dynamic).t() || eco { return; } // con dinamismo o economía, de esto se ocupan las carreras
    for (id, q) in sq.pares() {
        let id: V = id.into(); let b = grandeza(&id); let pl = g!(q.players); if pl.cant() == 0 { continue; }
        if b >= 6.0 && r.si((b - 5.0) / 6.0) { let st = g!(q.starters).o(arr![]).lista(); let mut w = por_nivel_asc(pl.filtra(|p| st.contains(&g!(p.id)))); w.truncate(2); for p in &w { s!(p.ovr = entre(g!(p.ovr).n() + rint(1.0, 1.0 + ((b - 5.0) / 2.0).ceil()), 1.0, 99.0)); } if !w.is_empty() { noticia(y, format!("{} se refuerza para la próxima temporada.", nom(&id)), "🧲", U); } }
        else if b <= 2.0 && r.si(0.25) { let p = pl.get(rint(0.0, pl.len() as f64 - 1.0) as usize); s!(p.ovr = entre(g!(p.ovr).n() - 1.0, 1.0, 99.0)); }
    }
}
fn por_nivel_asc(l: Vec<V>) -> Vec<V> { let v: Vec<(V, f64)> = l.into_iter().map(|p| { let o = g!(p.ovr).n(); (p, o) }).collect(); ordenada(&v, |a, b| a.1 - b.1).into_iter().map(|x| x.0).collect() }

/* ---------- Edad y veteranos de los clubes del editor ---------- */
/// Suma un año a un jugador: hasta los 27 crece hacia su potencial y de veterano pierde media. Devuelve el cambio de media
pub fn cumple(p: &V) -> f64 {
    let o = g!(p.ovr).n(); let e = mn(45.0, g!(p.age).n() + 1.0); s!(p.age = e); if e < 28.0 && g!(p.nat) != "XX" { s!(p.ovr = entre(o + crece(p), 1.0, 99.0)); }
    let t = edad_vet(p); if e > t { s!(p.ovr = entre(g!(p.ovr).n() - mn(5.0, 1.0 + ((e - t - 1.0) / 2.0).floor() + if rnd().si(0.4) { 1.0 } else { 0.0 }), 1.0, 99.0)); } g!(p.ovr).n() - o
}
pub fn veterano(p: &V) -> bool { g!(p.nat) != "XX" && g!(p.age).n() > edad_vet(p) }
/// Cambia a los veteranos por jóvenes del mismo puesto. Devuelve los pares [veterano, joven]
pub fn renueva_veteranos(c: &V) -> V {
    let pl = g!(c.players); let out = arr![]; for (i, p) in pl.lista().into_iter().enumerate() { if !veterano(&p) { continue; } let r = rnd(); let n = nombre(&g!(p.nat), r); let e = rint(17.0, 21.0); let j = jugador(obj! { name: n, age: e, nat: g!(p.nat), pos: g!(p.pos), ovr: entre(g!(p.ovr).n() - rint(2.0, 8.0), 20.0, 99.0) }); pl.set(i, j.clone()); let st = g!(c.starters); let id = g!(p.id); if let Some(k) = st.pos(&id) { st.set(k, g!(j.id)); } if g!(c.captain) == id { s!(c.captain = Nul); } out.push(arr![p, j]); }
    let st = g!(c.starters); if !g!(c.captain).t() || !st.tiene(&g!(c.captain)) { let l: Vec<(V, f64)> = pl.filtra(|p| st.tiene(&g!(p.id))).into_iter().map(|p| { let v = g!(p.ovr).n() + g!(p.age).n() * 0.5; (p, v) }).collect(); if let Some((x, _)) = ordenada(&l, |a, b| b.1 - a.1).first() { s!(c.captain = g!(x.id)); } } out
}
