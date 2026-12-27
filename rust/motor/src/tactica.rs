//! Modo carrera: ataque, defensa y pase de cada jugador, y la táctica detallada de cada equipo.
//!
//! Solo actúa en una carrera (los dos lados del partido traen `tac`). Sin táctica, todos los multiplicadores valen 1 y el partido es el de siempre.
use crate::{azar::*, base::*, economia::huella, partido::*, valor::*};
use crate::{arr, g, k, obj, s};
use Pos::*;

/* ---------- Ataque, defensa y pase, de 1 a 99 ---------- */
/// Cuánto se aleja cada puesto de su media en ataque, defensa y pase
const PERFIL: [[f64; 3]; 4] = [[-48.0, 0.0, -20.0], [-22.0, 0.0, -9.0], [-7.0, -9.0, 0.0], [0.0, -28.0, -10.0]];
/// Lo que más pesa en cada puesto: ahí el jugador vale casi lo mismo que su media
const FUERTE: [usize; 4] = [1, 1, 2, 0];
/// Cuánto se aparta un jugador de lo normal para su puesto en ataque, defensa y pase. Sale de su nombre: es siempre igual, y la media sigue siendo la que manda
fn gusto(nombre: &str, pos: Option<Pos>) -> [f64; 3] { let p = pos.unwrap_or(Med) as usize; let h = huella(nombre) as u64; [0usize, 1, 2].map(|i| { let x = (h.wrapping_mul(0x9E37_79B9_7F4A_7C15).rotate_left(21 * i as u32) >> 40) % 2001; (x as f64 / 1000.0 - 1.0) * if FUERTE[p] == i { 2.0 } else { 9.0 } }) }
pub struct Atr { pub v: [f64; 3], pub k: [f64; 3], pub sec: Option<Pos> }
/// v: los tres valores. k: por cuánto se multiplica lo que aporta a cada línea. sec: el otro puesto donde se defiende bien
fn atributos(nombre: &str, pos: Option<Pos>, ovr: f64) -> Atr {
    let d = gusto(nombre, pos); let p = pos.unwrap_or(Med); let pf = PERFIL[p as usize]; let sec = match p { Def if d[2] > 4.0 => Some(Med), Del if d[2] > 4.0 => Some(Med), Med if d[0] > 4.0 && d[0] >= d[1] => Some(Del), Med if d[1] > 4.0 => Some(Def), _ => None };
    Atr { v: [0usize, 1, 2].map(|i| red(entre(ovr + pf[i] + d[i], 1.0, 99.0))), k: d.map(|x| 1.0 + x / mx(40.0, ovr)), sec }
}
/// Lo mismo para un jugador, con lo que ganó entrenando (`at`: ataque, defensa y pase)
pub fn atr_de(p: &V) -> Atr { let o = g!(p.ovr).n(); let mut x = atributos(g!(p.name).s().txt(), Pos::de(&g!(p.pos)), o); let at = g!(p.at); if at.t() { for i in 0..3 { let d = at.get(i).no(0.0); x.v[i] = red(entre(x.v[i] + d, 1.0, 99.0)); x.k[i] += d / mx(40.0, o); } } x }
/// Para la interfaz: por cada jugador, { a, d, p, sec }
pub fn lista(l: &V) -> V { l.lista().iter().map(|p| { let x = atr_de(p); obj! { a: x.v[0], d: x.v[1], p: x.v[2], sec: x.sec.map(Pos::txt) } }).collect::<Vec<V>>().into() }
/// Rendimiento en un puesto, contando el puesto secundario
pub fn k_sec(pos: Option<Pos>, sec: Option<Pos>, sl: Option<Pos>) -> f64 { if sec.is_some() && sec == sl { 0.95 } else { k_puesto(pos, sl) } }
/// Ataque, defensa y pase de un equipo: nueve partes de los titulares, cada uno en el puesto que ocupa, y una de los cinco mejores suplentes
pub fn equipo(form: &V, xi: &V, banco: &V) -> V {
    let sl = puestos(form); let mut t = [0.0; 3]; let mut w = [0.0; 3];
    for (i, p) in xi.lista().iter().enumerate() { let Some(&q) = sl.get(i) else { break }; let x = atr_de(p); let kp = k_sec(Pos::de(&g!(p.pos)), x.sec, Some(q)); let pe = match q { Arq => [0.0, 1.6, 0.1], _ => [WA[q as usize], WD[q as usize], WM[q as usize]] }; for j in 0..3 { t[j] += x.v[j] * kp * pe[j]; w[j] += pe[j]; } }
    let mut b: Vec<(f64, [f64; 3])> = banco.lista().iter().map(|p| (g!(p.ovr).n(), atr_de(p).v)).collect(); ordena(&mut b, |a, b| b.0 - a.0); b.truncate(5);
    let r = [0usize, 1, 2].map(|j| { let x = t[j] / mx(0.1, w[j]); let mut z: Vec<f64> = b.iter().map(|y| y.1[j]).collect(); ordena(&mut z, |a, b| b - a); z.truncate(3); if z.is_empty() { x } else { x * 0.9 + prom(&z) * 0.1 } }); arr![red(r[0]), red(r[1]), red(r[2])]
}

/* ---------- La táctica ---------- */
/// Los siete controles, de -2 a 2 en la interfaz
pub const EJES: [&str; 7] = ["lin", "pos", "rit", "anc", "pre", "int", "men"];
/// Instrucciones por jugador: id, puesto, cuánto cambia su aporte en ataque, medio y defensa, su cansancio, sus goles y sus asistencias
pub static ORDENES: [(&str, Pos, [f64; 6]); 10] = [
    ("atras", Def, [-0.08, -0.05, 0.08, -0.04, 0.5, 0.7]), ("sube", Def, [0.15, 0.1, -0.15, 0.08, 1.4, 1.5]),
    ("cubre", Med, [-0.2, 0.0, 0.25, 0.0, 0.5, 0.7]), ("llega", Med, [0.25, -0.05, -0.15, 0.08, 1.5, 0.9]), ("arma", Med, [-0.05, 0.2, -0.1, 0.04, 0.8, 1.5]),
    ("presiona", Del, [-0.05, 0.1, 0.1, 0.1, 0.9, 1.0]), ("area", Del, [0.08, -0.12, -0.05, -0.04, 1.35, 0.6]), ("baja", Del, [-0.15, 0.3, 0.0, 0.03, 0.65, 1.5]),
    ("corto", Arq, [0.0, 0.0, 0.0, 0.0, 1.0, 1.0]), ("largo", Arq, [0.0, 0.0, 0.0, 0.0, 1.0, 1.0]),
];
#[derive(Clone)]
pub struct Tac { pub x: [f64; 7], con: f64, foco: usize, mar: f64, pub ref_: Option<usize>, pub ia: bool, ya: u32, pub v: V }
const LADOS: [&str; 3] = ["izq", "centro", "der"];
impl Tac {
    pub fn de(v: &V) -> Tac {
        let x = EJES.map(|e| entre(v.get(e).no(0.0), -2.0, 2.0) / 2.0); let id = |q: V| q.s(); let co = id(g!(v.con)); let fo = id(g!(v.foco)); let ma = id(g!(v.mar)); let re = id(g!(v.ref));
        Tac { x, con: match co.txt() { "corto" => -1.0, "largo" => 1.0, _ => 0.0 }, foco: match fo.txt() { "bandas" => 1, "centro" => 2, "izq" => 3, "der" => 4, _ => 0 }, mar: match ma.txt() { "hombre" => 1.0, "zonal" => -1.0, _ => 0.0 }, ref_: LADOS.iter().position(|l| *l == re.txt()), ia: g!(v.ia).t(), ya: 0, v: v.clone() }
    }
    /// Instrucción del que ocupa un lugar de la formación
    pub fn orden(&self, form: &V, i: usize) -> Option<usize> { let o = g!((self.v).ins).sub(form).sub(i); if !o.t() { return None; } let q = *puestos(form).get(i)?; ORDENES.iter().position(|x| o == x.0 && x.1 == q) }
    /// Cuánto se busca cada carril
    pub fn carriles(&self) -> [f64; 3] { let a = self.x[3]; let mut w = [0.3 + 0.06 * a, 0.4 - 0.12 * a, 0.3 + 0.06 * a]; match self.foco { 1 => { w[0] *= 1.4; w[2] *= 1.4; } 2 => w[1] *= 1.8, 3 => w[0] *= 2.2, 4 => w[2] *= 2.2, _ => {} } w }
    /// Cada reacción pasa una sola vez por partido
    fn una(&mut self, n: u32) -> bool { let b = 1 << n; if self.ya & b != 0 { return false; } self.ya |= b; true }
    /// Cambia un control y deja anotado el valor nuevo
    fn mueve(&mut self, i: usize, d: f64) -> bool { let n = entre(self.x[i] + d / 2.0, -1.0, 1.0); if n == self.x[i] { return false; } self.x[i] = n; self.v.set(EJES[i], V::N(n * 2.0)); true }
}
/// La actitud elegida con los retoques de la táctica propia y lo que le hace la del rival.
/// Cada control da algo y saca algo: en equipos iguales ninguno gana solo y lo que conviene depende del rival (lo mide tests/tactica.mjs)
pub fn aplica(a: &Act, t: &Tac, r: &Tac, arq: f64) -> Act {
    let [lin, pos, rit, anc, pre, int, men] = t.x; let [rlin, _, rrit, ranc, rpre, ..] = r.x; let mas = |x: f64| mx(0.0, x); let con = entre(t.con + arq, -1.0, 1.0); let (corto, largo) = (mas(-con), mas(con)); let directo = mn(1.0, largo * 0.7 + mas(-pos) * 0.5);
    let att = 1.0 + 0.115 * men + 0.035 * rit + 0.02 * pre - 0.11 * pos + 0.035 * largo + 0.015 * anc + 0.24 * mas(rlin) * directo + 0.055 * mas(rit) * mas(rpre) - 0.06 * mas(rpre) * corto + 0.05 * mas(anc) * mas(-ranc) - 0.04 * mas(-anc) * mas(-ranc);
    let ctl = 1.0 + 0.07 * pos - 0.018 * rit + 0.035 * pre + 0.015 * int + 0.005 * corto + 0.012 * lin - 0.01 * men;
    let def = 1.0 - 0.105 * men - 0.055 * lin + 0.025 * int - 0.025 * anc + 0.035 * t.mar - 0.05 * mas(t.mar) * mas(rrit) - 0.045 * pre;
    Act { att: a.att * att, ctl: a.ctl * ctl, def: a.def * def, fat: a.fat * (1.0 + 0.08 * pre + 0.09 * int + 0.04 * rit + 0.05 * t.mar - 0.03 * pos), tempo: a.tempo * (1.0 + 0.04 * rit + 0.08 * men - 0.03 * pos), head: a.head * (1.0 + 0.25 * largo + 0.15 * anc - 0.15 * corto), foul: a.foul * (1.0 + 0.12 * int + 0.08 * pre + 0.08 * t.mar), offp: mx(-0.04, 0.035 * lin), inj: 1.0 + 0.15 * int + 0.08 * pre, ..*a }
}

/* ---------- Lo que lleva cada lado al partido ---------- */
/// En una carrera suma a los dos lados su táctica. La propia es la que dejó el usuario; la de los demás sale de la idea de su técnico
pub fn pone(x: &V) {
    let car = g!((db()).car); if !car.t() { return; } let nivel = |q: &V| prom(&medias(&g!(q.club.players))); let n = [nivel(&g!(x.h)), nivel(&g!(x.a))];
    for i in 0..2 {
        let q = x.get(["h", "a"][i]); let id = g!(q.club.id); let t = if id == g!(car.club) { let t = { let t = g!(car.tac); if t.t() { t.clona() } else { obj! {} } }; let mo = g!(car.mor); if mo.t() { s!(t.mor = mo); } let pa = car.sub(k!("en")).sub(k!("par")); if pa.t() { s!(t.par = pa); } let ro = g!(car.rol); if ro.t() { if let Some((v, _)) = ro.pares().into_iter().find(|x| x.1 == "vic") { s!(t.vice = v.txt()); } } t } else { idea(&q, n[i] - n[1 - i]) }; s!(q.tac = t);
    }
}
/// La táctica de un técnico: sigue a la actitud que eligió, a su perfil y a la diferencia de nivel. Los de poca experiencia tocan más cosas al azar
fn idea(q: &V, dif: f64) -> V {
    let r = rnd(); let co = crate::dt::dt(&g!(q.club)); let mut x = [0.0f64; 7]; let (mut con, mut foco, mut mar) = ("mixto", "", "mixta"); let at = g!(q.att).s();
    match at.txt() { "posesion" => { x[1] = 1.0; con = "corto"; } "presion" => { x[4] = 1.0; x[5] = 1.0; x[0] = 1.0; } "directo" => { con = "largo"; x[1] = -1.0; } "contra" => { con = "largo"; x[2] = 1.0; x[0] = -1.0; } "superp" => { foco = "bandas"; x[3] = 1.0; } "repliegue" => { x[0] = -1.0; x[4] = -1.0; } "zonal" => mar = "zonal", "bajo" => { x[0] = -2.0; x[4] = -1.0; x[6] = -1.0; } _ => x[0] = 1.0 }
    if g!(co.prof) == "ofensivo" { x[6] += 1.0; } else if g!(co.prof) == "defensivo" { x[6] -= 1.0; } if dif < -6.0 { x[6] -= 1.0; x[0] -= 1.0; } else if dif > 6.0 { x[6] += 1.0; }
    let er = crate::dt::k_err(&g!(co.exp)); for v in &mut x { if r.si(0.12 + er) { *v += if r.si(0.5) { 1.0 } else { -1.0 }; } } let o = obj! { con: con, foco: foco, mar: mar, ref: "", ia: true }; for (i, e) in EJES.iter().enumerate() { o.set(*e, V::N(entre(x[i], -2.0, 2.0))); } o
}

/* ---------- El rival se adapta ---------- */
/// Lo que un técnico ve del partido
pub struct Mira { pub min: f64, pub dif: f64, pub pil: f64, pub car: [f64; 3], pub usa: [f64; 3], pub poss: f64 }
/// Corrige la táctica según cómo viene el partido y qué hace el rival. Devuelve qué cambió, para contarlo
pub fn adapta(t: &mut Tac, r: &Tac, m: &Mira) -> Option<&'static str> {
    let tot: f64 = m.car.iter().sum(); let (i, top) = (0..3).map(|i| (i, m.car[i])).fold((0, -1.0), |a, b| if b.1 > a.1 { b } else { a }); let espejo = 2 - i;
    if tot >= 7.0 && top / tot > 0.52 && t.ref_ != Some(espejo) { t.ref_ = Some(espejo); s!((t.v).ref = LADOS[espejo]); return Some(["refuerza su sector izquierdo", "se cierra por el centro", "refuerza su sector derecho"][espejo]); }
    if m.dif < 0.0 && m.min >= 58.0 && t.una(0) && t.mueve(6, 1.0) { t.mueve(4, 1.0); return Some("sale a buscar el partido con más gente en ataque"); }
    if m.dif > 0.0 && m.min >= 70.0 && t.una(1) && t.mueve(6, -1.0) { t.mueve(0, -1.0); return Some("se repliega para cuidar la ventaja"); }
    if m.pil < 58.0 && t.x[4].max(t.x[5]) > 0.0 && t.una(2) { t.mueve(4, -1.0); t.mueve(5, -1.0); return Some("baja la presión: su equipo está cansado"); }
    if r.x[4] > 0.4 && t.con < 1.0 { t.con = 1.0; s!((t.v).con = "largo"); return Some("empieza a saltear la presión con pelotazos"); }
    if r.x[0] > 0.4 && t.x[2] < 0.5 && t.una(3) && t.mueve(2, 1.0) { return Some("busca la espalda de la defensa con ataques rápidos"); }
    if r.x[3] < -0.4 && t.x[3] < 0.5 && t.una(4) && t.mueve(3, 1.0) { return Some("abre la cancha para atacar por afuera"); }
    if m.poss < 0.4 && m.min >= 30.0 && t.una(5) && t.mueve(5, 1.0) { return Some("sube la intensidad para recuperar la pelota"); }
    let ut: f64 = m.usa.iter().sum(); if ut >= 8.0 && t.foco != 0 && m.dif <= 0.0 { t.foco = 0; s!((t.v).foco = ""); return Some("empieza a atacar por todos los sectores"); } None
}
