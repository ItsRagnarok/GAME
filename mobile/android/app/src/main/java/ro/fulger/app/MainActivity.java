package ro.fulger.app;

import android.app.AlertDialog;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** E aplicația pe ecran? Atunci apelul sună în chat; altfel pe tot telefonul. */
    static volatile boolean vizibil = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // descărcările din Fișiere intră direct în galerie
        registerPlugin(Galerie.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        WebView w = getBridge() != null ? getBridge().getWebView() : null;
        // apelul răspuns de pe ecranul de apel pornește singur sunetul
        if (w != null) w.getSettings().setMediaPlaybackRequiresUserGesture(false);
        Apel.canal(this);
        deschide(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        deschide(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        vizibil = true;
        Apel.opreste(this);
        String lasat = Apel.deLasat(this);
        if (lasat != null) incarca(lasat);
        cerePermisiune();
    }

    @Override
    public void onPause() {
        vizibil = false;
        super.onPause();
    }

    private void deschide(Intent i) {
        if (i == null) return;
        String url = i.getStringExtra("apel_url");
        if (url == null || !url.startsWith(Apel.BAZA + "/")) return;
        i.removeExtra("apel_url");
        incarca(url);
    }

    private void incarca(final String url) {
        final WebView w = getBridge() != null ? getBridge().getWebView() : null;
        if (w != null) w.post(() -> w.loadUrl(url));
    }

    /** Android 14+: ca să apară apelul pe tot ecranul, telefonul cere o permisiune. O cerem o singură dată. */
    private void cerePermisiune() {
        if (Build.VERSION.SDK_INT < 34) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm == null || nm.canUseFullScreenIntent()) return;
        SharedPreferences p = getSharedPreferences(Apel.PREF + "-setari", MODE_PRIVATE);
        if (p.getBoolean("intrebat", false)) return;
        p.edit().putBoolean("intrebat", true).apply();
        new AlertDialog.Builder(this)
            .setTitle("Lasă-l pe Fulger să te sune")
            .setMessage("Ca apelul lui să apară pe tot ecranul (și cu telefonul blocat), pornește „Notificări pe ecran complet” pentru Fulger.")
            .setPositiveButton("Deschide setările", (d, x) -> {
                try {
                    startActivity(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getPackageName())));
                } catch (Exception e) {
                    startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
                }
            })
            .setNegativeButton("Mai târziu", null)
            .show();
    }
}
