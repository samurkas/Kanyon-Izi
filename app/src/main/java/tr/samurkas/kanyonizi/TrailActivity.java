package tr.samurkas.kanyonizi;
import android.app.Activity;
import android.os.Bundle;
import android.os.Build;
import android.view.WindowInsets;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
public final class TrailActivity extends Activity {
    private WebView view;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        view=new WebView(this);
        setContentView(view);
        if(Build.VERSION.SDK_INT>=30) view.setOnApplyWindowInsetsListener((v,in)->{
            android.graphics.Insets pad=in.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());
            v.setPadding(pad.left,pad.top,pad.right,pad.bottom);return in;});
        view.getSettings().setJavaScriptEnabled(true);
        view.getSettings().setDomStorageEnabled(true);
        view.getSettings().setAllowContentAccess(false);
        view.getSettings().setBlockNetworkLoads(true);
        view.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
        });
        view.loadUrl("file:///android_asset/index.html");
        if(Build.VERSION.SDK_INT>=33)getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0,this::back);
    }
    private void back(){view.evaluateJavascript("window.goBack ? goBack() : false",r->{if(!"true".equals(r))finish();});}
    @android.annotation.SuppressLint("GestureBackNavigation") @SuppressWarnings("deprecation") @Override public void onBackPressed(){back();}
    @Override protected void onPause(){view.evaluateJavascript("window.pauseRace && pauseRace()",null);view.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();view.onResume();}
}
