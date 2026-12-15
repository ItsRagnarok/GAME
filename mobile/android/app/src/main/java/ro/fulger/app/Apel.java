package ro.fulger.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import androidx.core.graphics.drawable.IconCompat;

/** Fulger te sună: ecranul de apel pe tot telefonul (ca un apel adevărat), cu Răspunde și Respinge. */
public final class Apel {

    static final String CANAL = "fulger-apel-v1";
    static final int ID = 4242;
    static final String RASPUNDE = "ro.fulger.app.RASPUNDE";
    static final String PREF = "fulger-apel";
    static final String BAZA = "https://fulger.electrofield.ro";

    private Apel() {}

    static void canal(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CANAL) != null) return;
        NotificationChannel ch = new NotificationChannel(CANAL, "Fulger te sună (apel)", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Ecranul de apel când te sună Fulger");
        Uri sunet = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        ch.setSound(
            sunet,
            new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
        );
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[] { 0, 800, 600, 800, 600, 800, 600 });
        ch.enableLights(true);
        ch.setLightColor(0xFFC6FF4A);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
    }

    static Intent spre(Context c, Class<?> cls, String motiv, String conv, long at) {
        return new Intent(c, cls).putExtra("motiv", motiv).putExtra("conv", conv).putExtra("at", at);
    }

    /** Sună: notificare de apel cu ecran întreg (pe telefon blocat sau în altă aplicație). */
    static void suna(Context c, String motiv, String conv, long at) {
        canal(c);
        int fl = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Intent ecran = spre(c, ApelActivity.class, motiv, conv, at).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        PendingIntent ecranPi = PendingIntent.getActivity(c, 1, ecran, fl);
        Intent da = spre(c, ApelActivity.class, motiv, conv, at).setAction(RASPUNDE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent daPi = PendingIntent.getActivity(c, 2, da, fl);
        PendingIntent nuPi = PendingIntent.getBroadcast(c, 3, spre(c, ApelRespinge.class, motiv, conv, at), fl);

        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CANAL)
            .setSmallIcon(R.drawable.ic_stat_fulger)
            .setColor(0xFFC6FF4A)
            .setContentTitle("Fulger te sună")
            .setContentText(motiv)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setTimeoutAfter(60_000)
            .setContentIntent(ecranPi)
            .setFullScreenIntent(ecranPi, true);
        Notification n;
        try {
            Person fulger = new Person.Builder()
                .setName("Fulger")
                .setIcon(IconCompat.createWithResource(c, R.mipmap.ic_launcher))
                .setImportant(true)
                .build();
            n = b.setStyle(NotificationCompat.CallStyle.forIncomingCall(fulger, nuPi, daPi)).build();
        } catch (RuntimeException e) {
            n = b.addAction(0, "Respinge", nuPi).addAction(0, "Răspunde", daPi).build();
        }
        n.flags |= Notification.FLAG_INSISTENT;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.notify(ID, n);
    }

    static void opreste(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.cancel(ID);
    }

    /** Respins sau nepreluat: data viitoare când deschizi aplicația, în chat rămâne „Te-am sunat”. */
    static void respins(Context c, String motiv, String conv, long at) {
        opreste(c);
        c.getSharedPreferences(PREF, Context.MODE_PRIVATE).edit().putString("motiv", motiv).putString("conv", conv).putLong("at", at).apply();
    }

    /** Adresa din aplicație care deschide apelul (raspunde = pornește direct; respins = doar „Te-am sunat”). */
    static String adresa(String motiv, String conv, long at, boolean raspunde, boolean respins) {
        return BAZA + "/chat?apel=" + Uri.encode(motiv) + "&conv=" + Uri.encode(conv) + "&at=" + at + (raspunde ? "&raspunde=1" : "") + (respins ? "&respins=1" : "");
    }

    /** Un apel respins care încă n-a ajuns în chat. */
    static String deLasat(Context c) {
        SharedPreferences p = c.getSharedPreferences(PREF, Context.MODE_PRIVATE);
        String motiv = p.getString("motiv", null);
        if (motiv == null) return null;
        String url = adresa(motiv, p.getString("conv", "main"), p.getLong("at", 0), false, true);
        p.edit().clear().apply();
        return url;
    }
}
