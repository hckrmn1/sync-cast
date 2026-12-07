package com.hckrmn.sycast;

import android.Manifest;
import android.app.Activity;
import android.app.UiModeManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.Random;

public class MainActivity extends Activity {

    private static final String APP_URL = "https://sycast.vercel.app/";
    private static final int FILE_CHOOSER_REQ = 1001;
    private static final int PERM_REQ = 1002;
    private static final int SCREEN_CAPTURE_REQ = 1003;

    private WebView webView;
    private ValueCallback<Uri[]> filePathCallback;
    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;

    private Button btnCastNative;
    private Button btnCompartir;
    private TextView txtSalaActiva;
    private boolean transmitiendoPantalla = false;
    private String codigoSalaNativa = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        FrameLayout root = new FrameLayout(this);

        webView = new WebView(this);
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        webView.requestFocus();
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void iniciarCapturaNativa() {
                runOnUiThread(() -> toggleScreenCast());
            }
        }, "SyCastAndroid");
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));

        // Barra flotante nativa (solo en móvil/tablet; se oculta en TV Box)
        if (!esTVBox()) {
            LinearLayout topBar = new LinearLayout(this);
            topBar.setOrientation(LinearLayout.HORIZONTAL);
            topBar.setGravity(Gravity.CENTER_VERTICAL);
            topBar.setPadding(24, 16, 24, 16);

            txtSalaActiva = new TextView(this);
            txtSalaActiva.setTextColor(Color.parseColor("#10B981"));
            txtSalaActiva.setTextSize(12);
            txtSalaActiva.setVisibility(View.GONE);
            txtSalaActiva.setPadding(0, 0, 16, 0);

            btnCastNative = new Button(this);
            btnCastNative.setText("SyCast v1.1 · Transmitir Pantalla / App");
            btnCastNative.setTextSize(11);
            btnCastNative.setTextColor(Color.parseColor("#09090B"));
            GradientDrawable bg = new GradientDrawable();
            bg.setColor(Color.parseColor("#10B981"));
            bg.setCornerRadius(40);
            btnCastNative.setBackground(bg);
            btnCastNative.setPadding(28, 12, 28, 12);
            btnCastNative.setOnClickListener(v -> toggleScreenCast());

            btnCompartir = new Button(this);
            btnCompartir.setText("Compartir");
            btnCompartir.setTextSize(11);
            btnCompartir.setTextColor(Color.parseColor("#09090B"));
            GradientDrawable bgShare = new GradientDrawable();
            bgShare.setColor(Color.parseColor("#38BDF8"));
            bgShare.setCornerRadius(40);
            btnCompartir.setBackground(bgShare);
            btnCompartir.setPadding(24, 12, 24, 12);
            btnCompartir.setVisibility(View.GONE);
            btnCompartir.setOnClickListener(v -> compartirEnlaceSala());

            topBar.addView(txtSalaActiva);
            topBar.addView(btnCompartir);
            topBar.addView(btnCastNative);

            FrameLayout.LayoutParams barParams = new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.WRAP_CONTENT,
                    FrameLayout.LayoutParams.WRAP_CONTENT,
                    Gravity.TOP | Gravity.END);
            barParams.setMargins(16, 24, 16, 0);
            root.addView(topBar, barParams);
        }

        setContentView(root);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                if (url != null && url.startsWith("https://sycast.vercel.app")) {
                    return false;
                }
                if (url != null) {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                }
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    String origin = request.getOrigin() != null ? request.getOrigin().toString() : "";
                    if (origin.startsWith("https://sycast.vercel.app")) {
                        request.grant(request.getResources());
                    } else {
                        request.deny();
                    }
                });
            }

            @Override
            public boolean onShowFileChooser(
                    WebView view,
                    ValueCallback<Uri[]> filePath,
                    FileChooserParams params) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = filePath;
                Intent intent = params.createIntent();
                startActivityForResult(intent, FILE_CHOOSER_REQ);
                return true;
            }

            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (customView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                customView = view;
                customViewCallback = callback;
                FrameLayout decor = (FrameLayout) getWindow().getDecorView();
                decor.addView(customView, new FrameLayout.LayoutParams(
                        FrameLayout.LayoutParams.MATCH_PARENT,
                        FrameLayout.LayoutParams.MATCH_PARENT));
            }

            @Override
            public void onHideCustomView() {
                if (customView == null) return;
                FrameLayout decor = (FrameLayout) getWindow().getDecorView();
                decor.removeView(customView);
                customView = null;
                if (customViewCallback != null) {
                    customViewCallback.onCustomViewHidden();
                }
            }
        });

        solicitarPermisos();
        iniciarServicioSegundoPlano();
        webView.loadUrl(APP_URL);
    }

    private boolean esTVBox() {
        UiModeManager um = (UiModeManager) getSystemService(Context.UI_MODE_SERVICE);
        boolean isTv = um != null && um.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION;
        boolean hasTouch = getPackageManager().hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN);
        return isTv || !hasTouch;
    }

    private void compartirEnlaceSala() {
        if (codigoSalaNativa.isEmpty()) return;
        String url = "https://sycast.vercel.app/" + codigoSalaNativa;
        Intent share = new Intent(Intent.ACTION_SEND);
        share.setType("text/plain");
        share.putExtra(Intent.EXTRA_TEXT, "Mira mi transmisión en vivo en SyCast: " + url);
        startActivity(Intent.createChooser(share, "Compartir enlace de sala"));
    }

    private void toggleScreenCast() {
        if (transmitiendoPantalla) {
            stopService(new Intent(this, ScreenCastService.class));
            transmitiendoPantalla = false;
            txtSalaActiva.setVisibility(View.GONE);
            btnCompartir.setVisibility(View.GONE);
            btnCastNative.setText("SyCast v1.1 · Transmitir Pantalla / App");
            GradientDrawable bg = (GradientDrawable) btnCastNative.getBackground();
            bg.setColor(Color.parseColor("#10B981"));
        } else {
            MediaProjectionManager mpm = (MediaProjectionManager)
                    getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            if (mpm != null) {
                startActivityForResult(mpm.createScreenCaptureIntent(), SCREEN_CAPTURE_REQ);
            }
        }
    }

    private String generarCodigoCorto() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        Random r = new Random();
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 4; i++) {
            sb.append(chars.charAt(r.nextInt(chars.length())));
        }
        return sb.toString();
    }

    private void iniciarServicioSegundoPlano() {
        Intent svc = new Intent(this, CastKeepAliveService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(svc);
        } else {
            startService(svc);
        }
    }

    private void solicitarPermisos() {
        String[] perms = {
                Manifest.permission.CAMERA,
                Manifest.permission.RECORD_AUDIO
        };
        boolean falta = false;
        for (String p : perms) {
            if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) {
                falta = true;
            }
        }
        if (falta) {
            requestPermissions(perms, PERM_REQ);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == SCREEN_CAPTURE_REQ && resultCode == RESULT_OK && data != null) {
            codigoSalaNativa = generarCodigoCorto();
            Intent svc = new Intent(this, ScreenCastService.class);
            svc.putExtra(ScreenCastService.EXTRA_ROOM_CODE, codigoSalaNativa);
            svc.putExtra(ScreenCastService.EXTRA_RESULT_CODE, resultCode);
            svc.putExtra(ScreenCastService.EXTRA_RESULT_DATA, data);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(svc);
            } else {
                startService(svc);
            }

            transmitiendoPantalla = true;
            txtSalaActiva.setText("Sala: " + codigoSalaNativa);
            txtSalaActiva.setVisibility(View.VISIBLE);
            btnCompartir.setVisibility(View.VISIBLE);
            btnCastNative.setText("Detener");
            GradientDrawable bg = (GradientDrawable) btnCastNative.getBackground();
            bg.setColor(Color.parseColor("#EF4444"));
        } else if (requestCode == FILE_CHOOSER_REQ && filePathCallback != null) {
            Uri[] results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        } else {
            super.onActivityResult(requestCode, resultCode, data);
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) {
            webView.resumeTimers();
        }
    }

    @Override
    protected void onDestroy() {
        stopService(new Intent(this, CastKeepAliveService.class));
        stopService(new Intent(this, ScreenCastService.class));
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
