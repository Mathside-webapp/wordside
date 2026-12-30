package com.wordside.mobile;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/** Data-only push avoids exposing learner names, scores or record content on a lock screen. */
public final class WordsideMessaging extends FirebaseMessagingService {
    public static final String CHANNEL="wordside_classroom";
    @Override public void onNewToken(String token){
        // Registration is authorized by the current Supabase session; no service account key on device.
        getSharedPreferences("push",MODE_PRIVATE).edit().putBoolean("registration_needed",true).apply();
    }
    @Override public void onMessageReceived(RemoteMessage msg){
        // Backend messages include the intended account ID, never private school content.
        String expected=msg.getData().get("recipient");
        org.json.JSONObject saved=new Vault(this).get();
        boolean enabled=getSharedPreferences("push",MODE_PRIVATE).getBoolean("enabled",false);
        if(!enabled||saved==null||expected==null||!expected.equals(saved.optString("user_id")))return;
        DeviceAlerts.show(this,"Wordside","A classroom update is available. Open Wordside to view it.");
    }
}
