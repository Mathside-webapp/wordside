package com.wordside.mobile;
import android.content.Context;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

final class Api {
    static final int TIMEOUT=15000;
    static final int LIMIT=10000000;
    final String base, publicKey; final Vault vault; JSONObject session;
    static final class Failure extends IOException{
        final int status;
        Failure(int code){super("Request failed ("+code+")");status=code;}
    }
    Api(Context context)throws Exception{
        vault=new Vault(context); session=vault.get();
        try(InputStream in=context.getAssets().open("public-config.json")){
            JSONObject c=new JSONObject(new String(read(in,32768),StandardCharsets.UTF_8));
            base=c.getString("url"); publicKey=c.getString("key");
            if(!base.matches("https://[a-z0-9]+\\.supabase\\.co")||!publicKey.startsWith("sb_publishable_"))throw new IOException("Invalid public configuration");
        }
    }
    static byte[] read(InputStream in,int max)throws IOException{
        ByteArrayOutputStream buf=new ByteArrayOutputStream();byte[] bytes=new byte[8192];int n,total=0;
        while((n=in.read(bytes))!=-1){total+=n;if(total>max)throw new IOException("Response too large");buf.write(bytes,0,n);}return buf.toByteArray();
    }
    static String encode(String s){try{return URLEncoder.encode(s,"UTF-8");}catch(java.io.UnsupportedEncodingException e){throw new AssertionError(e);}}
    synchronized String uid(){return session==null?"":session.optString("user_id");}
    synchronized boolean signedIn(){return session!=null&&!uid().isEmpty();}
    synchronized String token(){return session==null?"":session.optString("access_token");}
    private Object request(String path,String method,JSONObject body,String authorization,String prefer)throws Exception{
        if(!path.startsWith("/")||path.startsWith("//"))throw new IOException("Invalid route");
        HttpURLConnection c=(HttpURLConnection)new URL(base+path).openConnection();
        c.setConnectTimeout(TIMEOUT);c.setReadTimeout(TIMEOUT);c.setInstanceFollowRedirects(false);
        c.setRequestMethod(method);c.setRequestProperty("apikey",publicKey);
        if(authorization!=null&&!authorization.isEmpty())c.setRequestProperty("Authorization","Bearer "+authorization);
        c.setRequestProperty("Accept","application/json");
        if(prefer!=null)c.setRequestProperty("Prefer",prefer);
        try{
            if(body!=null){c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");try(OutputStream out=c.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}}
            int status=c.getResponseCode();if(status<200||status>=300)throw new Failure(status);
            if(status==204)return new JSONObject();
            try(InputStream in=c.getInputStream()){String text=new String(read(in,LIMIT),StandardCharsets.UTF_8).trim();return text.isEmpty()?new JSONObject():new JSONTokener(text).nextValue();}
        }finally{c.disconnect();}
    }
    private void storeSession(JSONObject tokens)throws Exception{
        String access=tokens.getString("access_token"),refresh=tokens.getString("refresh_token");
        JSONObject user=(JSONObject)request("/auth/v1/user","GET",null,access,null);
        String id=user.getString("id");
        if(!id.matches("[0-9a-fA-F-]{36}"))throw new IOException("Invalid user");
        session=new JSONObject().put("access_token",access).put("refresh_token",refresh).put("user_id",id)
            .put("expires_at",System.currentTimeMillis()/1000+tokens.optLong("expires_in",3600));
        vault.put(session);
    }
    synchronized void signIn(String identifier,String password)throws Exception{
        String s=identifier.trim(),digits=s.replaceAll("[\\s-]","");
        if(s.isEmpty()||password.isEmpty())throw new IOException("Enter your username and password.");
        JSONObject tokens;
        if(digits.matches("\\d{12}")){
            tokens=(JSONObject)request("/functions/v1/learner-login","POST",new JSONObject().put("lrn",digits).put("password",password),null,null);
        }else{
            if(s.matches("[\\d\\s-]+"))throw new IOException("Enter the complete 12-digit LRN.");
            String email=s.contains("@")?s:s+"@student.wordside.invalid";
            tokens=(JSONObject)request("/auth/v1/token?grant_type=password","POST",new JSONObject().put("email",email).put("password",password),null,null);
        }
        storeSession(tokens);
    }
    synchronized void refreshIfNeeded(boolean force)throws Exception{
        if(session==null)throw new IOException("Sign in first");
        if(!force&&session.optLong("expires_at")>System.currentTimeMillis()/1000+90)return;
        try{JSONObject next=(JSONObject)request("/auth/v1/token?grant_type=refresh_token","POST",
            new JSONObject().put("refresh_token",session.getString("refresh_token")),null,null);storeSession(next);}
        catch(Failure e){if(e.status==400||e.status==401){session=null;vault.clear();}throw e;}
    }
    synchronized Object userCall(String path,String method,JSONObject body,String prefer)throws Exception{
        refreshIfNeeded(false);
        try{return request(path,method,body,token(),prefer);}
        catch(Failure e){if(e.status!=401)throw e;refreshIfNeeded(true);return request(path,method,body,token(),prefer);}
    }
    JSONArray rows(String table,String query)throws Exception{return (JSONArray)userCall("/rest/v1/"+table+"?"+query,"GET",null,null);}
    JSONObject profile()throws Exception{
        JSONArray arr=rows("profiles","select=id,name,role,terms_accepted_at&id=eq."+encode(uid())+"&limit=1");
        if(arr.length()!=1)throw new IOException("Profile unavailable");return arr.getJSONObject(0);
    }
    void patch(String table,String query,JSONObject data)throws Exception{userCall("/rest/v1/"+table+"?"+query,"PATCH",data,"return=minimal");}
    void upsert(String table,JSONObject data)throws Exception{userCall("/rest/v1/"+table,"POST",data,"resolution=merge-duplicates,return=minimal");}
    void function(String name,JSONObject data)throws Exception{userCall("/functions/v1/"+name,"POST",data,null);}
    synchronized void logout(){
        // Clear local state even if network sign-out fails. Backend registration is removed separately.
        try{if(session!=null)request("/auth/v1/logout?scope=local","POST",null,token(),null);}catch(Exception ignored){}
        session=null;vault.clear();
    }
}
