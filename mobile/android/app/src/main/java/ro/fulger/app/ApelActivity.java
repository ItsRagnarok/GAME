package ro.fulger.app;

import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Ecranul de apel: apare peste orice (și pe telefonul blocat), ca un apel primit de la cineva. */
public class ApelActivity extends Activity {

    private String motiv;
    private String conv;
    private long at;
    private boolean gata;
    private final Handler ceas = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setStatusBarColor(0xFF0E0E0D);
        getWindow().setNavigationBarColor(0xFF0E0E0D);
        citeste(getIntent());
        if (motiv == null) {
            finish();
            return;
        }
        if (Apel.RASPUNDE.equals(getIntent().getAction())) {
            raspunde();
            return;
        }
        setContentView(ecran());
        // nepreluat într-un minut: se oprește și rămâne „Te-am sunat”
        ceas.postDelayed(this::respinge, 60_000);
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        citeste(i);
        if (Apel.RASPUNDE.equals(i.getAction())) raspunde();
    }

    private void citeste(Intent i) {
        motiv = i.getStringExtra("motiv");
        conv = i.getStringExtra("conv");
        if (conv == null) conv = "main";
        at = i.getLongExtra("at", System.currentTimeMillis());
    }

    private void raspunde() {
        if (gata) return;
        gata = true;
        ceas.removeCallbacksAndMessages(null);
        Apel.opreste(this);
        final Intent deschide = new Intent(this, MainActivity.class)
            .putExtra("apel_url", Apel.adresa(motiv, conv, at, true, false))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        KeyguardManager km = getSystemService(KeyguardManager.class);
        if (km != null && km.isKeyguardLocked() && Build.VERSION.SDK_INT >= 26) {
            // telefonul e blocat: îl deblochezi și apoi intră direct în apel
            km.requestDismissKeyguard(
                this,
                new KeyguardManager.KeyguardDismissCallback() {
                    @Override
                    public void onDismissSucceeded() {
                        startActivity(deschide);
                        finish();
                    }

                    @Override
                    public void onDismissCancelled() {
                        Apel.respins(ApelActivity.this, motiv, conv, at);
                        finish();
                    }

                    @Override
                    public void onDismissError() {
                        startActivity(deschide);
                        finish();
                    }
                }
            );
            return;
        }
        startActivity(deschide);
        finish();
    }

    private void respinge() {
        if (gata) return;
        gata = true;
        ceas.removeCallbacksAndMessages(null);
        Apel.respins(this, motiv, conv, at);
        finish();
    }

    @Override
    public void onBackPressed() {
        // înapoi nu închide apelul din greșeală; alegi Respinge sau Răspunde
    }

    @Override
    protected void onDestroy() {
        ceas.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    private int dp(float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private TextView text(String s, float sp, int color, boolean bold) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setTextColor(color);
        t.setGravity(Gravity.CENTER);
        if (bold) t.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        return t;
    }

    private View buton(String eticheta, int fundal, int iconColor, int icon, View.OnClickListener click) {
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.setGravity(Gravity.CENTER_HORIZONTAL);
        FrameLayout cerc = new FrameLayout(this);
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.OVAL);
        g.setColor(fundal);
        cerc.setBackground(g);
        ImageView i = new ImageView(this);
        i.setImageResource(icon);
        i.setColorFilter(iconColor);
        FrameLayout.LayoutParams ip = new FrameLayout.LayoutParams(dp(30), dp(30), Gravity.CENTER);
        cerc.addView(i, ip);
        cerc.setOnClickListener(click);
        cerc.setContentDescription(eticheta);
        col.addView(cerc, new LinearLayout.LayoutParams(dp(76), dp(76)));
        TextView t = text(eticheta, 14, 0xFFCFCFC8, true);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tp.topMargin = dp(10);
        col.addView(t, tp);
        return col;
    }

    private View ecran() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackgroundColor(0xFF0E0E0D);
        root.setPadding(dp(28), dp(72), dp(28), dp(56));

        root.addView(text("Apel de la", 15, 0xFFA3A39C, false));
        LinearLayout.LayoutParams np = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        np.topMargin = dp(6);
        root.addView(text("Fulger", 38, 0xFFF4F4F1, true), np);

        // fulgerul, cu un inel care pulsează ca la un apel
        FrameLayout centru = new FrameLayout(this);
        View inel = new View(this);
        GradientDrawable ig = new GradientDrawable();
        ig.setShape(GradientDrawable.OVAL);
        ig.setColor(0x22C6FF4A);
        inel.setBackground(ig);
        centru.addView(inel, new FrameLayout.LayoutParams(dp(190), dp(190), Gravity.CENTER));
        FrameLayout disc = new FrameLayout(this);
        GradientDrawable dg = new GradientDrawable();
        dg.setShape(GradientDrawable.OVAL);
        dg.setColor(0xFF171716);
        dg.setStroke(dp(1), 0xFF2A2A28);
        disc.setBackground(dg);
        ImageView bolt = new ImageView(this);
        bolt.setImageResource(R.drawable.ic_stat_fulger);
        bolt.setColorFilter(0xFFC6FF4A);
        disc.addView(bolt, new FrameLayout.LayoutParams(dp(64), dp(64), Gravity.CENTER));
        centru.addView(disc, new FrameLayout.LayoutParams(dp(132), dp(132), Gravity.CENTER));
        LinearLayout.LayoutParams cp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f);
        root.addView(centru, cp);
        for (String prop : new String[] { "scaleX", "scaleY" }) {
            ObjectAnimator a = ObjectAnimator.ofFloat(inel, prop, 0.72f, 1.08f);
            a.setDuration(1100);
            a.setRepeatCount(ValueAnimator.INFINITE);
            a.setRepeatMode(ValueAnimator.REVERSE);
            a.start();
        }

        TextView m = text("„" + motiv + "”", 19, 0xFFF4F4F1, false);
        m.setLineSpacing(0, 1.2f);
        root.addView(m);

        LinearLayout rand = new LinearLayout(this);
        rand.setOrientation(LinearLayout.HORIZONTAL);
        rand.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams half = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        rand.addView(buton("Respinge", 0xFFFF5A4E, Color.WHITE, android.R.drawable.ic_menu_close_clear_cancel, v -> respinge()), half);
        rand.addView(buton("Răspunde", 0xFFC6FF4A, 0xFF0E0E0D, R.drawable.ic_stat_fulger, v -> raspunde()), new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        rp.topMargin = dp(44);
        root.addView(rand, rp);
        return root;
    }
}
