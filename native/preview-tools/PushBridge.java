package com.wordside.mobile;
import android.content.Context;
import java.util.function.Consumer;
final class PushBridge{
    static boolean ready(Context c){return false;}
    static void getToken(Context c,Consumer<String> result){result.accept(null);}
}
