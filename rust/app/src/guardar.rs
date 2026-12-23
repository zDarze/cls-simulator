//! Ventana de Windows "Guardar como": al exportar pregunta dónde dejar el archivo, igual que las versiones anteriores.
use std::{ffi::{c_void, OsString}, os::windows::ffi::{OsStrExt, OsStringExt}, path::{Path, PathBuf}, ptr::{null, null_mut}};

/// OPENFILENAMEW
#[repr(C)] struct Pedido { largo: u32, duena: *mut c_void, inst: *mut c_void, filtro: *const u16, filtro2: *mut u16, n_filtro2: u32, i_filtro: u32, archivo: *mut u16, n_archivo: u32, titulo_arch: *mut u16, n_titulo: u32, carpeta: *const u16, titulo: *const u16, modo: u32, i_nombre: u16, i_ext: u16, ext: *const u16, dato: isize, gancho: *mut c_void, plantilla: *const u16, nada: *mut c_void, nada2: u32, modo2: u32 }
#[link(name = "comdlg32", kind = "raw-dylib")] extern "system" { fn GetSaveFileNameW(p: *mut Pedido) -> i32; }
/// Avisa si ya existe, exige una carpeta válida y no cambia la carpeta de trabajo
const MODO: u32 = 0x80000 | 0x800 | 0x8 | 0x4 | 0x2;

fn filtro(ext: &str) -> Vec<u16> { let e = ext.to_uppercase(); if ext.is_empty() { "Todos los archivos\0*.*\0\0".into() } else { format!("Archivo {e}\0*.{ext}\0Todos los archivos\0*.*\0\0") }.encode_utf16().collect() }
/// None si se cancela
pub fn pregunta(duena: *mut c_void, sugerido: &Path) -> Option<PathBuf> {
    let w = |s: &std::ffi::OsStr| s.encode_wide().chain([0]).collect::<Vec<u16>>(); let ext = sugerido.extension().unwrap_or_default(); let (f, e, c) = (filtro(&ext.to_string_lossy()), w(ext), sugerido.parent().map(|p| w(p.as_os_str())));
    let mut b = w(sugerido.file_name()?); b.resize(b.len().max(4096), 0);
    let mut p = Pedido { largo: size_of::<Pedido>() as u32, duena, inst: null_mut(), filtro: f.as_ptr(), filtro2: null_mut(), n_filtro2: 0, i_filtro: 1, archivo: b.as_mut_ptr(), n_archivo: b.len() as u32, titulo_arch: null_mut(), n_titulo: 0, carpeta: c.as_ref().map_or(null(), |c| c.as_ptr()), titulo: null(), modo: MODO, i_nombre: 0, i_ext: 0, ext: e.as_ptr(), dato: 0, gancho: null_mut(), plantilla: null(), nada: null_mut(), nada2: 0, modo2: 0 };
    if unsafe { GetSaveFileNameW(&mut p) } == 0 { return None; } Some(OsString::from_wide(&b[..b.iter().position(|x| *x == 0)?]).into())
}

#[cfg(test)]
mod pruebas {
    use super::*;
    #[test] fn forma() { assert_eq!(size_of::<Pedido>(), 152); assert_eq!(String::from_utf16(&filtro("json")).unwrap(), "Archivo JSON\0*.json\0Todos los archivos\0*.*\0\0"); }
}
