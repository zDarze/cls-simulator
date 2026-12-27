/* Enlace con el motor en Rust (rust/motor): partidos, planteles y rachas. C.E(función, ...datos) llama al motor, que trabaja sobre estos mismos objetos */
(function (C) {
  'use strict';
  const M = globalThis.clsMotor, E = C.E = M.llama, H = M.anfitrion;
  C.abreMotor = async () => { await M.listo; E('raiz', C); const { pos, formas, act } = E('reglas'); C.POS = pos; C.FORMS = formas; act.forEach(({ id, n, gana }) => Object.assign(C.ATT[id], { n, gana })); };
  H.save = () => C.save(); H.club = id => C.club(id);
  /** Funciones que resuelve el motor con el mismo nombre y los mismos datos */
  C.enMotor = (o, ...ns) => ns.forEach(n => { o[n] = (...a) => E(n, ...a); });
  C.enMotor(C, 'forceMedia', 'genSquad', 'genCoach', 'nameFor', 'ensureLineup', 'coachPlan', 'rollWeather', 'rollRef', 'prepareSetup', 'quickSim', 'streak', 'slotsOf', 'posOvr', 'rivalry');
  const suelta = new FinalizationRegistry(h => E('m_suelta', h));
  /** Partido en vivo: el estado se lee de este objeto, que el motor actualiza después de cada paso */
  C.Match = class Match {
    constructor(S) { this._h = E('m_nuevo', S, this); suelta.register(this, this._h); }
    /** Avanza un paso. Devuelve {evs, pause, done} */
    next() { return E('m_next', this._h, this); }
    resume() { return E('m_resume', this._h, this); }
    runAll() { return E('m_run', this._h, this); }
    summary() { return E('m_summary', this._h, this); }
    swapBefore(s, o, i) { return E('m_before', this._h, this, s, o, i); }
    manualSub(s, o, i) { return E('m_sub', this._h, this, s, o, i); }
    /** El usuario elige quién patea el penal que está esperando (this.pide) */
    pick(id) { return E('m_pick', this._h, this, id); }
    swapSlots(s, i, j) { return E('m_slots', this._h, this, s, i, j); }
    setAttitude(s, a) { E('m_att', this._h, this, s, a); }
    /** Táctica y orden de la tanda: solo en una carrera */
    setTactic(s, t) { E('m_tac', this._h, this, s, t); }
    setOrder(s, l) { return E('m_orden', this._h, this, s, l); }
    setFormation(s, f) { E('m_form', this._h, this, s, f); }
  };
})(globalThis.CLS);
