package com.jarvis.ai;

import android.Manifest;
import androidx.fragment.app.FragmentActivity;
import androidx.biometric.BiometricPrompt;
import androidx.biometric.BiometricManager;
import androidx.core.content.ContextCompat;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.SystemClock;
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
import android.speech.tts.TextToSpeech;

import java.util.ArrayList;
import java.util.Locale;
import java.security.SecureRandom;
import org.json.JSONObject;

public class WebShellActivity extends FragmentActivity {
    private static final int REQUEST_AUDIO = 8101;
    private static final int REQUEST_SPEECH = 8102;
    private static final int REQUEST_APPROVAL_SPEECH = 8103;
    private static final String APP_URL = "https://jarvis-android-cyan.vercel.app/";

    private WebView webView;
    private boolean voiceRequestPending;
    private boolean approvalVoicePermissionPending;
    private String pendingApprovalDescription;
    private String pendingApprovalChallenge;
    private volatile String activeApprovalActionId;
    private volatile Intent activeApprovalIntent;
    private TextToSpeech textToSpeech;
    private volatile boolean textToSpeechReady;
    private final ApprovalGate approvalGate = new ApprovalGate();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(android.graphics.Color.rgb(3, 9, 20));
        getWindow().setNavigationBarColor(android.graphics.Color.rgb(3, 9, 20));

        textToSpeech = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                int languageResult = textToSpeech.setLanguage(Locale.forLanguageTag("he-IL"));
                textToSpeechReady = languageResult != TextToSpeech.LANG_MISSING_DATA &&
                    languageResult != TextToSpeech.LANG_NOT_SUPPORTED;
            }
        });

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
                    "jarvis-android-cyan.vercel.app".equals(uri.getHost());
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

    public final class GravisBridge {
        @JavascriptInterface
        public boolean requestSensitiveApproval(String actionId, String description) {
            if (actionId == null || actionId.trim().isEmpty() || actionId.length() > 100 ||
                description == null || description.trim().isEmpty() || description.length() > 500) {
                return false;
            }
            return queueApprovalRequest(actionId.trim(), description.trim(), null);
        }

        @JavascriptInterface
        public boolean requestOpenApp(String actionId, String packageName) {
            if (actionId == null || actionId.trim().isEmpty() || actionId.length() > 100 ||
                !AndroidActionPolicy.isAllowed(packageName)) {
                return false;
            }
            Intent launchIntent = getPackageManager().getLaunchIntentForPackage(packageName);
            if (launchIntent == null) return false;
            String label = AndroidActionPolicy.labelForPackage(packageName);
            return queueApprovalRequest(actionId.trim(), "פתיחת אפליקציית " + label, launchIntent);
        }

        @JavascriptInterface
        public boolean requestDialNumber(String actionId, String phone) {
            if (!validActionId(actionId) || !AndroidActionPolicy.isValidPhoneNumber(phone)) return false;
            Intent dialIntent = new Intent(Intent.ACTION_DIAL,
                Uri.fromParts("tel", phone.trim(), null));
            return queueApprovalRequest(actionId.trim(), "פתיחת חייגן למספר " + phone.trim(), dialIntent);
        }

        @JavascriptInterface
        public boolean requestComposeSms(String actionId, String phone, String body) {
            if (!validActionId(actionId) || !AndroidActionPolicy.isValidPhoneNumber(phone) ||
                !AndroidActionPolicy.isValidSmsBody(body)) return false;
            Intent smsIntent = new Intent(Intent.ACTION_SENDTO,
                Uri.fromParts("smsto", phone.trim(), null));
            smsIntent.putExtra("sms_body", body);
            return queueApprovalRequest(actionId.trim(),
                "פתיחת הודעת SMS לנמען " + phone.trim() + " (ההודעה לא תישלח אוטומטית)", smsIntent);
        }

        @JavascriptInterface
        public boolean requestCreateCalendarDraft(String actionId, String title) {
            if (!validActionId(actionId) || !AndroidActionPolicy.isValidCalendarTitle(title)) return false;
            long start = System.currentTimeMillis() + 60L * 60L * 1000L;
            long end = start + 60L * 60L * 1000L;
            Intent calendarIntent = new Intent(Intent.ACTION_INSERT,
                android.provider.CalendarContract.Events.CONTENT_URI);
            calendarIntent.putExtra(android.provider.CalendarContract.Events.TITLE, title.trim());
            calendarIntent.putExtra(android.provider.CalendarContract.EXTRA_EVENT_BEGIN_TIME, start);
            calendarIntent.putExtra(android.provider.CalendarContract.EXTRA_EVENT_END_TIME, end);
            calendarIntent.putExtra(android.provider.CalendarContract.Events.EVENT_TIMEZONE,
                java.util.TimeZone.getDefault().getID());
            return queueApprovalRequest(actionId.trim(),
                "פתיחת טיוטת אירוע ביומן: " + title.trim() + " (יש לבדוק ולשמור ביומן)", calendarIntent);
        }

        private boolean validActionId(String actionId) {
            return actionId != null && !actionId.trim().isEmpty() && actionId.length() <= 100;
        }

        @JavascriptInterface
        public boolean speakText(String text) {
            if (text == null || text.trim().isEmpty() ||
                !textToSpeechReady || textToSpeech == null) return false;
            String safeText = text.length() > 3000 ? text.substring(0, 3000) : text;
            runOnUiThread(() -> speakNative(safeText));
            return true;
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


    /**
     * Spoken challenge is an explicit-intent check, NOT speaker identity verification.
     * A fresh phrase is required, then Android BiometricPrompt/device credential
     * remains mandatory as the owner-authentication factor.
     */
    private void beginVoiceApproval(String actionId, String description, Intent actionIntent) {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            approvalVoicePermissionPending = true;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQUEST_AUDIO);
            return;
        }
        launchApprovalVoiceChallenge(actionId, description, actionIntent);
    }

    private void launchApprovalVoiceChallenge(String actionId, String description, Intent actionIntent) {
        pendingApprovalChallenge = VoiceApprovalChallenge.create(new SecureRandom());
        try {
            Intent intent = new Intent("android.speech.action.RECOGNIZE_SPEECH");
            intent.putExtra("android.speech.extra.LANGUAGE_MODEL", "free_form");
            intent.putExtra("android.speech.extra.LANGUAGE", "he-IL");
            intent.putExtra("android.speech.extra.LANGUAGE_PREFERENCE", "he-IL");
            intent.putExtra("android.speech.extra.PROMPT",
                "לאישור הפעולה: " + description + ". אמור עכשיו: " + pendingApprovalChallenge);
            startActivityForResult(intent, REQUEST_APPROVAL_SPEECH);
        } catch (Exception error) {
            failPendingApproval(actionId, "זיהוי קולי אינו זמין; הפעולה לא אושרה");
        }
    }

    private void failPendingApproval(String actionId, String message) {
        activeApprovalActionId = null;
        activeApprovalIntent = null;
        pendingApprovalDescription = null;
        pendingApprovalChallenge = null;
        recordApprovalEvent(actionId, "VOICE_CHALLENGE_REJECTED");
        sendApprovalResult(actionId, false, message);
    }

    private synchronized boolean queueApprovalRequest(
            String actionId, String description, Intent actionIntent) {
        if (activeApprovalActionId != null) return false;
        activeApprovalActionId = actionId;
        activeApprovalIntent = actionIntent;
        pendingApprovalDescription = description;
        runOnUiThread(() -> beginVoiceApproval(actionId, description, actionIntent));
        return true;
    }

    private boolean recordApprovalEvent(String actionId, String outcome) {
        try {
            ApprovalAuditLog.append(this, actionId, outcome);
            return true;
        } catch (Exception error) {
            android.util.Log.e("GRAVIS_AUDIT", "Could not persist approval audit event", error);
            return false;
        }
    }

    private void launchBiometricApproval(String actionId, String description) {
        launchBiometricApproval(actionId, description, null);
    }

    private void launchBiometricApproval(String actionId, String description, Intent actionIntent) {
        if (activeApprovalActionId != null && !activeApprovalActionId.equals(actionId)) {
            sendApprovalResult(actionId, false, "כבר מתבצע אימות עבור פעולה אחרת");
            return;
        }
        activeApprovalActionId = actionId;
        activeApprovalIntent = actionIntent;
        final ApprovalGate.PendingApproval request;
        try {
            request = approvalGate.request(actionId, description, SystemClock.elapsedRealtime());
        } catch (Exception error) {
            activeApprovalActionId = null;
            activeApprovalIntent = null;
            recordApprovalEvent(actionId, "REQUEST_REJECTED");
            sendApprovalResult(actionId, false, "לא ניתן ליצור בקשת אישור");
            return;
        }

        int authenticators = BiometricManager.Authenticators.BIOMETRIC_STRONG |
            BiometricManager.Authenticators.DEVICE_CREDENTIAL;
        BiometricManager manager = BiometricManager.from(this);
        if (manager.canAuthenticate(authenticators) != BiometricManager.BIOMETRIC_SUCCESS) {
            approvalGate.cancel(request.requestId);
            activeApprovalActionId = null;
            activeApprovalIntent = null;
            recordApprovalEvent(actionId, "AUTHENTICATOR_UNAVAILABLE");
            sendApprovalResult(actionId, false, "לא הוגדרה במכשיר נעילת מסך או אפשרות אימות ביומטרי מתאימה");
            return;
        }

        BiometricPrompt prompt = new BiometricPrompt(this,
            ContextCompat.getMainExecutor(this),
            new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    boolean consumed = approvalGate.consume(
                        request.requestId, actionId, description, "מאשר", SystemClock.elapsedRealtime());
                    activeApprovalActionId = null;
                    Intent approvedIntent = activeApprovalIntent;
                    activeApprovalIntent = null;
                    pendingApprovalDescription = null;
                    pendingApprovalChallenge = null;
                    boolean audited = recordApprovalEvent(actionId,
                        consumed ? "BIOMETRIC_APPROVAL_GRANTED" : "APPROVAL_EXPIRED");
                    boolean approvedAndAudited = consumed && audited;
                    String resultMessage;
                    if (!approvedAndAudited) {
                        resultMessage = consumed ? "לא ניתן לשמור רישום אבטחה; האישור נדחה" : "פג תוקף האישור";
                    } else if (approvedIntent == null) {
                        resultMessage = "האימות הצליח ונרשם; לא בוצעה פעולה חיצונית";
                    } else if (!recordApprovalEvent(actionId, "ACTION_EXECUTION_REQUESTED")) {
                        approvedAndAudited = false;
                        resultMessage = "האימות הצליח אך רישום הפעולה נכשל; האפליקציה לא נפתחה";
                    } else {
                        try {
                            startActivity(approvedIntent);
                            recordApprovalEvent(actionId, "ACTION_EXECUTED");
                            resultMessage = "האימות הצליח והאפליקציה נפתחה";
                        } catch (Exception error) {
                            recordApprovalEvent(actionId, "ACTION_EXECUTION_FAILED");
                            approvedAndAudited = false;
                            resultMessage = "האימות הצליח אך פתיחת האפליקציה נכשלה";
                        }
                    }
                    sendApprovalResult(actionId, approvedAndAudited, resultMessage);
                }

                @Override
                public void onAuthenticationError(int errorCode, CharSequence errString) {
                    approvalGate.cancel(request.requestId);
                    activeApprovalActionId = null;
                    activeApprovalIntent = null;
                    pendingApprovalDescription = null;
                    pendingApprovalChallenge = null;
                    recordApprovalEvent(actionId, "BIOMETRIC_AUTHENTICATION_CANCELLED");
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
            .setDescription("האימות מאשר רק את הפעולה המוצגת. הפעולה תתבצע רק אם האימות והרישום הצליחו.")
            .setAllowedAuthenticators(authenticators)
            .setConfirmationRequired(true)
            .build();
        prompt.authenticate(promptInfo);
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

    private void speakNative(String text) {
        if (textToSpeechReady && textToSpeech != null) {
            textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, null,
                "gravis-" + System.currentTimeMillis());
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
            notifyVoiceCancelled();
            Toast.makeText(this, "זיהוי קולי אינו זמין במכשיר", Toast.LENGTH_LONG).show();
        }
    }

    private void notifyVoiceCancelled() {
        if (webView != null) {
            webView.evaluateJavascript(
                "window.onNativeVoiceCancel && window.onNativeVoiceCancel();",
                null
            );
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_AUDIO && approvalVoicePermissionPending) {
            approvalVoicePermissionPending = false;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED &&
                activeApprovalActionId != null && pendingApprovalDescription != null) {
                launchApprovalVoiceChallenge(activeApprovalActionId, pendingApprovalDescription, activeApprovalIntent);
            } else if (activeApprovalActionId != null) {
                failPendingApproval(activeApprovalActionId, "לא ניתנה הרשאת מיקרופון; הפעולה לא אושרה");
            }
            return;
        }
        if (requestCode == REQUEST_AUDIO && voiceRequestPending) {
            voiceRequestPending = false;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                launchSpeechRecognizer();
            } else {
                notifyVoiceCancelled();
                Toast.makeText(this, "נדרשת הרשאת מיקרופון להפעלה קולית", Toast.LENGTH_LONG).show();
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_APPROVAL_SPEECH) {
            String actionId = activeApprovalActionId;
            if (actionId == null) return;
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> spokenResults = data.getStringArrayListExtra("android.speech.extra.RESULTS");
                String spoken = spokenResults == null || spokenResults.isEmpty() ? "" : spokenResults.get(0);
                if (VoiceApprovalChallenge.matches(pendingApprovalChallenge, spoken)) {
                    String description = pendingApprovalDescription;
                    Intent approvedIntent = activeApprovalIntent;
                    pendingApprovalChallenge = null;
                    launchBiometricApproval(actionId, description, approvedIntent);
                } else {
                    failPendingApproval(actionId, "המשפט הקולי לא תאם לאתגר. לא אושרה פעולה");
                }
            } else {
                failPendingApproval(actionId, "האישור הקולי בוטל. לא אושרה פעולה");
            }
            return;
        }
        if (requestCode == REQUEST_SPEECH) {
            if (resultCode == RESULT_OK && data != null) {
                ArrayList<String> results = data.getStringArrayListExtra("android.speech.extra.RESULTS");
                if (results != null && !results.isEmpty() && webView != null) {
                    String spoken = org.json.JSONObject.quote(results.get(0));
                    webView.evaluateJavascript(
                        "window.onNativeVoiceResult && window.onNativeVoiceResult(" + spoken + ");",
                        null
                    );
                } else {
                    notifyVoiceCancelled();
                }
            } else {
                notifyVoiceCancelled();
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
        activeApprovalIntent = null;
        pendingApprovalDescription = null;
        pendingApprovalChallenge = null;
        approvalGate.clearAll();
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidGravis");
            webView.destroy();
            webView = null;
        }
        if (textToSpeech != null) {
            textToSpeech.stop();
            textToSpeech.shutdown();
            textToSpeech = null;
        }
        super.onDestroy();
    }
}
