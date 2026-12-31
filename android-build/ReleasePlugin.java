package com.wordside.app;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.atomic.AtomicBoolean;
import java.io.File;
import com.google.firebase.messaging.FirebaseMessaging;
import android.content.SharedPreferences;

@CapacitorPlugin(name="Release")
public class ReleasePlugin extends Plugin {
 private final AtomicBoolean busy=new AtomicBoolean();
 private volatile Updates active;
 @PluginMethod public void subscribeUpdates(PluginCall call){
  SharedPreferences prefs=getActivity().getSharedPreferences("wordside_updates",0);
  String topic="wordside-android-v"+BuildConfig.VERSION_CODE;
  String previous=prefs.getString("topic","");
  FirebaseMessaging fcm=FirebaseMessaging.getInstance();
  fcm.subscribeToTopic(topic).addOnCompleteListener(task->{
   if(!task.isSuccessful()){call.reject("Update alerts are unavailable.");return;}
   if(!previous.isEmpty()&&!previous.equals(topic))fcm.unsubscribeFromTopic(previous);
   prefs.edit().putString("topic",topic).apply();
   call.resolve();
  });
 }
 @PluginMethod public void cancel(PluginCall call){
  Updates u=active;
  if(u!=null)u.cancelled=true;
  call.resolve();
 }
 @PluginMethod public void check(PluginCall call){
  new Thread(()->{
   try{
    Updates.Release release=new Updates(getActivity()).check();
    JSObject result=new JSObject();
    result.put("current",BuildConfig.VERSION_NAME);
    result.put("code",BuildConfig.VERSION_CODE);
    if(release!=null)result.put("release",release.metadata);
    call.resolve(result);
   }catch(Exception e){call.reject("Could not check for updates.");}
  }).start();
 }
 @PluginMethod public void install(PluginCall call){
  if(!busy.compareAndSet(false,true)){call.reject("Download in progress.");return;}
  new Thread(()->{
   try{
    Updates u=new Updates(getActivity());active=u;
    u.progress=value->{JSObject data=new JSObject();data.put("percent",value);notifyListeners("progress",data);};
    Updates.Release release=u.check();
    if(release==null||release.code!=call.getInt("version",-1))throw new IllegalArgumentException();
    File file=u.download(release);
    if(u.cancelled)throw new InterruptedException();
    getActivity().runOnUiThread(()->{
     try{u.install(file);call.resolve();}
     catch(Exception e){call.reject("Allow Wordside to install updates in Settings, then retry.");}
    });
   }catch(Exception e){call.reject("Download stopped or verification failed. Retry when connected.");}
   finally{active=null;busy.set(false);}
  }).start();
 }
}
