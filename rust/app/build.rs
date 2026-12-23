//! Lista los archivos del juego para incluirlos en el ejecutable.
use std::{env, fs, path::{Path, PathBuf}};
fn junta(d: &Path, base: &Path, l: &mut Vec<(String, PathBuf)>) { for f in fs::read_dir(d).unwrap().flatten() { let p = f.path(); if p.is_dir() { junta(&p, base, l) } else { l.push((p.strip_prefix(base).unwrap().to_str().unwrap().replace('\\', "/"), p)) } } }
fn main() {
    let raiz = Path::new(&env::var("CARGO_MANIFEST_DIR").unwrap()).join("../..").canonicalize().unwrap(); assert!(raiz.join("assets/motor.js").exists(), "falta assets/motor.js: corré antes `npm run motor`");
    let mut l = vec![("index.html".to_string(), raiz.join("index.html"))]; junta(&raiz.join("assets"), &raiz, &mut l); l.sort();
    let t: String = l.iter().map(|(n, p)| format!("({n:?}, include_bytes!({:?})),\n", p.to_str().unwrap())).collect(); fs::write(Path::new(&env::var("OUT_DIR").unwrap()).join("recursos.rs"), format!("static RECURSOS: &[(&str, &[u8])] = &[\n{t}];\n")).unwrap();
    for (_, p) in &l { println!("cargo:rerun-if-changed={}", p.display()); } println!("cargo:rerun-if-changed={}", raiz.join("assets").display());
}
