package com.jarvis.ai;

import android.Manifest;
import android.app.AlertDialog;
import androidx.fragment.app.FragmentActivity;
import androidx.biometric.BiometricPrompt;
import androidx.biometric.BiometricManager;
import androidx.core.content.ContextCompat;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Build;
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
import android.speech.SpeechRecognizer;
import android.speech.RecognizerIntent;
import android.speech.RecognitionListener;
import android.os.Handler;
import android.os.Looper;
import android.os.Bundle;
import android.speech.tts.Voice;

import java.util.ArrayList;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class WebShellActivity extends FragmentActivity {
    private static final int REQUEST_AUDIO = 8101;
    private static final int REQUEST_SPEECH = 8102;
    private static final int REQUEST_NOTIFICATIONS = 8103;
    private String pendingMarketWatchJson = "[]";
    private static final String APP_URL = "https://karakokliai-ux.github.io/jarvis-android/";

    private WebView webView;
    private volatile boolean pageLoaded;
    private boolean voiceRequestPending;
    private volatile String activeApprovalActionId;
    private volatile Intent activeApprovalIntent;
    private TextToSpeech textToSpeech;
    private SpeechRecognizer speechRecognizer;
    private volatile boolean textToSpeechReady;
    private volatile String selectedTtsVoiceName = "";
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
                if (textToSpeechReady) {
                    // A slightly lower pitch and measured pace give the local fallback
                    // a calmer, less bright JARVIS-style delivery. The actual voice
                    // identity still depends on the Hebrew TTS voice installed on-device.
                    textToSpeech.setPitch(0.72f);
                    textToSpeech.setSpeechRate(0.94f);
                    selectedTtsVoiceName = getSharedPreferences("gravis", MODE_PRIVATE)
                        .getString("tts_voice_name", "");
                    applySelectedTtsVoice();
                }
            }
        });

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        // GRAVIS fetches its generated speech asynchronously after the user's message.
        // Allow trusted WebView audio to autoplay so cloud TTS can actually be heard.
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                pageLoaded = true;
            }

            private boolean isTrusted(Uri uri) {
                return uri != null && "https".equals(uri.getScheme()) &&
                    "karakokliai-ux.github.io".equals(uri.getHost());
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

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null && pageLoaded) {
            webView.postDelayed(() -> {
                if (webView != null && pageLoaded) {
                    webView.evaluateJavascript("if (typeof gravisOnAppForeground === 'function') gravisOnAppForeground();", null);
                }
            }, 350);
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
                "פתיחת הודעת SMS לנמען " + phone.trim() + "\nתוכן ההודעה: " + body.trim() +
                "\nהאישור פותח טיוטה בלבד; ההודעה לא תישלח אוטומטית", smsIntent);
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
        public String getMarketWatchlist() {
            return getSharedPreferences(MarketWatchWorker.PREFS_NAME, MODE_PRIVATE)
                .getString(MarketWatchWorker.PREF_KEY, "[]");
        }

        @JavascriptInterface
        public boolean saveMarketWatchlist(String json) {
            return persistMarketWatchlist(json);
        }

        @JavascriptInterface
        public boolean enableMarketWatchNotifications(String json) {
            if (!isValidMarketWatchlist(json)) return false;
            pendingMarketWatchJson = json;
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 &&
                    checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQUEST_NOTIFICATIONS);
                } else {
                    finishMarketWatchNotificationSetup(true);
                }
            });
            return true;
        }

        @JavascriptInterface
        public boolean isTtsReady() {
            return textToSpeechReady && textToSpeech != null;
        }

        @JavascriptInterface
        public String getTtsVoices() {
            JSONArray available = new JSONArray();
            if (!textToSpeechReady || textToSpeech == null) return available.toString();
            try {
                for (Voice voice : textToSpeech.getVoices()) {
                    if (voice == null || voice.getLocale() == null ||
                        !"he".equalsIgnoreCase(voice.getLocale().getLanguage())) continue;
                    JSONObject item = new JSONObject();
                    item.put("name", voice.getName());
                    item.put("locale", voice.getLocale().toLanguageTag());
                    item.put("quality", voice.getQuality());
                    item.put("latency", voice.getLatency());
                    item.put("networkRequired", voice.isNetworkConnectionRequired());
                    item.put("selected", voice.getName().equals(selectedTtsVoiceName));
                    available.put(item);
                }
            } catch (Exception ignored) { }
            return available.toString();
        }

        @JavascriptInterface
        public boolean setTtsVoice(String voiceName) {
            if (voiceName == null || voiceName.trim().isEmpty() ||
                voiceName.length() > 200 || !textToSpeechReady || textToSpeech == null) return false;
            boolean found = false;
            try {
                for (Voice voice : textToSpeech.getVoices()) {
                    if (voice != null && voice.getName().equals(voiceName) &&
                        voice.getLocale() != null &&
                        "he".equalsIgnoreCase(voice.getLocale().getLanguage())) {
                        found = true;
                        break;
                    }
                }
            } catch (Exception ignored) { }
            if (!found) return false;
            selectedTtsVoiceName = voiceName;
            getSharedPreferences("gravis", MODE_PRIVATE).edit()
                .putString("tts_voice_name", voiceName).apply();
            runOnUiThread(() -> WebShellActivity.this.applySelectedTtsVoice());
            return true;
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
        public boolean speakTextWithSettings(String text, float rate, float volume) {
            if (text == null || text.trim().isEmpty() ||
                !textToSpeechReady || textToSpeech == null ||
                Float.isNaN(rate) || Float.isInfinite(rate) ||
                Float.isNaN(volume) || Float.isInfinite(volume)) return false;
            float safeRate = Math.max(0.75f, Math.min(1.25f, rate));
            float safeVolume = Math.max(0f, Math.min(1f, volume));
            String safeText = text.length() > 3000 ? text.substring(0, 3000) : text;
            runOnUiThread(() -> speakNative(safeText, safeRate, safeVolume));
            return true;
        }

        @JavascriptInterface
        public boolean speakTextWithVoiceSettings(String text, float rate, float volume, float pitch) {
            if (text == null || text.trim().isEmpty() ||
                !textToSpeechReady || textToSpeech == null ||
                Float.isNaN(rate) || Float.isInfinite(rate) ||
                Float.isNaN(volume) || Float.isInfinite(volume) ||
                Float.isNaN(pitch) || Float.isInfinite(pitch)) return false;
            float safeRate = Math.max(0.75f, Math.min(1.25f, rate));
            float safeVolume = Math.max(0f, Math.min(1f, volume));
            float safePitch = Math.max(0.55f, Math.min(1f, pitch));
            String safeText = text.length() > 3000 ? text.substring(0, 3000) : text;
            runOnUiThread(() -> speakNative(safeText, safeRate, safeVolume, safePitch));
            return true;
        }

        @JavascriptInterface
        public void stopSpeaking() { runOnUiThread(() -> { if (textToSpeech != null) textToSpeech.stop(); }); } @JavascriptInterface public void startVoiceInput() {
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

    private boolean isValidMarketWatchlist(String json) {
        if (json == null || json.length() > 20000) return false;
        try {
            JSONArray list = new JSONArray(json);
            if (list.length() > 20) return false;
            for (int i = 0; i < list.length(); i++) {
                JSONObject item = list.optJSONObject(i);
                if (item == null) return false;
                String symbol = item.optString("symbol", "").trim().toUpperCase(Locale.ROOT);
                double threshold = item.optDouble("threshold", Double.NaN);
                String direction = item.optString("direction", "");
                if (!MarketWatchPolicy.isValidSymbol(symbol) ||
                    !MarketWatchPolicy.isValidThreshold(threshold) ||
                    !("above".equals(direction) || "below".equals(direction))) return false;
            }
            return true;
        } catch (Exception error) {
            return false;
        }
    }

    private boolean persistMarketWatchlist(String json) {
        if (!isValidMarketWatchlist(json)) return false;
        try {
            JSONArray list = new JSONArray(json);
            getSharedPreferences(MarketWatchWorker.PREFS_NAME, MODE_PRIVATE).edit()
                .putString(MarketWatchWorker.PREF_KEY, list.toString()).apply();
            MarketWatchScheduler.sync(this, list.length() > 0 && hasNotificationPermission());
            return true;
        } catch (Exception error) {
            return false;
        }
    }

    private boolean hasNotificationPermission() {
        return Build.VERSION.SDK_INT < 33 ||
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private void finishMarketWatchNotificationSetup(boolean granted) {
        if (granted) {
            boolean saved = persistMarketWatchlist(pendingMarketWatchJson);
            if (!saved) granted = false;
        }
        if (!granted) MarketWatchScheduler.sync(this, false);
        String message = granted
            ? "ניטור מחירים ברקע הופעל. Android יבדוק את היעדים בערך כל 15 דקות או יותר, בהתאם לזמינות המערכת."
            : "לא הופעלה הרשאת התראות; ניטור ברקע לא הופעל.";
        if (webView != null) {
            String quoted = JSONObject.quote(message);
            boolean result = granted;
            runOnUiThread(() -> webView.evaluateJavascript(
                "window.onNativeMarketWatchResult && window.onNativeMarketWatchResult(" + result + "," + quoted + ");",
                null
            ));
        }
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    private synchronized boolean queueApprovalRequest(
            String actionId, String description, Intent actionIntent) {
        if (activeApprovalActionId != null) return false;
        activeApprovalActionId = actionId;
        activeApprovalIntent = actionIntent;
        runOnUiThread(() -> launchBiometricApproval(actionId, description, actionIntent));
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

        new AlertDialog.Builder(this)
            .setTitle("בדיקת הפעולה לפני אישור")
            .setMessage(description + "\n\nבדוק שהנמען, התוכן והפעולה נכונים. שום פעולה לא תתבצע לפני אימות במכשיר. אם משהו אינו נכון, בחר ביטול.")
            .setPositiveButton("המשך לאימות", (dialog, which) ->
                launchBiometricPrompt(actionId, description, actionIntent, request))
            .setNegativeButton("ביטול", (dialog, which) ->
                cancelPendingApproval(actionId, request, "הפעולה בוטלה לפני האימות"))
            .setOnCancelListener(dialog ->
                cancelPendingApproval(actionId, request, "האימות בוטל"))
            .show();
    }

    private void cancelPendingApproval(String actionId, ApprovalGate.PendingApproval request,
            String message) {
        approvalGate.cancel(request.requestId);
        activeApprovalActionId = null;
        activeApprovalIntent = null;
        recordApprovalEvent(actionId, "APPROVAL_REVIEW_CANCELLED");
        sendApprovalResult(actionId, false, message);
    }

    private void launchBiometricPrompt(String actionId, String description, Intent actionIntent,
            ApprovalGate.PendingApproval request) {
        int authenticators = BiometricManager.Authenticators.BIOMETRIC_STRONG |
            BiometricManager.Authenticators.DEVICE_CREDENTIAL;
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
        try {
            prompt.authenticate(promptInfo);
        } catch (Exception error) {
            approvalGate.cancel(request.requestId);
            activeApprovalActionId = null;
            activeApprovalIntent = null;
            recordApprovalEvent(actionId, "BIOMETRIC_PROMPT_START_FAILED");
            android.util.Log.e("GRAVIS_APPROVAL", "Could not start biometric approval prompt", error);
            sendApprovalResult(actionId, false, "לא ניתן להפעיל את מסך האישור; הפעולה לא בוצעה");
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

    private void applySelectedTtsVoice() {
        if (!textToSpeechReady || textToSpeech == null || selectedTtsVoiceName == null ||
            selectedTtsVoiceName.isEmpty()) return;
        try {
            for (Voice voice : textToSpeech.getVoices()) {
                if (voice != null && selectedTtsVoiceName.equals(voice.getName()) &&
                    voice.getLocale() != null &&
                    "he".equalsIgnoreCase(voice.getLocale().getLanguage())) {
                    textToSpeech.setVoice(voice);
                    return;
                }
            }
        } catch (Exception error) {
            android.util.Log.w("GRAVIS_TTS", "Could not apply selected Hebrew voice", error);
        }
    }

    private void speakNative(String text) {
        speakNative(text, 0.94f, 1f);
    }

    private void speakNative(String text, float rate, float volume) {
        speakNative(text, rate, volume, 0.72f);
    }

    private void speakNative(String text, float rate, float volume, float pitch) {
        if (textToSpeechReady && textToSpeech != null) {
            applySelectedTtsVoice();
            textToSpeech.setSpeechRate(Math.max(0.75f, Math.min(1.25f, rate)));
            textToSpeech.setPitch(Math.max(0.55f, Math.min(1f, pitch)));
            Bundle parameters = new Bundle();
            parameters.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME,
                Math.max(0f, Math.min(1f, volume)));
            textToSpeech.speak(text, TextToSpeech.QUEUE_FLUSH, parameters,
                "gravis-" + System.currentTimeMillis());
        }
    }

    // Use Android's in-process SpeechRecognizer API. Do not launch the external
    // ACTION_RECOGNIZE_SPEECH activity (which opens Google/Samsung voice UI).
    private void launchSpeechRecognizer() {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            notifyVoiceCancelled();
            Toast.makeText(this, "שירות זיהוי הדיבור אינו זמין במכשיר", Toast.LENGTH_LONG).show();
            return;
        }
        try {
            if (speechRecognizer != null) {
                speechRecognizer.destroy();
                speechRecognizer = null;
            }
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle params) { }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float rmsdB) { }
                @Override public void onBufferReceived(byte[] buffer) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onEvent(int eventType, Bundle params) { }

                @Override
                public void onError(int error) {
                    notifyVoiceCancelled();
                    if (speechRecognizer != null) {
                        speechRecognizer.destroy();
                        speechRecognizer = null;
                    }
                    if (error != android.speech.SpeechRecognizer.ERROR_CLIENT &&
                        error != android.speech.SpeechRecognizer.ERROR_NO_MATCH &&
                        error != android.speech.SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                        Toast.makeText(WebShellActivity.this,
                            "זיהוי הדיבור נכשל. אפשר לנסות שוב.", Toast.LENGTH_SHORT).show();
                    }
                }

                @Override
                public void onResults(Bundle results) {
                    ArrayList<String> matches = results == null ? null :
                        results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches != null && !matches.isEmpty() && webView != null) {
                        String spoken = JSONObject.quote(matches.get(0));
                        webView.evaluateJavascript(
                            "window.onNativeVoiceResult && window.onNativeVoiceResult(" + spoken + ");",
                            null
                        );
                    } else {
                        notifyVoiceCancelled();
                    }
                    if (speechRecognizer != null) {
                        speechRecognizer.destroy();
                        speechRecognizer = null;
                    }
                }

                @Override
                public void onPartialResults(Bundle partialResults) {
                    // Final recognized text is delivered by onResults.
                }
            });

            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "he-IL");
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "he-IL");
            intent.putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, false);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            speechRecognizer.startListening(intent);
        } catch (Exception error) {
            if (speechRecognizer != null) {
                speechRecognizer.destroy();
                speechRecognizer = null;
            }
            notifyVoiceCancelled();
            Toast.makeText(this, "לא ניתן להפעיל זיהוי דיבור כרגע", Toast.LENGTH_LONG).show();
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
        if (requestCode == REQUEST_AUDIO && voiceRequestPending) {
            voiceRequestPending = false;
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                launchSpeechRecognizer();
            } else {
                notifyVoiceCancelled();
                Toast.makeText(this, "נדרשת הרשאת מיקרופון להפעלה קולית", Toast.LENGTH_LONG).show();
            }
        }
        if (requestCode == REQUEST_NOTIFICATIONS) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            finishMarketWatchNotificationSetup(granted);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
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
        approvalGate.clearAll();
        if (webView != null) {
            webView.removeJavascriptInterface("AndroidGravis");
            webView.destroy();
            webView = null;
        }
        if (speechRecognizer != null) {
            speechRecognizer.cancel();
            speechRecognizer.destroy();
            speechRecognizer = null;
        }
        if (textToSpeech != null) {
            textToSpeech.stop();
            textToSpeech.shutdown();
            textToSpeech = null;
        }
        super.onDestroy();
    }
}
