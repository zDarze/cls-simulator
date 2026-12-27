//! Funciones que el motor ofrece a la interfaz.
use crate::{avance::*, base::*, calendario::*, carrera::*, economia::*, mercado::*, partido::*, sistema::*, tablas::*, torneo::*, valor::*};
use crate::{internacional as intl, temporada as temp};
use crate::{arr, g, obj};
use std::collections::HashMap;

pub type Fun = fn(&[V]) -> V;
static VIVOS: Unico<Option<HashMap<u32, Partido>>> = Unico::new(None);
static SIG: Unico<u32> = Unico::new(1);
fn vivos() -> &'static mut HashMap<u32, Partido> { VIVOS.get().get_or_insert_with(HashMap::new) }
fn con(a: &[V], f: impl FnOnce(&mut Partido) -> V) -> V { let m = vivos().get_mut(&(a[0].i() as u32)).expect("ese partido ya no está abierto"); let r = f(m); m.refleja(&a[1]); r }
fn ld(v: &V) -> usize { if *v == "h" { 0 } else { 1 } }

/// Dato opcional: falta si la interfaz no lo mandó
fn op(a: &[V], i: usize) -> V { a.get(i).cloned().unwrap_or(U) }
fn grupo(a: &V) -> Option<usize> { if a.nada() { None } else { Some(a.i()) } }
fn numeros(l: &[usize]) -> V { l.iter().map(|x| V::from(*x)).collect::<Vec<V>>().into() }
fn reales(l: &V) -> Vec<f64> { l.lista().iter().map(V::n).collect() }

pub static TABLA: &[(&str, Fun)] = &[
    ("raiz", |a| { pone_raiz(a[0].clone()); U }), ("reglas", |_| reglas()), ("slotsOf", |a| puestos(&a[0]).into_iter().map(|p| p.txt().into()).collect::<Vec<V>>().into()), ("rivalry", |a| crate::historia::rivalidad_en(&op(a, 2), &a[0], &a[1]).into()),
    ("posOvr", |a| red(g!((a[0]).ovr).n() * k_puesto(Pos::de(&g!((a[0]).pos)), Pos::de(&op(a, 1)))).into()),
    ("forceMedia", |a| { fuerza_media(&a[0], a[1].n()); U }), ("genSquad", |a| plantel(a[0].n(), &a[1], crate::azar::rnd())), ("genCoach", |a| tecnico(a[0].n(), &a[1], crate::azar::rnd())), ("nameFor", |a| nombre(&a[0], crate::azar::rnd())), ("ensureLineup", |a| { completa_once(&a[0]); U }),
    ("coachPlan", |a| crate::dt::plan(&a[0], &crate::dt::Sit::default())), ("fatigue", |a| crate::cansancio::de(&a[0], &a[1], None)), ("attendance", |a| aforo(&a[0], &a[1], &a[2], &a[3])), ("rollWeather", |a| sortea_clima(&a[0])), ("rollRef", |_| sortea_arbitro()), ("prepareSetup", |a| prepara(&a[0], &a[1], &a[2])), ("quickSim", |a| al_toque(&a[0])),
    ("m_nuevo", |a| { let mut m = Partido::nuevo(&a[0], true); m.refleja(&a[1]); let i = *SIG.get(); *SIG.get() += 1; vivos().insert(i, m); (i as f64).into() }), ("m_suelta", |a| { vivos().remove(&(a[0].i() as u32)); U }), ("m_vivos", |_| vivos().len().into()),
    ("m_next", |a| con(a, |m| { m.sigue(); m.paso() })), ("m_resume", |a| con(a, |m| { m.reanuda(); g!((m.paso()).evs) })), ("m_run", |a| con(a, |m| { m.corre(); m.resumen() })), ("m_summary", |a| con(a, |m| m.resumen())),
    ("m_before", |a| con(a, |m| m.cambia_antes(ld(&a[2]), &a[3], &a[4]).into())), ("m_sub", |a| con(a, |m| m.cambio_manual(ld(&a[2]), &a[3], &a[4]).into())), ("m_slots", |a| con(a, |m| m.permuta(ld(&a[2]), a[3].i(), a[4].i()).into())), ("m_att", |a| con(a, |m| { m.actitud(ld(&a[2]), &a[3]); U })), ("m_form", |a| con(a, |m| { m.formacion(ld(&a[2]), &a[3]); U })),
    ("m_tac", |a| con(a, |m| { m.tactica(ld(&a[2]), &a[3]); U })), ("m_orden", |a| con(a, |m| m.orden_penales(ld(&a[2]), &a[3]).into())), ("atributos", |a| crate::tactica::lista(&a[0])), ("lineas99", |a| crate::tactica::equipo(&a[0], &a[1], &a[2])),
    ("m_pick", |a| con(a, |m| m.patea_el(&a[2]).into())),
    ("streak", |a| { let (p, n, r, cl) = crate::registro::racha(&a[0]); obj! { n: n, r: r, cl: cl, pct: p } }),
    // sorteos y llaves
    ("potsOf", |a| bombos(&a[0].lista(), a[1].i(), &a[2]).into_iter().map(V::from).collect::<Vec<V>>().into()), ("koName", |a| nombre_ronda(a[0].i(), op(a, 1).t()).into()), ("preCount", |a| cuantos_previa(a[0].i()).into()), ("prePairs", |a| { let p = op(a, 1); if sirve_previa(&a[0].lista(), &p) { p } else { Nul } }), ("preDefault", |a| cruces_v(&previa_auto(&a[0].lista()))), ("prePlan", |a| plan_previa(&a[0])),
    ("deRounds", |a| rondas_de(&a[0]).into_iter().map(|(n, l)| obj! { name: n, nodes: l }).collect::<Vec<V>>().into()), ("create", |a| crea(&a[0])), ("splitDouble", |a| vuelta_dividida(&a[0]).into()), ("dePairsOk", |a| sirve_de(&a[0].lista(), &op(a, 1)).into()), ("deDefault", |a| cruces_v(&de_auto(&a[0].lista()))), ("pickConfirm", |a| confirma_cruces(&a[0], &a[1], &a[2], op(a, 3).t())),
    ("dgCfg", |a| doble_grupo(&a[0], a[1].i())), ("advOf", |a| { let (n, th) = pasan_de(&a[0], &a[1]); obj! { advFirst: n, advThirds: th } }), ("nextStage", |a| fase_siguiente(&a[0], &a[1])), ("orderPairs", |a| cruces_v(&orden_pares(&a[0].lista()))),
    // tablas y estadísticas
    ("table", |a| vs(tabla(&a[0], grupo(&op(a, 1))))), ("annualTable", |a| vs(anual(&a[0]))), ("avgPrev", |a| prom_previas(&a[0], &a[1]).into()), ("avgTable", |a| promedios(&a[0]).iter().map(Promedio::v).collect::<Vec<V>>().into()), ("stageOrder", |a| orden_fase(&a[0]).into()), ("ranking", |a| clasificacion(&a[0]).into()), ("allTimeTable", |a| historica(&a[0].lista()).into()),
    ("rank", |a| ranking_jug(&a[0], &a[1]).into()), ("leaders", |a| lideres(&a[0], op(a, 1).no(10.0) as usize)), ("mergeStats", |a| une_stats(&a[0])), ("teamRatings", |a| puntajes(&a[0], &a[1])), ("bestXI", |a| once_ideal(&a[0])), ("idolsMatch", |a| { idolos(&a[0], a[1].n()); U }), ("avgRt", |a| { let n = g!((a[0]).rn); if n.t() { g!((a[0]).rt).n() / n.n() } else { 0.0 }.into() }),
    // vida del torneo
    ("apclHonors", |a| honores(&a[0]).into()), ("addTitle", |a| { suma_titulo(&a[0], &a[1], &g!((a[1]).name).txt(), &g!((a[1]).key).txt()); U }), ("trophyOf", |a| trofeo(&a[0])), ("trophyByKey", |a| trofeo_clave(&a[0])), ("canPlay", |a| se_juega(&a[0], &a[1], &a[2]).into()),
    ("find", |a| { for st in g!((a[0]).stages).lista() { let m = g!(st.M).get(&a[1]); if m.t() { return obj! { st: st, M: m }; } } Nul }), ("roundMatches", |a| de_ronda(&a[0], a[1].i()).into()), ("nRounds", |a| cuantas_rondas(&a[0]).into()), ("curRound", |a| ronda_actual(&a[1]).into()), ("nextMatch", |a| sig_v(siguiente(&a[0]))), ("prepare", |a| prepara_partido(&a[0], &a[1], &a[2], &op(a, 3))),
    ("nextPower", |a| fuerza_siguiente(&a[0], &op(a, 1), &op(a, 2))), ("baseMedia", |a| media_id(&a[0]).into()), ("sysMedia", |a| media_sistema(&a[0], &a[1]).into()), ("power", |a| media_torneo(&a[0], &a[1]).into()), ("setPower", |a| { pone_fuerza(&a[0], &a[1], &op(a, 2)); U }), ("dynK", |_| dinamismo().into()), ("bigOf", |a| grandeza(&a[0]).into()), ("compact", |a| resumen(&a[0])), ("bans", |a| crate::disciplina::registro(&a[0], false)), ("banRules", |a| crate::disciplina::reglas_v(&a[0], &op(a, 1))), ("lesiona", |a| { crate::disciplina::lesiona(&a[0], &a[1], &a[2], a[3].n()); U }), ("heal", |a| { crate::disciplina::cura(&a[0], &a[1], &a[2]); U }),
    ("setOfficial", |a| { oficial(&a[0], op(a, 1).t()); U }), ("purgeHistory", |a| { borra_historial(&a[0]); U }), ("apply", |a| { aplica(&a[0], &a[1], &a[2], &a[3]); U }), ("playInstant", |a| juega_ya(&a[0], &a[1], &a[2])), ("playOut", |a| juega_todo(&a[0])), ("decisive", |a| definitorios(&a[0]).into()), ("progress", |a| progreso(&a[0]).into()),
    // campeonato libre
    ("sysNew", |a| nuevo(&op(a, 0))), ("sysOf", |a| sistema_de(&op(a, 0))), ("sysLab", |a| format!("Temporada {}", anio(&a[0])).into()), ("sysSeason", |a| temporada(&a[0]).into()), ("sysSetYear", |a| { pone_anio(&a[0], &op(a, 1)); U }), ("sqOf", |a| plantel_de(&a[0], &a[1])), ("clubIds", |a| clubes(&a[0]).into()), ("sysComp", |a| agrega_comp(&a[0], &op(a, 1))),
    ("sysStart", |a| { arranca(&a[0]); U }), ("sysActivate", |a| activa(&a[0]).into()), ("sysConfirmQual", |a| confirma_clasif(&a[0], &a[1], &a[2], &op(a, 3))), ("sysTourn", |a| torneo_de(&a[0], &a[1])), ("sysStarted", |a| empezo(&a[0]).into()), ("sysReady", |a| terminado(&a[0]).into()), ("sysClose", |a| cierra(&a[0])), ("syncOut", |a| { copia_afuera(&a[0]); U }), ("archive", |a| { archiva(&a[0]); U }),
    ("parsePos", |a| lee_puestos(&op(a, 0)).map_or(Nul, |l| numeros(&l))), ("posRuns", |a| tramos(&reales(&a[0])).iter().map(|(x, y)| arr![*x, *y]).collect::<Vec<V>>().into()), ("fmtPos", |a| escribe_puestos(&reales(&a[0])).into()), ("clasPos", |a| numeros(&puestos_clasif(&a[0]))), ("clasAll", |a| clasif(&a[0], &a[1]).v()), ("posMap", |a| mapa_puestos(&a[0]).iter().map(|(l, u, b)| arr![l, numeros(u), numeros(b)]).collect::<Vec<V>>().into()), ("fixLinks", |a| arregla_vinculos(&a[0])),
    ("refRank", |a| orden_ref(&op(a, 0), &op(a, 1), op(a, 2).t()).into()), ("direct", |a| directos_v(&a[0])), ("fate", |a| definidos(&a[0]).into_iter().map(Suerte::v).collect::<Vec<V>>().into()), ("seasonMoves", |a| movimientos(&a[0]).into()), ("mkPromo", |a| arma_promos(&a[0])),
    // reparto en curso: a[1] = clubes que ya tienen destino (se actualiza), a[2] = vínculo
    ("z_prom", |a| { let mut z = Reparto::de(&a[0], &a[1]); let i = g!((a[0]).links).pos(&a[2]).unwrap_or(usize::MAX); let r = z.promocion(&a[2], i, None); for (x, y) in &r { a[1].push(x); a[1].push(y); } cruces_v(&r) }), ("z_up", |a| Reparto::de(&a[0], &a[1]).arriba(&a[2]).into()), ("z_low", |a| Reparto::de(&a[0], &a[1]).abajo(&a[2]).into()),
    // calendario
    ("brKeys", |a| claves_v(&claves_llave(a[0].i(), &op(a, 1).txt()))), ("compSize", |a| cuantos_clubes(&a[0], &a[1]).into()), ("calPhases", |a| fases(&a[0], &a[1]).iter().map(Fase::v).collect::<Vec<V>>().into()), ("calFix", |a| { completa_tramo(&a[0], &a[1]); a[1].clone() }), ("calSpan", |a| tramo(&a[0], &a[1]).map_or(Nul, |z| z.v())), ("calLabel", |a| texto(&a[0], &a[1]).into()), ("calState", |a| situacion(&a[0], &a[1])), ("calGaps", |a| sin_cubrir(&a[0], &a[1]).into()), ("calNew", |a| tramo_nuevo(&a[0], &a[1])), ("calSeek", |a| { reubica(&a[0]); U }),
    // economía de los clubes
    ("money", |a| plata(a[0].n()).into()), ("potOf", |a| potencial(&a[0]).into()), ("pBase", |a| precio_base(a[0].n()).into()), ("pValue", |a| valor(&a[0], &op(a, 1), &op(a, 2)).into()), ("pSal", |a| sueldo(&a[0]).into()), ("ctrOf", |a| contrato(&a[0]).into()), ("wageRef", |a| masa(a[0].n()).into()),
    ("ecoOf", |a| cuentas(&a[0])), ("acadOf", |a| cantera(&a[0])), ("tierN", |a| nivel_cantera(a[0].n()).into()), ("potEst", |a| estimado(&a[0], &a[1]).into()), ("fillAcad", |a| { llena_cantera(&a[0], &a[1]); U }), ("scoutYouth", |a| busca_juveniles(&a[0], &a[1]).into()), ("toFirst", |a| { al_primero(&a[0], &a[1], &op(a, 2)); U }),
    ("genPres", |a| presidente(op(a, 0).n(), op(a, 1).t())), ("brands", |_| MARCAS.split(',').map(V::from).collect::<Vec<V>>().into()), ("baseOf", |a| jerarquia(&a[0], &a[1]).into()), ("sizeMap", |a| tamanos_v(&tamanos(&a[0], false), &a[0])), ("size0", |a| tamanos_v(&tamano_inicial(&a[0]), &a[0])),
    ("ecoSeed", |a| { siembra(&a[0], op(a, 1).t()); U }), ("ecoReseed", |a| { reparte(&a[0]); U }), ("calibrate", |a| calibra(&a[0])), ("income", |a| ingreso(&a[1]).into()), ("spend", |a| gastable(&a[0], &a[1]).into()), ("ecoPre", |a| { cuentas_anio(&a[0]); U }), ("ecoPost", |a| { cuentas_despues(&a[0]); U }),
    ("infra", |a| { obras(&a[0]); U }), ("acadMax", |_| lugares().into()), ("sponsorOffers", |a| ofertas_marcas(&a[0])), ("sponsorSign", |a| firma_marca(&a[0], &a[1]).into()), ("autoSponsors", |a| marcas_solas(&a[0]).into()), ("autoFree", |a| reparte_libres(&a[0]).into()), ("acadCost", |a| costo_cantera(a[0].n()).into()), ("invest", |a| invierte(&a[0], &a[1], op(a, 2).t()).into()), ("hireScout", |a| contrata_ojeador(&a[0], &a[1], op(a, 2).t()).into()), ("academyBoost", |a| refuerza(&a[0], &a[1]).into()),
    ("bankrupt", |a| { quiebra(&a[0], &a[1], a[2].n()); U }), ("deal", |a| ficha_mano(&a[0], &a[1], &a[2], &a[3], &a[4], a[5].n(), &op(a, 6))), ("signFree", |a| { ficha_libre(&a[0], a[1].i(), &a[2]); U }),
    // mercado de pases
    ("budget", |a| presupuesto(&a[0], &a[1]).into()), ("transfer", |a| pase(&a[0], &a[1], &a[2], &a[3], a[4].n(), op(a, 5).t(), &op(a, 6).o("").txt()).into()), ("buyAbroad", |a| compra_exterior(&a[0], &a[1], &a[2], a[3].n())), ("sellAbroad", |a| { vende_exterior(&a[0], &a[1], &a[2], a[3].n(), &a[4], &a[5]); U }),
    ("offerPrice", |a| precio(&a[0]).into()), ("mktGen", |a| { arma_ofertas(&a[0]); U }), ("mktAuto", |a| { responde(&a[0], &op(a, 1)); U }), ("mktConfirm", |a| confirma(&a[0]).into()),
    // carrera de los jugadores
    ("admPts", |a| crate::admin::quita(&a[0], &a[1], a[2].n(), &op(a, 3))), ("admRes", |a| crate::admin::escritorio(&a[0], &a[1], a[2].n(), a[3].n(), &op(a, 4))), ("admMove", |a| crate::admin::reprograma(&a[0], &a[1], a[2].i(), &op(a, 3))),
    ("gala", |a| crate::gala::gala(&a[0])), ("noteOvr", |a| { crate::gala::anota_medias(&a[0]); U }),
    ("historia", |a| { crate::historia::cierra_historia(&a[0]); U }), ("vota", |a| crate::historia::vota(&a[0], a[1].t())), ("idoloVuelve", |a| crate::historia::vuelve(&a[0], &a[1], &a[2], &a[3].txt()).into()), ("idoloCargo", |a| crate::historia::cargo(&a[0], &a[1], &a[2])),
    ("ramaVuelve", |a| { crate::rama::rebobina(&a[0], a[1].n(), a[2].t()); U }), ("ramaCambia", |a| crate::rama::cambia(&a[0], &a[1])),
    ("careerData", |a| datos(&a[0])), ("careers", |a| { carreras(&a[0], &a[1]); U }), ("retireList", |a| quieren_retirarse(&a[0]).into()), ("retire", |a| { retira(&a[0], &a[1], &a[2]); U }), ("closeStaff", |a| { cierre_tecnicos(&a[0]); U }), ("vetAge", |a| edad_vet(&a[0]).into()), ("agePlayer", |a| cumple(&a[0]).into()), ("isVet", |a| veterano(&a[0]).into()), ("vetSwap", |a| renueva_veteranos(&a[0])),
    // temporada completa y sorteos internacionales
    ("promWait", |a| temp::espera_promo(&a[0]).into()), ("seasonStep", |a| temp::paso(&a[0], &a[1])), ("autoSeason", |a| temp::gestiona(&a[0])),
    ("intlGroup", |a| intl::grupo_para(&a[0], &a[1], &a[2], a[3].i() as usize)), ("intlSwiss", |a| intl::sorteo_liga(&a[0], &a[1], op(a, 2).t())), ("intlPots", |a| intl::bombos_auto(&a[0], a[1].t(), &a[2])),
];
