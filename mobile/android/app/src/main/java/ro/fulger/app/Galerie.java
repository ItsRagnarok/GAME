package ro.fulger.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.UUID;

/**
 * Salvează pe telefon un fișier descărcat din Fulger. Pagina îl trimite în bucăți (base64):
 * incepe → adauga (de câte ori e nevoie) → termina. Pozele și video-urile intră în galerie
 * (Pictures/Fulger, Movies/Fulger), restul în Descărcări/Fulger.
 */
@CapacitorPlugin(name = "Galerie")
public class Galerie extends Plugin {

    private File temp(String id) {
        return new File(getContext().getCacheDir(), "galerie-" + id.replaceAll("[^a-zA-Z0-9-]", "") + ".part");
    }

    @PluginMethod
    public void incepe(PluginCall call) {
        String id = UUID.randomUUID().toString();
        try {
            new FileOutputStream(temp(id)).close();
            JSObject r = new JSObject();
            r.put("id", id);
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Nu am putut începe salvarea.");
        }
    }

    @PluginMethod
    public void adauga(PluginCall call) {
        String id = call.getString("id", "");
        String date = call.getString("date", "");
        try (FileOutputStream o = new FileOutputStream(temp(id), true)) {
            o.write(Base64.decode(date, Base64.DEFAULT));
            call.resolve();
        } catch (Exception e) {
            call.reject("Nu am putut salva o bucată.");
        }
    }

    @PluginMethod
    public void termina(PluginCall call) {
        String id = call.getString("id", "");
        String tip = call.getString("tip", "");
        String nume = call.getString("nume", "fisier");
        File f = temp(id);
        if (tip == null) tip = "";
        nume = nume.replaceAll("[\\\\/:*?\"<>|]", "-");
        boolean poza = tip.startsWith("image/"), video = tip.startsWith("video/");
        String unde = poza || video ? "galerie" : "descarcari";
        ContentResolver cr = getContext().getContentResolver();
        Uri colectie;
        String dosar;
        if (poza) {
            colectie = MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
            dosar = Environment.DIRECTORY_PICTURES + "/Fulger";
        } else if (video) {
            colectie = MediaStore.Video.Media.EXTERNAL_CONTENT_URI;
            dosar = Environment.DIRECTORY_MOVIES + "/Fulger";
        } else if (Build.VERSION.SDK_INT >= 29) {
            colectie = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
            dosar = Environment.DIRECTORY_DOWNLOADS + "/Fulger";
        } else {
            f.delete();
            call.reject("Pe telefonul ăsta fișierul se poate deschide, dar nu salva direct.");
            return;
        }
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, nume);
        if (!tip.isEmpty()) v.put(MediaStore.MediaColumns.MIME_TYPE, tip);
        if (Build.VERSION.SDK_INT >= 29) {
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, dosar);
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
        }
        Uri u = null;
        try {
            u = cr.insert(colectie, v);
            if (u == null) throw new Exception("insert");
            try (InputStream in = new FileInputStream(f); OutputStream out = cr.openOutputStream(u)) {
                byte[] b = new byte[65536];
                int n;
                while ((n = in.read(b)) > 0) out.write(b, 0, n);
            }
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues gata = new ContentValues();
                gata.put(MediaStore.MediaColumns.IS_PENDING, 0);
                cr.update(u, gata, null, null);
            }
            JSObject r = new JSObject();
            r.put("unde", unde);
            call.resolve(r);
        } catch (Exception e) {
            if (u != null) cr.delete(u, null, null);
            call.reject(Build.VERSION.SDK_INT < 29
                ? "Dă-i voie aplicației să salveze poze din Setări, apoi mai încearcă."
                : "Nu am putut salva pe telefon.");
        } finally {
            f.delete();
        }
    }

    @PluginMethod
    public void renunta(PluginCall call) {
        temp(call.getString("id", "")).delete();
        call.resolve();
    }
}
