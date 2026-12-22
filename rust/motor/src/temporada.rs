//! Simulación de una temporada completa, partido a partido, y gestión automática del final.
use crate::{avance::*, base::*, calendario::*, carrera::*, economia::*, mercado::*, sistema::*, valor::*};
use crate::{arr, g, k, obj, s};

enum Paso { Jugado(V), Falta(V), Nada }
fn vinc(y: &V, t: &str) -> bool { g!(y.links).lista().iter().any(|l| g!(l.type) == t) }
/// Falta que el usuario elija los clubes de alguna promoción marcada como “a mano”
pub fn espera_promo(y: &V) -> bool {
    if g!(y.promo).t() { return false; } let pk = g!(y.promPick); if !pk.t() { return g!(y.links).lista().iter().any(|l| g!(l.type) == "prom" && g!(l.man).t()); }
    // algún cruce elegido antes de tiempo ya no sirve: uno de los clubes ascendió o descendió directo
    if !terminado(y) { return false; } let (mut z, _) = directos(y); g!(y.links).lista().iter().enumerate().any(|(i, l)| { if g!(l.type) != "prom" { return false; } let p = pk.get(i); p.t() && z.promocion(l, i, None).len() < p.len() })
}
/// Un club sin plantel, borrado o sin sede para la final: la interfaz ofrece la solución y la simulación se detiene
fn trabado(t: &V, m: &V, sq: &V) -> bool {
    let falta = |id: &V| { let q = if sq.t() { sq.get(id) } else { U }; let c = club(id); !c.t() || g!((if q.t() { q } else { c }).players).len() < 7 };
    let (h, a) = (g!(m.h), g!(m.a)); (falta(&h) || falta(&a) || (g!(t.intl).t() && g!(m.neutral).t() && !g!(t.venue).t())) && js("blocked", &[t.clone(), arr![m]]).t()
}
/// Próximo paso de la temporada. `e` recuerda por dónde va entre un paso y otro. Respeta el calendario; lo que no esté en él se juega en orden lógico: todas las competiciones avanzan a la par y las que dependen de otras arrancan cuando tienen clasificados.
/// Devuelve { T } si jugó un partido, null si llegó al final, o { need, comp, T } si hace falta una decisión del usuario
pub fn paso(y: &V, e: &V) -> V {
    let sq = g!(y.sq); let juega = |t: &V, st: &V, m: &V| if trabado(t, m, &sq) { Paso::Falta(obj! { need: "club", T: t }) } else { juega_ya(t, st, m); Paso::Jugado(t.clone()) };
    let promos = || { if !g!(y.promo).t() { if espera_promo(y) { return Paso::Falta(obj! { need: "prom" }); } s!(y.promo = arma_promos(y)); } let Some(t) = pendientes(y).into_iter().next() else { return Paso::Nada }; let Some((st, m, _)) = siguiente(&t) else { return Paso::Nada }; juega(&t, &st, &m) };
    let espera = || { let p = g!(y.pend); if !p.t() { return None; } g!(y.comps).lista().into_iter().find(|c| p.get(&g!(c.id)).sub(k!("wait")).t()) }; let sorteado = |t: &V| { let d = g!(t.draw); if d.t() && !g!(d.done).t() { s!(d.done = true); } };
    let sale = |p: Paso| match p { Paso::Jugado(t) => obj! { T: t }, Paso::Falta(o) => o, Paso::Nada => Nul }; let fase = |n: f64| s!(e.fase = n);
    if g!(e.fase).no(0.0) == 0.0 {
        loop {
            let i = g!(y.calI).no(0.0); let c = g!(y.cal); let c = if c.t() { c.get(i as usize) } else { U }; if !c.t() { break; }
            if g!(c.cid) == "__promo" { if !terminado(y) { break; } match promos() { Paso::Nada => {} p => return sale(p) } }
            else { let t = torneo_de(y, &g!(c.cid)); if !t.t() { if let Some(w) = espera() { return obj! { need: "pick", comp: w }; } } else { sorteado(&t); let nm = g!((situacion(y, &c)).nm); if nm.t() { return sale(juega(&t, &g!(nm.st), &g!(nm.M))); } } } s!(y.calI = i + 1.0);
        } fase(1.0);
    }
    if g!(e.fase) != 3.0 {
        for _ in 0..20000 {
            if g!(e.fase) == 2.0 {
                let (t, st) = (g!(e.T), g!(e.st)); if !g!(t.done).t() && g!(t.stages).get(g!(t.si).i() as usize) == st { if let Some(m) = de_ronda(&st, g!(e.ri).i() as usize).into_iter().find(|m| se_juega(&t, &st, m)) { return sale(juega(&t, &st, &m)); } } fase(1.0);
            }
            let ts: Vec<V> = g!(y.comps).lista().iter().map(|c| torneo_de(y, &g!(c.id))).filter(|t| t.t() && !g!(t.done).t()).collect(); let mut mejor: Option<(f64, V)> = None; for t in &ts { if siguiente(t).is_none() { continue; } let p = progreso(t); if mejor.as_ref().is_none_or(|x| p < x.0) { mejor = Some((p, t.clone())); } }
            let Some((_, t)) = mejor else {
                if let Some(w) = espera() { return obj! { need: "pick", comp: w }; } if let Some(t) = ts.iter().find(|t| g!(t.stages).get(g!(t.si).i() as usize).sub(k!("pick")).t()) { return obj! { need: "po", T: t }; } if activa(y) { continue; } break;
            }; sorteado(&t); let Some((st, _, ri)) = siguiente(&t) else { break }; s!(e.T = t); s!(e.st = st); s!(e.ri = ri); fase(2.0);
        }
        if (vinc(y, "prom") || vinc(y, "redu")) && terminado(y) && g!(y.manualProm) != false { fase(3.0); } else { return if terminado(y) && espera_promo(y) { obj! { need: "prom" } } else { Nul }; }
    } sale(promos())
}
/// Resuelve todo lo pendiente del final: ofertas, retiros, canteras, marcas y libres. Devuelve lo que hizo
pub fn gestiona(y: &V) -> V {
    let out = obj! {}; let te = g!(y.season); s!(y.autoNow = &te);
    if g!(y.market).t() { arma_ofertas(y); if !g!(y.mkt.done).t() { let p: Vec<V> = g!(y.mkt.offers).lista().iter().map(|o| g!(o.id)).collect(); responde(y, &p.into()); s!(out.mkt = confirma(y)); } }
    if g!(y.retire).t() && g!(y.retDone) != te { let l = quieren_retirarse(y); for x in &l { retira(y, &g!(x.id), &g!(x.p)); } s!(out.ret = l.len()); s!(y.retDone = te); }
    if g!(y.eco).t() { let ids = clubes(y); s!(out.spon = marcas_solas(y)); s!(out.inv = ids.iter().filter(|i| invierte(y, i, false) != 0.0).count()); s!(out.sc = ids.iter().filter(|i| contrata_ojeador(y, i, false) != 0.0).count()); s!(out.up = ids.iter().map(|i| refuerza(y, i)).sum::<usize>()); s!(out.free = reparte_libres(y)); } out
}
