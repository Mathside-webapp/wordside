package com.wordside.mobile;
import android.content.Context;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;
import java.util.function.Consumer;
final class PushBridge{
    static boolean ready(Context c){return !FirebaseApp.getApps(c).isEmpty();}
    static void getToken(Context c,Consumer<String> result){
        if(!ready(c)){result.accept(null);return;}
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t->result.accept(t.isSuccessful()?t.getResult():null));
    }
}
