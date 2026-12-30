package com.wordside.mobile;
import android.Manifest;
import android.app.*;
import android.os.Build;
import android.content.*;
import android.content.pm.PackageManager;
final class DeviceAlerts {
    static void show(Context c,String title,String body){
        if(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
        NotificationManager nm=c.getSystemService(NotificationManager.class);
        String channel="wordside_classroom";
        nm.createNotificationChannel(new NotificationChannel(channel,"Classroom updates",NotificationManager.IMPORTANCE_DEFAULT));
        Intent i=new Intent(c,MainActivity.class).putExtra("open_inbox",true).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent p=PendingIntent.getActivity(c,0,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification b=new Notification.Builder(c,channel).setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle(title).setContentText(body)
            .setContentIntent(p).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PRIVATE).build();
        nm.notify((int)(System.currentTimeMillis()&0x7fffffff),b);
    }
}
