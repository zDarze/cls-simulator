package com.cls.simulator;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.util.AtomicFile;
import android.util.Base64;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.SocketException;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.net.UnknownHostException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.TreeSet;

/** Lo que en Windows hace main.js: partidas y audios en archivos propios de la app, y además exportar archivos. */
@CapacitorPlugin(name = "Cls")
public class ClsPlugin extends Plugin {

    private TextToSpeech tts;

    private File dir(String name) throws IOException {
        File d = new File(getContext().getFilesDir(), name);
        if (!d.isDirectory() && !d.mkdirs()) throw new IOException("No se pudo crear " + name);
        return d;
    }

    /** Los ids vienen de la página: solo nombres de archivo seguros, igual que en main.js */
    private static String safeId(PluginCall call) throws IOException {
        String id = call.getString("id", "");
        if (!id.matches("[\\w-]{1,64}")) throw new IOException("bad id");
        return id;
    }

    /** AtomicFile escribe aparte y reemplaza al final: un corte a mitad de camino no daña la partida */
    private static void write(File f, byte[] data) throws IOException {
        AtomicFile a = new AtomicFile(f);
        FileOutputStream o = a.startWrite();
        try {
            o.write(data);
            a.finishWrite(o);
        } catch (IOException e) {
            a.failWrite(o);
            throw e;
        }
    }

    private static byte[] read(File f) throws IOException {
        try {
            return new AtomicFile(f).readFully();
        } catch (FileNotFoundException e) {
            return null;
        }
    }

    @PluginMethod
    public void readDB(PluginCall call) {
        try {
            byte[] b = read(new File(dir("saves"), "db.json"));
            JSObject r = new JSObject();
            if (b != null) r.put("v", new String(b, StandardCharsets.UTF_8));
            call.resolve(r);
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void writeDB(PluginCall call) {
        try {
            String v = call.getString("v");
            if (v == null) throw new IOException("sin datos");
            write(new File(dir("saves"), "db.json"), v.getBytes(StandardCharsets.UTF_8));
            call.resolve();
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    /* Copias de seguridad: <fecha y hora>-<tipo>.json, se conservan las últimas de cada tipo (4, o las que se elijan en Configuración), igual que en Windows */

    private static final String BAK = "\\d{14}-[a-z]{2,10}(-[a-z0-9]{1,18})?";

    private File backupFile(String name) throws IOException {
        if (name == null || !name.matches(BAK)) throw new IOException("bad name");
        return new File(dir("saves/backups"), name + ".json");
    }

    private List<String> backupNames() throws IOException {
        List<String> l = new ArrayList<>();
        String[] files = dir("saves/backups").list();
        if (files != null) for (String f : files) if (f.matches(BAK + "\\.json")) l.add(f.substring(0, f.length() - 5));
        l.sort(Collections.reverseOrder());
        return l;
    }

    @PluginMethod
    public void backups(PluginCall call) {
        try {
            JSObject r = new JSObject();
            r.put("v", new JSArray(backupNames()));
            call.resolve(r);
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void readBackup(PluginCall call) {
        try {
            byte[] b = read(backupFile(call.getString("name")));
            if (b == null) throw new IOException("no existe");
            JSObject r = new JSObject();
            r.put("v", new String(b, StandardCharsets.UTF_8));
            call.resolve(r);
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void backup(PluginCall call) {
        try {
            String name = call.getString("name"), v = call.getString("v");
            File f = backupFile(name);
            if (v == null) throw new IOException("sin datos");
            write(f, v.getBytes(StandardCharsets.UTF_8));
            int same = 0, keep = Math.max(1, Math.min(20, call.getInt("keep", 4)));
            for (String n : backupNames()) if (n.substring(15).equals(name.substring(15)) && ++same > keep) backupFile(n).delete();
            call.resolve();
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    /* Partidas por partes: saves/partidas/<id> y saves/partes/<contenido>, igual que en Windows. Las arma y las lee el juego (src/js/guardado.js) */

    private File loose(String path) throws IOException {
        if (path == null || !path.matches("(partidas|partes|paquetes)/[\\w-]{1,64}")) throw new IOException("bad path");
        int i = path.indexOf('/');
        return new File(dir("saves/" + path.substring(0, i)), path.substring(i + 1));
    }

    @PluginMethod
    public void lista(PluginCall call) {
        try {
            String d = call.getString("d", "");
            if (!d.equals("partidas") && !d.equals("partes")) throw new IOException("bad dir");
            String[] files = dir("saves/" + d).list();
            if (files == null) throw new IOException("no se pudo leer la carpeta");
            // hasta Android 10, un corte a mitad de una escritura deja solo el .bak: AtomicFile lo recupera al leerlo
            TreeSet<String> names = new TreeSet<>();
            for (String f : files) {
                String n = f.endsWith(".bak") ? f.substring(0, f.length() - 4) : f;
                if (n.matches("[\\w-]{1,64}")) names.add(n);
            }
            JSObject r = new JSObject();
            r.put("v", new JSArray(names));
            call.resolve(r);
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void lee(PluginCall call) {
        try {
            byte[] b = read(loose(call.getString("ruta")));
            JSObject r = new JSObject();
            if (b != null) r.put("v", Base64.encodeToString(b, Base64.NO_WRAP));
            call.resolve(r);
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void pon(PluginCall call) {
        try {
            String v = call.getString("v");
            if (v == null) throw new IOException("sin datos");
            write(loose(call.getString("ruta")), Base64.decode(v, Base64.DEFAULT));
            call.resolve();
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void borra(PluginCall call) {
        try {
            String path = call.getString("ruta", "");
            new AtomicFile(path.startsWith("backups/") ? backupFile(path.substring(8)) : loose(path)).delete();
            call.resolve();
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void audGet(PluginCall call) {
        try {
            File f = new File(dir("saves/audio"), safeId(call));
            byte[] b = read(f);
            byte[] t = read(new File(f.getPath() + ".type"));
            JSObject r = new JSObject();
            if (b != null) {
                r.put("data", Base64.encodeToString(b, Base64.NO_WRAP));
                r.put("type", t == null ? "" : new String(t, StandardCharsets.UTF_8));
            }
            call.resolve(r);
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void audPut(PluginCall call) {
        try {
            File f = new File(dir("saves/audio"), safeId(call));
            write(f, Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            write(new File(f.getPath() + ".type"), call.getString("type", "").getBytes(StandardCharsets.UTF_8));
            call.resolve();
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void audDel(PluginCall call) {
        try {
            File f = new File(dir("saves/audio"), safeId(call));
            new AtomicFile(f).delete();
            new AtomicFile(new File(f.getPath() + ".type")).delete();
            call.resolve();
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    /* ---------- Archivos exportados ---------- */

    private File exported(PluginCall call) throws IOException {
        File d = new File(getContext().getCacheDir(), "exportados");
        if (!d.isDirectory() && !d.mkdirs()) throw new IOException("sin caché");
        return new File(d, new File(call.getString("name", "archivo")).getName());
    }

    /** Recibe el archivo por partes para no cargar un video entero en memoria */
    @PluginMethod
    public void fileWrite(PluginCall call) {
        try {
            File f = exported(call);
            boolean append = Boolean.TRUE.equals(call.getBoolean("append", false));
            if (!append) {
                File[] old = f.getParentFile().listFiles();
                if (old != null) for (File x : old) x.delete();
            }
            try (FileOutputStream o = new FileOutputStream(f, append)) {
                o.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
            }
            call.resolve();
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    private void copyTo(File f, Uri uri) throws IOException {
        try (InputStream in = new FileInputStream(f); OutputStream out = getContext().getContentResolver().openOutputStream(uri)) {
            if (out == null) throw new IOException("sin destino");
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        }
    }

    private static void saved(PluginCall call, boolean ok) {
        JSObject r = new JSObject();
        r.put("saved", ok);
        call.resolve(r);
    }

    @PluginMethod
    public void fileSave(PluginCall call) {
        try {
            File f = exported(call);
            String type = call.getString("type", "application/octet-stream");
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
                // Android 8 y 9: el jugador elige la carpeta, así no hace falta pedir permiso de almacenamiento
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(type)
                    .putExtra(Intent.EXTRA_TITLE, f.getName());
                startActivityForResult(call, i, "onDocument");
                return;
            }
            ContentResolver cr = getContext().getContentResolver();
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, f.getName());
            v.put(MediaStore.MediaColumns.MIME_TYPE, type);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/CLS Simulator");
            Uri uri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri == null) throw new IOException("sin destino");
            try {
                copyTo(f, uri);
            } catch (IOException e) {
                cr.delete(uri, null, null);
                throw e;
            }
            saved(call, true);
        } catch (IOException | ActivityNotFoundException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @ActivityCallback
    private void onDocument(PluginCall call, ActivityResult res) {
        if (call == null) return;
        Uri uri = res.getData() == null ? null : res.getData().getData();
        if (res.getResultCode() != Activity.RESULT_OK || uri == null) {
            saved(call, false);
            return;
        }
        try {
            copyTo(exported(call), uri);
            saved(call, true);
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    @PluginMethod
    public void fileShare(PluginCall call) {
        try {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", exported(call));
            Intent i = new Intent(Intent.ACTION_SEND)
                .setType(call.getString("type", "application/octet-stream"))
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(android.content.ClipData.newRawUri("", uri)); // sin esto la vista previa del menú no puede leerlo
            getActivity().startActivity(Intent.createChooser(i, null));
            call.resolve();
        } catch (IOException | ActivityNotFoundException e) {
            call.reject(e.getMessage(), e);
        }
    }

    /* ---------- Actualizaciones ---------- */

    private static final String RELEASES = "https://github.com/zDarze/cls-simulator/releases/download/";

    private File apk() throws IOException {
        File d = new File(getContext().getCacheDir(), "actualizacion");
        if (!d.isDirectory() && !d.mkdirs()) throw new IOException("sin caché");
        return new File(d, "cls.apk");
    }

    private PackageInfo installed() throws IOException {
        try {
            return getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
        } catch (PackageManager.NameNotFoundException e) {
            throw new IOException(e);
        }
    }

    /** Solo se acepta este mismo juego y en una versión más nueva. Que la firma sea la misma lo exige Android al instalar */
    private boolean isUpdate(File f) throws IOException {
        PackageInfo p = getContext().getPackageManager().getPackageArchiveInfo(f.getPath(), 0);
        return p != null && p.packageName.equals(getContext().getPackageName())
            && PackageInfoCompat.getLongVersionCode(p) > PackageInfoCompat.getLongVersionCode(installed());
    }

    private static String sha256(File f) throws IOException {
        try (InputStream in = new FileInputStream(f)) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) md.update(buf, 0, n);
            StringBuilder s = new StringBuilder();
            for (byte b : md.digest()) s.append(String.format("%02x", b));
            return s.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IOException(e);
        }
    }

    @PluginMethod
    public void updInfo(PluginCall call) {
        try {
            File f = apk();
            if (f.exists() && !isUpdate(f)) f.delete(); // ya se instaló: no ocupa más lugar
            JSObject r = new JSObject();
            r.put("version", installed().versionName);
            r.put("trial", getContext().getPackageName().endsWith(".prueba"));
            call.resolve(r);
        } catch (IOException e) {
            call.reject(e.getMessage(), e);
        }
    }

    /** Baja la APK a la caché y no la da por buena hasta comprobar que está entera y es una versión más nueva del juego */
    @PluginMethod
    public void updDownload(PluginCall call) {
        String url = call.getString("url", ""), sha = call.getString("sha256", "");
        new Thread(() -> {
            try {
                if (!url.startsWith(RELEASES)) throw new IOException("Dirección de descarga no válida");
                File f = apk(), part = new File(f.getPath() + ".part");
                if (!f.exists() || !sha256(f).equalsIgnoreCase(sha)) {
                    fetch(url, part);
                    if (!sha256(part).equalsIgnoreCase(sha)) throw new IOException("La descarga llegó incompleta. Vuelve a intentarlo");
                    if (!part.renameTo(f)) throw new IOException("No se pudo guardar la descarga");
                }
                if (!isUpdate(f)) {
                    f.delete();
                    throw new IOException("El archivo descargado no es una versión más nueva del juego");
                }
                call.resolve();
            } catch (IOException e) {
                boolean net = e instanceof UnknownHostException || e instanceof SocketException || e instanceof SocketTimeoutException;
                call.reject(net ? "Se cortó la conexión. Vuelve a intentarlo" : e.getMessage(), e);
            }
        }).start();
    }

    private void fetch(String url, File to) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(20000);
        c.setReadTimeout(30000);
        try {
            if (c.getResponseCode() != 200) throw new IOException("GitHub respondió " + c.getResponseCode());
            long total = c.getContentLengthLong(), got = 0;
            int shown = -1;
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(to)) {
                byte[] buf = new byte[65536];
                for (int n; (n = in.read(buf)) > 0; ) {
                    out.write(buf, 0, n);
                    got += n;
                    int pct = total > 0 ? (int) (got * 100 / total) : 0;
                    if (pct != shown) getBridge().triggerWindowJSEvent("clsprogress", "{\"percent\":" + (shown = pct) + "}");
                }
            }
        } finally {
            c.disconnect();
        }
    }

    /** Abre el instalador de Android. La primera vez Android pide permitir que esta app instale otras: se abre ese ajuste y al volver se sigue */
    @PluginMethod
    public void updInstall(PluginCall call) {
        if (getContext().getPackageManager().canRequestPackageInstalls()) openInstaller(call);
        else startActivityForResult(call, new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName())), "onInstallAllowed");
    }

    @ActivityCallback
    private void onInstallAllowed(PluginCall call, ActivityResult res) {
        if (call == null) return;
        if (getContext().getPackageManager().canRequestPackageInstalls()) openInstaller(call);
        else allowed(call, false);
    }

    private static void allowed(PluginCall call, boolean ok) {
        JSObject r = new JSObject();
        r.put("allowed", ok);
        call.resolve(r);
    }

    private void openInstaller(PluginCall call) {
        try {
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk());
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            allowed(call, true);
        } catch (IOException | ActivityNotFoundException e) {
            call.reject(e.getMessage(), e);
        }
    }

    /* ---------- Otros ---------- */

    /** Mientras se ve un partido la pantalla no se apaga sola */
    @PluginMethod
    public void awake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
        call.resolve();
    }

    @PluginMethod
    public void shout(PluginCall call) {
        String text = call.getString("text", "");
        float vol = call.getFloat("volume", 1f);
        if (tts != null) speak(text, vol);
        else tts = new TextToSpeech(getContext(), st -> {
            if (st != TextToSpeech.SUCCESS || tts == null) return;
            tts.setLanguage(new Locale("es", "AR"));
            speak(text, vol);
        });
        call.resolve();
    }

    private void speak(String text, float vol) {
        Bundle b = new Bundle();
        b.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, vol);
        tts.setPitch(0.9f);
        tts.setSpeechRate(0.85f);
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, b, "gol");
    }

    @PluginMethod
    public void exit(PluginCall call) {
        call.resolve();
        getActivity().finish();
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
        tts = null;
    }
}
