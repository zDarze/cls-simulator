package com.cls.simulator;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ClsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // sin esto el WebView ignora el ancho que pide la página, y así se elige el tamaño de la interfaz (mobile.js)
        getBridge().getWebView().getSettings().setUseWideViewPort(true);
        // Atrás lo resuelve el juego: cerrar una ventana, volver de pantalla o preguntar antes de salir
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().triggerWindowJSEvent("clsback");
            }
        });
    }

    // Pantalla completa: las barras del teléfono aparecen al deslizar desde el borde y se van solas.
    // Se repite cada vez que la app vuelve al frente, porque Android las muestra de nuevo tras el teclado, un aviso u otra app
    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (!focus) return;
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    // con la app en segundo plano el juego no sigue gastando batería ni sonando
    @Override
    public void onPause() {
        super.onPause();
        getBridge().getWebView().onPause();
    }

    @Override
    public void onResume() {
        super.onResume();
        getBridge().getWebView().onResume();
    }
}
