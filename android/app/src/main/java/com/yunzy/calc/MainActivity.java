package com.yunzy.calc;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private int lastTopDp = 0;
    private int lastBottomDp = 0;

    private static final class HapticsBridge {
        private final WebView webView;

        HapticsBridge(WebView webView) {
            this.webView = webView;
        }

        @JavascriptInterface
        public void impact(String style) {
            if (webView == null) return;
            webView.post(() -> {
                int constant = HapticFeedbackConstants.KEYBOARD_TAP;
                if ("medium".equals(style)) {
                    constant = HapticFeedbackConstants.VIRTUAL_KEY;
                } else if ("success".equals(style)) {
                    constant = Build.VERSION.SDK_INT >= 30
                        ? HapticFeedbackConstants.CONFIRM
                        : HapticFeedbackConstants.VIRTUAL_KEY;
                } else if ("heavy".equals(style) || "error".equals(style)) {
                    constant = Build.VERSION.SDK_INT >= 30
                        ? HapticFeedbackConstants.REJECT
                        : HapticFeedbackConstants.LONG_PRESS;
                }
                webView.performHapticFeedback(constant, HapticFeedbackConstants.FLAG_IGNORE_GLOBAL_SETTING);
            });
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        updateSystemBarAppearance();

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            webView.setHapticFeedbackEnabled(true);
            webView.addJavascriptInterface(new HapticsBridge(webView), "YunzyHaptics");
        }

        View rootView = getWindow().getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, windowInsets) -> {
            Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
            float density = getResources().getDisplayMetrics().density;
            lastTopDp = Math.round(bars.top / density);
            lastBottomDp = Math.round(bars.bottom / density);
            pushSafeInsetsToWebView();
            return windowInsets;
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        updateSystemBarAppearance();
        pushSafeInsetsToWebView();
    }

    private void updateSystemBarAppearance() {
        boolean isNight =
            (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(!isNight);
            controller.setAppearanceLightNavigationBars(!isNight);
        }
    }

    private void pushSafeInsetsToWebView() {
        if (this.bridge == null || this.bridge.getWebView() == null) return;
        final WebView webView = this.bridge.getWebView();
        final String js =
            "document.documentElement.style.setProperty('--native-inset-top','" + lastTopDp + "px');" +
            "document.documentElement.style.setProperty('--native-inset-bottom','" + lastBottomDp + "px');";
        webView.post(() -> webView.evaluateJavascript(js, null));
        webView.postDelayed(() -> webView.evaluateJavascript(js, null), 350);
    }
}
