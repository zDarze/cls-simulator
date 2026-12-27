//! Motor de partido: simulación minuto a minuto.
//!
//! `Partido` tiene dos modos: en vivo arma el relato y refleja su estado en un objeto de la interfaz;
//! en silencio (simulación instantánea) hace exactamente los mismos sorteos, sin armar textos.
use crate::{azar::*, base::*, dt::*, tactica::{self, atr_de, k_sec, Mira, Tac, ORDENES}, valor::*};
use crate::{arr, g, k, obj, s};
use Pos::*;

/// offp e inj solo cambian con la táctica del modo carrera: más fueras de juego del rival y más lesiones
#[derive(Clone, Copy)]
pub struct Act { pub id: &'static str, pub n: &'static str, pub att: f64, pub ctl: f64, pub def: f64, pub fat: f64, pub tempo: f64, pub head: f64, pub foul: f64, pub offp: f64, pub inj: f64, pub off: bool, pub counter: bool, pub gana: [&'static str; 2] }
const fn act(id: &'static str, n: &'static str, v: [f64; 7], off: bool, counter: bool, gana: [&'static str; 2]) -> Act { Act { id, n, att: v[0], ctl: v[1], def: v[2], fat: v[3], tempo: v[4], head: v[5], foul: v[6], offp: 0.0, inj: 1.0, off, counter, gana } }
/// Actitudes: ataque, control, defensa, cansancio, ritmo, juego aéreo, faltas, y las dos a las que les saca ventaja. Cada una tiene también dos que la castigan
pub static ACTS: [Act; 9] = [
    act("directo", "Juego directo", [1.159, 0.9, 1.114, 1.1, 1.05, 1.5, 1.0], false, false, ["presion", "offside"]), act("posesion", "Posesión", [0.87, 1.14, 0.845, 1.12, 0.97, 0.8, 0.9], false, false, ["repliegue", "zonal"]),
    act("contra", "Contraataque", [1.146, 0.88, 1.135, 1.0, 1.0, 1.0, 1.0], false, true, ["presion", "offside"]), act("presion", "Presión alta", [0.992, 1.07, 0.917, 1.28, 1.08, 1.0, 1.2], false, false, ["posesion", "zonal"]),
    act("superp", "Superposición", [1.022, 1.0, 0.963, 1.1, 1.02, 1.4, 1.0], false, false, ["bajo", "repliegue"]), act("repliegue", "Repliegue", [0.972, 0.93, 1.13, 0.9, 0.95, 1.0, 0.95], false, false, ["contra", "directo"]),
    act("zonal", "Marcaje zonal", [0.94, 0.98, 1.027, 0.95, 0.97, 1.0, 0.9], false, false, ["superp", "directo"]), act("bajo", "Bloque bajo", [1.028, 0.84, 1.362, 0.85, 0.92, 1.0, 0.95], false, false, ["posesion", "contra"]),
    act("offside", "Fuera de juego", [0.836, 1.0, 0.836, 1.0, 1.0, 1.0, 1.0], true, false, ["superp", "bajo"]),
];
/// Cuánto pesa la ventaja de una actitud sobre otra
const CRUCE: f64 = 0.18;
/// 1 si la primera le saca ventaja a la segunda, -1 si es al revés
pub fn cruce(a: &Act, b: &Act) -> f64 { a.gana.contains(&b.id) as i8 as f64 - b.gana.contains(&a.id) as i8 as f64 }
pub fn act_de(v: &V) -> &'static Act { let V::S(s) = v else { panic!("actitud desconocida") }; ACTS.iter().find(|a| a.id == s.txt()).unwrap_or_else(|| panic!("actitud desconocida: {s}")) }
/// Cuánto se convierte según el perfil de la liga. Medido con 32.000 partidos: cerrada, unos 2 goles; equilibrada (también si no eligió), 2,5; ofensiva, 3
fn k_goles(p: &V) -> f64 { if *p == "cerrada" { 0.93 } else if *p == "ofensiva" { 1.42 } else { 1.17 } }

/* ---------- Aforo, clima y árbitro ---------- */
pub fn aforo(h: &V, a: &V, v: &V, ctx: &V) -> V {
    let r = rnd(); let st = g!(v.st); let cap = g!(st.cap).n(); let cl = g!(ctx.classic).no(0.0); let mult = 1.0 + 0.12 * cl + if g!(ctx.decider).t() { 0.25 } else { 0.0 } + if g!(ctx.final).t() { 0.2 } else { 0.0 }; let ruido = 0.85 + r.r() * 0.3;
    let (mh, ma) = (g!(h.members).n(), g!(a.members).n()); let kind = g!(v.kind); let (mut fh, mut fa);
    if kind == "neutral" { let mut dh = mh * 0.30 * mult * ruido; let mut da = ma * 0.30 * mult * ruido; let t = dh + da; if t > cap { dh *= cap / t; da *= cap / t; } fh = dh; fa = da; }
    else { let casa = kind == "home"; let (lo, vi) = if casa { (mh, ma) } else { (ma, mh) }; let bonus = 1.0 + (g!(st.mystique).n() - 4.0) * 0.03; let gf = mn(vi * 0.05 * mult * ruido, cap * 0.12); let hf = mn(lo * 0.34 * mult * ruido * bonus, cap - gf); if casa { fh = hf; fa = gf; } else { fa = hf; fh = gf; } }
    fh = red(fh / 10.0) * 10.0; fa = red(fa / 10.0) * 10.0; obj! { h: fh, a: fa, tot: fh + fa, cap: cap, sold: fh + fa >= cap * 0.99 }
}
pub fn sortea_clima(env: &V) -> V {
    let w: &[(&str, f64)] = match if let V::S(s) = env { s.txt() } else { "" } {
        "tropical" => &[("soleado", 40.0), ("despejado", 15.0), ("nublado", 15.0), ("ventoso", 10.0), ("lluvioso", 20.0), ("nevado", 0.0)], "seco" => &[("soleado", 40.0), ("despejado", 38.0), ("nublado", 12.0), ("ventoso", 9.0), ("lluvioso", 1.0), ("nevado", 0.0)],
        "templado" => &[("soleado", 28.0), ("despejado", 30.0), ("nublado", 18.0), ("ventoso", 18.0), ("lluvioso", 6.0), ("nevado", 0.0)], "continental" => &[("soleado", 19.0), ("despejado", 19.0), ("nublado", 21.0), ("ventoso", 20.0), ("lluvioso", 20.0), ("nevado", 1.0)],
        "polar" => &[("soleado", 0.0), ("despejado", 6.0), ("nublado", 55.0), ("ventoso", 25.0), ("lluvioso", 4.0), ("nevado", 10.0)], _ => &[("soleado", 28.0), ("despejado", 28.0), ("nublado", 20.0), ("ventoso", 12.0), ("lluvioso", 9.0), ("nevado", 3.0)] };
    rnd().de(w).unwrap().into()
}
pub fn sortea_arbitro() -> V { let l = g!((raiz()).REFS); l.get(rnd().n(l.len())).get(k!("id")) }
/// Prepara un partido completo, editable antes de jugarlo
pub fn prepara(hc: &V, ac: &V, o: &V) -> V {
    let r = rnd(); let o = if o.t() { o.clone() } else { obj!() }; let kind = g!(o.kind).o("home"); let st = { let s = g!(o.st); if s.t() { s } else if kind == "away" { g!(ac.stadium) } else { g!(hc.stadium) } }; let venue = obj! { kind: &kind, st: st.clone() };
    let cl = { let c = g!(o.classic); if c.hay() { c } else { rivalidad(&g!(hc.id), &g!(ac.id)).into() } }; let ctx = obj! { classic: cl }; ctx.asigna(&g!(o.ctx)); let we = { let w = g!(o.weather); if w.t() { w } else { sortea_clima(&g!(st.env)) } };
    let can = g!(o.can); let sit = |s: usize| { let riv = if s == 0 { ac } else { hc }; let ag = g!(ctx.agg); Sit { riv: riv.clone(), casa: if kind == "neutral" { 0.0 } else if (kind == "home") == (s == 0) { 1.0 } else { -1.0 }, decide: g!(ctx.decider).t() || g!(ctx.final).t() || g!(ctx.needWinner).t(), serie: if ag.t() { (g!(ag.h).n() - g!(ag.a).n()) * if s == 0 { 1.0 } else { -1.0 } } else { 0.0 }, can: can.sub(LADO[s]) } }; let h = planteo(hc, &sit(0)); let a = planteo(ac, &sit(1)); let rf = { let x = g!(o.ref); if x.t() { x } else { sortea_arbitro() } };
    let q = obj! { h: &h, a: &a, venue: venue.clone(), ctx: ctx.clone(), ref: rf, weather: we, sunTeam: if r.si(0.5) { "h" } else { "a" }, real: g!((aj()).realism), susp: g!(o.susp).t(), rare: g!((db()).dev.rare).o(1) }; if can.t() { for (s, x) in [(k!("h"), &h), (k!("a"), &a)] { s!(x.can = can.get(s)); } }
    s!(q.att = aforo(hc, ac, &venue, &ctx)); s!(q.mom = if g!(o.noMom).t() { Nul } else { obj! { h: crate::registro::racha(&g!(hc.id)).0, a: crate::registro::racha(&g!(ac.id)).0 } }); q
}

/* ---------- Partido ---------- */
#[derive(Clone)]
pub struct Jug { pub id: S, pub name: S, pub nat: V, pub pv: V, pub age: f64, pub ovr: f64, pub pos: Option<Pos>, pub sl: Option<Pos>, energy: f64, pub y: u8, pub red: bool, inj: bool, les: Option<(usize, bool)>, pub rt: f64, pub g: f64, pub a: f64, pub sv: f64, pub pa: f64, pub dfa: f64, pub min: f64, pub played: bool, form: f64, pub cs: f64, can: f64, car: f64, loss: f64, gone: bool, v: V, k: [f64; 3], sec: Option<Pos>, ord: Option<usize>, gasto: f64, rie: f64, carril: usize }
#[derive(Default, Clone, Copy)]
pub struct Est { shots: f64, sot: f64, corners: f64, fouls: f64, off: f64, poss: f64 }
pub struct Eq { club: V, pub id: V, pub name: S, form: V, act: Act, prox: &'static Act, pub xi: Vec<usize>, bench: Vec<usize>, pub out: Vec<usize>, subs: u32, max: u32, goals: f64, y: f64, r: f64, auto: bool, prof: S, cap: S, fk: f64, boost: f64, st: Est, a: f64, m: f64, d: f64, g: f64, sun: f64, fs: f64, err: f64, ult: f64, fijo: bool, start: V, v: V, kick: [Vec<S>; 3], tac: Option<Tac>, vice: Option<S>, fiel: S, car: [f64; 3], mapa: Vec<f64> }
pub struct Gol { pub m: f64, min: Lab, pub s: usize, pub name: S, pub pid: S, pub ast: Option<S>, pub tipo: &'static str, dist: f64, pub og: bool, esp: &'static str }
pub struct Tar { m: f64, min: Lab, s: usize, name: S, kind: &'static str, why: &'static str, pid: S, vic: Option<S> }
struct Cam { m: f64, min: Lab, s: usize, out: S, inn: S, reason: &'static str }
#[derive(Clone, Copy, PartialEq)]
enum Lab { Min(u32), Mas(u32, u32), Pen, Ft }
impl Lab { fn txt(self) -> String { match self { Lab::Min(m) => format!("{m}'"), Lab::Mas(e, x) => format!("{e}+{x}'"), Lab::Pen => "Pen.".into(), Lab::Ft => "FT".into() } } }
#[derive(Clone, Copy, PartialEq)]
enum Est8 { Ko, Play, Between, Pens, End }
struct Tanda { h: [Vec<bool>; 2], tk: [Vec<usize>; 2], turn: usize, first: usize, n: [usize; 2] }
#[derive(Clone, Copy, PartialEq)]
enum Fz { No, Gana, Pierde }
#[derive(Clone, Copy, PartialEq)]
enum Clima { Soleado, Ventoso, Despejado, Nublado, Lluvioso, Nevado }
#[derive(Default)]
struct Op { tipo: Option<&'static str>, sh: Option<usize>, contado: bool, forzado: bool, dist: Option<f64> }
#[derive(Default)]
struct Of { quiet: bool, victim: Option<usize>, txt: Option<String>, cruda: bool }

pub struct Partido {
    vivo: bool, sv: V, pub pl: Vec<Jug>, pub t: [Eq; 2], real: f64, rare: f64, susp: bool, pub ctx: V, venue: V, st: V, pub att: V, refe: V, ref_bias: bool, ref_stop: f64, ref_err: f64, ref_sev: f64, ref_per: f64, weather: V, cl: Clima, sun: Option<usize>, fz: [Fz; 2], fest: [f64; 2], fav: Option<usize>, expo: f64, edge: [f64; 2],
    k_ref: f64, k_cli: f64, tempow: f64, fatw: f64, need: bool, agg: Option<[f64; 2]>, golden: bool, golden_end: bool, etm: u32, period: usize, per: [(u32, u32); 4], state: Est8, m: u32, add: Option<u32>, x: u32, delay: f64, pub goals: Vec<Gol>, pub cards: Vec<Tar>, subs: Vec<Cam>, log: V, evs: V, pub pens: Option<[f64; 2]>, pk: Option<Tanda>, et: bool,
    pub sc: [f64; 2], pub done: bool, suspended: V, force_goal: Option<&'static str>, anim: [f64; 2], k_gol: f64, elige: bool, pend: Option<(usize, usize)>, mm: f64, lab: Lab, pm: f64, mega: f64, mega_ya: bool, muerde: f64, raras: bool, stop_ya: bool, classic: f64, decider: bool, final_: bool, mix: f64, k_card: f64, k_inj: f64, g2: bool, pausa: Option<&'static str>,
}
/// Probabilidad de una mordida por partido: 0,001 %
const MORDIDA: f64 = 0.00001;
const LADO: [&str; 2] = ["h", "a"];
fn lado(s: Option<usize>) -> V { s.map_or(Nul, |s| LADO[s].into()) }
pub const WA: [f64; 4] = [0.0, 0.1, 0.45, 1.0]; pub const WM: [f64; 4] = [0.0, 0.2, 1.0, 0.25]; pub const WD: [f64; 4] = [0.0, 1.0, 0.45, 0.08];
const TIPOS: [&str; 10] = ["jugada", "cabeza", "rebote", "larga", "encontra", "penal", "tirolibre", "chilena", "olimpico", "errorGK"];
const DIRS: [&str; 3] = ["izquierda", "centro", "derecha"];

/// Evento del relato. En silencio no arma nada.
macro_rules! ev { ($m:ident, $k:expr, $s:expr, $t:expr $(, $c:ident : $v:expr)* $(,)?) => { if $m.vivo { let t: String = $t.into(); let e = $m.ev($k, $s, t); $( s!(e.$c = $v); )* let _ = e; } }; }
macro_rules! f { ($($t:tt)*) => { format!($($t)*) }; }

impl Partido {
    pub fn nuevo(q: &V, vivo: bool) -> Partido {
        let r = rnd(); let real = entre({ let x = g!(q.real); if x.nada() { 40.0 } else { x.n() } } / 100.0, 0.0, 1.0); let ctx = { let c = g!(q.ctx); if c.t() { c } else { obj!() } }; let venue = g!(q.venue); let st = g!(venue.st); let att = g!(q.att);
        let refs = g!((raiz()).REFS); let rid = g!(q.ref); let refe = { let x = refs.halla(|x| g!(x.id) == rid); if x.t() { x } else { refs.get(0) } }; let weather = g!(q.weather).o("despejado"); let cl = match weather.s().txt() { "soleado" => Clima::Soleado, "ventoso" => Clima::Ventoso, "nublado" => Clima::Nublado, "lluvioso" => Clima::Lluvioso, "nevado" => Clima::Nevado, _ => Clima::Despejado };
        let sun = if cl == Clima::Soleado { Some(if g!(q.sunTeam).o("h") == "h" { 0 } else { 1 }) } else { None }; let fz = { let f = g!(q.force); if f.t() { LADO.map(|s| { let x = f.get(s); if !x.t() { Fz::No } else if x == "win" { Fz::Gana } else { Fz::Pierde } }) } else { [Fz::No; 2] } };
        let bias = g!(refe.bias).t(); let fav = if bias { Some(if r.si(0.6) { 0 } else { 1 }) } else { None }; let expo = (2.2 * (1.0 - real) + 0.4 - 0.25 * (1.0 - (real - 0.4).abs() * 1.6)) * 0.72; let kv = g!(q.sorp); let expo = if kv.hay() { expo * pow(3.0, 1.0 - kv.n()) } else { expo }; let set = aj(); let mut pl = Vec::with_capacity(40);
        let t = LADO.map(|s| Partido::equipo(&q.get(s), real, &set, &mut pl)); let mut fest = [1.0; 2]; for i in 0..2 { if fz[i] != Fz::No { fest[i] = if r.si(0.5) { 1.3 + r.r() * 0.3 } else { 1.05 }; } }
        let (ah, aa, tot, cap) = (g!(att.h).n(), g!(att.a).n(), g!(att.tot).n(), g!(att.cap).n()); let kind = g!(venue.kind); let mut edge = [0.0; 2];
        if kind == "neutral" { let d = (ah - aa) / mx(1.0, tot); edge = [0.04 * mx(0.0, d) * 2.0, 0.04 * mx(0.0, -d) * 2.0]; } else { let h = if kind == "home" { 0 } else { 1 }; let (lo, vi) = if h == 0 { (ah, aa) } else { (aa, ah) }; edge[h] = (0.02 + g!(st.mystique).n() * 0.011 + tot / cap * 0.03 + 0.04 * (lo - vi) / cap) * k_ajuste(g!((aj()).homeK)); }
        let (kr, kc) = (k_ajuste(g!((aj()).refK)), k_ajuste(g!((aj()).weaK)));
        let mom = g!(q.mom); if mom.t() { for i in 0..2 { edge[i] += mom.get(LADO[i]).n() * (0.0094 + 0.0095 * real * real); } }
        let etm = entre(red(g!(set.maxET).no(15.0)), 2.0, 15.0) as u32; let agg = { let a = g!(ctx.agg); if a.t() { Some([g!(a.h).n(), g!(a.a).n()]) } else { None } }; let fg = g!(q.forceGoal);
        let mut m = Partido { vivo, sv: q.clone(), pl, t, real, rare: g!(q.rare).nd(1.0), susp: g!(q.susp).t(), venue, st, att, ref_bias: bias, ref_stop: g!(refe.stop).n(), ref_err: g!(refe.err).n() * kr, ref_sev: pesa(g!(refe.sev).n(), kr), ref_per: g!(refe.per).n() * kr, k_ref: kr, k_cli: kc, refe, weather, cl, sun, fz, fest, fav, expo, edge,
            tempow: pesa(match cl { Clima::Lluvioso => 0.88, Clima::Nevado => 0.8, _ => 1.0 }, kc), fatw: pesa(match cl { Clima::Soleado => 1.08, Clima::Lluvioso => 1.06, Clima::Nevado => 1.12, _ => 1.0 }, kc), need: g!(ctx.needWinner).t(), agg, golden: g!(ctx.golden).t(), golden_end: false, etm, period: 0, per: [(1, 45), (46, 90), (91, 90 + etm), (91 + etm, 90 + 2 * etm)],
            state: Est8::Ko, m: 0, add: None, x: 0, delay: 0.0, goals: vec![], cards: vec![], subs: vec![], log: if vivo { V::arr(vec![]) } else { U }, evs: if vivo { V::arr(vec![]) } else { U }, pens: None, pk: None, et: false, sc: [0.0; 2], done: false, suspended: Nul, force_goal: if fg.t() { TIPOS.iter().find(|x| fg == **x).copied() } else { None },
            anim: [0.0; 2], k_gol: k_goles(&g!(q.perfil)), elige: vivo && g!(q.elige).t(), pend: None, mm: 0.0, lab: Lab::Min(0), pm: 0.0, mega: 0.0, mega_ya: false, muerde: 0.0, raras: g!(q.raras) != false, stop_ya: false, classic: g!(ctx.classic).no(0.0), decider: g!(ctx.decider).t(), final_: g!(ctx.final).t(), ctx, mix: 1.0, k_card: 1.0, k_inj: 1.0, g2: false, pausa: None };
        m.ordena_carriles(); m.ajustes(); m.recalc(); m
    }
    /// Lee los ajustes que se pueden cambiar durante el partido
    fn ajustes(&mut self) { let st = aj(); let gd = g!(st.gdist); self.mix = pow(2.0, ((if gd.es_fin() { gd.n() } else { 50.0 }) - 50.0) / 25.0); self.k_card = k_tarjetas(); self.k_inj = k_lesiones(); self.g2 = g!(st.g2).t(); }
    fn equipo(c: &V, real: f64, set: &V, pl: &mut Vec<Jug>) -> Eq {
        let r = rnd(); let club = { let k = g!(c.club); if g!(c.useClub).t() && k.t() { k } else { let x = club(&g!(c.clubId)); if x.t() { x } else { k } } }; let co = dt(&club); let todos: Vec<(V, V)> = g!(club.players).lista().into_iter().map(|p| (g!(p.id), p)).collect(); let fk = exp(r.norm() * (0.03 + 0.25 * real * real)); let form = g!(c.form); let sl = puestos(&form);
        let tac = { let t = g!(c.tac); if t.t() { Some(Tac::de(&t)) } else { None } }; let mor = g!(c.tac).sub(k!("mor")); let par = g!(c.tac).sub(k!("par")); // par: { jugador: [rendimiento, gasto físico, riesgo de lesión] }, lo que deja el entrenamiento en una carrera
        let cm = g!(c.can); let mut mk = |id: &V, sl: Option<Pos>, played: bool| { let p = &todos.iter().rev().find(|x| x.0 == *id).unwrap_or_else(|| panic!("el jugador {id} no está en el plantel")).1; let rt = 6.0 + r.norm() * 0.25; let form = 1.0 + r.norm() * 0.015 * (1.0 + real * 3.0); let pv = g!(p.pos); let ca = cm.sub(id).no(0.0); let (name, ovr, pos) = (g!(p.name).s(), g!(p.ovr).n(), Pos::de(&pv)); let (k, sec) = if tac.is_some() { let a = atr_de(p); (a.k, a.sec) } else { ([1.0; 3], None) }; let form = if mor.t() { form * (1.0 + (entre(mor.get(id).nd(65.0), 0.0, 100.0) - 65.0) * 0.0008) } else { form }; let pa = if par.t() { par.get(id) } else { U }; let de = |i: usize| if pa.t() { pa.get(i).no(1.0) } else { 1.0 }; let form = form * de(0);
            pl.push(Jug { id: id.s(), name, nat: g!(p.nat), age: g!(p.age).n(), ovr, pos, pv, sl, energy: 100.0 - ca * 0.45, y: 0, red: false, inj: false, les: None, rt, g: 0.0, a: 0.0, sv: 0.0, pa: 0.0, dfa: 0.0, min: 0.0, played, form, cs: 0.0, can: ca, car: 0.0, loss: 0.0, gone: false, v: U, k, sec, ord: None, carril: 1, gasto: de(1), rie: de(2) }); pl.len() - 1 };
        let xi: Vec<usize> = g!(c.xi).lista().iter().enumerate().map(|(i, id)| mk(id, sl.get(i).copied(), true)).collect(); let bench: Vec<usize> = g!(c.bench).lista().iter().map(|id| mk(id, None, false)).collect();
        let ca = g!(club.captain); let vice = { let x = g!(c.tac).sub(k!("vice")); if x.t() { Some(x.s()) } else { None } }; let cap = if ca.t() && xi.iter().any(|i| ca == pl[*i].id) { ca.s() } else if let Some(v) = vice.filter(|v| xi.iter().any(|i| *v == pl[*i].id)) { v } else { let mut b = xi[0]; for i in &xi { if pl[*i].ovr + pl[*i].age * 0.5 > pl[b].ovr + pl[b].age * 0.5 { b = *i; } } pl[b].id };
        Eq { id: g!(club.id), name: g!(club.name).s(), act: *act_de(&g!(c.att)), prox: act_de(&g!(c.att)), form, xi, bench, out: vec![], subs: 0, max: 5, goals: 0.0, y: 0.0, r: 0.0, auto: g!(c.auto) != false && g!(set.autoSub) != false && g!(club.autoSubs) != false, fijo: g!(club.fijo).t(), prof: g!(co.prof).s(), cap, fk, boost: 1.0, st: Est::default(), a: 50.0, m: 50.0, d: 50.0, g: 50.0, sun: 1.0, fs: 1.0, err: k_err(&g!(co.exp)), ult: 0.0, start: U, v: U, kick: ["pen", "tl", "co"].map(|q| { let l = g!(club.kick).sub(q); if l.t() { l.ids() } else { vec![] } }), tac, vice, fiel: ca.s(), car: [0.0; 3], mapa: vec![], club }
    }
    /* ---- fuerza de cada línea ---- */
    /// Lo que rinde un suplente en su puesto si entra ahora
    fn eff_de(&self, i: usize) -> f64 { let p = &self.pl[i]; p.ovr * (0.76 + 0.24 * pow(p.energy / 100.0, 0.7)) }
    #[inline] fn eff(&self, i: usize) -> f64 { let p = &self.pl[i]; let mut e = p.ovr * (0.76 + 0.24 * pow(p.energy / 100.0, 0.7)); e *= k_sec(p.pos, p.sec, p.sl); if p.inj { e *= 0.82; } e * p.form }
    fn recalc(&mut self) {
        for s in 0..2 {
            let (mut sa, mut sm, mut sd, mut wa, mut wm, mut wd, mut gk, mut hay) = (0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 35.0, false);
            for &i in &self.t[s].xi { let e = self.eff(i); let Some(sl) = self.pl[i].sl else { continue }; if sl == Arq { gk = e; hay = true; continue; } let q = sl as usize; let p = &self.pl[i]; let (mut a, mut m, mut d) = (WA[q], WM[q], WD[q]); if let Some(o) = p.ord { let x = ORDENES[o].2; a = mx(0.02, a + x[0]); m = mx(0.05, m + x[1]); d = mx(0.02, d + x[2]); } sa += e * p.k[0] * a; sm += e * p.k[2] * m; sd += e * p.k[1] * d; wa += a; wm += m; wd += d; }
            let u = |x: f64| if x == 0.0 { 1.0 } else { x }; let (wa, wm, wd) = (u(wa), u(wm), u(wd)); let sol = self.sun.is_some_and(|q| s == if self.period < 2 { q } else { 1 - q });
            let mut bo = 1.0; if self.fz[s] != Fz::No { bo = self.fest[s]; let gana = self.fz[s] == Fz::Gana; let diff = self.sc[s] - self.sc[1 - s] + self.agd(s); let pr = mn(1.3, self.mm / 90.0); if if gana { diff <= 0.0 } else { diff >= 0.0 } { bo *= 1.0 + 0.9 * pr * pr * (diff.abs() + 1.0) * if gana { 1.0 } else { -0.4 }; } }
            let (ed, an) = (self.edge[s], self.anim[s]); let act = match (&self.t[s].tac, &self.t[1 - s].tac) { (Some(a), Some(b)) => { let arq = self.t[s].xi.iter().find(|i| self.pl[**i].sl == Some(Arq)).and_then(|i| self.pl[*i].ord).map_or(0.0, |o| if ORDENES[o].0 == "largo" { 0.35 } else { -0.35 }); tactica::aplica(self.t[s].prox, a, b, arq) } _ => *self.t[s].prox }; let t = &mut self.t[s]; t.act = act; t.a = sa / wa * pow(wa / 4.4, 0.6); t.m = sm / wm * pow(wm / 5.3, 0.6); t.d = sd / wd * pow(wd / 5.9, 0.6); t.g = if hay { gk } else { 30.0 } * if sol { pesa(0.92, self.k_cli) } else { 1.0 }; t.sun = if sol { pesa(0.95, self.k_cli) } else { 1.0 }; t.boost = mx(0.2, bo); t.fs = (1.0 + ed + an) * t.fk * t.boost;
        }
    }
    fn ev(&mut self, k: &str, s: Option<usize>, t: String) -> V { let e = obj! { k: k, s: lado(s), min: self.lab.txt(), m: self.mm, txt: t, sc: self.sc_v() }; self.log.push(e.clone()); self.evs.push(e.clone()); e }
    fn sc_v(&self) -> V { V::arr(vec![V::N(self.sc[0]), V::N(self.sc[1])]) }
    #[inline] fn n(&self, i: usize) -> S { self.pl[i].name }
    #[inline] fn tn(&self, s: usize) -> S { self.t[s].name }
    #[inline] fn sl(&self, i: usize) -> Pos { self.pl[i].sl.unwrap_or(Arq) }
    /* ---- selección de jugadores ---- */
    fn elige(&self, l: &[usize], w: impl Fn(usize) -> f64) -> Option<usize> { let w: Vec<f64> = l.iter().map(|i| w(*i)).collect(); rnd().peso(&w).map(|i| l[i]) }
    fn campo(&self, s: usize) -> Vec<usize> { self.t[s].xi.iter().copied().filter(|i| self.pl[*i].sl != Some(Arq)).collect() }
    fn goleador(&self, s: usize, tipo: &str) -> usize {
        let xi = &self.t[s].xi; let mut top: f64 = 1.0; for &i in xi { if self.pl[i].sl == Some(Del) { top = mx(top, self.eff(i)); } }
        self.elige(xi, |i| { let e = self.eff(i); let sl = self.sl(i); let mut w = match sl { Def => 0.62, Med => 2.9, Del => 6.0, Arq => 0.01 } * if sl == Med || sl == Def { self.mix } else { 1.0 } * pow(e / 60.0, 3.4) * if sl == Del && e >= top { 3.0 } else { 1.0 }; if sl == Def { if tipo == "cabeza" { w *= 3.0; } if tipo == "larga" { w *= 0.4; } } w * self.pl[i].k[0] * self.pl[i].k[0] * self.ord(i, 4) }).unwrap()
    }
    fn asistente(&self, s: usize, no: usize) -> Option<usize> { let l: Vec<usize> = self.t[s].xi.iter().copied().filter(|i| *i != no).collect(); self.elige(&l, |i| [0.02, 1.4, 3.5, 3.0][self.sl(i) as usize] * pow(self.eff(i) / 60.0, 1.6) * self.pl[i].k[2] * self.pl[i].k[2] * self.ord(i, 5)) }
    /// Lo que cambia la instrucción de un jugador: 3 su cansancio, 4 sus goles, 5 sus asistencias
    #[inline] fn ord(&self, i: usize, q: usize) -> f64 { self.pl[i].ord.map_or(1.0, |o| ORDENES[o].2[q]) }
    fn defensor(&self, s: usize) -> usize { self.elige(&self.campo(s), |i| [0.0, 5.0, 2.0, 0.5][self.sl(i) as usize] * (self.eff(i) / 60.0)).unwrap_or(self.t[s].xi[0]) }
    fn arquero(&self, s: usize) -> usize { let xi = &self.t[s].xi; xi.iter().copied().find(|i| self.pl[*i].sl == Some(Arq)).unwrap_or(xi[0]) }
    /// Primero con el valor más alto
    fn mayor(&self, l: impl IntoIterator<Item = usize>, f: impl Fn(usize) -> f64) -> Option<usize> { let mut b: Option<(usize, f64)> = None; for i in l { let x = f(i); if b.is_none_or(|b| x > b.1) { b = Some((i, x)); } } b.map(|b| b.0) }

    /// El primero de la lista de pateadores del club que esté en cancha: 0 penales, 1 tiros libres, 2 córners
    fn pateador(&self, s: usize, q: usize) -> Option<usize> { self.t[s].kick[q].iter().find_map(|id| self.t[s].xi.iter().copied().find(|i| self.pl[*i].id == *id)) }
    /// Avanza un paso
    pub fn sigue(&mut self) {
        if self.vivo { self.evs = V::arr(vec![]); self.ajustes(); } self.pausa = None; if self.done || self.suspended.t() { return; } if let Some((s, tk)) = self.pend.take() { self.patada(s, tk); self.frena(); return; }
        match self.state {
            Est8::Ko => {
                self.lab = Lab::Min(0); self.mm = 0.0; ev!(self, "ko", None, { let c = |s: usize| self.t[s].xi.iter().find(|i| self.pl[**i].id == self.t[s].cap).map_or("", |i| self.n(*i).txt()); f!("¡Comienza el partido! {} vs {}. Capitanes: {} y {}.", self.tn(0), self.tn(1), c(0), c(1)) }, ic: "🏁", snd: "whistle");
                if self.vivo { for s in 0..2 { let o = V::obj(); for &i in &self.t[s].xi { o.set(self.pl[i].id, self.sl(i).txt().into()); } self.t[s].start = o; } } self.state = Est8::Play; self.period = 0; self.m = 0; self.add = None;
                if g!((self.ctx).onlyPens).t() { ev!(self, "info", None, "Reglas especiales: se define el ganador directamente por tanda de penales.", ic: "🎯"); self.tanda(); } return;
            }
            Est8::Pens => { self.patea(); return; }
            Est8::Between => {
                self.period += 1; let p = self.per[self.period]; self.m = p.0 - 1; self.add = None; self.x = 0; self.delay = 0.0; self.state = Est8::Play; if self.period == 2 { self.et = true; self.t[0].max = 6; self.t[1].max = 6; } self.lab = Lab::Min(p.0); self.mm = p.0 as f64;
                ev!(self, "ko", None, match self.period { 1 => "¡Arranca el segundo tiempo!", 2 => "¡Comienza el alargue! Primer tiempo suplementario.", _ => "¡Arranca el segundo tiempo del alargue!" }, ic: "🏁", snd: "whistle"); return;
            }
            _ => {}
        }
        if self.golden_end { ev!(self, "ft", None, f!("¡Gol de oro! El partido termina {}-{}.", self.sc[0], self.sc[1]), ic: "🥇", snd: "whistle"); self.golden_end = false; self.termina(); return; }
        let e = self.per[self.period].1;
        if self.add.is_none() && self.m < e { self.m += 1; self.lab = Lab::Min(self.m); self.mm = self.m as f64; self.minuto(); if self.m == e { self.anuncia(); } }
        else if self.add.is_some_and(|a| self.x < a) { self.x += 1; self.lab = Lab::Mas(e, self.x); self.mm = (e + self.x) as f64; self.minuto(); } else { self.fin_periodo(); }
        self.frena();
    }
    fn frena(&mut self) {
        if self.vivo { if self.suspended.t() { self.pausa = Some("susp"); } if self.pausa.is_none() { for e in self.evs.lista() { let p = g!(e.pause); if let V::S(s) = p { self.pausa = Some(s.txt()); break; } } } }
    }
    fn anuncia(&mut self) {
        let r = rnd(); let base = if self.period >= 2 || self.period == 0 { 0.4 } else { 1.2 }; let mut a = red((base + self.delay) * self.ref_stop + (r.r() - 0.5) * 1.1);
        if let (Some(q), 1) = (self.fav, self.period) { let d = self.sc[q] - self.sc[1 - q]; if d < 0.0 { a += r.int(1.0, 3.0); } else if d > 0.0 { a -= 1.0; } } a = entre(a, 0.0, 15.0); self.add = Some(a as u32);
        if a > 0.0 { ev!(self, "added", None, f!("El cuarto árbitro indica {a} minuto{} de tiempo añadido.", if a > 1.0 { "s" } else { "" }), ic: "⏱️", add: a); }
    }
    fn igualados(&self) -> bool { let a = self.agg.unwrap_or([0.0; 2]); self.sc[0] + a[0] == self.sc[1] + a[1] }
    fn fin_periodo(&mut self) {
        let i = self.period; self.lab = Lab::Min(self.per[i].1); self.mm = self.per[i].1 as f64; let sc = self.sc;
        match i {
            0 => { ev!(self, "ht", None, f!("Final del primer tiempo: {} {}-{} {}.", self.tn(0), sc[0], sc[1], self.tn(1)), ic: "⏸️", snd: "whistle", pause: "ht"); self.state = Est8::Between; self.pausa = Some("ht"); for s in 0..2 { if self.t[s].auto && self.t[s].subs < self.t[s].max && rnd().si(0.25) { self.cambia(s, "half", None); } } }
            1 => { let tie = self.igualados(); if self.need && tie && g!((self.ctx).et) != false { ev!(self, "ft", None, f!("Final de los 90 minutos: {}-{}. {}: se juega el alargue.", sc[0], sc[1], if self.agg.is_some() { "La serie sigue igualada" } else { "Hay empate" }), ic: "⏸️", snd: "whistle", pause: "ft"); self.state = Est8::Between; self.pausa = Some("ft"); } else if self.need && tie { self.tanda(); } else { self.termina(); } }
            2 => { ev!(self, "ht", None, f!("Fin del primer tiempo suplementario: {}-{}.", sc[0], sc[1]), ic: "⏸️", snd: "whistle", pause: "ht"); self.state = Est8::Between; self.pausa = Some("ht"); }
            _ => if self.igualados() { self.tanda(); } else { self.termina(); }
        }
    }
    fn tanda(&mut self) {
        let r = rnd(); ev!(self, "ft", None, f!("Terminó el tiempo reglamentario: {}-{}. ¡Vamos a los penales!", self.sc[0], self.sc[1]), ic: "🎯", snd: "whistle", pause: "ft");
        let mk = |s: usize| { let mut c: Vec<usize> = self.campo(s); ordena(&mut c, |a, b| self.pl[*b].ovr - self.pl[*a].ovr + r.f(-6.0, 6.0)); c.extend(self.t[s].xi.iter().copied().filter(|i| self.pl[*i].sl == Some(Arq))); let k = &self.t[s].kick[0]; let l = k.len(); c.sort_by_key(|i| k.iter().position(|x| *x == self.pl[*i].id).unwrap_or(l)); c };
        let tk = [mk(0), mk(1)]; let turn = if r.si(0.5) { 0 } else { 1 }; self.pk = Some(Tanda { h: [vec![], vec![]], tk, turn, first: turn, n: [0, 0] }); self.state = Est8::Pens; self.pens = Some([0.0; 2]); self.pausa = Some("ft"); ev!(self, "pens", None, f!("El sorteo indica que patea primero {}.", self.tn(turn)), ic: "🎯");
    }
    fn patea(&mut self) {
        let r = rnd(); self.lab = Lab::Pen; let (s, tk) = { let p = self.pk.as_ref().unwrap(); (p.turn, p.tk[p.turn][p.n[p.turn] % p.tk[p.turn].len()]) }; let o = 1 - s; let gk = self.arquero(o); let mut p = self.p_penal(tk, gk, true);
        if self.fz[s] != Fz::No { p = if self.fz[s] == Fz::Gana { 0.97 } else { 0.15 }; } else if self.fz[o] != Fz::No { p = if self.fz[o] == Fz::Gana { 0.2 } else { 0.95 }; }
        let ok = r.si(p); { let pk = self.pk.as_mut().unwrap(); pk.h[s].push(ok); pk.n[s] += 1; } if ok { self.pens.as_mut().unwrap()[s] += 1.0; } let miss = r.de(&[("atajó", 5.0), ("afuera", 3.0), ("palo", 2.0)]).unwrap(); let dir = *r.uno(&DIRS);
        ev!(self, "kick", Some(s), if ok { f!("⚽ {} ({}) convierte el penal.", self.n(tk), self.tn(s)) } else { f!("❌ {} ({}) {}", self.n(tk), self.tn(s), match miss { "atajó" => f!("falla: ¡lo ataja {}!", self.n(gk)), "palo" => "estrella el penal en el palo.".into(), _ => "la manda afuera.".to_string() }) },
            ic: if ok { "✅" } else { "❌" }, ok: ok, taker: self.n(tk), pen: self.pens_v(), n: self.pk.as_ref().unwrap().n[s], snd: if ok { "cheer" } else if miss == "palo" { "post" } else { "groan" }, pk: self.pk_v(), dir: dir, miss: if ok { None } else { Some(miss) }, keeper: self.n(gk));
        if !ok && miss == "atajó" { self.pl[gk].rt += 0.5; self.pl[gk].pa += 1.0; } let n = { let pk = self.pk.as_mut().unwrap(); pk.turn = o; pk.n }; let g = self.pens.unwrap(); let falta = |k: usize| (5 - k.min(5)) as f64;
        let fin = (n[0] <= 5 && n[1] <= 5 && (g[0] > g[1] + falta(n[1]) || g[1] > g[0] + falta(n[0]))) || (n[0] == n[1] && n[0] >= 5 && g[0] != g[1]);
        if fin { ev!(self, "pens", None, f!("Definición por penales: {} {}-{} {}.", self.tn(0), g[0], g[1], self.tn(1)), ic: "🏆"); self.termina(); }
    }
    fn pens_v(&self) -> V { self.pens.map_or(Nul, |p| V::arr(vec![V::N(p[0]), V::N(p[1])])) }
    fn pk_v(&self) -> V { self.pk.as_ref().map_or(Nul, |p| { let l = |s: usize| V::arr(p.h[s].iter().map(|b| V::B(*b)).collect()); obj! { h: l(0), a: l(1) } }) }
    fn termina(&mut self) {
        self.done = true; self.state = Est8::End; self.lab = Lab::Ft; let w = self.gano();
        ev!(self, "end", None, f!("¡Final del partido! {} {}-{} {}{}.", self.tn(0), self.sc[0], self.sc[1], self.tn(1), self.pens.map_or(String::new(), |p| f!(" ({}-{} en los penales)", p[0], p[1]))), ic: "🏁", snd: "whistle", final: true);
        for s in 0..2 {
            let og = self.t[1 - s].goals; let l: Vec<usize> = self.t[s].xi.iter().chain(&self.t[s].out).copied().collect();
            for i in l { let p = &mut self.pl[i]; if !p.played { continue; } let k = mn(1.0, p.min / 70.0); if w == Some(s) { p.rt += 0.3 * k; } if w == Some(1 - s) { p.rt -= 0.15 * k; } if og == 0.0 && p.min >= 60.0 { match p.sl { Some(Arq) => { p.rt += 0.45; p.cs = 1.0; } Some(Def) => { p.rt += 0.3; p.cs = 1.0; } Some(Med) => p.rt += 0.12, _ => {} } } self.trabajo(s, i, k); }
        }
    }
    /// Lo que no sale en el relato: pases, marcas, recorrido
    fn trabajo(&mut self, s: usize, i: usize, k: f64) {
        if self.pl[i].sl == Some(Arq) { self.pl[i].rt += 0.35 * k; return; } if self.pl[i].min < 20.0 { self.pl[i].rt += 0.1 * k; return; } let (t, o) = (&self.t[s], &self.t[1 - s]); let lv = |t: &Eq| { let x = prom(&t.xi.iter().map(|i| self.pl[*i].ovr).collect::<Vec<_>>()); if x == 0.0 { 60.0 } else { x } };
        let poss = t.st.poss / mx(1.0, t.st.poss + o.st.poss) - 0.5; let sh = (t.st.shots - o.st.shots) / 24.0; let ln = match self.pl[i].sl { Some(Def) => entre(0.5 - o.st.sot * 0.06, -0.1, 0.4) - mx(0.0, o.goals - 2.0) * 0.12, Some(Med) => entre(0.3 + poss * 2.2, -0.1, 0.75), Some(Del) => entre(0.22 + sh * 0.9, -0.15, 0.6), _ => 0.0 };
        let d = k * (0.33 + ln + entre((self.pl[i].ovr - (lv(t) + lv(o)) / 2.0) / 22.0, -0.4, 0.5) + rnd().norm() * 0.32); self.pl[i].rt += d;
    }
    pub fn gano(&self) -> Option<usize> {
        let s = self.sc; if let Some(g) = self.agg { let (h, a) = (s[0] + g[0], s[1] + g[1]); if h > a { return Some(0); } if a > h { return Some(1); } } else if s[0] > s[1] { return Some(0); } else if s[1] > s[0] { return Some(1); }
        if let Some(p) = self.pens { return Some(if p[0] > p[1] { 0 } else { 1 }); } if s[0] == s[1] { None } else { Some(if s[0] > s[1] { 0 } else { 1 }) }
    }
    /// Juega hasta el final sin pausas
    pub fn corre(&mut self) { let mut n = 0; while !self.done && n < 2000 { n += 1; if self.suspended.t() { self.reanuda(); } self.sigue(); } }
    pub fn reanuda(&mut self) { if !self.suspended.t() { return; } let d = g!((self.suspended).days).n(); self.suspended = Nul; self.lab = Lab::Min(self.mm as u32); ev!(self, "info", None, f!("Se reanuda el partido {d} día{} después. Se juegan los minutos restantes.", if d > 1.0 { "s" } else { "" }), ic: "▶️", snd: "whistle"); }

    /* ---------- Un minuto de juego ---------- */
    fn minuto(&mut self) {
        let r = rnd(); for s in 0..2 { let fat = 0.62 * self.t[s].act.fat * self.fatw; for &i in &self.t[s].xi { let p = &mut self.pl[i]; p.min += 1.0; let q = if p.sl == Some(Arq) { 0.3 } else { 1.0 } * if p.age > 31.0 { 1.12 } else { 1.0 } * if p.age < 21.0 { 0.95 } else { 1.0 } * p.ord.map_or(1.0, |o| 1.0 + ORDENES[o].2[3]) * p.gasto; p.energy = mx(5.0, p.energy - fat * q); p.car += fat * q; } }
        self.recalc(); let [h, a] = &self.t; let tempo = 0.36 * pow(self.k_gol, 0.5) * self.tempow * (h.act.tempo + a.act.tempo) / 2.0 * if self.period >= 2 { 0.92 } else { 1.0 }; let ch = pow(h.m * h.act.ctl * h.fs, 1.5); let ca = pow(a.m * a.act.ctl * a.fs, 1.5); let sh = ch / (ch + ca);
        let mm = self.mm; let early = 1.0 + 2.4 * exp(-mm / 9.0); self.pm = entre(self.pm * 0.72 + r.norm() * 0.05 * early, -0.3, 0.3); let mut shp = sh + self.pm; if mm > 55.0 { shp += 0.025 * entre(self.sc[1] - self.sc[0], -2.0, 2.0); } for s in 0..2 { self.anim[s] *= 0.975; } shp = entre(shp, 0.12, 0.88); self.t[0].st.poss += shp; self.t[1].st.poss += 1.0 - shp; if self.vivo && self.t[0].tac.is_some() { self.pisa(0, shp); self.pisa(1, 1.0 - shp); }
        self.sucesos(); if r.si(tempo) { let s = if r.si(sh) { 0 } else { 1 }; self.ataque(s); } self.dirige(); self.ajusta(); self.destino();
        if g!((self.sv).forceStop).t() && !self.stop_ya { self.stop_ya = true; self.suspende(); } else if r.si(0.00001 * self.rare) { self.suspende(); }
    }
    fn agd(&self, s: usize) -> f64 { self.agg.map_or(0.0, |g| g[s] - g[1 - s]) }
    fn destino(&mut self) {
        let r = rnd(); for s in 0..2 { let q = self.fz[s]; if q == Fz::No || !((self.period == 1 && self.mm >= 76.0) || (self.period == 3 && self.mm >= 113.0)) { continue; } let d = self.sc[s] - self.sc[1 - s] + self.agd(s); if d == 0.0 && self.agg.is_some() && r.si(0.35) { continue; }
            if !(if q == Fz::Gana { d <= 0.0 } else { d >= 0.0 }) { continue; } if r.si(0.2 * (d.abs() + 1.0)) { self.gol(if q == Fz::Gana { s } else { 1 - s }, Op { tipo: Some("jugada"), forzado: true, ..Op::default() }); } }
    }
    /// Diferencia de goles de un equipo, contando el partido de ida
    fn dif(&self, s: usize) -> f64 { self.sc[s] - self.sc[1 - s] + self.agd(s) }
    /// El que pierde arriesga: ataca con más gente y se descuida atrás, cada vez más a medida que se acaba el partido
    fn apuro(&self, s: usize) -> f64 { let x = entre((self.mm - 15.0) / 60.0, 0.0, 1.0); let d = self.dif(s); if d < 0.0 { 1.0 + 0.37 * x * mn(1.5, -d) } else if d > 0.0 { 1.0 + 0.1 * x * mn(1.5, d) } else { 1.0 } }
    /// Lo que cambia con la cancha mojada o nevada
    fn mojado(&self, x: f64) -> f64 { if matches!(self.cl, Clima::Lluvioso | Clima::Nevado) { pesa(x, self.k_cli) } else { 1.0 } }
    /// Lo que cambia cuando el árbitro favorece a un equipo
    fn favor(&self, a_favor: bool, si: f64, no: f64) -> f64 { let x = if a_favor { si } else { no }; if self.k_ref == 1.0 { x } else { pow(x, self.k_ref) } }
    /// Cuánto pita: con poca influencia del árbitro deja seguir más y con mucha cobra más penales, faltas y expulsiones
    fn pita(&self) -> f64 { 0.6 + 0.4 * self.k_ref }
    fn ataque(&mut self, s: usize) {
        let r = rnd(); let o = 1 - s; let k_car = self.por_carril(s); let (a, d) = (&self.t[s], &self.t[o]); let (am, dm) = (a.act, d.act); let ratio = (a.a * am.att * a.fs * a.sun) / (d.d * dm.def * d.fs) * (1.0 + CRUCE * cruce(&am, &dm)) * self.apuro(s) * k_car; let mut q = pow(ratio, self.expo); q = if q > 1.0 { q * (1.0 + 0.15 * mn(q - 1.0, 1.5)) } else { q / (1.0 + 0.1 * mn(1.0 / q - 1.0, 1.5)) }; if q > 2.0 { q = 2.0 + (q - 2.0) * 0.45; }
        let contra = am.counter && r.si(0.3); let wq = self.mojado(0.95); let p_off = 0.06 + if dm.off { 0.09 } else { 0.0 } + dm.offp; let p_shot = entre(0.52 * sqrt(q) * wq, 0.14, 0.85);
        match r.peso(&[p_off, 0.28, 0.08, 0.11 * dm.foul, p_shot]).unwrap() {
            0 => { let l: Vec<usize> = self.t[s].xi.iter().copied().filter(|i| matches!(self.pl[*i].sl, Some(Del | Med))).collect(); let p = self.elige(&l, |i| if self.sl(i) == Del { 4.0 } else { 1.0 }).unwrap_or_else(|| self.t[s].xi[1]); self.t[s].st.off += 1.0; self.pl[p].rt -= 0.05; self.delay += 0.05;
                ev!(self, "offside", Some(s), f!("Fuera de juego de {} ({}).{}", self.n(p), self.tn(s), if dm.off { f!(" La línea adelantada de {} funcionó.", self.tn(o)) } else { String::new() }), ic: "🚩"); }
            1 => {
                if r.si(0.16) { let dg = r.si(0.5); let p = self.defensor(o); if contra { ev!(self, "chance", Some(s), f!("Contraataque peligroso de {}, pero la defensa llega a cortar.", self.tn(s)), ic: "⚡"); } else if dg && am.head > 1.2 { ev!(self, "chance", Some(s), f!("Centro peligroso de {}, {} despeja de cabeza.", self.tn(s), self.n(p)), ic: "↗️"); }
                    else { let x = r.n(3); ev!(self, "chance", Some(s), match x { 0 => f!("{} se acerca con peligro pero {} corta la jugada.", self.tn(s), self.n(p)), 1 => f!("Error defensivo de {}, pero se salva solo.", self.tn(o)), _ => f!("Gran intento de {}: {} anticipa justo a tiempo.", self.tn(s), self.n(p)) }, ic: "👀"); } }
                let p = self.defensor(o); self.pl[p].dfa += 1.0; self.pl[p].rt += 0.1; if let Some(p) = self.elige(&self.t[s].xi, |i| [0.0, 1.0, 2.5, 3.0][self.sl(i) as usize]) { self.pl[p].loss += 1.0; self.pl[p].rt -= 0.06; }
            }
            2 => self.corner(s), 3 => self.falta_ataque(s), _ => self.remate(s, q),
        }
    }
    fn remate(&mut self, s: usize, q: f64) {
        let r = rnd(); let o = 1 - s; let sh = self.goleador(s, "jugada"); self.t[s].st.shots += 1.0; let gk = self.arquero(o); let sf = pow(self.eff(sh) / 60.0, 0.9) * self.pl[sh].k[0]; let mut pg = entre(0.094 * 0.72 * pow(self.k_gol, 0.7) * sqrt(q) * sf / pow(self.t[o].g / 65.0, 0.9) * if self.g2 && self.period >= 1 { 1.18 } else { 1.0 }, 0.02, 0.55);
        let err = r.si(0.012); if err { pg = 1.0; } if r.si(pg) { self.gol(s, Op { tipo: if err { Some("errorGK") } else { None }, sh: Some(sh), contado: true, ..Op::default() }); return; }
        let w = if self.cl == Clima::Ventoso { pesa(1.3, self.k_cli) } else { 1.0 }; let x = r.peso(&[0.40, 0.30 * w, 0.20, 0.045, 0.035, 0.02]).unwrap(); if r.si(0.7) { if let Some(m) = self.asistente(s, sh) { self.pl[m].rt += 0.12; } }
        match x {
            0 => { self.t[s].st.sot += 1.0; self.pl[gk].sv += 1.0; self.pl[gk].rt += 0.15; self.pl[sh].rt += 0.12; let spec = r.si(0.32) || r.si(0.15); let y = if spec { r.n(3) } else { 9 }; let (gn, sn) = (self.n(gk), self.n(sh));
                ev!(self, "save", Some(o), match y { 0 => f!("¡Atajadón de {gn}! Le saca un tremendo remate a {sn}."), 1 => f!("¡Atajada espectacular de {gn} ante el disparo de {sn}!"), 2 => f!("¡Mano a mano! {sn} la tenía pero {gn} se la ahoga."), _ => f!("{sn} remata y {gn} se queda con la pelota.") }, ic: "🧤", spec: spec, snd: if spec { Some("cheer") } else { None });
                if spec { self.pl[gk].rt += 0.17; } if r.si(0.2) { self.corner(s); } }
            1 => { let clara = r.si(0.3); self.pl[sh].rt -= if clara { 0.15 } else { 0.03 }; let y = r.n(3); let sn = self.n(sh);
                ev!(self, "chance", Some(s), if clara { f!("¡Ocasión clara desperdiciada! {sn} {}", ["queda solo frente al arco y la manda afuera.", "define mal con todo el arco para él.", "falla un mano a mano increíble."][y]) } else { match y { 0 => f!("{sn} remata desviado."), 1 => f!("Remate de {sn} que se va por arriba del travesaño."), _ => f!("{sn} lo intenta de lejos y la pelota pasa cerca del palo.") } }, ic: "💨"); }
            2 => { let d = self.defensor(o); self.pl[d].dfa += 1.0; self.pl[d].rt += 0.15; ev!(self, "chance", Some(o), f!("{} se tira y bloquea el remate de {}.", self.n(d), self.n(sh)), ic: "🛡️"); if r.si(0.35) { self.corner(s); } }
            3 | 4 => { self.t[s].st.sot += 1.0; self.pl[sh].rt += 0.15; ev!(self, "post", Some(s), if x == 3 { f!("¡PALO! {} pega en el poste y la pelota se queda sin entrar.", self.n(sh)) } else { f!("¡TRAVESAÑO! Tremendo remate de {} que explota en la parte alta del arco.", self.n(sh)) }, ic: "🥅", snd: "post"); }
            _ => { self.t[s].st.sot += 1.0; let d = self.defensor(o); self.pl[d].dfa += 2.0; self.pl[d].rt += 0.35; ev!(self, "chance", Some(o), f!("¡Despeje sobre la línea de {}! Ya cantaban gol de {}.", self.n(d), self.n(sh)), ic: "🦸", snd: "ohh"); }
        }
    }
    fn corner(&mut self, s: usize) {
        let r = rnd(); let Some(tk) = self.pateador(s, 2).or_else(|| self.elige(&self.campo(s), |i| if self.sl(i) == Med { 4.0 } else { 1.0 } * self.pl[i].ovr)) else { return }; self.t[s].st.corners += 1.0; let oli = r.si(0.0001 * self.rare); let cab = !oli && r.si(0.075); let dice = oli || cab || r.si(0.35);
        ev!(self, "corner", Some(s), if dice { f!("Córner para {}, lo ejecuta {}.", self.tn(s), self.n(tk)) } else { f!("Córner para {}.", self.tn(s)) }, ic: "🚩"); if oli { self.gol(s, Op { tipo: Some("olimpico"), sh: Some(tk), ..Op::default() }); } else if cab { self.gol(s, Op { tipo: Some("cabeza"), ..Op::default() }); }
    }
    fn falta_ataque(&mut self, s: usize) {
        let r = rnd(); let o = 1 - s; let x = r.peso(&[0.052, 0.17, 0.778]).unwrap(); if x == 0 { let p = self.fav.map_or(1.0, |q| self.favor(q == s, 1.4, 0.5)) * self.pita(); if r.si(mn(0.95, 0.8 * p)) { let mano = r.si(0.3); self.penal(s, mano); return; } }
        let q = self.defensor(o); self.falta(o, q, Of::default()); if x == 1 { self.tiro_libre(s); }
    }
    /* ---------- Goles ---------- */
    fn gol(&mut self, s: usize, o: Op) {
        let r = rnd(); let v = 1 - s; let mut tipo = o.tipo.unwrap_or_else(|| { let h = self.t[s].act.head; ["jugada", "cabeza", "rebote", "larga", "encontra", "chilena"][r.peso(&[58.0, 12.0 * h, 7.0, 4.5, 2.3, 0.01 * self.rare * 0.0 + 0.012 * self.rare]).unwrap()] }); if let Some(q) = self.force_goal.take() { tipo = q; }
        if tipo != "encontra" { if !o.contado { self.t[s].st.shots += 1.0; } self.t[s].st.sot += 1.0; } let og = tipo == "encontra";
        let sh = match tipo { "encontra" => self.defensor(v), "penal" | "tirolibre" | "olimpico" | "errorGK" => o.sh.unwrap_or_else(|| self.goleador(s, "")), "cabeza" | "chilena" | "rebote" => self.goleador(s, tipo), _ => o.sh.unwrap_or_else(|| self.goleador(s, tipo)) };
        let as_ = if !og && !matches!(tipo, "penal" | "tirolibre" | "olimpico" | "larga") && r.si(if tipo == "rebote" { 0.35 } else { 0.72 }) { self.asistente(s, sh) } else { None };
        let dr = match tipo { "jugada" => (5.0, 17.0), "cabeza" => (2.0, 9.0), "rebote" => (1.0, 6.0), "larga" => (20.0, 34.0), "encontra" => (1.0, 8.0), "penal" => (11.0, 11.0), "tirolibre" => (17.0, 30.0), "chilena" => (5.0, 14.0), "olimpico" => (0.0, 0.0), _ => (8.0, 22.0) }; let mut dist = o.dist.unwrap_or_else(|| r.int(dr.0, dr.1)); let mut esp = "";
        if tipo == "jugada" && r.si(0.0001 * self.rare) { esp = "maradoniano"; dist = r.int(20.0, 40.0); } if tipo == "chilena" && r.si(0.5) { esp = "zlatan"; dist = r.int(17.0, 22.0); } if tipo == "tirolibre" && r.si(0.0001 * self.rare) { esp = "robertocarlos"; dist = r.int(28.0, 36.0); }
        let mut px = r.int(8.0, 92.0); let mut py = r.int(10.0, 88.0); if tipo == "penal" { px = *r.uno(&[14.0, 50.0, 86.0]); py = r.int(15.0, 75.0); } if matches!(tipo, "olimpico" | "tirolibre" | "larga") { py = r.int(60.0, 90.0); }
        let d_off = self.t[v].act.off; let mut ann = None;
        if !matches!(tipo, "penal" | "tirolibre") && !o.forzado { let mut pa = 0.04 + if d_off { 0.1 } else { 0.0 } + self.ref_err * 0.2 * if r.si(0.5) { 1.0 } else { 0.0 }; if let Some(q) = self.fav { pa *= self.favor(q == s, 0.4, 2.2); } if r.si(pa) { ann = Some(if d_off && r.si(0.7) { "offside" } else { r.uno(&["offside", "offside", "falta"]) }); } }
        if let Some(a) = ann { let fj = a == "offside"; ev!(self, "goalAnn", Some(s), if fj { f!("¡Gol anulado! {} ({}) la mandó adentro pero el asistente levanta la bandera: fuera de juego.", self.n(sh), self.tn(s)) } else { f!("¡Gol anulado! El árbitro cobra falta en ataque previa al gol de {}.", self.tn(s)) }, ic: "🚫", snd: "groan", delay: 0); self.delay += 0.5; if fj { self.t[s].st.off += 1.0; } return; }
        let mut var: Option<(bool, &'static str)> = None; if self.susp && tipo != "penal" && !o.forzado && r.si(0.2) { let an = r.si(0.4); var = Some((an, if an { r.uno(&["fuera de juego milimétrico", "falta en ataque", "la pelota no entró en su totalidad"]) } else { "sin infracciones: el gol es válido" })); self.delay += 1.4; }
        let vale = !var.is_some_and(|v| v.0); let mut antes = self.sc; antes[s] += 1.0;
        if vale {
            { let d = self.dif(s); self.sc[s] += 1.0; if d < 0.0 { self.anim[s] = 0.19; self.anim[v] = if self.t[v].tac.is_some() && self.t[v].cap == self.t[v].fiel { -0.08 } else { -0.12 }; } // el que descuenta o empata se agranda y el otro lo siente; se diluye con los minutos. En una carrera, con el capitán elegido en cancha el golpe pesa menos
                } self.t[s].goals += 1.0; if self.golden && self.period >= 2 { self.golden_end = true; } let p = &mut self.pl[sh]; if og { p.rt -= 1.6; } else { p.g += 1.0; p.rt += if p.sl == Some(Def) { 1.3 } else { 1.15 }; } if let Some(a) = as_ { self.pl[a].a += 1.0; self.pl[a].rt += 0.75; }
            if tipo == "errorGK" { let g = self.arquero(v); self.pl[g].rt -= 1.0; } for i in self.t[v].xi.clone() { if self.pl[i].sl == Some(Arq) { self.pl[i].rt -= 0.15; } }
        }
        let x = r.n(match tipo { "jugada" => 3, "cabeza" | "rebote" | "larga" => 2, _ => 1 }); let mut riv = (0.0, vec![]); if esp == "maradoniano" { let n = r.int(3.0, 6.0); let mut l = r.mezcla(&self.campo(v)); l.truncate(n as usize); riv = (n, l); } let sn = self.n(sh);
        if self.vivo {
            let mut t = match (tipo, x) {
                ("jugada", 0) => f!("¡GOOOL de {sn}! Gran jugada colectiva de {}.", self.tn(s)), ("jugada", 1) => f!("¡GOL! {sn} define con categoría tras una buena combinación."), ("jugada", _) => f!("¡GOOOL! {sn} se la manda al fondo de la red."), ("cabeza", 0) => f!("¡GOOOL de cabeza de {sn}! Se elevó más alto que todos."), ("cabeza", _) => f!("¡GOL! Cabezazo imparable de {sn}."),
                ("rebote", 0) => f!("¡GOL de {sn}! Aprovechó el rebote y empujó la pelota a la red."), ("rebote", _) => f!("¡GOL! Rebote en el área y {sn} la mete."), ("larga", 0) => f!("¡GOLAZO de {sn}! Remate de larga distancia, {dist} metros, que no pudo detener el arquero."), ("larga", _) => f!("¡GOL! Un misil de {sn} desde afuera del área."), ("encontra", _) => f!("¡Gol en contra! {sn} ({}) desvía el balón a su propia red.", self.tn(v)),
                ("penal", _) => f!("¡GOL de penal! {sn} no perdona desde los doce pasos."), ("tirolibre", _) => f!("¡GOLAZO de tiro libre de {sn}! La pelota se clavó en el ángulo."), ("chilena", _) => f!("¡GOLAZO de chilena de {sn}! Una acrobacia de otro planeta."), ("olimpico", _) => f!("¡GOL OLÍMPICO de {sn}! ¡Directo desde el córner!"), _ => f!("¡GOL! Error grosero del arquero {} y {sn} no desperdicia el regalo.", self.n(self.arquero(v))) };
            if let Some(a) = as_ { t += &f!(" Asistencia de {}.", self.n(a)); }
            let especial = match esp { "maradoniano" => { t = f!("¡GOL HISTÓRICO! {sn} sale gambeteando rivales desde mitad de cancha. ¡Un gol maradoniano!"); obj! { k: esp, n: riv.0, rivals: riv.1.iter().map(|i| self.n(*i)).collect::<Vec<S>>() } } "zlatan" => { t = f!("¡GOLAZO IMPOSIBLE! {sn} la clava de chilena desde afuera del área. ¡Digno de Zlatan!"); obj! { k: esp } } "robertocarlos" => { t = f!("¡TIRO LIBRE APOTEÓSICO! {sn} le pega con la banda externa y la pelota hace una curva imposible. ¡Roberto Carlos estaría orgulloso!"); obj! { k: esp } } _ => Nul };
            let e = self.ev("goal", Some(s), t); let vv = var.map_or(Nul, |v| obj! { annul: v.0, reason: v.1 }); s!(e.ic = "⚽"); s!(e.snd = "goal"); s!(e.scorer = sn); s!(e.sid = self.pl[sh].id); s!(e.assist = as_.map(|a| self.n(a))); s!(e.aid = as_.map(|a| self.pl[a].id)); s!(e.gtype = tipo); s!(e.dist = dist); s!(e.place = obj! { x: px, y: py }); s!(e.og = og); s!(e.special = especial); s!(e.var = vv);
            s!(e.scBefore = V::arr(vec![V::N(antes[0]), V::N(antes[1])])); s!(e.annulled = !vale); s!(e.forced = o.forzado);
        }
        if vale { self.goals.push(Gol { m: self.mm, min: self.lab, s, name: sn, pid: self.pl[sh].id, ast: as_.map(|a| self.n(a)), tipo, dist, og, esp }); self.delay += 0.45; if r.si(0.004 * self.rare) && self.decider { ev!(self, "unexp", None, "¡Avalancha en una tribuna tras el gol! Los hinchas festejan con locura y hay que esperar unos segundos.", ic: "🌊", snd: "crowd"); } }
        if let Some(q) = var { ev!(self, "var", Some(s), if q.0 { f!("🖥️ VAR: gol anulado por {}.", q.1) } else { f!("🖥️ VAR: tras revisar la jugada, el gol de {} es válido.", self.tn(s)) }, ic: "🖥️", var: obj! { annul: q.0, reason: q.1 }, pause: "var"); }
    }
    /* ---------- Penales y tiros libres ---------- */
    fn penal(&mut self, s: usize, mano: bool) {
        let r = rnd(); let o = 1 - s; let fo = self.defensor(o); let ca = self.campo(s); let mut c = vec![]; if let Some(i) = ca.iter().find(|i| self.pl[**i].id == self.t[s].cap && !self.pl[**i].red) { c.push(*i); } if let Some(i) = self.mayor(ca.iter().copied(), |i| self.pl[i].rt) { c.push(i); } let mut tk = *r.uno(if c.is_empty() { &self.t[s].xi } else { &c });
        let vic = self.elige(&ca, |i| [0.0, 0.5, 2.0, 4.0][self.sl(i) as usize]); if r.si(0.34) { if let Some(v) = vic { tk = v; } } if let Some(p) = self.pateador(s, 0) { tk = p; }
        if self.vivo { let re = if mano { f!("mano de {} dentro del área", self.n(fo)) } else { f!("falta de {} sobre {} dentro del área", self.n(fo), self.n(vic.unwrap())) }; ev!(self, "pen", Some(s), f!("¡PENAL para {}! {}{}.", self.tn(s), if mano { "M" } else { "F" }, &re[1..]), ic: "🚨", snd: "whistle", reason: &re, pause: "pen0"); }
        self.delay += 0.7; if mano { self.tarjeta(o, fo, "mano", Of::default()); } else { self.falta(o, fo, Of { quiet: true, victim: vic, ..Of::default() }); } if self.elige { self.pend = Some((s, tk)); } else { self.patada(s, tk); }
    }
    /// La ejecución del penal. En los torneos internacionales en vivo espera a que el usuario elija quién patea
    fn patada(&mut self, s: usize, tk: usize) {
        let r = rnd(); let o = 1 - s; let gk = self.arquero(o); let tk = if self.t[s].xi.contains(&tk) { tk } else { self.pateador(s, 0).or_else(|| self.mayor(self.t[s].xi.iter().copied(), |i| self.pl[i].ovr)).unwrap() }; let (tn, gn) = (self.n(tk), self.n(gk)); let mut rep: V = Nul;
        for t in 0..2 {
            let mut p = self.p_penal(tk, gk, false); if self.fz[s] != Fz::No { p = if self.fz[s] == Fz::Gana { 0.95 } else { 0.2 }; } else if self.fz[o] != Fz::No { p = if self.fz[o] == Fz::Gana { 0.2 } else { 0.95 }; }
            let res = if r.si(p) { "gol" } else { r.de(&[("atajo", 55.0), ("afuera", 30.0), ("palo", 15.0)]).unwrap() }; let dir = *r.uno(&DIRS); let anim = |res: &str, rep: &V| obj! { taker: tn, gk: gn, outcome: res, dir: dir, s: LADO[s], repeat: rep };
            if t == 0 && r.si(0.01) { let q = if r.si(0.5) { s } else { o }; let x = r.n(3); if self.vivo { rep = match x { 0 => f!("un jugador de {} invadió el área antes de tiempo", self.tn(q)), 1 => f!("el arquero {gn} se adelantó"), _ => f!("{tn} tocó dos veces la pelota") }.into(); } ev!(self, "pen", Some(s), f!("El árbitro manda a repetir el penal: {rep}."), ic: "🔁", repeat: true, penAnim: anim("repite", &rep)); self.delay += 0.4; continue; }
            if res == "gol" { self.gol(s, Op { tipo: Some("penal"), sh: Some(tk), dist: Some(11.0), ..Op::default() }); if self.vivo { for e in self.evs.lista() { if g!(e.k) == "goal" && !g!(e.penAnim).t() { s!(e.penAnim = anim(res, &rep)); } } } }
            else { self.pl[tk].rt -= 1.0; if res == "atajo" { self.pl[gk].rt += 0.9; self.pl[gk].sv += 1.0; self.pl[gk].pa += 1.0; } self.t[s].st.shots += 1.0; if res != "afuera" { self.t[s].st.sot += 1.0; }
                ev!(self, "penMiss", Some(s), match res { "atajo" => f!("¡ATAJÓ {}! {tn} falla el penal.", gn.txt().to_uppercase()), "palo" => f!("¡PALO! {tn} estrella el penal en el poste."), _ => f!("¡Increíble! {tn} la manda afuera desde los doce pasos.") }, ic: "❌", snd: if res == "palo" { "post" } else { "groan" }, penAnim: anim(res, &rep), pause: "pen"); }
            break;
        }
    }
    fn tiro_libre(&mut self, s: usize) {
        let r = rnd(); let o = 1 - s; let Some(tk) = self.pateador(s, 1).or_else(|| self.elige(&self.campo(s), |i| pow(self.eff(i) / 60.0, 2.0) * if self.sl(i) == Med { 2.0 } else { 1.0 })) else { return }; let gk = self.arquero(o); let res = if r.si(0.15 + (self.pl[tk].ovr - 70.0) * 0.002) { "gol" } else { r.de(&[("nubes", 30.0), ("barrera", 30.0), ("atajado", 15.0), ("palo", 10.0)]).unwrap() };
        let (tn, gn) = (self.n(tk), self.n(gk)); let anim = || obj! { taker: tn, gk: gn, outcome: res, s: LADO[s] };
        if res == "gol" { self.gol(s, Op { tipo: Some("tirolibre"), sh: Some(tk), ..Op::default() }); if self.vivo { for e in self.evs.lista() { if g!(e.k) == "goal" { s!(e.fkAnim = anim()); s!(e.pause = "fk"); } } } return; }
        if res == "atajado" { self.pl[gk].sv += 1.0; self.pl[gk].rt += 0.2; } self.t[s].st.shots += 1.0; if res == "atajado" || res == "palo" { self.t[s].st.sot += 1.0; }
        ev!(self, "fk", Some(s), match res { "nubes" => f!("Tiro libre peligroso de {tn}... ¡se va a las nubes!"), "barrera" => f!("Tiro libre de {tn} que se estrella en la barrera."), "atajado" => f!("Tiro libre de {tn} y {gn} se estira para atajarlo."), _ => f!("¡PALO! Tiro libre de {tn} que pega en el poste.") }, ic: "🎯", fkAnim: anim(), pause: "fk", snd: if res == "palo" { Some("post") } else { None });
    }
    /* ---------- Faltas y tarjetas ---------- */
    fn falta(&mut self, s: usize, p: usize, o: Of) {
        let r = rnd(); let v = 1 - s; self.t[s].st.fouls += 1.0; self.delay += 0.11; let Some(vic) = o.victim.or_else(|| self.elige(&self.campo(v), |i| [0.0, 1.0, 2.0, 3.0][self.sl(i) as usize])) else { return };
        let kind = r.de(&[("patada", 66.0), ("plancha", 8.0), ("empujon", 8.0), ("mano", 4.0), ("simulacion", 3.0), ("protesta", 1.5), ("rodillazo", 0.6), ("cabezazo", 0.015), ("escupitajo", 0.01)]).unwrap();
        match kind { "simulacion" => return self.tarjeta(v, vic, kind, Of::default()), "protesta" => return self.tarjeta(s, p, kind, Of::default()), "mano" => return self.tarjeta(s, p, kind, Of { victim: Some(vic), ..Of::default() }), _ => {} }
        let txt = if self.vivo { let (a, b) = (self.n(p), self.n(vic)); match kind { "patada" => f!("Falta de {a} ({}) sobre {b}: llegó a destiempo.", self.tn(s)), "plancha" => f!("Plancha de {a} sobre {b}. ¡Entrada durísima!"), "empujon" => f!("Empujón de {a} a {b}."), "rodillazo" => f!("Rodillazo de {a} a {b}."), "cabezazo" => f!("¡Cabezazo de {a} a {b}!"), _ => f!("¡{a} escupe a {b}! Increíble.") } } else { String::new() };
        self.tarjeta(s, p, kind, Of { txt: Some(txt), victim: Some(vic), quiet: o.quiet, cruda: true });
    }
    fn tarjeta(&mut self, s: usize, p: usize, kind: &'static str, o: Of) {
        let r = rnd(); let (mut py, mut pr, why): (f64, f64, &'static str) = match kind { "patada" => (0.17, 0.002, "una falta dura"), "plancha" => (0.45, 0.02, "una plancha peligrosa"), "empujon" => (0.28, 0.004, "un empujón"), "rodillazo" => (0.45, 0.12, "un rodillazo"), "mano" => (0.55, 0.01, "mano deliberada"), "simulacion" => (0.7, 0.0, "simular una falta"), "protesta" => (0.55, 0.0, "protestar"), "cabezazo" => (0.15, 0.85, "un cabezazo"), _ => (0.1, 0.95, "un escupitajo") };
        let sev = self.ref_sev * (1.0 + 0.05 * self.classic) * if self.mm <= 45.0 { 0.8 } else { 1.0 } / (1.0 + 0.09 * self.t[s].y); let bias = self.fav.map_or(1.0, |q| self.favor(q == s, 0.55, 1.5)); py *= sev * bias * self.t[s].act.foul * if self.pl[p].y == 1 { 0.5 } else { 1.0 } * self.k_card; pr *= sev * bias * self.k_card * self.pita();
        if kind == "simulacion" && !r.si(0.4) { return; } if kind == "protesta" && self.pl[p].y == 0 && !r.si(0.5) { return; } let base = o.txt.unwrap_or_default(); let roja = r.si(pr); let ama = !roja && r.si(py);
        if ama && r.si(self.ref_per * 0.3) { if !o.quiet { ev!(self, "foul", Some(s), f!("{base}{}El árbitro lo perdona con una advertencia tras los reclamos.", if base.is_empty() { "" } else { " " }), ic: "🗣️"); } return; }
        if !roja && !ama { if !o.quiet && o.cruda { if r.si(0.45) { ev!(self, "foul", Some(s), base, ic: "🦵"); } } else if kind == "mano" && !o.quiet { ev!(self, "foul", Some(s), f!("Mano de {} ({}). Falta.", self.n(p), self.tn(s)), ic: "✋"); } return; }
        let vt = || match o.victim { Some(v) if !matches!(kind, "simulacion" | "protesta" | "mano") => f!(" sobre {}", self.n(v)), _ => String::new() };
        if ama && self.pl[p].y != 1 { let vt = if self.vivo { vt() } else { String::new() }; self.pl[p].y = 1; self.t[s].y += 1.0; self.pl[p].rt -= 0.3; self.cards.push(Tar { m: self.mm, min: self.lab, s, name: self.n(p), kind: "Y", why, pid: self.pl[p].id, vic: None }); self.delay += 0.25; ev!(self, "card", Some(s), f!("🟨 Tarjeta amarilla para {} ({}) por {why}{vt}.", self.n(p), self.tn(s)), ic: "🟨", card: "Y", pname: self.n(p)); }
        else { let t = if self.vivo { if ama { f!("Segunda amarilla para {} ({}) por {why}{}. ¡Se va expulsado!", self.n(p), self.tn(s), vt()) } else { f!("🟥 ¡Roja directa para {} ({}) por {why}{}!", self.n(p), self.tn(s), vt()) } } else { String::new() }; if ama { self.pl[p].y = 2; } self.expulsa(s, p, t, if ama { "YY" } else { "R" }, why); }
    }
    fn expulsa(&mut self, s: usize, p: usize, t: String, kind: &'static str, why: &'static str) {
        let r = rnd(); self.pl[p].red = true; self.pl[p].rt -= 2.0; self.t[s].r += 1.0; self.t[s].xi.retain(|x| *x != p); self.t[s].out.push(p); self.cards.push(Tar { m: self.mm, min: self.lab, s, name: self.n(p), kind, why, pid: self.pl[p].id, vic: None }); self.delay += 0.8;
        ev!(self, "card", Some(s), t, ic: if kind == "YY" { "🟨🟥" } else { "🟥" }, card: kind, pname: self.n(p), snd: "whistle"); if self.pl[p].id == self.t[s].cap { self.cinta(s); } if r.si(0.02) { ev!(self, "argue", Some(s), f!("{} se niega a abandonar el campo y debe intervenir la seguridad.", self.n(p)), ic: "😤"); }
        if self.t[s].xi.len() < 7 { ev!(self, "stop", None, "El partido se suspende por falta de jugadores.", ic: "⛔"); } let t = &self.t[s];
        if t.auto && t.subs < t.max && r.si(0.7) || self.pl[p].sl == Some(Arq) && t.bench.iter().any(|b| self.pl[*b].pos == Some(Arq)) && t.subs < t.max { self.cambia(s, "expulsion", Some(p)); }
    }
    fn lid(&self, i: usize) -> f64 { self.pl[i].ovr + self.pl[i].age * 0.5 }
    fn cinta(&mut self, s: usize) { let vice = self.t[s].vice.and_then(|v| self.t[s].xi.iter().copied().find(|i| self.pl[*i].id == v)); let Some(c) = vice.or_else(|| self.mayor(self.t[s].xi.iter().copied(), |i| self.lid(i))) else { return }; self.t[s].cap = self.pl[c].id; ev!(self, "info", Some(s), f!("{} recibe la cinta de capitán en {}.", self.n(c), self.tn(s)), ic: "🎗️"); }
    /* ---------- Cambios ---------- */
    fn hace_cambio(&mut self, s: usize, o: usize, n: usize, reason: &'static str) -> bool {
        let Some(i) = self.t[s].xi.iter().position(|x| *x == o) else { return false }; let Some(j) = self.t[s].bench.iter().position(|x| *x == n) else { return false }; self.pl[n].sl = self.pl[o].sl; self.pl[n].ord = self.pl[o].ord; self.pl[n].carril = self.pl[o].carril; self.pl[n].played = true; self.pl[n].rt = 6.0 + rnd().norm() * 0.2;
        self.t[s].xi[i] = n; self.t[s].bench.remove(j); self.pl[o].gone = true; self.t[s].out.push(o); self.t[s].subs += 1; self.subs.push(Cam { m: self.mm, min: self.lab, s, out: self.n(o), inn: self.n(n), reason });
        ev!(self, "sub", Some(s), f!("🔄 Cambio en {}: sale {}, entra {} ({}).", self.tn(s), self.n(o), self.n(n), match reason { "tactico" => "cambio táctico", "lesion" => "por lesión", "cansancio" => "por cansancio", "expulsion" => "por la expulsión de un compañero (reorganización táctica)", "rendimiento" => "inesperado por bajo rendimiento", "manual" => "cambio del DT", _ => "" }), ic: "🔄", reason: reason, outN: self.n(o), inN: self.n(n));
        self.delay += if self.period == 1 { 0.3 } else { 0.2 }; if self.pl[o].id == self.t[s].cap { self.cinta(s); } self.recalc(); true
    }
    /// El mejor suplente para un puesto: primero los del puesto y después los de la línea más cercana. Un arquero solo entra si no queda otro
    fn suple(&self, s: usize, sl: Pos) -> Option<usize> { self.mayor(self.t[s].bench.iter().copied(), |i| self.eff_de(i) - 1000.0 * lejos(self.pl[i].pos, sl) as f64) }
    /// Naturales de cada línea entre los que están en cancha
    fn cuenta(&self, s: usize) -> [usize; 3] { let mut n = [0; 3]; for i in &self.t[s].xi { if let Some(q @ (Def | Med | Del)) = self.pl[*i].pos { n[q as usize - 1] += 1; } } n }
    /// Ningún delantero queda de defensor si hay un defensor o un mediocampista en otro puesto: se cambian el lugar
    fn acomoda(&mut self, s: usize) {
        let xi = self.t[s].xi.clone(); for (a, &i) in xi.iter().enumerate() { if self.pl[i].pos != Some(Del) || self.pl[i].sl != Some(Def) { continue; }
            let Some(j) = self.mayor(xi.iter().copied().filter(|j| matches!(self.pl[*j].pos, Some(Def | Med)) && matches!(self.pl[*j].sl, Some(Med | Del))), |j| if self.pl[j].pos == Some(Def) { 1000.0 } else { 0.0 } + self.pl[j].ovr) else { return };
            let b = self.t[s].xi.iter().position(|x| *x == j).unwrap(); let x = self.pl[i].sl; self.pl[i].sl = self.pl[j].sl; self.pl[j].sl = x; self.t[s].xi.swap(a, b); } self.recalc();
    }
    fn cambia(&mut self, s: usize, reason: &'static str, roja: Option<usize>) {
        let r = rnd(); let t = &self.t[s]; if t.subs >= t.max || t.bench.is_empty() { return; } let mal = r.si(t.err * 0.6); let ca = self.campo(s); let pos = |i: usize| self.pl[i].pos; let sl = |i: usize| self.sl(i); let menor = |l: Vec<usize>, f: &dyn Fn(usize) -> f64| self.mayor(l, |i| -f(i)); let mut dibujo = None;
        let (sale, entra) = match reason {
            "expulsion" => { let p = roja.unwrap(); if self.pl[p].sl == Some(Arq) { let n = t.bench.iter().copied().find(|b| pos(*b) == Some(Arq)); if n.is_none() { return; } (menor(ca.clone(), &|i| self.pl[i].ovr), n) } else { let q = if self.pl[p].sl == Some(Def) || t.prof == "defensivo" { Def } else { Med }; (menor(ca.iter().copied().filter(|i| matches!(sl(*i), Del | Med)).collect(), &|i| self.eff(i)), self.suple(s, q)) } }
            "cansancio" => { let o = menor(ca.clone(), &|i| self.pl[i].energy); (o, o.and_then(|o| self.suple(s, sl(o)))) }
            "rendimiento" => { let o = menor(ca.clone(), &|i| self.pl[i].rt); (o, o.and_then(|o| self.suple(s, sl(o)))) }
            _ => {
                // cambio táctico: si pierde entra uno de más arriba y si no, uno de más atrás, siempre que haya una formación donde cada uno juegue en lo suyo
                let pierde = self.dif(s) < 0.0; let hay = self.cuenta(s); let mut l = vec![]; for (o, n) in if pierde { [(Med, Del), (Def, Del), (Def, Med)] } else { [(Del, Med), (Del, Def), (Med, Def)] } { let mut c = hay; let q = &mut c[o as usize - 1]; if *q == 0 { continue; } *q -= 1; c[n as usize - 1] += 1; if t.xi.len() == 11 && t.bench.iter().any(|b| pos(*b) == Some(n)) { if let Some(f) = FORMAS.iter().find(|f| f.1 == c) { l.push((o, n, f.0)); } } }
                if t.fijo { l.clear(); } // el usuario eligió el dibujo: solo se cambia jugador por jugador
                if let Some(&(o, n, f)) = r.quiza(&l) { dibujo = Some(f); (menor(ca.iter().copied().filter(|i| pos(*i) == Some(o)).collect(), &|i| if pierde { self.eff(i) } else { self.pl[i].energy }), self.suple(s, n)) } else { let o = menor(ca.iter().copied().filter(|i| sl(*i) != if pierde { Del } else { Def }).collect(), &|i| self.pl[i].energy); (o, o.and_then(|o| self.suple(s, sl(o)))) }
            }
        };
        let (Some(o), Some(mut n)) = (sale, entra) else { return }; if mal && t.bench.len() > 1 && reason != "expulsion" { n = menor(t.bench.iter().copied().filter(|b| pos(*b) == pos(n)).collect(), &|i| self.pl[i].ovr).unwrap_or(n); } let def = reason == "expulsion" && self.pl[n].pos == Some(Def) && self.pl[roja.unwrap()].sl == Some(Def);
        self.hace_cambio(s, o, n, if reason == "half" || reason == "x" { "tactico" } else { reason }); if def { self.pl[n].sl = Some(Def); } if let Some(f) = dibujo { if self.t[s].form != f { self.formacion(s, &f.into()); ev!(self, "tactic", Some(s), f!("{} cambia el dibujo: ahora juega {f}.", self.tn(s)), ic: "📋"); } } self.acomoda(s);
    }
    /// La actitud que elige el técnico entre varias, según con qué está jugando el rival. El que sabe poco elige casi al azar
    fn mejor_act(&self, s: usize, l: &[&'static str]) -> &'static str { let r = rnd(); let ojo = 1.0 - self.t[s].err * 1.6; let ri = self.t[1 - s].prox; ordenada(&l.iter().map(|a| (*a, ojo * cruce(ACTS.iter().find(|x| x.id == *a).unwrap(), ri) + r.r() * 0.9)).collect::<Vec<_>>(), |a, b| b.1 - a.1)[0].0 }
    fn dirige(&mut self) {
        let r = rnd(); let m = self.mm;
        for s in 0..2 {
            if !self.t[s].auto { continue; } let d = self.dif(s); let puede = |x: &Self| x.t[s].subs < x.t[s].max;
            if self.period == 1 && puede(self) && (55.0..=89.0).contains(&m) && r.si(0.085) { let cans = self.campo(s).iter().any(|i| self.pl[*i].energy < 52.0); let bajo = self.t[s].xi.iter().any(|i| self.pl[*i].rt < 5.3);
                let q = r.de(&[("cansancio", if cans { 5.0 } else { 0.6 }), ("tactico", if d < 0.0 { 5.0 } else if d > 0.0 { 2.2 } else { 0.8 }), ("tiempo", if d > 0.0 && m >= 80.0 { 3.0 } else { 0.0 }), ("rendimiento", if bajo { 1.2 } else { 0.2 })]).unwrap(); if q == "tiempo" { let n = self.subs.len(); self.cambia(s, "x", None); if self.subs.len() > n { self.subs[n].reason = "tiempo"; } } else { self.cambia(s, q, None); } }
            if self.period >= 2 && puede(self) && r.si(0.05) { self.cambia(s, "cansancio", None); }
            if (m == 60.0 || m == 75.0) && self.period == 1 && self.t[s].ult < m && r.si(0.7) { let pr = self.t[s].prof; self.t[s].ult = m;
                if d < 0.0 { let a = self.mejor_act(s, if pr == "defensivo" { &["contra", "directo", "superp"] } else { &["presion", "directo", "superp", "posesion"] }); self.actitud_auto(s, a, "adelanta sus líneas: ahora juega a \"", "\"."); } else if d > 0.0 && (m >= 75.0 || pr == "defensivo") && (pr != "ofensivo" || r.si(0.4)) { let a = self.mejor_act(s, &["bajo", "repliegue", "zonal", "contra"]); self.actitud_auto(s, a, "se cierra para defender la ventaja: \"", "\"."); } }
        }
    }
    // la actitud nueva cuenta desde el próximo recálculo de fuerzas
    fn actitud_auto(&mut self, s: usize, a: &str, t1: &str, t2: &str) { if self.t[s].fijo || a == self.t[s].prox.id { return; } let x = ACTS.iter().find(|x| x.id == a).unwrap(); self.t[s].prox = x; ev!(self, "tactic", Some(s), f!("{} {t1}{}{t2}", self.tn(s), x.n), ic: "📋"); }
    /* ---------- Sucesos al azar ---------- */
    fn sucesos(&mut self) {
        let r = rnd(); let cx = 1.0 + 0.06 * self.classic; let m = self.mm;
        if r.si(0.16 * cx * self.mojado(1.1) * self.pita() * (self.t[0].act.foul + self.t[1].act.foul) / 2.0) { let s = if r.si(0.5) { 0 } else { 1 }; let p = self.elige(&self.t[s].xi, |i| [0.1, 3.0, 3.0, 1.0][self.sl(i) as usize] * if self.pl[i].y == 1 { 0.65 } else { 1.0 }).unwrap(); self.falta(s, p, Of::default()); }
        for s in 0..2 { let can = prom(&self.t[s].xi.iter().map(|i| self.pl[*i].can).collect::<Vec<_>>()); if r.si(0.0024 * (1.0 + can / 60.0) * self.k_inj * cx * self.mojado(1.2) * self.t[s].act.inj * prom(&self.t[s].xi.iter().map(|i| self.pl[*i].rie).collect::<Vec<_>>())) { self.lesion(s); } self.agrava(s); } if r.si(0.003 * (1.0 + 0.5 * self.classic)) { self.inesperado(); } if r.si(0.012 * cx) { self.discusion(); } if r.si(0.00006 * self.rare * cx) { self.pelea(); }
        if self.mega == 0.0 { self.mega = if self.classic > 0.0 && r.si(0.0001 * self.rare) { r.int(70.0, 86.0) } else { -1.0 }; } if self.mega > 0.0 && !self.mega_ya && m >= self.mega { self.mega_ya = true; self.batalla(); }
        if self.raras { if self.muerde == 0.0 { self.muerde = if r.si(MORDIDA * self.rare) { r.int(5.0, 88.0) } else { -1.0 }; } if self.muerde > 0.0 && m >= self.muerde { self.muerde = -1.0; self.mordida(); } }
        if r.si(0.0004 * self.rare) { let x = *r.uno(&[("Un perro entra a la cancha y juega con los jugadores hasta que lo atrapan.", "🐕"), ("Un gato invade el campo y se pasea por el área.", "🐈"), ("Se corta la luz de la cancha por unos instantes. Los celulares iluminan el estadio.", "💡")]); ev!(self, "unexp", None, x.0, ic: x.1); self.delay += 1.0; }
    }
    /// Sanción insólita: un jugador muerde a un rival
    fn mordida(&mut self) {
        let r = rnd(); let s = if r.si(0.5) { 0 } else { 1 }; let (Some(&p), Some(&v)) = (r.quiza(&self.campo(s)), r.quiza(&self.campo(1 - s))) else { return }; self.delay += 2.0; let t = f!("🦷 ¡INSÓLITO! {} ({}) muerde a {} y el árbitro lo expulsa con roja directa.", self.n(p), self.tn(s), self.n(v)); let n = self.cards.len(); self.expulsa(s, p, t, "R", "una mordida"); self.cards[n].vic = Some(self.n(v));
    }
    /// El que sigue jugando lesionado puede agravarse y tener que salir
    fn agrava(&mut self, s: usize) { let r = rnd(); let l: Vec<usize> = self.t[s].xi.iter().copied().filter(|i| self.pl[*i].inj).collect(); for p in l { if r.si(0.015) { self.pl[p].les = self.pl[p].les.map(|x| (x.0, true)); self.pl[p].inj = false; self.delay += 0.7; ev!(self, "injury", Some(s), f!("Se agrava la lesión de {} ({}): no puede seguir.", self.n(p), self.tn(s)), ic: "🚑"); self.sale_lesionado(s, p); } } }
    fn lesion(&mut self, s: usize) {
        let r = rnd(); let l: Vec<usize> = self.t[s].xi.iter().copied().filter(|i| self.pl[*i].sl != Some(Arq) || r.si(0.2)).collect(); let Some(p) = self.elige(&l, |i| (1.0 + self.pl[i].can / 30.0) * self.pl[i].rie) else { return }; let kind = r.peso(&[35.0, if self.mm > 60.0 { 30.0 } else { 8.0 }, 25.0, 12.0]).unwrap(); if kind == 1 && self.mm < 40.0 { return; } self.delay += 0.7; let kt = ["una molestia muscular", "un calambre", "un golpe fuerte", "un esguince"][kind]; let sin = self.t[s].subs >= self.t[s].max; self.pl[p].les = Some((kind, self.pl[p].les.is_some()));
        if r.si(0.18) || (sin && r.si(0.7)) { self.pl[p].inj = true; ev!(self, "injury", Some(s), f!("{} ({}) sufre {kt}, pero pide seguir jugando pese a estar lesionado.", self.n(p), self.tn(s)), ic: "🩹"); return; } ev!(self, "injury", Some(s), f!("Lesión en {}: {} sufre {kt} y no puede continuar.", self.tn(s), self.n(p)), ic: "🚑"); self.sale_lesionado(s, p);
    }
    fn sale_lesionado(&mut self, s: usize, p: usize) {
        let sin = self.t[s].subs >= self.t[s].max; if !sin && !self.t[s].bench.is_empty() { let sl = self.pl[p].sl; if let Some(n) = self.suple(s, sl.unwrap_or(Med)) { self.hace_cambio(s, p, n, "lesion"); self.acomoda(s); } }
        else { self.pl[p].red = false; self.t[s].xi.retain(|x| *x != p); self.t[s].out.push(p); ev!(self, "info", Some(s), f!("{} se queda con {} jugadores en cancha: no le quedan cambios.", self.tn(s), self.t[s].xi.len()), ic: "⚠️"); if self.pl[p].id == self.t[s].cap { self.cinta(s); } }
    }
    fn inesperado(&mut self) {
        let r = rnd(); let s = if r.si(0.5) { 0 } else { 1 }; let best = self.mayor(self.t[s].xi.iter().copied(), |i| self.pl[i].rt); let mut w = vec![5.0, 3.0, 3.0, 3.0, 2.5, 3.5, 2.5, 1.2, 4.0, 6.0, if self.sc[s] < self.sc[1 - s] && self.mm > 55.0 { 5.0 } else { 0.3 }];
        if best.is_some_and(|b| self.pl[b].rt > 7.8) && (self.final_ || self.decider || self.classic >= 3.0) { w.push(6.0); } let x = r.peso(&w).unwrap(); let tn = self.tn(s);
        if self.vivo { let (t, ic, snd): (String, &str, Option<&str>) = match x { 0 => ("Un hincha invade el campo y corre hasta el medio antes de ser sacado por seguridad.".into(), "🏃", None), 1 => ("Un hincha invade el campo y abraza a un jugador antes de que lo retiren.".into(), "🤗", None), 2 => ("Un hincha ingresa a la cancha para sacarse una foto con su ídolo.".into(), "🤳", None), 3 => ("Se arrojan objetos al campo desde la tribuna.".into(), "🥤", None), 4 => ("Estalla una bomba de estruendo en la tribuna.".into(), "💥", Some("bomb")), 5 => ("Se encienden bengalas en las tribunas: espectáculo de humo y color.".into(), "🧨", None),
            6 => (f!("Se despliega un trapo en la tribuna de {tn} para provocar al rival."), "🏴", None), 7 => ("Pelea entre hinchadas en las tribunas. La policía interviene.".into(), "👊", None), 8 => ("La tribuna insulta al árbitro desde hace minutos.".into(), "🗯️", None), 9 => ("La hinchada alienta con todo: el estadio se viene abajo.".into(), "📣", Some("crowd")), 10 => (f!("Los hinchas de {tn} cantan contra el entrenador."), "😡", None), _ => (f!("Los hinchas corean el nombre de {}, que está haciendo un partidazo.", self.n(best.unwrap())), "👏", Some("crowd")) }; ev!(self, "unexp", None, t, ic: ic, snd: snd); }
        self.delay += 0.4;
    }
    fn discusion(&mut self) {
        let r = rnd(); let s = if r.si(0.5) { 0 } else { 1 }; let o = 1 - s; let a = *r.uno(&self.t[s].xi); let b = *r.uno(&self.t[o].xi); let bn = if self.t[s].bench.is_empty() { a } else { *r.uno(&self.t[s].bench) }; let co = *r.uno(&self.t[s].xi); let x = r.peso(&[3.0, 2.5, 3.0, 3.0, 1.2, 3.5]).unwrap();
        if self.vivo { let c = self.tn(s); let (t, ic) = match x { 0 => (f!("{} (DT de {c}) le reclama airadamente al árbitro.", { let k = g!((self.t[s].club).coach); if k.t() { g!(k.name).txt() } else { "El técnico".into() } }), "🧑‍💼"), 1 => (f!("{}, desde el banco de {c}, discute con el cuarto árbitro.", self.n(bn)), "🪑"), 2 => (f!("{} y {} discuten entre compañeros.", self.n(a), self.n(co)), "😠"), 3 => (f!("{} y {} se empujan y se cruzan insultos. Los separan.", self.n(a), self.n(b)), "🤼"), 4 => (f!("{} provoca a la hinchada rival y se arma revuelo.", self.n(a)), "😏"), _ => (f!("{}, capitán de {c}, le reclama al árbitro por una decisión.", self.n(self.t[s].xi.iter().copied().find(|i| self.pl[*i].id == self.t[s].cap).unwrap_or(a))), "🎗️") }; ev!(self, "argue", Some(s), t, ic: ic); }
        self.delay += 0.3; if x == 3 && r.si(0.3) { let (q, k) = if r.si(0.5) { (s, a) } else { (o, b) }; if !self.pl[k].red && self.pl[k].y < 1 { self.tarjeta(q, k, "protesta", Of::default()); } }
    }
    fn batalla(&mut self) {
        let r = rnd(); self.delay += 4.0; ev!(self, "argue", None, "🥊 ¡INCREÍBLE! En pleno clásico se arma una pelea generalizada: terminan todos a las piñas en el campo.", ic: "🥊", snd: "whistle");
        for s in 0..2 { let xs: Vec<usize> = self.campo(s).into_iter().filter(|i| !self.pl[*i].red).collect(); let n = (r.int(3.0, 5.0) as usize).min(xs.len());
            for p in r.mezcla(&xs).into_iter().take(n) { if self.pl[p].red { continue; } let puede = self.t[s].xi.len() > 8;
                if puede && r.si(0.5) { let t = f!("🟥 ¡Roja directa para {} ({}) por agresión en la pelea masiva!", self.n(p), self.tn(s)); self.expulsa(s, p, t, "R", "agresión"); } else if puede && self.pl[p].y == 1 { let t = f!("Segunda amarilla para {} ({}) por la pelea. ¡Se va expulsado!", self.n(p), self.tn(s)); self.expulsa(s, p, t, "YY", "pelea"); } else if self.pl[p].y != 1 { self.ama_pelea(s, p, "participar de "); } }
            let l: Vec<usize> = self.campo(s).into_iter().filter(|i| !self.pl[*i].red && self.pl[*i].y != 1).take(2).collect(); for p in l { self.ama_pelea(s, p, ""); } }
    }
    fn ama_pelea(&mut self, s: usize, p: usize, q: &str) { self.pl[p].y = 1; self.t[s].y += 1.0; self.cards.push(Tar { m: self.mm, min: self.lab, s, name: self.n(p), kind: "Y", why: "la pelea", pid: self.pl[p].id, vic: None }); ev!(self, "card", Some(s), f!("🟨 Tarjeta amarilla para {} ({}) por {q}la pelea.", self.n(p), self.tn(s)), ic: "🟨", card: "Y", pname: self.n(p)); }
    fn pelea(&mut self) {
        let r = rnd(); ev!(self, "argue", None, "¡Se pelean ambos equipos! Hay empujones, gritos y tarjetas para todos lados.", ic: "🥊"); self.delay += 2.0; for s in 0..2 { let l = self.campo(s); if let Some(&p) = r.quiza(&l) { if !self.pl[p].red { self.tarjeta(s, p, "protesta", Of::default()); } } }
        if r.si(1.0) { let s = if r.si(0.5) { 0 } else { 1 }; let l = self.campo(s); if let Some(&p) = r.quiza(&l) { if !self.pl[p].red { let t = f!("🟥 ¡Roja directa para {} ({}) por agresión en la pelea!", self.n(p), self.tn(s)); self.expulsa(s, p, t, "R", "agresión"); } } }
    }
    fn suspende(&mut self) {
        let r = rnd(); let mut w = vec![("Estalla una bomba de estruendo en una tribuna y el árbitro detiene el partido por seguridad.", 3.0), ("Se corta la luz del estadio y el partido se frena hasta que vuelva la iluminación.", 3.0), ("Una tormenta eléctrica obliga a suspender el partido por razones de seguridad.", 2.0), ("Llega una amenaza de un grupo terrorista y el árbitro detiene el encuentro por seguridad.", 0.6)]; if matches!(self.cl, Clima::Lluvioso | Clima::Nublado) { w.push(("Una lluvia torrencial inunda la cancha y el árbitro suspende el partido.", 4.0 * self.k_cli)); }
        let re = r.de(&w).unwrap(); let d = r.de(&[(1.0, 5.0), (2.0, 3.0), (3.0, 2.0), (7.0, 1.0)]).unwrap(); let l = self.lab.txt(); self.suspended = obj! { reason: re, days: d, min: &l }; ev!(self, "stop", None, f!("⛔ PARTIDO SUSPENDIDO ({l}): {re} El encuentro se reanudará dentro de {d} día{}.", if d > 1.0 { "s" } else { "" }), ic: "⛔", snd: "whistle", susp: &self.suspended, pause: "susp");
    }
    /* ---------- Pateadores a elección ---------- */
    /// Los que todavía pueden patear en esta vuelta de la tanda: cuando patearon todos, la lista se abre de nuevo
    fn quedan(&self) -> Option<(usize, Vec<usize>, Vec<usize>)> { let p = self.pk.as_ref().filter(|_| self.state == Est8::Pens)?; let l = &p.tk[p.turn]; let i = p.n[p.turn] % l.len(); Some((p.turn, l[i..].to_vec(), l[..i].to_vec())) }
    /// A quién tiene que elegir el usuario: { k, s, l: los que pueden patear, ya: los que ya patearon }
    fn pide(&self) -> V { if !self.elige || self.done { return Nul; } let l = |l: &[usize]| V::arr(l.iter().map(|i| self.pl[*i].id.into()).collect()); if let Some((s, tk)) = self.pend { return obj! { k: "pen", s: LADO[s], l: l(&self.t[s].xi), ya: l(&[]), auto: self.pl[tk].id }; } self.quedan().map_or(Nul, |(s, a, b)| obj! { k: "tanda", s: LADO[s], l: l(&a), ya: l(&b), auto: self.pl[a[0]].id }) }
    pub fn patea_el(&mut self, id: &V) -> bool {
        if let Some((s, _)) = self.pend { let Some(i) = self.en(&self.t[s].xi, id) else { return false }; self.pend = Some((s, self.t[s].xi[i])); return true; }
        let Some((s, a, b)) = self.quedan() else { return false }; let Some(j) = self.en(&a, id) else { return false }; self.pk.as_mut().unwrap().tk[s].swap(b.len(), b.len() + j); true
    }
    /* ---------- Cambios a mano ---------- */
    fn en(&self, l: &[usize], id: &V) -> Option<usize> { l.iter().position(|i| *id == self.pl[*i].id) }
    /// Antes del saque inicial: cambia un titular por un suplente sin gastar cambios
    pub fn cambia_antes(&mut self, s: usize, o: &V, n: &V) -> bool {
        let (Some(i), Some(j)) = (self.en(&self.t[s].xi, o), self.en(&self.t[s].bench, n)) else { return false }; if self.state != Est8::Ko { return false; } let (a, b) = (self.t[s].xi[i], self.t[s].bench[j]); self.pl[b].sl = self.pl[a].sl; self.pl[b].ord = self.pl[a].ord; self.pl[b].carril = self.pl[a].carril; self.pl[b].played = true; self.pl[a].sl = None; self.pl[a].played = false; self.t[s].xi[i] = b; self.t[s].bench[j] = a;
        let ca = g!((self.t[s].club).captain); if self.t[s].cap == self.pl[a].id || ca == self.pl[b].id { self.t[s].cap = if self.en(&self.t[s].xi, &ca).is_some() { ca.s() } else { self.pl[self.mayor(self.t[s].xi.iter().copied(), |i| self.lid(i)).unwrap()].id }; } self.recalc(); true
    }
    pub fn cambio_manual(&mut self, s: usize, o: &V, n: &V) -> bool { let (Some(i), Some(j)) = (self.en(&self.t[s].xi, o), self.en(&self.t[s].bench, n)) else { return false }; if self.t[s].subs >= self.t[s].max { return false; } self.evs = V::arr(vec![]); let (a, b) = (self.t[s].xi[i], self.t[s].bench[j]); self.hace_cambio(s, a, b, "manual") }
    pub fn permuta(&mut self, s: usize, i: usize, j: usize) -> bool { let n = self.t[s].xi.len(); if i >= n || j >= n { return false; } let (a, b) = (self.t[s].xi[i], self.t[s].xi[j]); let x = self.pl[a].sl; self.pl[a].sl = self.pl[b].sl; self.pl[b].sl = x; self.t[s].xi.swap(i, j); self.ordena_carriles(); self.recalc(); true }
    pub fn actitud(&mut self, s: usize, a: &V) { self.t[s].prox = act_de(a); self.recalc(); }
    pub fn formacion(&mut self, s: usize, form: &V) {
        if forma(form).is_none() { return; } let xi = self.t[s].xi.clone(); let mut us = vec![]; let mut nx = vec![]; for sl in puestos(form).into_iter().take(xi.len()) { let l: Vec<usize> = xi.iter().copied().filter(|i| !us.contains(i)).collect(); if let Some(c) = self.mayor(l, |i| self.pl[i].ovr - 1000.0 * lejos(self.pl[i].pos, sl) as f64) { us.push(c); self.pl[c].sl = Some(sl); nx.push(c); } }
        self.t[s].xi = nx; self.t[s].form = form.clone(); self.ordena_carriles(); self.recalc();
    }
    /* ---------- Táctica del modo carrera (tactica.rs) ---------- */
    pub fn tactica(&mut self, s: usize, v: &V) { if self.t[s].tac.is_none() { return; } self.t[s].tac = Some(Tac::de(v)); self.ordena_carriles(); self.recalc(); }
    /// Carril (0 izquierda, 1 centro, 2 derecha, mirando al arco rival) e instrucción de cada uno, según el lugar que ocupa en la formación
    fn ordena_carriles(&mut self) {
        for s in 0..2 { let Some(tac) = self.t[s].tac.clone() else { continue }; let form = self.t[s].form.clone(); let xi = self.t[s].xi.clone(); if xi.len() < 11 { continue; } let mut i = 0;
            for (_, n) in lineas(forma(&form).unwrap()) { for j in 0..n { let Some(&p) = xi.get(i) else { break }; let x = (j as f64 + 0.5) / n as f64; self.pl[p].carril = if n == 1 || (n == 2 && i > 0) && form != "4-2-4" { 1 } else if x < 0.34 { 0 } else if x > 0.66 { 2 } else { 1 }; self.pl[p].ord = tac.orden(&form, i); i += 1; } } }
    }
    /// Elige por qué sector ataca y cuánto le conviene: sus jugadores de ese carril contra los que defienden enfrente. Sin táctica no cambia nada
    fn por_carril(&mut self, s: usize) -> f64 {
        let o = 1 - s; let (Some(t), Some(ro)) = (&self.t[s].tac, &self.t[o].tac) else { return 1.0 }; let calidad = |s: usize, w: &[f64; 4], q: usize| { let mut v = [0.0; 3]; let mut n = [0.0; 3]; for &i in &self.t[s].xi { let p = &self.pl[i]; let e = self.eff(i) * p.k[q] * w[self.sl(i) as usize]; v[p.carril] += e; n[p.carril] += w[self.sl(i) as usize]; } let m = v.iter().sum::<f64>() / mx(0.1, n.iter().sum()); [0usize, 1, 2].map(|c| if n[c] < 0.1 { 0.88 } else { entre(v[c] / n[c] / mx(1.0, m), 0.8, 1.2) }) };
        let (qa, qd) = (calidad(s, &WA, 0), calidad(o, &WD, 1)); let b = t.carriles(); let c = rnd().peso(&[0usize, 1, 2].map(|c| b[c] * qa[c] * qa[c])).unwrap(); let e = 2 - c; let refu = match ro.ref_ { Some(x) if x == e => 1.08, Some(_) => 0.965, None => 1.0 };
        self.t[s].car[c] += 1.0; if self.vivo { for _ in 0..5 { self.marca(s, 0.8, 0.08, c); } } entre(pow(qa[c] / (qd[e] * refu), 0.6), 0.84, 1.18)
    }
    /// Mapa de calor: 12 columnas (del arco propio al rival) por 8 filas (de izquierda a derecha)
    fn marca(&mut self, s: usize, x: f64, dx: f64, c: usize) { let r = rnd(); let x = entre(x + r.norm() * dx, 0.0, 0.999); let y = entre((c as f64 + 0.5) / 3.0 + r.norm() * 0.11, 0.0, 0.999); let m = &mut self.t[s].mapa; if m.is_empty() { m.resize(96, 0.0); } m[(y * 8.0) as usize * 12 + (x * 12.0) as usize] += 1.0; }
    /// Por dónde anduvo un equipo este minuto: depende de cuánto tuvo la pelota, de su línea, su presión y su mentalidad
    fn pisa(&mut self, s: usize, sh: f64) { let Some(t) = &self.t[s].tac else { return }; let w = t.carriles(); let x = 0.45 + (sh - 0.5) * 0.35 + 0.05 * t.x[0] + 0.03 * t.x[4] + 0.05 * t.x[6]; for _ in 0..if rnd().si(sh) { 4 } else { 2 } { let c = rnd().peso(&w).unwrap(); self.marca(s, x, 0.19, c); } }
    /// El técnico rival mira el partido cada tanto y corrige. El de más experiencia lo ve antes
    fn ajusta(&mut self) {
        if self.period > 1 || self.mm < 18.0 { return; } for s in 0..2 { if !self.t[s].tac.as_ref().is_some_and(|t| t.ia) || !rnd().si(0.11 * (1.0 - self.t[s].err * 2.0)) { continue; }
            let c = self.campo(s); let (a, b) = (self.t[s].st.poss, self.t[1 - s].st.poss); let m = Mira { min: self.mm, dif: self.dif(s), pil: prom(&c.iter().map(|i| self.pl[*i].energy).collect::<Vec<_>>()), car: self.t[1 - s].car, usa: self.t[s].car, poss: a / mx(1.0, a + b) }; let r = self.t[1 - s].tac.clone().unwrap();
            if let Some(x) = self.t[s].tac.as_mut().and_then(|t| tactica::adapta(t, &r, &m)) { self.t[s].tac.as_mut().unwrap().v.set("n", V::N(m.min)); self.recalc(); ev!(self, "tactic", Some(s), f!("{} {x}.", self.tn(s)), ic: "📋", tac: x); } }
    }
    /// Probabilidad de convertir un penal. En una carrera también cuentan la pegada, las piernas, el arquero y, en una tanda, los nervios de los más jóvenes
    fn p_penal(&self, tk: usize, gk: usize, tanda: bool) -> f64 {
        let (a, b) = (&self.pl[tk], &self.pl[gk]); let mut p = 0.76 + (a.ovr - b.ovr) * 0.002; if self.t[0].tac.is_some() { p += (a.k[0] - 1.0) * 0.6 + (a.energy - 60.0) * 0.0008 - (b.k[1] - 1.0) * 0.6 + match a.sl { Some(Def) => -0.03, Some(Arq) => -0.06, Some(Del) => 0.02, _ => 0.0 } + if tanda { if a.age < 21.0 { -0.04 } else if a.age > 29.0 { 0.015 } else { 0.0 } } else { 0.0 }; } entre(p, 0.55, 0.9)
    }
    /// Orden de la tanda que eligió el usuario. Los que no nombra quedan detrás, como estaban
    pub fn orden_penales(&mut self, s: usize, ids: &V) -> bool { let l = ids.ids(); let pl = &self.pl; let Some(k) = self.pk.as_mut() else { return false }; let ya = k.n[s].min(k.tk[s].len()); k.tk[s][ya..].sort_by_key(|i| l.iter().position(|x| *x == pl[*i].id).unwrap_or(l.len())); true }
    /* ---------- Resumen y reflejo en la interfaz ---------- */
    fn goles_v(&self) -> V { V::arr(self.goals.iter().map(|g| { let o = obj! { m: g.m, min: g.min.txt(), s: LADO[g.s], name: g.name, pid: g.pid, ast: g.ast, type: g.tipo, dist: g.dist, og: g.og, pen: g.tipo == "penal" }; if !g.esp.is_empty() { s!(o.esp = g.esp); } o }).collect()) }
    fn tarjetas_v(&self) -> V { V::arr(self.cards.iter().map(|c| obj! { m: c.m, min: c.min.txt(), s: LADO[c.s], name: c.name, kind: c.kind, why: c.why, pid: c.pid, vic: c.vic }).collect()) }
    fn cambios_v(&self) -> V { V::arr(self.subs.iter().map(|c| obj! { m: c.m, min: c.min.txt(), s: LADO[c.s], out: c.out, inn: c.inn, reason: c.reason }).collect()) }
    pub fn resumen(&self) -> V {
        let mut l: Vec<(usize, usize, f64)> = vec![]; for s in 0..2 { for &i in self.t[s].xi.iter().chain(&self.t[s].out) { if self.pl[i].played { l.push((s, i, entre(red(self.pl[i].rt * 10.0) / 10.0, 1.0, 10.0))); } } } let w = self.gano();
        let jv = |x: &(usize, usize, f64), o: V| { let p = &self.pl[x.1]; s!(o.pid = p.id); s!(o.name = p.name); s!(o.nat = &p.nat); s!(o.pos = &p.pv); s!(o.s = LADO[x.0]); s!(o.rt = x.2); s!(o.g = p.g); s!(o.a = p.a); s!(o.sv = p.sv); if p.pa > 0.0 { s!(o.pa = p.pa); } s!(o.dfa = p.dfa); s!(o.min = p.min); s!(o.cs = p.cs); s!(o.red = p.red); s!(o.car = red(p.car * 10.0) / 10.0); s!(o.age = p.age); o };
        let mut mv: Option<(usize, f64)> = None; for (n, x) in l.iter().enumerate() { let p = &self.pl[x.1]; let q = x.2 + if w == Some(x.0) { 0.4 } else { 0.0 } + p.g * 0.22 + p.a * 0.1 - if p.red { 3.0 } else { 0.0 }; if mv.is_none_or(|m| q > m.1) { mv = Some((n, q)); } }
        let [h, a] = &self.t; let poss = red(h.st.poss / mx(1.0, h.st.poss + a.st.poss) * 100.0); let est = |t: &Eq, p: f64| obj! { shots: t.st.shots, sot: t.st.sot, corners: t.st.corners, fouls: t.st.fouls, off: t.st.off, poss: p, y: t.y, r: t.r };
        obj! { hid: &h.id, aid: &a.id, hn: h.name, an: a.name, hg: self.sc[0], ag: self.sc[1], pens: self.pens_v(), et: self.et, w: lado(w), goals: self.goles_v(), cards: self.tarjetas_v(), subs: self.cambios_v(), les: V::arr(l.iter().filter_map(|x| { let p = &self.pl[x.1]; p.les.map(|(kind, ag)| obj! { pid: p.id, s: LADO[x.0], name: p.name, kind: kind, ag: ag, age: p.age, can: p.can }) }).collect()), mvp: mv.map(|m| { let x = &l[m.0]; jv(x, obj! { club: self.t[x.0].name, cid: &self.t[x.0].id }) }), att: &self.att, stad: g!((self.st).name), ref: g!((self.refe).name), weather: &self.weather, kind: g!((self.venue).kind),
            stats: obj! { h: est(h, poss), a: est(a, 100.0 - poss) }, players: V::arr(l.iter().map(|x| jv(x, V::obj())).collect()), ctx: &self.ctx }
    }
    /// Copia el estado al objeto que mira la interfaz. Los jugadores conservan su objeto durante todo el partido
    pub fn refleja(&mut self, o: &V) {
        if !g!(o.T).t() { let d = V::obj(); s!(o.T = &d); for s in 0..2 { let v = obj! { s: LADO[s], club: &self.t[s].club }; self.t[s].v = v.clone(); d.set(LADO[s], v); } s!(o.S = &self.sv); s!(o.ctx = &self.ctx); s!(o.venue = &self.venue); s!(o.st = &self.st); s!(o.att = &self.att); s!(o.ref = &self.refe); s!(o.weather = &self.weather); s!(o.sunTeam = lado(self.sun)); s!(o.agg = g!((self.ctx).agg).o(Nul)); s!(o.etm = self.etm as f64); s!(o.log = &self.log); s!(o.real = self.real); s!(o.golden = self.golden); s!(o.needWinner = self.need); s!(o.susp = self.susp); s!(o.favored = lado(self.fav)); let _ = self.ref_bias; }
        for p in &mut self.pl { let nuevo = p.v.nada(); if nuevo { p.v = obj! { id: p.id, name: p.name, age: p.age, nat: &p.nat, pos: &p.pv, ovr: p.ovr, form: p.form }; } let v = &p.v; s!(v.sl = p.sl.map(Pos::txt)); s!(v.energy = p.energy); s!(v.y = p.y as f64); s!(v.red = p.red); s!(v.inj = if p.inj { 1 } else { 0 }); s!(v.rt = p.rt); s!(v.g = p.g); s!(v.a = p.a); s!(v.sv = p.sv); if p.pa > 0.0 { s!(v.pa = p.pa); } s!(v.dfa = p.dfa); s!(v.min = p.min); s!(v.played = p.played); s!(v.cs = p.cs); s!(v.loss = p.loss); s!(v.gone = p.gone); }
        for t in &self.t { let v = &t.v; let l = |l: &[usize]| V::arr(l.iter().map(|i| self.pl[*i].v.clone()).collect()); s!(v.form = &t.form); s!(v.att = t.prox.id); s!(v.xi = l(&t.xi)); s!(v.bench = l(&t.bench)); s!(v.out = l(&t.out)); s!(v.subs = t.subs as f64); s!(v.maxSubs = t.max as f64); s!(v.goals = t.goals); s!(v.y = t.y); s!(v.r = t.r); s!(v.auto = t.auto); s!(v.capId = t.cap); if let Some(x) = &t.tac { s!(v.tac = &x.v); s!(v.car = arr![t.car[0], t.car[1], t.car[2]]); s!(v.mapa = V::arr(t.mapa.iter().map(|x| V::N(*x)).collect())); } s!(v.startSl = &t.start); s!(v.st = obj! { shots: t.st.shots, sot: t.st.sot, corners: t.st.corners, fouls: t.st.fouls, off: t.st.off, poss: t.st.poss }); }
        s!(o.sc = obj! { h: self.sc[0], a: self.sc[1] }); s!(o.state = match self.state { Est8::Ko => "ko", Est8::Play => "play", Est8::Between => "between", Est8::Pens => "pens", Est8::End => "end" }); s!(o.curLab = self.lab.txt()); s!(o.mm = self.mm); s!(o.period = self.period); s!(o.done = self.done); s!(o.et = self.et); s!(o.suspended = &self.suspended); s!(o.pens = self.pens_v()); s!(o.goals = self.goles_v()); s!(o.cards = self.tarjetas_v()); s!(o.subsLog = self.cambios_v());
        let pk = self.pk_v(); if let Some(p) = &self.pk { s!(pk.turn = LADO[p.turn]); s!(pk.first = LADO[p.first]); if self.t[0].tac.is_some() { for s in 0..2 { pk.set(if s == 0 { "oh" } else { "oa" }, V::arr(p.tk[s].iter().map(|i| self.pl[*i].id.into()).collect())); } } s!(pk.kicks = obj! { h: p.n[0], a: p.n[1] }); } s!(o.pk = pk); s!(o.pide = self.pide());
    }
    pub fn paso(&self) -> V { obj! { evs: &self.evs, pause: self.pausa, done: self.done } }
}
/// Simula un partido completo al instante
pub fn al_toque(q: &V) -> V { let mut m = Partido::nuevo(q, false); m.corre(); let r = m.resumen(); s!(r.match = Nul); r }
