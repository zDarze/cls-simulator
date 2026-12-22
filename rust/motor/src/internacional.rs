//! Sorteos del Campeonato Internacional: grupos sin ligas repetidas y fase de liga de 8 fechas.
use crate::{azar::*, base::*, valor::*};
use crate::{arr, g, k, obj};

/// Liga de un club; las ligas enlazadas cuentan como una sola
fn liga(y: &V, id: &V) -> V { let c = club(id); let q = if c.t() { g!(c.catId) } else { U }; let l = g!(y.links).lista().into_iter().find(|x| g!(x.cats).tiene(&q)); match l { Some(l) => g!(l.id), None => q.o(id.clone()) } }
/// ¿Se puede completar el sorteo de grupos? gs: grupos con ligas ya puestas; bombos: ligas que faltan por bombo; b: bombo en curso
pub fn cierra_sorteo(gs: &mut Vec<Vec<V>>, bombos: &[Vec<V>], b: usize, tope: &mut i32) -> bool {
    let Some(p) = bombos.get(b) else { return true }; if p.is_empty() { return cierra_sorteo(gs, bombos, b + 1, tope); } *tope -= 1; if *tope < 0 { return false; }
    let mut m: Option<(usize, Vec<usize>)> = None; for (i, e) in p.iter().enumerate() { let o: Vec<usize> = (0..gs.len()).filter(|x| gs[*x].len() == b && !gs[*x].contains(e)).collect(); if m.as_ref().is_none_or(|x| o.len() < x.1.len()) { m = Some((i, o)); } }
    let (i, op) = m.unwrap(); let e = p[i].clone(); let mut sig = bombos.to_vec(); sig[b].remove(i); for x in op { gs[x].push(e.clone()); let r = cierra_sorteo(gs, &sig, b, tope); gs[x].pop(); if r { return true; } } false
}
/// Primer grupo (A, B, C…) donde entra el club sin repetir liga ni dejar trabado el resto del sorteo
pub fn grupo_para(y: &V, d: &V, cid: &V, b: usize) -> V {
    let gr: Vec<Vec<V>> = g!(d.groups).lista().iter().map(V::lista).collect(); let lg: Vec<Vec<V>> = gr.iter().map(|g| g.iter().map(|x| liga(y, x)).collect()).collect(); let e = liga(y, cid);
    let libre: Vec<usize> = (0..gr.len()).filter(|i| gr[*i].len() == b).collect(); let ok: Vec<usize> = libre.iter().copied().filter(|i| !lg[*i].contains(&e)).collect();
    if !g!(d.relax).t() { let bs: Vec<Vec<V>> = g!(d.pots).lista().iter().enumerate().map(|(j, p)| if j < b { vec![] } else { p.filtra(|x| x != cid && !gr.iter().any(|g| g.contains(x))).iter().map(|x| liga(y, x)).collect() }).collect(); for i in &ok { let mut gs = lg.clone(); gs[*i].push(e.clone()); if cierra_sorteo(&mut gs, &bs, b, &mut 6000) { return (*i).into(); } } }
    ok.first().or(libre.first()).map_or(U, |i| (*i).into())
}
type Par = (usize, usize);
/// Cruces donde cada club de `l` tiene 2 rivales permitidos (dentro de un bombo o entre dos), uno de local y uno de visitante
fn dos_cada_uno(l: &[usize], ok: &dyn Fn(usize, usize) -> bool) -> Option<Vec<Par>> {
    fn va(l: &[usize], ok: &dyn Fn(usize, usize) -> bool, f: &mut Vec<u8>, e: &mut Vec<Par>, tope: &mut i32) -> bool {
        *tope -= 1; if *tope < 0 { return false; } let mut m: Option<(usize, Vec<usize>)> = None;
        for (i, &x) in l.iter().enumerate() { if f[i] == 0 { continue; } let o: Vec<usize> = (0..l.len()).filter(|&j| j != i && f[j] > 0 && ok(x, l[j]) && !e.iter().any(|p| *p == (i, j) || *p == (j, i))).collect(); if o.len() < f[i] as usize { return false; } if m.as_ref().is_none_or(|x| o.len() < x.1.len()) { m = Some((i, o)); } }
        let Some((v, o)) = m else { return true }; for w in rnd().mezcla(&o) { e.push((v, w)); f[v] -= 1; f[w] -= 1; if va(l, ok, f, e, tope) { return true; } e.pop(); f[v] += 1; f[w] += 1; } false
    }
    let mut e = vec![]; if !va(l, ok, &mut vec![2; l.len()], &mut e, &mut 5000) { return None; }
    let mut out = vec![]; while let Some((a, mut b)) = e.pop() { out.push((l[a], l[b])); while b != a { let i = e.iter().position(|p| p.0 == b || p.1 == b).unwrap(); let p = e.remove(i); let c = if p.0 == b { p.1 } else { p.0 }; out.push((l[b], l[c])); b = c; } } Some(out)
}
/// Reparte los partidos en fechas donde juegan todos
fn en_fechas(pares: &[Par], n: usize) -> Option<Vec<Vec<Par>>> {
    fn va(libre: &mut Vec<usize>, adj: &[Vec<Par>], ms: &mut Vec<Par>, tope: &mut i32) -> bool {
        if libre.is_empty() { return true; } *tope -= 1; if *tope < 0 { return false; } let mut m: Option<Vec<Par>> = None; for x in libre.iter() { let o: Vec<Par> = adj[*x].iter().copied().filter(|p| libre.contains(&p.0) && libre.contains(&p.1)).collect(); if m.as_ref().is_none_or(|b| o.len() < b.len()) { let c = o.len(); m = Some(o); if c < 2 { break; } } }
        for p in m.unwrap() { libre.retain(|x| *x != p.0 && *x != p.1); ms.push(p); if va(libre, adj, ms, tope) { return true; } ms.pop(); libre.push(p.0); libre.push(p.1); } false
    }
    let mut quedan = rnd().mezcla(pares); let mut fechas = vec![]; while !quedan.is_empty() { let mut adj = vec![vec![]; n]; for p in &quedan { adj[p.0].push(*p); adj[p.1].push(*p); } let mut ms = vec![]; if !va(&mut (0..n).collect(), &adj, &mut ms, &mut 3000) { return None; } quedan.retain(|p| !ms.contains(p)); fechas.push(ms); } Some(fechas)
}
/// Fase de liga: 8 partidos por club, 2 contra cada bombo (1 de local y 1 de visitante), sin rivales de la misma liga. { rounds } o { err }
pub fn sorteo_liga(y: &V, bombos: &V, flexible: bool) -> V {
    let bs: Vec<Vec<V>> = bombos.lista().iter().map(V::lista).collect(); let cl = bs.concat(); let lg: Vec<V> = cl.iter().map(|x| liga(y, x)).collect(); let mut n = 0; let ix: Vec<Vec<usize>> = bs.iter().map(|b| { let l = (n..n + b.len()).collect(); n += b.len(); l }).collect();
    for _ in 0..80 {
        let mut pares = vec![]; for i in 0..4 { for j in i..4 {
            let l = if i == j { ix[i].clone() } else { [ix[i].clone(), ix[j].clone()].concat() }; let lado = |a: usize, b: usize| i == j || ix[i].contains(&a) != ix[i].contains(&b);
            let Some(e) = dos_cada_uno(&l, &|a, b| lado(a, b) && lg[a] != lg[b]).or_else(|| if flexible { dos_cada_uno(&l, &lado) } else { None }) else { return obj! { err: if i == j { format!("en el bombo {}", i + 1) } else { format!("entre los bombos {} y {}", i + 1, j + 1) } } }; pares.extend(e);
        } }
        if let Some(f) = en_fechas(&pares, cl.len()) { return obj! { rounds: rnd().mezcla(&f).iter().map(|r| r.iter().map(|p| arr![&cl[p.0], &cl[p.1]]).collect::<Vec<V>>().into()).collect::<Vec<V>>() }; }
    } obj! { err: "al repartir las 8 fechas" }
}
/// Bombos por media; en las copas de fase de liga mueve lo mínimo necesario para que el sorteo sea posible
pub fn bombos_auto(y: &V, grupos: bool, l: &V) -> V {
    let l: Vec<(V, f64)> = l.lista().into_iter().map(|x| { let m = media_id(&x); (x, m) }).collect(); let z = l.len() as f64 / 4.0; let por = |d: f64| -> V { let v: Vec<(V, f64)> = l.iter().map(|(x, m)| (x.clone(), if d == 0.0 { *m } else { m + (rnd().r() - 0.5) * d })).collect(); let o: Vec<V> = ordenada(&v, |a, b| b.1 - a.1).into_iter().map(|x| x.0).collect(); (0..4).map(|i| V::from(o[(i as f64 * z) as usize..((i + 1) as f64 * z) as usize].to_vec())).collect::<Vec<V>>().into() };
    let sirve = |p: &V| sorteo_liga(y, p, false).sub(k!("rounds")).t(); let base = por(0.0); if grupos || sirve(&base) { return base; } for i in 0..240 { let p = por(2.0 + i as f64 / 8.0); if sirve(&p) { return p; } } base
}
