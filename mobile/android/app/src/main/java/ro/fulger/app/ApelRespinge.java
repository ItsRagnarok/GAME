package ro.fulger.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** „Respinge” din notificarea de apel. */
public class ApelRespinge extends BroadcastReceiver {

    @Override
    public void onReceive(Context c, Intent i) {
        String motiv = i.getStringExtra("motiv");
        if (motiv == null) {
            Apel.opreste(c);
            return;
        }
        String conv = i.getStringExtra("conv");
        Apel.respins(c, motiv, conv == null ? "main" : conv, i.getLongExtra("at", System.currentTimeMillis()));
    }
}
