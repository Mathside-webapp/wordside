package com.wordside.app;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.*;
import android.net.Uri;
import android.provider.Settings;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.*;

final class Updates {
    // Use a dedicated mobile release manifest, never the website release number.
    static final String MANIFEST="https://wordside.pages.dev/mobile/latest.json";
    static final long MAX_APK=60L*1024*1024;
    volatile boolean cancelled; java.util.function.IntConsumer progress; final Activity activity;
    Updates(Activity a){activity=a;}
    static final class Release{
        final int code; final long size; final JSONObject metadata;final String name,url,sha;
        Release(JSONObject j)throws Exception{
            if(!j.getString("apk").equals("https://wordside.pages.dev/mobile/"+j.getInt("versionCode")+".apk"))throw new IOException(); metadata=j; size=j.getLong("size"); if(size<=0||size>MAX_APK||!"published".equals(j.getString("status")))throw new IOException(); code=j.getInt("versionCode");name=j.getString("versionName");url=j.getString("apk");sha=j.getString("sha256");
            URI uri=new URI(url);
            if(!"https".equals(uri.getScheme())||!"wordside.pages.dev".equals(uri.getHost())||uri.getPort()!=-1||uri.getUserInfo()!=null
                ||!uri.getPath().startsWith("/mobile/")||!uri.getPath().endsWith(".apk")||!sha.matches("[0-9a-fA-F]{64}"))throw new IOException("Invalid release metadata");
        }
    }
    HttpURLConnection connect(String url)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(15000);c.setReadTimeout(30000);c.setRequestProperty("Cache-Control","no-cache");return c;
    }
    byte[] read(InputStream in)throws IOException{
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        for(int b;(b=in.read())!=-1;){if(out.size()>=32768)throw new IOException();out.write(b);}
        return out.toByteArray();
    }
    Release check()throws Exception{
        HttpURLConnection c=connect(MANIFEST);
        try{if(c.getResponseCode()!=200)throw new IOException("No published mobile release is available yet.");
            try(InputStream in=c.getInputStream()){JSONObject j=new JSONObject(new String(read(in),StandardCharsets.UTF_8));
                if(!activity.getPackageName().equals(j.getString("packageName")))throw new IOException("Wrong package");
                Release r=new Release(j);
                if(r.code<=BuildConfig.VERSION_CODE)return null;
                PackageInfo current=activity.getPackageManager().getPackageInfo(activity.getPackageName(),PackageManager.GET_SIGNING_CERTIFICATES);
                byte[] cert=current.signingInfo.getApkContentsSigners()[0].toByteArray();
                byte[] digest=MessageDigest.getInstance("SHA-256").digest(cert);
                StringBuilder hex=new StringBuilder();for(byte b:digest)hex.append(String.format(Locale.ROOT,"%02x",b&255));
                if(!hex.toString().equalsIgnoreCase(j.getString("signerSha256")))throw new IOException("Release signing certificate does not match installed app.");
                return r;
            }
        }finally{c.disconnect();}
    }
    File download(Release r)throws Exception{
        File dir=new File(activity.getCacheDir(),"updates");if(!dir.exists()&&!dir.mkdirs())throw new IOException("No update storage");
        File target=new File(dir,"wordside.apk");if(target.exists())target.delete();
        HttpURLConnection c=connect(r.url);
        try{
            if(c.getResponseCode()!=200)throw new IOException("Download failed");
            MessageDigest md=MessageDigest.getInstance("SHA-256");long total=0;
            try(InputStream in=c.getInputStream();OutputStream out=new FileOutputStream(target)){
                byte[] buf=new byte[16384];for(int n;(n=in.read(buf))!=-1;){if(cancelled)throw new IOException("Cancelled");total+=n;progress.accept((int)(total*100/r.size));if(total>MAX_APK)throw new IOException("Update too large");out.write(buf,0,n);md.update(buf,0,n);}
            }
            StringBuilder hex=new StringBuilder();for(byte b:md.digest())hex.append(String.format(Locale.ROOT,"%02x",b&255));
            if(total!=r.size||cancelled)throw new IOException(); if(!hex.toString().equalsIgnoreCase(r.sha))throw new IOException("Update checksum mismatch");
            PackageManager pm=activity.getPackageManager();int flag=PackageManager.GET_SIGNING_CERTIFICATES;
            PackageInfo incoming=pm.getPackageArchiveInfo(target.getAbsolutePath(),flag),installed=pm.getPackageInfo(activity.getPackageName(),flag);
            if(incoming==null||!activity.getPackageName().equals(incoming.packageName)||incoming.getLongVersionCode()!=r.code
                ||incoming.getLongVersionCode()<=installed.getLongVersionCode()||incoming.signingInfo==null||installed.signingInfo==null
                ||!Arrays.equals(incoming.signingInfo.getApkContentsSigners(),installed.signingInfo.getApkContentsSigners()))throw new IOException("Update package/signature mismatch");
            return target;
        }catch(Exception e){target.delete();throw e;}finally{c.disconnect();}
    }
    void install(File target)throws Exception{
        if(!activity.getPackageManager().canRequestPackageInstalls()){
            activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+activity.getPackageName())));
            throw new IOException("Allow this app to install updates, then tap Install again.");
        }
        Uri uri=Uri.parse("content://"+activity.getPackageName()+".updates/wordside.apk");
        activity.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
    }
}
