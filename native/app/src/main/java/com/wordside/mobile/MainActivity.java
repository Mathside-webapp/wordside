package com.wordside.mobile;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.graphics.*;
import android.graphics.drawable.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import android.text.InputType;
import org.json.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

public final class MainActivity extends Activity {
    private final ExecutorService executor=Executors.newSingleThreadExecutor();
    private Api api; private JSONObject profile; private JSONArray classes=new JSONArray(),work=new JSONArray(),submissions=new JSONArray(),reviews=new JSONArray();
    private JSONArray enrollments=new JSONArray(),profiles=new JSONArray(),notices=new JSONArray();
    private LinearLayout outer,content,nav;private FrameLayout frame;private ImageView backdrop;
    private Typeface serif,sans;private boolean demo,loading,showInbox;private String section="Home",activeClass="",detailReturn="Home";
    private File updateFile;private Updates updater;private boolean checkedOnLaunch;
    private int ink=Color.rgb(21,48,76),theme=color("#236985"),top=color("#E3F8FF"),bottom=color("#90D7F0");
    private static final String[] themes={"Library","Window","Journal","Lavender","Quill","Stories","Autumn","Sky","Royal","Sunrise"};
    private static final String[] tops={"#F4FBE8","#FFF2EE","#FFF5E8","#F7EEFF","#EDF0FF","#E3F8ED","#FFF1DA","#E3F8FF","#EDF4FF","#FFF9D8"};
    private static final String[] bottoms={"#BBD79B","#F2B3AA","#E7C0A0","#D5BBED","#AFAFDF","#9AC9B1","#EFB578","#90D7F0","#A4BAE5","#F8D471"};
    private static final String[] darks={"#3F6629","#9C4748","#8A5134","#644091","#464C90","#2C6651","#94521C","#236985","#31598F","#886118"};
    private final static int CREAM=color("#FFF9ED");
    private interface Job {void run() throws Exception;}
    static int color(String s){return Color.parseColor(s);}
    int dp(float n){return (int)(getResources().getDisplayMetrics().density*n+.5f);}
    @Override public void onCreate(Bundle saved){super.onCreate(saved);
        getWindow().setStatusBarColor(CREAM);getWindow().setNavigationBarColor(CREAM);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if(Build.VERSION.SDK_INT>=35)getWindow().setDecorFitsSystemWindows(false);
        serif=Typeface.createFromAsset(getAssets(),"literata.ttf");sans=Typeface.createFromAsset(getAssets(),"jakarta.ttf");updater=new Updates(this);
        showInbox=getIntent().getBooleanExtra("open_inbox",false);
        try{api=new Api(this);if(api.signedIn()){busyLogin();loadAccount();}else login();}catch(Exception e){login();message("The app configuration is unavailable.");}
    }
    @Override protected void onNewIntent(Intent i){super.onNewIntent(i);if(i.getBooleanExtra("open_inbox",false)&&profile!=null&&!demo){section="Notifications";render();loadNotices();}}
    @Override protected void onDestroy(){executor.shutdownNow();super.onDestroy();}
    void message(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
    void job(Job job,Runnable after){if(loading)return;loading=true;executor.execute(()->{String error=null;try{job.run();}catch(Exception e){error=e instanceof Api.Failure?"Request did not complete. Check your connection and account.":e.getMessage();}final String failure=error;
        runOnUiThread(()->{loading=false;if(isFinishing()||isDestroyed())return;if(failure!=null){message(failure);if(profile==null)login();}else if(after!=null)after.run();});});}
    String txt(JSONObject o,String key){return o==null||o.isNull(key)?"":o.optString(key,"");}
    boolean teacher(){return profile!=null&&"teacher".equals(txt(profile,"role"));}
    List<JSONObject> items(JSONArray a){ArrayList<JSONObject> l=new ArrayList<>();for(int i=0;i<a.length();i++){JSONObject o=a.optJSONObject(i);if(o!=null)l.add(o);}return l;}
    JSONObject by(JSONArray a,String key,String id){for(JSONObject o:items(a))if(id.equals(txt(o,key)))return o;return null;}
    String name(String id){JSONObject p=by(profiles,"id",id);return p==null?"Learner":txt(p,"name");}
    JSONObject room(){JSONObject c=by(classes,"id",activeClass);return c!=null?c:classes.optJSONObject(0);}
    String roomName(String id){return txt(by(classes,"id",id),"name");}
    String role(){return teacher()?"Teacher":"Student";}
    JSONObject latest(String assignment,String user){JSONObject best=null;for(JSONObject s:items(submissions))if(assignment.equals(txt(s,"assignment_id"))&&user.equals(txt(s,"student_id"))&&(s.isNull("cleared")||txt(s,"cleared").isEmpty())&&(best==null||s.optInt("version")>best.optInt("version")))best=s;return best;}
    String grade(JSONObject s,JSONObject a){if(s==null)return "To do";JSONObject r=by(reviews,"submission_id",txt(s,"id"));if(r==null)return "Submitted";if(r.optBoolean("revise"))return "Revision requested";return r.isNull("score")?"Awaiting review":r.optString("score")+" / "+a.optString("points");}
    GradientDrawable clay(int from,int to,int radius){GradientDrawable d=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{from,to});d.setCornerRadius(dp(radius));d.setStroke(dp(1),0xAAFFFFFF);return d;}
    LinearLayout stack(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.VERTICAL);return l;}
    LinearLayout row(){LinearLayout l=new LinearLayout(this);l.setOrientation(LinearLayout.HORIZONTAL);l.setGravity(Gravity.CENTER_VERTICAL);return l;}
    TextView text(String label,int size,boolean heading){TextView t=new TextView(this);t.setText(label);t.setTextColor(ink);t.setTextSize(size);t.setTypeface(heading?serif:sans,heading?Typeface.BOLD:Typeface.NORMAL);t.setLineSpacing(dp(2),1);return t;}
    void gap(LinearLayout l,int height){View v=new View(this);l.addView(v,new LinearLayout.LayoutParams(1,dp(height)));}
    void add(LinearLayout parent,View child,int height){parent.addView(child,new LinearLayout.LayoutParams(-1,height<0?height:dp(height)));}
    TextView button(String label,boolean primary,Runnable action){TextView t=text(label,14,false);t.setGravity(Gravity.CENTER);t.setMinHeight(dp(48));t.setPadding(dp(12),dp(8),dp(12),dp(8));t.setTextColor(primary?Color.WHITE:ink);t.setTypeface(sans,Typeface.BOLD);t.setBackground(clay(primary?theme:Color.WHITE,primary?blend(theme,Color.BLACK,.2f):top,14));t.setElevation(dp(3));t.setClickable(true);t.setFocusable(true);t.setContentDescription(label);t.setOnClickListener(v->action.run());return t;}
    int blend(int a,int b,float t){return Color.rgb((int)(Color.red(a)*(1-t)+Color.red(b)*t),(int)(Color.green(a)*(1-t)+Color.green(b)*t),(int)(Color.blue(a)*(1-t)+Color.blue(b)*t));}
    void action(LinearLayout parent,String name,boolean primary,Runnable r){gap(parent,8);add(parent,button(name,primary,r),-2);}
    LinearLayout card(LinearLayout host){LinearLayout c=stack();c.setPadding(dp(16),dp(14),dp(16),dp(14));c.setBackground(clay(Color.WHITE,CREAM,20));c.setElevation(dp(4));LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.bottomMargin=dp(12);host.addView(c,lp);return c;}
    void title(LinearLayout l,String title,String description){add(l,text(title,24,true),-2);if(!description.trim().isEmpty()){gap(l,5);add(l,text(description,13,false),-2);}}
    void secondary(LinearLayout l,String s){TextView t=text(s,13,false);t.setTextColor(blend(ink,Color.WHITE,.25f));add(l,t,-2);}
    ImageView art(int res,int size){ImageView i=new ImageView(this);i.setScaleType(ImageView.ScaleType.FIT_CENTER);i.setImageResource(res);i.setLayoutParams(new LinearLayout.LayoutParams(dp(size),dp(size)));return i;}
    void palette(){JSONObject r=room();int idx=Arrays.asList(themes).indexOf(txt(r,"theme"));if(idx<0)idx=7;top=color(tops[idx]);bottom=color(bottoms[idx]);theme=color(darks[idx]);String wallpaper=idx==2?"wallpaper-cottage.webp":"wallpaper-"+(idx+1)+".webp";try(InputStream in=getAssets().open(wallpaper)){backdrop.setImageDrawable(Drawable.createFromStream(in,null));}catch(Exception ignored){}}
    void base(boolean dashboard){frame=new FrameLayout(this);frame.setBackgroundColor(bottom);backdrop=new ImageView(this);backdrop.setScaleType(ImageView.ScaleType.CENTER_CROP);frame.addView(backdrop,new FrameLayout.LayoutParams(-1,-1));palette();
        outer=stack();frame.addView(outer,new FrameLayout.LayoutParams(-1,-1));setContentView(frame);
        frame.setOnApplyWindowInsetsListener((v,in)->{outer.setPadding(0,in.getSystemWindowInsetTop(),0,in.getSystemWindowInsetBottom());return in;});frame.requestApplyInsets();
        if(dashboard){LinearLayout header=row();header.setPadding(dp(12),dp(8),dp(12),dp(8));header.setBackground(clay(Color.WHITE,CREAM,0));header.addView(art(R.drawable.owl,43));TextView brand=text("Wordside",24,true);header.addView(brand,new LinearLayout.LayoutParams(0,-2,1));TextView bell=button("Alerts",false,()->go("Notifications"));header.addView(bell,new LinearLayout.LayoutParams(dp(77),dp(44)));add(outer,header,-2);}
        ScrollView s=new ScrollView(this);s.setFillViewport(true);s.setClipToPadding(false);outer.addView(s,new LinearLayout.LayoutParams(-1,0,1));content=stack();content.setPadding(dp(14),dp(16),dp(14),dp(14));s.addView(content,new ScrollView.LayoutParams(-1,-2));
        if(dashboard){nav=row();nav.setPadding(dp(6),dp(7),dp(6),dp(7));nav.setBackgroundColor(CREAM);String[] tabs=teacher()?new String[]{"Home","Classes","Work","Account"}:new String[]{"Home","Tasks","Grades","Account"};
            for(String t:tabs){TextView b=button(t,t.equals(section),()->go(t));LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,dp(48),1);lp.setMargins(dp(3),0,dp(3),0);nav.addView(b,lp);}add(outer,nav,-2);}
    }
    void busyLogin(){base(false);LinearLayout c=card(content);title(c,"Wordside","Restoring your secure session…");c.addView(new ProgressBar(this));}
    void login(){profile=null;demo=false;base(false);gap(content,18);LinearLayout c=card(content);ImageView owl=art(R.drawable.owl,105);LinearLayout.LayoutParams ip=new LinearLayout.LayoutParams(dp(105),dp(105));ip.gravity=Gravity.CENTER;c.addView(owl,ip);TextView h=text("Wordside",32,true);h.setGravity(Gravity.CENTER);add(c,h,-2);secondary(c,"Native Android preview");gap(c,14);
        EditText user=new EditText(this);user.setSingleLine(true);user.setHint("Email, username or LRN");user.setTextColor(ink);user.setInputType(InputType.TYPE_CLASS_TEXT);user.setAutofillHints(View.AUTOFILL_HINT_USERNAME);add(c,user,-2);
        EditText pwd=new EditText(this);pwd.setHint("Password");pwd.setSingleLine(true);pwd.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);pwd.setAutofillHints(View.AUTOFILL_HINT_PASSWORD);add(c,pwd,-2);
        CheckBox agree=new CheckBox(this);agree.setText("I use Wordside for authorized schoolwork and accept its terms and privacy notice.");agree.setTextColor(ink);add(c,agree,-2);
        action(c,"Sign in",true,()->{if(!agree.isChecked()){message("Please acknowledge the account notice.");return;}String u=user.getText().toString(),p=pwd.getText().toString();pwd.setText("");if(api==null){message("App configuration unavailable.");return;}job(()->{api.signIn(u,p);readAccount();},()->{section="Home";render();});});
        action(c,"Terms and privacy",false,()->new AlertDialog.Builder(this).setTitle("Wordside privacy").setMessage("Use only your authorized school account. Teachers can access work and grades in their own classes. Keep passwords private, especially on shared phones. The app keeps an encrypted sign-in session. Notifications show only a generic update on your lock screen. Contact your school regarding access, correction or removal of records.").setPositiveButton("Close",null).show());
        action(c,"Explore sample student",false,()->sample(false));action(c,"Explore sample teacher",false,()->sample(true));
        secondary(c,"Preview only: classroom records are read-only. Push delivery requires Firebase setup.");
    }
    void loadAccount(){job(this::readAccount,()->{section=showInbox?"Notifications":"Home";render();if(showInbox)loadNotices();});}
    void readAccount()throws Exception{
        JSONObject p=api.profile();if(p.isNull("terms_accepted_at")){api.logout();throw new IOException("Complete Wordside’s account terms on the website before using the preview.");}String role=p.optString("role");if(!role.equals("student")&&!role.equals("teacher")){api.logout();throw new IOException("This account is not supported in the mobile preview.");}
        JSONArray cs=api.rows("classes","select=id,name,grade,year,theme,archived&archived=eq.false&order=name&limit=200");
        JSONArray as=api.rows("assignments","select=id,class_id,title,kind,category,points,prompt,passage,due_at,publish_at,archived&order=due_at&limit=1000");
        JSONArray ss=api.rows("submissions","select=id,assignment_id,student_id,version,created_at,cleared&order=created_at.desc&limit=1000");
        JSONArray rs=api.rows("reviews","select=submission_id,score,feedback,revise&limit=1000");
        JSONArray es=role.equals("teacher")?api.rows("enrollments","select=class_id,student_id&limit=2000"):new JSONArray();
        JSONArray ps=role.equals("teacher")?api.rows("profiles","select=id,name,role&limit=2000"):new JSONArray();
        profile=p;classes=cs;work=as;submissions=ss;reviews=rs;enrollments=es;profiles=ps;
        if(by(classes,"id",activeClass)==null)activeClass=txt(classes.optJSONObject(0),"id");
    }
    void sample(boolean t){try{demo=true;profile=new JSONObject().put("id","sample").put("name",t?"Teacher":"Learner").put("role",t?"teacher":"student");
        classes=new JSONArray("[{\"id\":\"c\",\"name\":\"Cobalt\",\"grade\":9,\"year\":\"2026–2027\",\"theme\":\"Sky\"}]");
        work=new JSONArray("[{\"id\":\"a\",\"class_id\":\"c\",\"title\":\"Read and answer\",\"kind\":\"Activity\",\"category\":\"Reading\",\"points\":20,\"prompt\":\"Identify a detail that supports the main idea.\"},{\"id\":\"b\",\"class_id\":\"c\",\"title\":\"My reading journal\",\"kind\":\"Performance task\",\"category\":\"Writing\",\"points\":25}]");
        submissions=new JSONArray("[{\"id\":\"s\",\"assignment_id\":\"b\",\"student_id\":\"sample\",\"version\":1}]");
        reviews=new JSONArray("[{\"submission_id\":\"s\",\"score\":22,\"feedback\":\"Excellent supporting details.\"}]");
        enrollments=new JSONArray("[{\"class_id\":\"c\",\"student_id\":\"sample\"}]");profiles=new JSONArray().put(profile);activeClass="c";section="Home";render();}catch(Exception ignored){}}
    void go(String tab){section=tab;render();if(tab.equals("Notifications"))loadNotices();}
    void render(){if(profile==null){login();return;}base(true);if(!checkedOnLaunch){checkedOnLaunch=true;new Handler(Looper.getMainLooper()).postDelayed(this::checkUpdateQuiet,1000);}
        switch(section){case "Home": home();break;case "Tasks":case "Work": taskList(false);break;case "Grades": taskList(true);break;case "Classes": classList();break;case "Notifications":notificationList();break;default:account();}
    }
    void home(){LinearLayout hero=card(content);hero.setBackground(clay(top,bottom,20));LinearLayout h=row();LinearLayout copy=stack();title(copy,"Hello, "+txt(profile,"name")+"!",teacher()?"Your classrooms":"Your learning space");h.addView(copy,new LinearLayout.LayoutParams(0,-2,1));h.addView(art(R.drawable.owl,94));add(hero,h,-2);
        if(demo)secondary(hero,"Sample data · not connected to an account");else secondary(hero,"Native preview · read-only");
        LinearLayout upcoming=card(content);title(upcoming,teacher()?"Your classrooms":"Up next",teacher()?classes.length()+" active classes":"Assignments and performance tasks");
        if(teacher())action(upcoming,"View classes",true,()->go("Classes"));else{JSONObject next=null;for(JSONObject a:items(work))if(visible(a)&&latest(txt(a,"id"),txt(profile,"id"))==null){next=a;break;}if(next!=null){JSONObject choice=next;add(upcoming,text(txt(next,"title"),17,true),-2);action(upcoming,"View task",true,()->showWork(choice));}else secondary(upcoming,"No pending work.");}
        if(!teacher()){LinearLayout pair=row();for(int i=0;i<2;i++){final int n=i;LinearLayout c=stack();c.setPadding(dp(10),dp(10),dp(10),dp(10));c.setBackground(clay(Color.WHITE,CREAM,18));c.setElevation(dp(3));ImageView image=art(i==0?R.drawable.reader:R.drawable.writer,92);LinearLayout.LayoutParams ip=new LinearLayout.LayoutParams(-1,dp(92));c.addView(image,ip);TextView t=text(i==0?"Reading Studio":"Writing Studio",16,true);t.setGravity(Gravity.CENTER);add(c,t,-2);c.setOnClickListener(v->go("Tasks"));LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,-2,1);lp.setMargins(dp(4),0,dp(4),0);pair.addView(c,lp);}add(content,pair,-2);}
    }
    boolean visible(JSONObject a){if(a.optBoolean("archived"))return false;try{String p=txt(a,"publish_at");if(!teacher()&&!p.trim().isEmpty()&&!p.equals("null")&&java.time.Instant.parse(p).isAfter(java.time.Instant.now()))return false;}catch(Exception ignored){}return by(classes,"id",txt(a,"class_id"))!=null;}
    void taskList(boolean grades){LinearLayout heading=card(content);title(heading,grades?"Grades":teacher()?"Classwork":"Tasks",grades?"Your submitted work and scores":"Activities and performance tasks");int count=0;
        for(JSONObject a:items(work)){if(!visible(a))continue;JSONObject s=latest(txt(a,"id"),txt(profile,"id"));if(grades&&s==null)continue;count++;LinearLayout c=card(content);secondary(c,txt(a,"kind")+" · "+roomName(txt(a,"class_id")));title(c,txt(a,"title"),txt(a,"category")+" · "+a.optString("points")+" points");if(!teacher())secondary(c,grade(s,a));action(c,"View "+(grades?"grade":"work"),false,()->showWork(a));}if(count==0){LinearLayout c=card(content);secondary(c,grades?"No submitted work yet.":"No assigned work yet.");}}
    void showWork(JSONObject a){detailReturn=section;activeClass=txt(a,"class_id");base(true);LinearLayout c=card(content);title(c,txt(a,"title"),txt(a,"kind")+" · "+a.optString("points")+" points");if(!txt(a,"prompt").trim().isEmpty())add(c,text(txt(a,"prompt"),15,false),-2);if(!txt(a,"passage").trim().isEmpty()&&!txt(a,"passage").equals("null")){gap(c,12);add(c,text(txt(a,"passage"),15,false),-2);}
        if(teacher()){for(JSONObject s:items(submissions))if(txt(a,"id").equals(txt(s,"assignment_id"))){gap(c,8);secondary(c,name(txt(s,"student_id"))+" · "+grade(s,a));}}
        else{JSONObject s=latest(txt(a,"id"),txt(profile,"id"));gap(c,9);secondary(c,grade(s,a));if(s!=null){JSONObject r=by(reviews,"submission_id",txt(s,"id"));if(r!=null)add(c,text(txt(r,"feedback"),15,false),-2);}secondary(c,"Submission editing is not enabled in this preview.");}
        action(c,"Back",false,()->go(detailReturn));}
    void classList(){LinearLayout h=card(content);title(h,"Classrooms","Your sections and learner records");for(JSONObject a:items(classes)){LinearLayout c=card(content);title(c,txt(a,"name"),"Grade "+a.optString("grade")+" · "+txt(a,"year"));action(c,"Open roster",true,()->roster(a));}}
    void roster(JSONObject a){activeClass=txt(a,"id");base(true);LinearLayout c=card(content);title(c,txt(a,"name"),"Class roster");for(JSONObject e:items(enrollments))if(activeClass.equals(txt(e,"class_id"))){String id=txt(e,"student_id");action(c,name(id),false,()->studentRecord(a,id));}action(c,"Back to classes",false,()->go("Classes"));}
    void studentRecord(JSONObject a,String id){base(true);LinearLayout head=card(content);title(head,name(id),txt(a,"name")+" · Academic record");int n=0;for(JSONObject w:items(work))if(txt(a,"id").equals(txt(w,"class_id"))){JSONObject s=latest(txt(w,"id"),id);if(s==null)continue;n++;LinearLayout c=card(content);secondary(c,txt(w,"kind"));title(c,txt(w,"title"),grade(s,w));JSONObject r=by(reviews,"submission_id",txt(s,"id"));if(r!=null&&!txt(r,"feedback").trim().isEmpty())secondary(c,txt(r,"feedback"));}if(n==0)secondary(head,"No submitted work yet.");action(content,"Back to roster",false,()->roster(a));}
    void loadNotices(){if(demo)return;job(()->notices=api.rows("notices","select=id,heading,detail,available,seen,work,response&recipient=eq."+Api.encode(api.uid())+"&order=available.desc&limit=60"),()->{if(section.equals("Notifications"))render();});}
    void notificationList(){LinearLayout c=card(content);title(c,"Notifications","Classroom messages and feedback");if(demo){secondary(c,"Sample notification · Your work has been graded.");return;}action(c,"Refresh notifications",false,this::loadNotices);if(notices.length()==0)secondary(c,"No notifications to display.");for(JSONObject n:items(notices)){LinearLayout item=card(content);title(item,txt(n,"heading"),txt(n,"detail"));secondary(item,n.optBoolean("seen")?"Read":"New");action(item,"Open",false,()->{JSONObject a=by(work,"id",txt(n,"work"));if(a!=null)showWork(a);else message("Open the related classroom record.");});}}
    void account(){LinearLayout card=card(content);title(card,txt(profile,"name"),role()+" · Wordside");if(!teacher()&&classes.length()>1){secondary(card,"Classroom background");Spinner sp=new Spinner(this);ArrayList<String> labels=new ArrayList<>();for(JSONObject o:items(classes))labels.add(txt(o,"name"));sp.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,labels));int index=0;for(int i=0;i<classes.length();i++)if(activeClass.equals(txt(classes.optJSONObject(i),"id")))index=i;sp.setSelection(index);sp.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener(){public void onNothingSelected(AdapterView<?> p){}public void onItemSelected(AdapterView<?> p,View v,int i,long id){String key=txt(classes.optJSONObject(i),"id");if(!key.equals(activeClass)){activeClass=key;render();}}});add(card,sp,-2);}
        action(card,"Notification settings",false,this::notificationSettings);
        action(card,"Check for app updates",false,()->{job(()->{Updates.Release r=updater.check();runOnUiThread(()->{if(r==null)message("You're up to date.");else updateDialog(r);});},null);});
        if(updateFile!=null&&updateFile.isFile())action(card,"Install downloaded update",true,this::installDialog);
        if(!demo)action(card,"Refresh academic records",false,()->job(this::readAccount,this::render));
        action(card,"Sign out",true,()->{if(demo){login();return;}getSharedPreferences("push",0).edit().putBoolean("enabled",false).apply();job(()->{try{api.function("wordside-mobile-device",new JSONObject().put("action","remove").put("installation_id",installationId()));}catch(Exception ignored){}api.logout();},()->{classes=new JSONArray();work=new JSONArray();submissions=new JSONArray();reviews=new JSONArray();notices=new JSONArray();login();});});
        secondary(card,"Version "+BuildConfig.VERSION_NAME+" · Preview");
    }
    String installationId(){android.content.SharedPreferences p=getSharedPreferences("push",0);String id=p.getString("installation_id","");if(id.isEmpty()){id=UUID.randomUUID().toString();p.edit().putString("installation_id",id).apply();}return id;}
    void notificationSettings(){base(true);LinearLayout c=card(content);title(c,"Notification settings","Native Android alerts");action(c,"Send test notification (local)",false,()->{if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},10);return;}DeviceAlerts.show(this,"Wordside test","This is a local device notification, not a server push.");});
        boolean ready=PushBridge.ready(this);
        secondary(c,ready?"Firebase is configured. Enable push for this device.":"Firebase project not yet connected. Server push is unavailable.");
        if(ready&&!demo)action(c,"Enable push",true,()->{
            if(Build.VERSION.SDK_INT>=33&&checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},11);return;}
            String owner=api.uid();PushBridge.getToken(this,token->{if(token==null||!owner.equals(api.uid())){message("Could not register device.");return;}job(()->api.function("wordside-mobile-device",new JSONObject().put("action","register").put("token",token).put("installation_id",installationId())),()->{getSharedPreferences("push",0).edit().putBoolean("enabled",true).putBoolean("registration_needed",false).apply();message("Push enabled.");});});
        });
        action(c,"Back to account",false,()->go("Account"));
    }
    void checkUpdateQuiet(){if(isFinishing()||isDestroyed())return;executor.execute(()->{try{Updates.Release r=updater.check();if(r!=null)runOnUiThread(()->{if(!isFinishing()&&!isDestroyed())updateDialog(r);});}catch(Exception ignored){}});}
    @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] grants){super.onRequestPermissionsResult(request,permissions,grants);if(request==10&&grants.length>0&&grants[0]==PackageManager.PERMISSION_GRANTED)DeviceAlerts.show(this,"Wordside test","This is a local device notification, not a server push.");else if(request==11&&grants.length>0&&grants[0]==PackageManager.PERMISSION_GRANTED)message("Permission allowed. Tap Enable push again.");}
    void updateDialog(Updates.Release r){new AlertDialog.Builder(this).setTitle("Update available").setMessage("Wordside "+r.name+" is ready. The signed package will be verified before installation.").setNegativeButton("Later",null).setPositiveButton("Update now",(d,w)->job(()->updateFile=updater.download(r),()->installDialog())).show();}
    void installDialog(){new AlertDialog.Builder(this).setTitle("Update ready").setMessage("The download and signing certificate were verified. Confirm installation with Android.").setPositiveButton("Install",(d,w)->{try{updater.install(updateFile);}catch(Exception ex){message(ex.getMessage());}}).setNegativeButton("Later",null).show();}
    @Override public void onBackPressed(){if(profile==null||section.equals("Home")){super.onBackPressed();return;}go("Home");}
}
