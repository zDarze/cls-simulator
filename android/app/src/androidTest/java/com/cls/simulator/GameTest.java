package com.cls.simulator;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.content.ContentResolver;
import android.database.Cursor;
import android.provider.MediaStore;
import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Abre el juego real en Android y comprueba el puente: guardado, audios, exportar, tipografías y botón Atrás. */
@RunWith(AndroidJUnit4.class)
public class GameTest {

    private static String eval(ActivityScenario<MainActivity> s, String js) throws Exception {
        CompletableFuture<String> f = new CompletableFuture<>();
        s.onActivity(a -> a.getBridge().getWebView().evaluateJavascript(js, f::complete));
        return new JSONArray("[" + f.get(30, TimeUnit.SECONDS) + "]").optString(0);
    }

    /** Ejecuta código asíncrono y devuelve su resultado como texto; un error sale como “ERR …” */
    private static String run(ActivityScenario<MainActivity> s, String body) throws Exception {
        eval(s, "window.__r=undefined;(async()=>{" + body + "})().then(v=>{window.__r=String(v)},e=>{window.__r='ERR '+(e&&e.message||e)});0");
        return waitFor(s, "window.__r===undefined?'':window.__r");
    }

    private static String waitFor(ActivityScenario<MainActivity> s, String js) throws Exception {
        for (int i = 0; i < 240; i++) {
            String v = eval(s, js);
            if (!v.isEmpty() && !v.equals("null")) return v;
            Thread.sleep(250);
        }
        throw new AssertionError("sin respuesta: " + js);
    }

    private static final String READY = "window.CLS&&CLS.scr&&document.querySelector('#app').children.length?CLS.scr:''";

    @Test
    public void bridge() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            waitFor(s, READY);
            System.out.println("CLS webview " + eval(s, "navigator.userAgent") + " " + eval(s, "innerWidth+'x'+innerHeight"));
            assertEquals("true", eval(s, "!!window.clsFS&&document.documentElement.classList.contains('mob')"));
            waitFor(s, "innerWidth>innerHeight?'horizontal':''");

            assertEquals("ok", run(s,
                "const old=await clsFS.readDB(),t=JSON.stringify({x:'ñandú 🏆 '.repeat(400000)});await clsFS.writeDB(t);" +
                "const r=await clsFS.readDB();await clsFS.writeDB(old||JSON.stringify(CLS.db));return r===t?'ok':'distinto'"));
            assertEquals("ok", run(s,
                "const b=new Uint8Array(300001).map((_,i)=>i*7);await clsFS.audPut('prueba',b,'audio/mpeg');const r=await clsFS.audGet('prueba');" +
                "await clsFS.audDel('prueba');const g=await clsFS.audGet('prueba');return r.type==='audio/mpeg'&&r.data.length===b.length&&r.data.every((v,i)=>v===b[i])&&g===null?'ok':'distinto'"));
            assertTrue(run(s, "await clsFS.audGet('../db.json');return 'permitido'").startsWith("ERR"));

            assertEquals("true", run(s, "const f=await document.fonts.load('700 20px Montserrat');return f.length>0"));
            System.out.println("CLS h264 " + run(s, "return window.VideoEncoder?(await VideoEncoder.isConfigSupported({codec:'avc1.640028',width:1280,height:720,bitrate:4e6})).supported:'sin VideoEncoder'"));

            // exportar: 2 MB en partes, por el mismo camino que usa el juego
            run(s, "CLS.download('prueba-cls.json','x'.repeat(2000000));return 1");
            waitFor(s, "document.querySelector('[data-a=mob-save]')?'listo':''");
            eval(s, "document.querySelector('[data-a=mob-save]').click()");
            waitFor(s, "document.querySelector('[data-a=mob-save]')?'':'guardado'");
            ContentResolver cr = InstrumentationRegistry.getInstrumentation().getTargetContext().getContentResolver();
            try (Cursor c = cr.query(MediaStore.Downloads.EXTERNAL_CONTENT_URI, new String[] { MediaStore.MediaColumns.SIZE },
                    MediaStore.MediaColumns.DISPLAY_NAME + " LIKE 'prueba-cls%'", null, null)) {
                assertTrue(c != null && c.moveToFirst());
                assertEquals(2000000, c.getInt(0));
            }
            cr.delete(MediaStore.Downloads.EXTERNAL_CONTENT_URI, MediaStore.MediaColumns.DISPLAY_NAME + " LIKE 'prueba-cls%'", null);
        }
    }

    @Test
    public void backButton() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            waitFor(s, READY);
            eval(s, "CLS.go('config');CLS.modal('<b>prueba</b>')");
            back(s);
            waitFor(s, "document.querySelector('#modals').children.length===0&&CLS.scr==='config'?'cerró la ventana':''");
            back(s);
            waitFor(s, "CLS.scr==='menu'?'volvió':''");
            back(s);
            waitFor(s, "document.querySelector('#modals [data-a=cf-ok]')?'pregunta antes de salir':''");
        }
    }

    private static void back(ActivityScenario<MainActivity> s) {
        s.onActivity(a -> a.getOnBackPressedDispatcher().onBackPressed());
    }

    @Test
    public void saveSurvivesRestart() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            waitFor(s, READY);
            // sin C.save(true): tiene que alcanzar con que la app pase a segundo plano
            eval(s, "CLS.db.coins=4321;CLS.save()");
            s.moveToState(Lifecycle.State.CREATED);
            Thread.sleep(1500);
            s.moveToState(Lifecycle.State.RESUMED);
        }
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            waitFor(s, READY);
            assertEquals("4321", eval(s, "String(CLS.db.coins)"));
        }
    }
}
