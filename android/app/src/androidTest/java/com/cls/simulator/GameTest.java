package com.cls.simulator;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.accessibilityservice.AccessibilityService;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.provider.MediaStore;
import android.view.accessibility.AccessibilityNodeInfo;
import android.view.inputmethod.InputMethodManager;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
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
        eval(s, "window.__f=0;requestAnimationFrame(()=>__f=1);0");
        Thread.sleep(2000);
        throw new AssertionError("sin respuesta: " + js + " | " + eval(s, "JSON.stringify({va:window.__p,pantalla:CLS.scr,oculta:document.hidden,dibuja:window.__f,ventanas:document.querySelector('#modals').textContent.slice(0,80)})"));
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
            // las partes del guardado
            assertEquals("ok", run(s,
                "const b=new Uint8Array(200001).map((_,i)=>i*7);await clsFS.pon('partes/prueba',b);const r=await clsFS.lee('partes/prueba'),l=await clsFS.lista('partes');" +
                "await clsFS.borra('partes/prueba');const g=await clsFS.lee('partes/prueba'),m=await clsFS.lista('partes');" +
                "return r.length===b.length&&r.every((v,i)=>v===b[i])&&l.includes('prueba')&&!m.includes('prueba')&&g===null?'ok':'distinto'"));
            assertTrue(run(s, "await clsFS.lee('partes/../db.json');return 'permitido'").startsWith("ERR"));
            assertTrue(run(s, "await clsFS.borra('audio/prueba');return 'permitido'").startsWith("ERR"));

            assertEquals("true", run(s, "const f=await document.fonts.load('700 20px Montserrat');return f.length>0"));
            System.out.println("CLS h264 " + run(s, "return window.VideoEncoder?(await VideoEncoder.isConfigSupported({codec:'avc1.640028',width:1280,height:720,bitrate:4e6})).supported:'sin VideoEncoder'"));

            // exportar: 2 MB en partes, por el mismo camino que usa el juego
            run(s, "CLS.download('prueba-cls.json','x'.repeat(2000000));return 1");
            waitFor(s, "document.querySelector('[data-a=mob-save]')?'listo':''");
            eval(s, "document.querySelector('[data-a=mob-save]').click()");
            waitFor(s, "document.querySelector('[data-a=mob-save]')?'':'guardado'");
            ContentResolver cr = InstrumentationRegistry.getInstrumentation().getTargetContext().getContentResolver();
            // el archivo se lee entero apenas se guarda; el tamaño que anota Android en su índice puede llegar un momento después
            Uri saved;
            try (Cursor c = cr.query(MediaStore.Downloads.EXTERNAL_CONTENT_URI, new String[] { MediaStore.MediaColumns._ID },
                    MediaStore.MediaColumns.DISPLAY_NAME + " LIKE 'prueba-cls%'", null, null)) {
                assertTrue(c != null && c.moveToFirst());
                saved = ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, c.getLong(0));
            }
            int total = 0;
            try (InputStream in = cr.openInputStream(saved)) {
                byte[] b = new byte[65536];
                for (int n; (n = in.read(b)) > 0; total += n) for (int i = 0; i < n; i++) if (b[i] != 'x') throw new AssertionError("contenido distinto en " + (total + i));
            }
            assertEquals(2000000, total);
            int size = 0;
            for (int i = 0; i < 40 && size != 2000000; i++) {
                if (i > 0) Thread.sleep(250);
                try (Cursor c = cr.query(saved, new String[] { MediaStore.MediaColumns.SIZE }, null, null, null)) {
                    assertTrue(c != null && c.moveToFirst());
                    size = c.getInt(0);
                }
            }
            assertEquals(2000000, size);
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

    /** Una partida dañada se aparta y vuelve la última copia de seguridad */
    @Test
    public void damagedSave() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            waitFor(s, READY);
            // saveLock: que el guardado al salir no pise el archivo que prepara la prueba
            assertEquals("ok", run(s, "CLS.saveLock=true;await new Promise(r=>setTimeout(r,500));CLS.db.coins=8765;await CLS.backup('antes');" +
                "for(const id of await clsFS.lista('partidas'))await clsFS.borra('partidas/'+id);await clsFS.writeDB('{\"clubs\":[{');return 'ok'"));
        }
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            waitFor(s, READY);
            assertEquals("8765", eval(s, "String(CLS.db.coins)"));
            waitFor(s, "document.querySelector('#modals').textContent.includes('Se recuperó la copia')?'avisa':''");
            assertEquals("{\"clubs\":[{", run(s, "return clsFS.readBackup((await clsFS.backups()).find(n=>n.endsWith('-rota')))"));
            assertEquals("4", run(s, "for(let i=1;i<8;i++)await clsFS.backup('2020010100000'+i+'-dia','{}');return (await clsFS.backups()).filter(n=>n.endsWith('-dia')).length"));
            assertTrue(run(s, "return clsFS.readBackup('../db')").startsWith("ERR"));
            shot("partida-recuperada");
        }
    }

    /** Pantalla completa, también al volver a la app, y los tres tamaños de interfaz */
    @Test
    public void fullScreenAndSizes() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            waitFor(s, READY);
            barsHidden(s);
            s.moveToState(Lifecycle.State.CREATED);
            s.moveToState(Lifecycle.State.RESUMED);
            barsHidden(s);
            int normal = Integer.parseInt(eval(s, "String(innerWidth)"));
            for (String[] k : new String[][] { { "chico", "0.85" }, { "grande", "1.15" }, { "normal", "1" } }) {
                eval(s, "CLS.go('config');[...document.querySelectorAll('[data-a=mob-size]')].find(b=>b.dataset.k==='" + k[0] + "').click()");
                String want = String.valueOf(Math.round(normal / Double.parseDouble(k[1])));
                waitFor(s, "Math.abs(innerWidth-" + want + ")<3&&Math.abs(document.documentElement.clientWidth-" + want + ")<3?'" + k[0] + "':''");
                Thread.sleep(300);
                assertEquals("true", eval(s, "document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.classList.contains('mob-s')"));
                shot("tamano-" + k[0]);
            }
        }
    }

    private static void barsHidden(ActivityScenario<MainActivity> s) throws Exception {
        boolean[] seen = new boolean[1];
        for (int i = 0; i < 20; i++) {
            Thread.sleep(500);
            s.onActivity(a -> seen[0] = ViewCompat.getRootWindowInsets(a.getWindow().getDecorView()).isVisible(WindowInsetsCompat.Type.statusBars())
                || ViewCompat.getRootWindowInsets(a.getWindow().getDecorView()).isVisible(WindowInsetsCompat.Type.navigationBars()));
            if (!seen[0]) return;
        }
        throw new AssertionError("las barras del teléfono siguen a la vista");
    }

    private static final String CHECK = "const f0=window.fetch;window.fetch=async()=>({ok:true,json:async()=>({tag_name:'v99.0.0',body:'- Cambio uno\\n- Cambio dos'," +
        "assets:[{name:'CLS-Simulator-99.0.0.apk',size:14000000,digest:'sha256:%s',browser_download_url:'%s'}]})});await clsUpd.check();window.fetch=f0;return (await clsUpd.get()).state";

    /** Aviso con novedades, descarga comprobada y, al final, el instalador de Android pidiendo confirmar */
    @Test
    public void update() throws Exception {
        String base = "https://github.com/zDarze/cls-simulator/releases/download/v1.0.5/", yml = "c02dce1c957dc222af39ac54abc4aa52fe273d82ad6730f912c420d80549eb96";
        Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
        File apk = new File(app.getCacheDir(), "actualizacion/cls.apk");
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            waitFor(s, READY);
            // archivos que no sirven: otra dirección, contenido cambiado y algo que no es una versión más nueva
            assertTrue(run(s, "return clsNative('updDownload',{url:'https://example.com/x.apk',sha256:''})").startsWith("ERR Dirección"));
            assertTrue(run(s, "return clsNative('updDownload',{url:'" + base + "latest.yml',sha256:'00'})").startsWith("ERR La descarga"));
            assertTrue(run(s, "return clsNative('updDownload',{url:'" + base + "latest.yml',sha256:'" + yml + "'})").startsWith("ERR El archivo"));
            assertEquals("false", String.valueOf(apk.exists()));

            // la APK más nueva ya está en la caché, como después de una descarga completa
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (InputStream in = InstrumentationRegistry.getInstrumentation().getContext().getAssets().open("nueva.apk"); OutputStream out = new FileOutputStream(apk)) {
                byte[] b = new byte[65536];
                for (int n; (n = in.read(b)) > 0; ) {
                    out.write(b, 0, n);
                    md.update(b, 0, n);
                }
            }
            StringBuilder sha = new StringBuilder();
            for (byte x : md.digest()) sha.append(String.format("%02x", x));

            run(s, "CLS.go('menu');return 1");
            assertEquals("available", run(s, String.format(CHECK, sha, base + "x.apk")));
            eval(s, "document.querySelector('#upd-now').click()");
            assertEquals("true", eval(s, "document.querySelector('#modals').textContent.includes('Cambio dos')"));
            shot("actualizacion-aviso");
            InstrumentationRegistry.getInstrumentation().getUiAutomation().executeShellCommand("appops set " + app.getPackageName() + " REQUEST_INSTALL_PACKAGES allow").close();
            // el permiso se aplica en otro proceso: si se toca antes, Android abre sus ajustes en lugar del instalador
            for (int i = 0; !app.getPackageManager().canRequestPackageInstalls(); i++) {
                if (i > 60) throw new AssertionError("Android no aplicó el permiso para instalar");
                Thread.sleep(250);
            }
            eval(s, "document.querySelector('[data-a=upd-ok]').click()");
            for (int i = 0; ; i++) {
                AccessibilityNodeInfo w = InstrumentationRegistry.getInstrumentation().getUiAutomation().getRootInActiveWindow();
                if (w != null && String.valueOf(w.getPackageName()).contains("packageinstaller")) break;
                if (i > 60) throw new AssertionError("no abrió el instalador, se ve " + (w == null ? "nada" : w.getPackageName()) + ": " + eval(s, "clsUpd.get().then(u=>window.__u=JSON.stringify(u)),window.__u"));
                Thread.sleep(500);
            }
            shot("actualizacion-instalador");
            InstrumentationRegistry.getInstrumentation().getUiAutomation().performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK);
        }
    }

    /** Guarda lo que se ve en la pantalla real del teléfono; el workflow lo sube con los resultados */
    private static void shot(String name) throws Exception {
        String dir = InstrumentationRegistry.getArguments().getString("additionalTestOutputDir");
        if (dir == null) return;
        Thread.sleep(700);
        Bitmap b = InstrumentationRegistry.getInstrumentation().getUiAutomation().takeScreenshot();
        try (FileOutputStream o = new FileOutputStream(new File(dir, name + ".png"))) {
            b.compress(Bitmap.CompressFormat.PNG, 90, o);
        }
    }

    /** Las 12 estéticas, pantalla por pantalla: sin errores y sin que nada se salga de costado */
    @Test
    public void allLooks() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            waitFor(s, READY);
            assertEquals("ok", run(s, "window.__e=[];addEventListener('error',e=>__e.push(e.message));addEventListener('unhandledrejection',e=>__e.push(String(e.reason)));" +
                "const C=CLS;C.db.set.music=0;C.LEAGUES.slice(0,1).forEach(l=>C.importLeague(l.id));" +
                "const T=C.Tourn.create({format:'liga',name:'Liga Prueba',double:true,teams:C.db.clubs.slice(0,14).map(c=>c.id)});C.db.tourns.push(T);" +
                "for(let i=0;i<30;i++){const n=C.Tourn.nextMatch(T);C.Tourn.apply(T,n.st,n.M,C.quickSim(C.Tourn.prepare(T,n.st,n.M,{})))}window.__t=T;return 'ok'"));
            for (String look : new String[] { "aeri", "promiedos", "sofaweb", "nineweb", "cllweb", "clasico", "wfs", "retro", "prom", "cll", "wfsold", "repromiedos" }) {
                assertEquals(look, "bien", run(s, "const C=CLS,bad=[];C.db.aesth='" + look + "';C.applyTheme();document.querySelector('#modals').replaceChildren();window.__ms=[];" +
                    "for(const n of ['menu','amistoso','gira','tmenu','tcreate','lmenu','intl','clubs','club','config','tview']){window.__p='" + look + " '+n;const t0=performance.now();C.go(n,n==='club'?C.db.clubs[0].id:n==='tview'?{T:__t}:undefined);" +
                    "await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,60)));if(!document.documentElement.classList.contains('mob-s'))bad.push(n+': sin diseño móvil');" +
                    "if(document.documentElement.scrollWidth>innerWidth+1)bad.push(n+': se sale '+document.documentElement.scrollWidth+'/'+innerWidth);__ms.push(n+' '+Math.round(performance.now()-t0))}return bad.concat(__e).join(' | ')||'bien'"));
                System.out.println("CLS " + look + " ms por pantalla: " + eval(s, "__ms.join(', ')"));
                shot(look + "-torneo");
                eval(s, "CLS.go('menu')");
                shot(look + "-menu");
            }
        }
    }

    /** Un partido en vivo se pausa al cambiar de app o con Atrás, y sigue donde estaba */
    @Test
    public void matchPauses() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            waitFor(s, READY);
            assertEquals("ok", run(s, "const C=CLS;C.db.set.music=0;if(C.db.clubs.length<2)C.importLeague(C.LEAGUES[0].id);C.db.set.speed='x1';" +
                "document.querySelector('#modals').replaceChildren();C.go('match',{setup:C.prepareSetup(C.db.clubs[0],C.db.clubs[1],{}),friendly:true});await new Promise(r=>setTimeout(r,300));document.querySelector('[data-a=mc-start]').click();return 'ok'"));
            waitFor(s, "parseInt(document.querySelector('#mmin').textContent)>1?'corre':''");
            shot("partido");
            s.moveToState(Lifecycle.State.CREATED);
            Thread.sleep(800);
            s.moveToState(Lifecycle.State.RESUMED);
            waitFor(s, "CLS.mc.paused===1&&document.querySelector('.m-pz')?'pausado':''");
            Thread.sleep(1500);
            String min = eval(s, "String(CLS.mc.m.mm)");
            Thread.sleep(3000);
            assertEquals(min, eval(s, "String(CLS.mc.m.mm)"));
            back(s);
            waitFor(s, "CLS.mc.paused===0&&CLS.mc.m.mm>" + min + "?'sigue':''");
            back(s);
            waitFor(s, "CLS.mc.paused===1?'pausado con Atrás':''");
        }
    }

    /** Con el teclado abierto, el campo que se escribe queda a la vista */
    @Test
    public void keyboard() throws Exception {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(MainActivity.class)) {
            waitFor(s, READY);
            run(s, "const C=CLS;if(!C.db.clubs.length)C.importLeague(C.LEAGUES[0].id);C.go('club',C.db.clubs[0].id);const i=document.querySelector('#prof input[data-i]')||document.querySelectorAll('#prof input')[1];i.id='campo';i.focus();return 1");
            String before = eval(s, "String(visualViewport.height)");
            s.onActivity(a -> {
                a.getBridge().getWebView().requestFocus();
                a.getSystemService(InputMethodManager.class).showSoftInput(a.getBridge().getWebView(), 0);
            });
            Thread.sleep(3000);
            System.out.println("CLS teclado " + before + " -> " + eval(s, "visualViewport.height+' '+innerHeight+' '+document.activeElement.id"));
            shot("teclado");
            assertEquals("visible", eval(s, "(()=>{const r=document.querySelector('#campo').getBoundingClientRect();return r.top>=0&&r.bottom<=visualViewport.height+1?'visible':r.top+'-'+r.bottom+' de '+visualViewport.height})()"));
        }
    }
}
