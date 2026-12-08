package com.jarvis.ai;

import android.Manifest;
import androidx.fragment.app.FragmentActivity;
import androidx.biometric.BiometricPrompt;
import androidx.biometric.BiometricManager;
import androidx.core.content.ContextCompat;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.SslErrorHandler;
import android.net.http.SslError;
import android.widget.Toast;

import java.util.ArrayList;
import org.json.JSONObject;

public class WebShellActivity extends FragmentActivity {
    private static final int REQUEST_AUDIO = 8101;
    private static final int REQUEST_SPEECH = 8102;
    private static final String APP_URL = "https://jarvis-android-git-security-action-bound-8403ce-jarvis-ai-bf34.vercel.app/";

    private WebView webView;
    private boolean voiceRequestPending;
    private String activeApprovalActionId;
    private final ApprovalGate approvalGate = new ApprovalGate();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(android.graphics.Color.rgb(3, 9, 20));
        getWindow().setNavigationBarColor(android.graphics.Color.rgb(3, 9, 20));

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);

        webView.setWebViewClient(new WebViewClient() {
            private boolean isTrusted(Uri uri) {
                return uri != null && "https".equals(uri.getScheme()) &&
                    ("jarvis-android-cyan.vercel.app".equals(uri.getHost()) ||
                     "jarvis-android-git-security-action-bound-8403ce-jarvis-ai-bf34.vercel.app".equals(uri.getHost())) &&
                    (uri.getPort() == -1 || uri.getPort() == 443);
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                Uri uri = Uri.parse(url);
                if (!isTrusted(uri)) {
                    // Redirects and script-driven top-level navigations may bypass
                    // shouldOverrideUrlLoading. Remove the native bridge before any
                    // untrusted origin can use it, then stop the navigation.
                    view.removeJavascriptInterface("AndroidGravis");
                    view.stopLoading();
                    Toast.makeText(WebShellActivity.this,
                        "נחסמה טעינה של כתובת שאינה מאושרת", Toast.LENGTH_LONG).show();
                    return;
                }
                super.onPageStarted(view, url, favicon);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !isTrusted(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !isTrusted(Uri.parse(url));
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                handler.cancel();
            }
        });
        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new GravisBridge(), "AndroidGravis");
        setContentView(webView);

        if (savedInstanceState == null) {
            webView.loadUrl(APP_URL);
        } else {
            webView.restoreState(savedInstanceState);
        }
    }

    private final class GravisBridge {
        @JavascriptInterface
        public boolean requestSensitiveApproval(String actionId, String description) {
            if (actionId == null || actionId.trim().isEmpty() || actionId.length() > 100 ||
                description == null || description.trim().isEmpty() || description.length() > 500) {
                return false;
            }
            runOnUiThread(() -> launchBiometricApproval(actionId.trim(), description.trim()));
            return true;
        }

        @JavascriptInterface
        public String requestDialer(String phoneNumber) {
            try {
                ApprovedAndroidAction action = ApprovedAndroidAction.openDialer(phoneNumber);
                runOnUiThread(() -> launchApprovedActionApproval(action));
                return action.actionId;
            } catch (IllegalArgumentException error) {
                return "";
            }
        }

        @JavascriptInterface
        public String requestSms(String phoneNumber, String message) {
            try {
                ApprovedAndroidAction action = ApprovedAndroidAction.composeSms(phoneNumber, message);
                runOnUiThread(() -> launchApprovedActionApproval(action));
                return action.actionId;
            } catch (IllegalArgumentException error) {
                return "";
            }
        }

        @JavascriptInterface
        public void startVoiceInput() {
            runOnUiThread(() -> {
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                    voiceRequestPending = true;
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQUEST_AUDIO);
                } else {
                    launchSpeechRecognizer();
                }
            });
        }
    }

    private void launchBiometricApproval(String actionId, String description) {
        if (activeApprovalActionId != null) {
            sendApprovalResult(actionId, false, "כבר מתבצע אימות עבור פעולה אחרת");
            return;
        }
        activeApprovalActionId = actionId;
        final ApprovalGate.PendingApproval request;
        try {
            request = approvalGate.request(actionId, description, android.os.SystemClock.elapsedRealtime());
        } catch (Exception error) {
            activeApprovalActionId = null;
            sendApprovalResult(actionId, false, "לא ניתן ליצור בקשת אישור");
            return;
        }

        int authenticators = BiometricManager.Authenticators.BIOMETRIC_STRONG |
            BiometricManager.Authenticators.DEVICE_CREDENTIAL;
        BiometricManager manager = BiometricManager.from(this);
        if (manager.canAuthenticate(authenticators) != BiometricManager.BIOMETRIC_SUCCESS) {
            approvalGate.cancel(request.requestId);
            activeApprovalActionId = null;
            sendApprovalResult(actionId, false, "לא הוגדרה במכשיר נעילת מסך או אפשרות אימות ביומטרי מתאימה");
            return;
        }

        BiometricPrompt prompt = new BiometricPrompt(this,
            ContextCompat.getMainExecutor(this),
            new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    boolean consumed = approvalGate.consume(
                        request.requestId, actionId, true, android.os.SystemClock.elapsedRealtime());
                    activeApprovalActionId = null;
                    sendApprovalResult(actionId, consumed,
                        consumed ? "האימות הצליח; לא בוצעה פעולה חיצונית" : "פג תוקף האישור");
                }

                @Override
                public void onAuthenticationError(int errorCode, CharSequence errString) {
                    approvalGate.cancel(request.requestId);
                    activeApprovalActionId = null;
                    sendApprovalResult(actionId, false, errString == null ? "האימות בוטל" : errString.toString());
                }

                @Override
                public void onAuthenticationFailed() {
                    // Keep the prompt open; the platform controls retry behavior.
                }
            });

        BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
            .setTitle("אישור פעולה ב-GRAVIS")
            .setSubtitle(description)
            .setDescription("האימות מאשר רק את הבקשה המוצגת. הוא אינו מבצע את הפעולה.")
            .setAllowedAuthenticators(authenticators)
            .setConfirmationRequired(true)
            .build();
        try {
            prompt.authenticate(promptInfo);
        } catch (Exception error) {
            approvalGate.cancel(request.requestId);
            activeApprovalActionId = null;
            sendApprovalResult(actionId, false, "לא ניתן להפעיל אימות ביומטרי");
        }
    }

    private void launchApprovedActionApproval(ApprovedAndroidAction action) {
        if (activeApprovalActionId != null) {
            sendApprovalResult(action.actionId, false, "כבר מתבצע אימות עבור פעולה אחרת");
            return;
        }
        activeApprovalActionId = action.actionId;
        final ApprovalGate.PendingApproval request;
        try {
            request = approvalGate.request(
                action.actionId, action.description, android.os.SystemClock.elapsedRealtime());
        } catch (Exception error) {
            activeApprovalActionId = null;
            sendApprovalResult(action.actionId, false, "לא ניתן ליצור בקשת אישור");
            return;
        }

        int authenticators = BiometricManager.Authenticators.BIOMETRIC_STRONG |
            BiometricManager.Authenticators.DEVICE_CREDENTIAL;
        BiometricManager manager = BiometricManager.from(this);
        if (manager.canAuthenticate(authenticators) != BiometricManager.BIOMETRIC_SUCCESS) {
            approvalGate.cancel(request.requestId);
            activeApprovalActionId = null;
            sendApprovalResult(action.actionId, false, "אימות מכשיר חזק אינו זמין");
            return;
        }

        BiometricPrompt prompt = new BiometricPrompt(this,
            ContextCompat.getMainExecutor(this),
            new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    boolean consumed = approvalGate.consume(
                        request.requestId, action.actionId, true,
                        android.os.SystemClock.elapsedRealtime());
                    activeApprovalActionId = null;
                    sendApprovalResult(action.actionId, consumed,
                        consumed ? "האישור אומת; נפתחת אפליקציית המערכת להשלמת הפעולה"
                                 : "האישור נדחה או שפג תוקפו");
                    if (consumed) executeApprovedAndroidAction(action);
                }

                @Override
                public void onAuthenticationError(int errorCode, CharSequence errString) {
                    approvalGate.cancel(request.requestId);
                    activeApprovalActionId = null;
                    sendApprovalResult(action.actionId, false,
                        errString == null ? "האימות בוטל" : errString.toString());
                }

                @Override
                public void onAuthenticationFailed() {
                    // Keep the prompt open; Android controls retry behavior.
                }
            });

        BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
            .setTitle("אישור פעולה ב-GRAVIS")
            .setSubtitle(action.description)
            .setDescription("האישור חל רק על הנמען והתוכן המוצגים. לא תתבצע שליחה או שיחה אוטומטית.")
            .setAllowedAuthenticators(authenticators)
            .setConfirmationRequired(true)
            .build();
        try {
            prompt.authenticate(promptInfo);
        } catch (Exception error) {
            approvalGate.cancel(request.requestId);
            activeApprovalActionId = null;
            sendApprovalResult(action.actionId, false, "לא ניתן להפעיל אימות ביומטרי");
        }
    }

    private void executeApprovedAndroidAction(ApprovedAndroidAction action) {
        if (isFinishing() || isDestroyed()) return;
        try {
            Intent intent;
            if (action.type == ApprovedAndroidAction.Type.OPEN_DIALER) {
                intent = new Intent(Intent.ACTION_DIAL,
                    Uri.fromParts("tel", action.destination, null));
            } else if (action.type == ApprovedAndroidAction.Type.COMPOSE_SMS) {
                intent = new Intent(Intent.ACTION_SENDTO,
                    Uri.fromParts("smsto", action.destination, null));
                intent.putExtra("sms_body", action.message);
            } else {
                sendApprovalResult(action.actionId, false, "סוג פעולה שאינו מורשה");
                return;
            }
            startActivity(intent);
        } catch (Exception error) {
            sendApprovalResult(action.actionId, false,
                "לא ניתן לפתוח את אפליקציית המערכת להשלמת הפעולה");
        }
    }

    private void sendApprovalResult(String actionId, boolean approved, String message) {
        if (webView == null) return;
        try {
            JSONObject payload = new JSONObject();
            payload.put("actionId", actionId);
            payload.put("approved", approved);
            payload.put("message", message);
            String json = payload.toString();
            runOnUiThread(() -> {
                if (webView != null) {
                    webView.evaluateJavascript(
                        "window.onNativeApprovalResult && window.onNativeApprovalResult(" + json + ");",
                        null
                    );
                }
            });
        } catch (Exception ignored) {
            // Fail closed: a missing UI callback never authorizes an action.
        }
    }

    private void launchSpeechRecognizer() {
        try {
            Intent intent = new Intent("android.speech.action.RECOGNIZE_SPEECH");
            intent.putExtra("android.speech.extra.LANGUAGE_MODEL", "free_form");
            intent.putExtra("android.speech.extra.LANGUAGE", "he-IL");
            intent.putExtra("android.speech.extra.LANGUAGE_PREFERENCE", "he-IL");
            intent.putExtra("android.speech.extra.PROMPT", "דבר אל GRAVIS");
            startActivityForResult(intent, REQUEST_SPEECH);
        } catch (Exception error) {
            Toast.makeText(this, "זיהוי קולי אינו זמין במכשיר", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_AUDIO && voiceRequestPending) {
            voiceRequestPending = false;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                launchSpeechRecognizer();
            } else {
                Toast.makeText(this, "נדרשת הרשאת מיקרופון להפעלה קולית", Toast.LENGTH_LONG).show();
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_SPEECH && resultCode == RESULT_OK && data != null) {
            ArrayList<String> results = data.getStringArrayListExtra("android.speech.extra.RESULTS");
            if (results != null && !results.isEmpty() && webView != null) {
                String spoken = org.json.JSONObject.quote(results.get(0));
                webView.evaluateJavascript(
                    "window.onNativeVoiceResult && window.onNativeVoiceResult(" + spoken + ");",
                    null
                );
            }
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        if (webView != null) webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        activeApprovalActionId = null;
        approvalGate.clearAll();
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidGravis");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
