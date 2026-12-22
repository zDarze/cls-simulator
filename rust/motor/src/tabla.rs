//! Funciones que el motor ofrece a la interfaz.
use crate::{base::*, partido::*, valor::*};
use crate::{g, k, obj};
use std::collections::HashMap;

pub type Fun = fn(&[V]) -> V;
static VIVOS: Unico<Option<HashMap<u32, Partido>>> = Unico::new(None);
static SIG: Unico<u32> = Unico::new(1);
fn vivos() -> &'static mut HashMap<u32, Partido> { VIVOS.get().get_or_insert_with(HashMap::new) }
fn con(a: &[V], f: impl FnOnce(&mut Partido) -> V) -> V { let m = vivos().get_mut(&(a[0].i() as u32)).expect("ese partido ya no está abierto"); let r = f(m); m.refleja(&a[1]); r }
fn ld(v: &V) -> usize { if *v == "h" { 0 } else { 1 } }

pub static TABLA: &[(&str, Fun)] = &[
    ("raiz", |a| { pone_raiz(a[0].clone()); U }),
    ("forceMedia", |a| { fuerza_media(&a[0], a[1].n()); U }), ("genSquad", |a| plantel(a[0].n(), &a[1], crate::azar::rnd())), ("genCoach", |a| tecnico(a[0].n(), &a[1], crate::azar::rnd())), ("nameFor", |a| nombre(&a[0], crate::azar::rnd())), ("ensureLineup", |a| { completa_once(&a[0]); U }),
    ("autoSetup", |a| plan_auto(&a[0])), ("coachPlan", |a| plan_dt(&a[0])), ("sideSetup", |a| planteo(&a[0])), ("attendance", |a| aforo(&a[0], &a[1], &a[2], &a[3])), ("rollWeather", |a| sortea_clima(&a[0])), ("rollRef", |_| sortea_arbitro()), ("prepareSetup", |a| prepara(&a[0], &a[1], &a[2])), ("quickSim", |a| al_toque(&a[0])),
    ("m_nuevo", |a| { let mut m = Partido::nuevo(&a[0], true); m.refleja(&a[1]); let i = *SIG.get(); *SIG.get() += 1; vivos().insert(i, m); (i as f64).into() }), ("m_suelta", |a| { vivos().remove(&(a[0].i() as u32)); U }), ("m_vivos", |_| vivos().len().into()),
    ("m_next", |a| con(a, |m| { m.sigue(); m.paso() })), ("m_resume", |a| con(a, |m| { m.reanuda(); g!((m.paso()).evs) })), ("m_run", |a| con(a, |m| { m.corre(); m.resumen() })), ("m_summary", |a| con(a, |m| m.resumen())),
    ("m_before", |a| con(a, |m| m.cambia_antes(ld(&a[2]), &a[3], &a[4]).into())), ("m_sub", |a| con(a, |m| m.cambio_manual(ld(&a[2]), &a[3], &a[4]).into())), ("m_slots", |a| con(a, |m| m.permuta(ld(&a[2]), a[3].i(), a[4].i()).into())), ("m_att", |a| con(a, |m| { m.actitud(ld(&a[2]), &a[3]); U })), ("m_form", |a| con(a, |m| { m.formacion(ld(&a[2]), &a[3]); U })),
    ("streak", |a| { let (p, n, r, cl) = crate::registro::racha(&a[0]); obj! { n: n, r: r, cl: cl, pct: p } }),
];
