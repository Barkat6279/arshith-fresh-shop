package com.arshithfresh.app;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** The web session record stores only ciphertext. Its key never leaves Android Keystore. */
@CapacitorPlugin(name = "SessionVault")
public class SessionVault extends Plugin {
    private static final String ALIAS = "arshith.session.v1";
    private static final String PROVIDER = "AndroidKeyStore";

    private synchronized SecretKey key(boolean create) throws Exception {
        KeyStore store = KeyStore.getInstance(PROVIDER);
        store.load(null);
        SecretKey existing = (SecretKey) store.getKey(ALIAS, null);
        if (existing != null || !create) return existing;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER);
        generator.init(new KeyGenParameterSpec.Builder(ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }

    @PluginMethod
    public void seal(PluginCall call) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key(true));
            cipher.updateAAD(call.getString("account").getBytes(StandardCharsets.UTF_8));
            byte[] data = cipher.doFinal(call.getString("token").getBytes(StandardCharsets.UTF_8));
            JSObject result = new JSObject();
            result.put("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP));
            result.put("data", Base64.encodeToString(data, Base64.NO_WRAP));
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Secure storage unavailable");
        }
    }

    @PluginMethod
    public void open(PluginCall call) {
        try {
            SecretKey secret = key(false);
            if (secret == null) {
                call.reject("Session key missing", "INVALID_RECORD");
                return;
            }
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, secret,
                new GCMParameterSpec(128, Base64.decode(call.getString("iv"), Base64.NO_WRAP)));
            cipher.updateAAD(call.getString("account").getBytes(StandardCharsets.UTF_8));
            byte[] data = cipher.doFinal(Base64.decode(call.getString("data"), Base64.NO_WRAP));
            JSObject result = new JSObject();
            result.put("token", new String(data, StandardCharsets.UTF_8));
            call.resolve(result);
        } catch (AEADBadTagException | IllegalArgumentException e) {
            call.reject("Session record invalid", "INVALID_RECORD");
        } catch (Exception e) {
            call.reject("Secure storage unavailable");
        }
    }
}
