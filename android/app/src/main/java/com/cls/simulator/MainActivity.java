package com.cls.simulator;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ClsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Atrás lo resuelve el juego: cerrar una ventana, volver de pantalla o preguntar antes de salir
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().triggerWindowJSEvent("clsback");
            }
        });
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
