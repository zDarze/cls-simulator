//! Entrada desde la interfaz: la página llama `llama(función, argumentos)` y recibe un valor.
use crate::valor::*;
#[link(wasm_import_module = "h")]
extern "C" { fn panico(p: *const u8, n: u32) -> !; }
#[no_mangle] pub extern "C" fn arranca(a: u32, b: u32, c: u32, d: u32) { std::panic::set_hook(Box::new(|i| { let m = i.payload().downcast_ref::<&str>().map(|x| x.to_string()).or_else(|| i.payload().downcast_ref::<String>().cloned()).unwrap_or_else(|| "error interno".into()); let t = format!("{m} [{}]", i.location().map_or(String::new(), |l| format!("{}:{}", l.file().rsplit(['/', '\\']).next().unwrap_or(""), l.line()))); unsafe { panico(t.as_ptr(), t.len() as u32) } })); crate::azar::rnd().libre((a as u64) << 32 | b as u64, (c as u64) << 32 | d as u64); }
#[no_mangle] pub extern "C" fn semilla(x: f64) { crate::azar::rnd().semilla(x); }
#[no_mangle] pub extern "C" fn sorteo() -> f64 { crate::azar::rnd().r() }
static ARGS: Unico<[Cruda; 16]> = Unico::new([Cruda::CERO; 16]);
#[no_mangle] pub extern "C" fn p_args() -> *const Cruda { ARGS.get().as_ptr() }
#[no_mangle] pub extern "C" fn llama(f: u32, n: u32) -> u32 { let mut a: Vec<V> = ARGS.get()[..n as usize].iter().map(|c| de_cruda(*c)).collect(); a.resize(8.max(n as usize), U); devuelve(crate::tabla::TABLA[f as usize].1(&a)) }
/// Nombre de la función `i`, para que la página arme su lista
#[no_mangle] pub extern "C" fn nombre_fn(i: u32) -> u32 { devuelve(crate::tabla::TABLA.get(i as usize).map_or(Nul, |x| x.0.into())) }
