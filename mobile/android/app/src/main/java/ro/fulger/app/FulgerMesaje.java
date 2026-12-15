package ro.fulger.app;

import androidx.annotation.NonNull;
import com.capacitorjs.plugins.pushnotifications.PushNotificationsPlugin;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/** Mesajele de la server. Un apel, când nu ești în aplicație, sună ca un apel adevărat; restul merg ca înainte. */
public class FulgerMesaje extends FirebaseMessagingService {

    @Override
    public void onMessageReceived(@NonNull RemoteMessage m) {
        super.onMessageReceived(m);
        Map<String, String> d = m.getData();
        String motiv = d.get("apel");
        if (motiv != null && !motiv.isEmpty() && !MainActivity.vizibil) {
            long at;
            try {
                at = Long.parseLong(d.get("at"));
            } catch (Exception e) {
                at = System.currentTimeMillis();
            }
            // Prea vechi (telefonul a fost fără semnal): nu mai sună, rămâne doar „Te-am sunat”.
            String conv = d.get("conv") == null ? "main" : d.get("conv");
            if (System.currentTimeMillis() - at > 120_000) Apel.respins(this, motiv, conv, at);
            else Apel.suna(this, motiv, conv, at);
            return;
        }
        PushNotificationsPlugin.sendRemoteMessage(m);
    }

    @Override
    public void onNewToken(@NonNull String token) {
        super.onNewToken(token);
        PushNotificationsPlugin.onNewToken(token);
    }
}
