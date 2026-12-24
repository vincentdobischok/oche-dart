package com.dartpath.app;

import android.content.res.Configuration;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (BuildConfig.PROBE) WebView.setWebContentsDebuggingEnabled(true);
        anpassen();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        anpassen();
    }

    /** Hintergrund hinter der Oberfläche (hell/dunkel) und Schriftgröße des Systems: bis 130 %, darüber passen die Tasten im Spiel nicht mehr. */
    private void anpassen() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        WebView web = getBridge().getWebView();
        int farbe = ContextCompat.getColor(this, R.color.grund);
        web.setBackgroundColor(farbe);
        getWindow().getDecorView().setBackgroundColor(farbe);
        float schrift = getResources().getConfiguration().fontScale;
        web.getSettings().setTextZoom(Math.round(100 * Math.max(1f, Math.min(1.3f, schrift))));
    }
}
