package com.cls.simulator;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.util.AtomicFile;
import android.util.Base64;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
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
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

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

    /* Copias de seguridad: <fecha y hora>-<tipo>.json, se conservan las 4 últimas de cada tipo, igual que en main.js */

    private static final String BAK = "\\d{14}-[a-z]{2,10}";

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
            int same = 0;
            for (String n : backupNames()) if (n.substring(15).equals(name.substring(15)) && ++same > 4) backupFile(n).delete();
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
