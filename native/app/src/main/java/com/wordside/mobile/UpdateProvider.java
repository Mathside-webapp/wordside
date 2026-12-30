package com.wordside.mobile;
import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;
/** Read-only provider exposes exactly one verified update to Android installer. */
public final class UpdateProvider extends ContentProvider {
    private File target(Uri uri)throws FileNotFoundException{
        if(!uri.getPath().equals("/wordside.apk")||!uri.getAuthority().equals(getContext().getPackageName()+".updates"))throw new FileNotFoundException();
        File file=new File(getContext().getCacheDir(),"updates/wordside.apk");if(!file.isFile())throw new FileNotFoundException();return file;
    }
    @Override public boolean onCreate(){return true;}
    @Override public String getType(Uri uri){return "application/vnd.android.package-archive";}
    @Override public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{if(!mode.equals("r"))throw new FileNotFoundException();return ParcelFileDescriptor.open(target(uri),ParcelFileDescriptor.MODE_READ_ONLY);}
    @Override public Cursor query(Uri uri,String[] projection,String selection,String[] args,String order){
        try{File f=target(uri);String[] cols={OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};MatrixCursor cursor=new MatrixCursor(cols);cursor.addRow(new Object[]{f.getName(),f.length()});return cursor;}catch(Exception e){return null;}
    }
    @Override public Uri insert(Uri uri,ContentValues values){throw new UnsupportedOperationException();}
    @Override public int delete(Uri uri,String selection,String[] args){throw new UnsupportedOperationException();}
    @Override public int update(Uri uri,ContentValues values,String selection,String[] args){throw new UnsupportedOperationException();}
}
