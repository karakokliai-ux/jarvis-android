package com.jarvis.ai;

import androidx.fragment.app.FragmentActivity;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import android.app.AlertDialog;
import android.os.Bundle;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import android.media.MediaPlayer;
import android.speech.RecognizerIntent;
import android.content.Intent;
import android.net.Uri;
import android.content.pm.PackageManager;
import android.Manifest;
import java.util.Locale;
import java.util.ArrayList;
import org.json.*;
import java.net.*;
import java.io.*;
import java.util.concurrent.*;
import java.util.UUID;

public class MainActivity extends FragmentActivity {
    private static final String CHAT_URL = "https://jarvis-android-cyan.vercel.app/api/chat";
    private static final int BG = Color.rgb(7, 12, 25);
    private static final int CYAN = Color.rgb(0, 220, 255);

    private LinearLayout root, messages;
    private EditText input;
    private TextView status;
    private Button send;
    private ScrollView scroll;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final JSONArray history = new JSONArray();
    private boolean requestInFlight = false;
    private MediaPlayer voicePlayer;
    private static final int REQUEST_AUDIO_PERMISSION = 701;
    private static final int REQUEST_SPEECH_INPUT = 702;
    private Button microphone;
    private Button voiceToggle;
    private boolean voiceEnabled = true;
    private final ApprovalGate approvalGate = new ApprovalGate();

    private int dp(float value) {
        return (int) (value * getResources().getDisplayMetrics().density);
    }

    private GradientDrawable shape(int color, int radius) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color);
        drawable.setCornerRadius(dp(radius));
        return drawable;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);
        initializeHistory();
        showHome();
        checkServiceStatus();
    }

    private void checkServiceStatus() {
        executor.execute(() -> {
            HttpURLConnection connection = null;
            String label;
            int color;
            try {
                URL url = new URL(CHAT_URL.replace("/api/chat", "/api/health"));
                connection = (HttpURLConnection) url.openConnection();
                connection.setRequestMethod("GET");
                connection.setConnectTimeout(8000);
                connection.setReadTimeout(8000);
                int code = connection.getResponseCode();
                InputStream stream = (code >= 200 && code < 300)
                    ? connection.getInputStream() : connection.getErrorStream();
                StringBuilder responseText = new StringBuilder();
                if (stream != null) {
                    try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, "UTF-8"))) {
                        String line;
                        while ((line = reader.readLine()) != null) responseText.append(line);
                    }
                }
                JSONObject response = new JSONObject(responseText.toString());
                boolean ready = code == 200 && response.optBoolean("ok", false);
                boolean configured = response.optBoolean("configured", false);
                boolean providerReachable = response.optBoolean("providerReachable", false);
                boolean modelAvailable = response.optBoolean("modelAvailable", false);
                if (ready) {
                    label = "● מנוע GRAVIS מחובר ומאומת";
                    color = Color.rgb(80, 220, 160);
                } else if (!configured) {
                    label = "● מפתח Groq לא מוגדר";
                    color = Color.rgb(235, 190, 80);
                } else if (!providerReachable) {
                    label = "● Groq לא זמין או שהמפתח נדחה";
                    color = Color.rgb(235, 190, 80);
                } else if (!modelAvailable) {
                    label = "● מודל ה-AI לא זמין";
                    color = Color.rgb(235, 190, 80);
                } else {
                    label = "● שירות הענן לא זמין";
                    color = Color.rgb(235, 190, 80);
                }
            } catch (Exception error) {
                label = "● אין חיבור לשירות הענן";
                color = Color.RED;
            } finally {
                if (connection != null) connection.disconnect();
            }
            final String resultLabel = label;
            final int resultColor = color;
            runOnUiThread(() -> {
                if (status != null) {
                    status.setText(resultLabel);
                    status.setTextColor(resultColor);
                }
            });
        });
    }


    private void speakAnswer(String answer) {
        if (!voiceEnabled || answer == null || answer.trim().isEmpty()) return;
        executor.execute(() -> {
            HttpURLConnection connection = null;
            File audioFile = null;
            try {
                URL url = new URL("https://jarvis-android-cyan.vercel.app/api/tts");
                connection = (HttpURLConnection) url.openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(60000);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                JSONObject payload = new JSONObject();
                payload.put("text", answer.length() > 3000 ? answer.substring(0, 3000) : answer);
                try (OutputStream output = connection.getOutputStream()) {
                    output.write(payload.toString().getBytes("UTF-8"));
                }
                int code = connection.getResponseCode();
                if (code != 200) {
                    String detail = "קול GRAVIS החדש עדיין לא הוגדר בשרת.";
                    InputStream errorStream = connection.getErrorStream();
                    if (errorStream != null) {
                        try (BufferedReader reader = new BufferedReader(new InputStreamReader(errorStream, "UTF-8"))) {
                            StringBuilder body = new StringBuilder();
                            String line;
                            while ((line = reader.readLine()) != null) body.append(line);
                            JSONObject error = new JSONObject(body.toString());
                            if ("VOICE_NOT_CONFIGURED".equals(error.optString("code"))) detail = "קול GRAVIS החדש ממתין להגדרת מפתח ElevenLabs בשרת.";
                        } catch (Exception ignored) { }
                    }
                    final String message = detail;
                    runOnUiThread(() -> Toast.makeText(this, message, Toast.LENGTH_LONG).show());
                    return;
                }

                audioFile = File.createTempFile("gravis-voice-", ".mp3", getCacheDir());
                try (InputStream inputStream = connection.getInputStream();
                     FileOutputStream fileOutput = new FileOutputStream(audioFile)) {
                    byte[] buffer = new byte[8192];
                    int count;
                    while ((count = inputStream.read(buffer)) != -1) fileOutput.write(buffer, 0, count);
                }
                final String audioPath = audioFile.getAbsolutePath();
                runOnUiThread(() -> {
                    try {
                        if (voicePlayer != null) {
                            voicePlayer.release();
                            voicePlayer = null;
                        }
                        voicePlayer = new MediaPlayer();
                        voicePlayer.setDataSource(audioPath);
                        voicePlayer.setOnCompletionListener(player -> {
                            player.release();
                            voicePlayer = null;
                            new File(audioPath).delete();
                        });
                        voicePlayer.setOnErrorListener((player, what, extra) -> {
                            player.release();
                            voicePlayer = null;
                            new File(audioPath).delete();
                            return true;
                        });
                        voicePlayer.setOnPreparedListener(MediaPlayer::start);
                        voicePlayer.prepareAsync();
                    } catch (Exception playbackError) {
                        if (voicePlayer != null) {
                            voicePlayer.release();
                            voicePlayer = null;
                        }
                        new File(audioPath).delete();
                        Toast.makeText(this, "לא ניתן להפעיל כרגע את קול GRAVIS", Toast.LENGTH_SHORT).show();
                    }
                });
            } catch (Exception error) {
                runOnUiThread(() -> Toast.makeText(this, "שירות הקול לא זמין כרגע", Toast.LENGTH_SHORT).show());
            } finally {
                if (connection != null) connection.disconnect();
                if (audioFile != null && !audioFile.exists()) audioFile = null;
            }
        });
    }

    private void initializeHistory() {
        android.content.SharedPreferences prefs = getSharedPreferences("gravis", MODE_PRIVATE);
        voiceEnabled = prefs.getBoolean("voice_enabled", true);
        String saved = prefs.getString("conversation", null);
        if (saved != null) {
            try {
                JSONArray restored = new JSONArray(saved);
                JSONObject first = restored.optJSONObject(0);
                if (first != null && "system".equals(first.optString("role"))) {
                    for (int i = 0; i < restored.length() && i < 40; i++) history.put(restored.getJSONObject(i));
                }
            } catch (Exception ignored) { }
        }
        if (history.length() == 0) {
            try {
                JSONObject system = new JSONObject();
                system.put("role", "system");
                system.put("content",
                    "אתה GRAVIS, עוזר אישי חכם. דבר בעברית ברורה, היה מדויק, ענייני וידידותי. " +
                    "הפרד בין עובדה, הערכה ודעה כשזה חשוב. אם אינך בטוח, אמור זאת. " +
                    "אל תטען שביצעת פעולה שלא ביצעת. לעולם אל תבצע פעולה חיצונית, כספית או רגישה בלי להציג מה עומד לקרות ולקבל אישור מפורש באותו רגע.");
                history.put(system);
                saveHistory();
            } catch (JSONException ignored) { }
        }
    }

    private void saveHistory() {
        getSharedPreferences("gravis", MODE_PRIVATE).edit()
            .putString("conversation", history.toString()).apply();
    }

    private TextView text(String value, int size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(size);
        view.setTextColor(color);
        if (bold) view.setTypeface(null, Typeface.BOLD);
        return view;
    }

    private LinearLayout pageBase(String subtitle) {
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(16), dp(12), dp(16), dp(12));
        root.setBackgroundColor(BG);

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.VERTICAL);
        header.setGravity(Gravity.CENTER);
        header.setPadding(0, dp(10), 0, dp(14));

        TextView title = text("G R A V I S", 27, CYAN, true);
        title.setGravity(Gravity.CENTER);
        header.addView(title);

        status = text(subtitle, 12, Color.rgb(150, 180, 195), false);
        status.setGravity(Gravity.CENTER);
        status.setPadding(0, dp(6), 0, 0);
        header.addView(status);
        root.addView(header);

        View divider = new View(this);
        divider.setBackgroundColor(Color.rgb(25, 65, 85));
        root.addView(divider, new LinearLayout.LayoutParams(-1, dp(1)));

        LinearLayout nav = new LinearLayout(this);
        nav.setOrientation(LinearLayout.HORIZONTAL);
        nav.setGravity(Gravity.CENTER);
        Button homeTab = navButton("ראשי");
        homeTab.setOnClickListener(v -> showHome());
        Button chatTab = navButton("צ'אט");
        chatTab.setOnClickListener(v -> showChat());
        Button systemTab = navButton("מערכת");
        systemTab.setOnClickListener(v -> showSystem());
        nav.addView(homeTab, new LinearLayout.LayoutParams(0, dp(44), 1));
        nav.addView(chatTab, new LinearLayout.LayoutParams(0, dp(44), 1));
        nav.addView(systemTab, new LinearLayout.LayoutParams(0, dp(44), 1));
        root.addView(nav);
        return root;
    }

    private void showHome() {
        pageBase("מרכז הפיקוד • GRAVIS AI");
        ScrollView dashboard = new ScrollView(this);
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(0, dp(14), 0, dp(18));
        dashboard.addView(content);

        LinearLayout core = new LinearLayout(this);
        core.setOrientation(LinearLayout.VERTICAL);
        core.setGravity(Gravity.CENTER);
        core.setPadding(dp(18), dp(24), dp(18), dp(24));
        core.setBackground(shape(Color.rgb(12, 34, 54), 24));
        TextView orb = text("◉", 54, CYAN, true);
        orb.setGravity(Gravity.CENTER);
        core.addView(orb);
        TextView name = text("GRAVIS", 25, Color.WHITE, true);
        name.setGravity(Gravity.CENTER);
        name.setLetterSpacing(0.18f);
        core.addView(name);
        TextView tagline = text("PERSONAL AI COMMAND CENTER", 10, Color.rgb(110, 205, 225), true);
        tagline.setGravity(Gravity.CENTER);
        tagline.setPadding(0, dp(5), 0, 0);
        core.addView(tagline);
        TextView coreState = text("ליבת המערכת • בדיקת חיבור מתבצעת", 12, Color.rgb(175, 205, 220), false);
        coreState.setGravity(Gravity.CENTER);
        coreState.setPadding(0, dp(12), 0, 0);
        core.addView(coreState);
        content.addView(core, new LinearLayout.LayoutParams(-1, -2));

        TextView section = text("מרכזי המערכת", 17, Color.WHITE, true);
        section.setPadding(dp(2), dp(20), 0, dp(10));
        content.addView(section);

        addModuleCard(content, "01  •  המוח המרכזי", "שיחה חכמה בעברית וחיבור למנוע הענן", "זמין לבדיקה", Color.rgb(80, 220, 160));
        addModuleCard(content, "02  •  שבעת הסוכנים", "חלוקת משימות למחקר, תכנון, ביצוע ובקרה", "בתכנון • טרם מומש", Color.LTGRAY);
        addModuleCard(content, "03  •  מודיעין פיננסי", "חדשות שוק, ניתוח ומעקב אחר הזדמנויות", "בתכנון • טרם מומש", Color.LTGRAY);
        addModuleCard(content, "04  •  אבטחה והרשאות", "אימות ביומטרי ואישור חד־פעמי לפעולות Android מוגבלות", "מימוש ראשוני • נדרשת בדיקת APK", Color.rgb(235, 190, 80));
        addModuleCard(content, "05  •  קול ושליטה", "הפעלה קולית ופעולות Android בהרשאה", "בתכנון • טרם מומש", Color.LTGRAY);
        addModuleCard(content, "06  •  ממשק מחוות", "חלונות אינטראקטיביים ושליטה בתנועות ידיים", "בתכנון • טרם מומש", Color.LTGRAY);

        Button openChat = navButton("פתח שיחה עם GRAVIS");
        openChat.setTextSize(15);
        openChat.setBackground(shape(Color.rgb(0, 160, 195), 18));
        openChat.setTextColor(Color.WHITE);
        LinearLayout.LayoutParams actionParams = new LinearLayout.LayoutParams(-1, dp(52));
        actionParams.setMargins(0, dp(14), 0, dp(4));
        content.addView(openChat, actionParams);
        openChat.setOnClickListener(v -> showChat());

        root.addView(dashboard, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(root);
    }

    private void addModuleCard(LinearLayout parent, String headingText, String detailText, String stateText, int stateColor) {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(14), dp(12), dp(14), dp(12));
        card.setBackground(shape(Color.rgb(17, 29, 47), 16));
        TextView heading = text(headingText, 15, Color.WHITE, true);
        TextView detail = text(detailText, 12, Color.rgb(165, 185, 202), false);
        detail.setPadding(0, dp(5), 0, dp(7));
        TextView state = text("● " + stateText, 11, stateColor, true);
        card.addView(heading);
        card.addView(detail);
        card.addView(state);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.setMargins(0, 0, 0, dp(9));
        parent.addView(card, params);
    }

    private void updateVoiceToggle() {
        if (voiceToggle != null) voiceToggle.setText(voiceEnabled ? "🔊" : "🔇");
    }

    private Button navButton(String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setTextSize(13);
        button.setTextColor(CYAN);
        button.setAllCaps(false);
        button.setBackgroundColor(Color.TRANSPARENT);
        return button;
    }

    private void showChat() {
        pageBase("עוזר אישי • שיחה בענן");
        scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        messages = new LinearLayout(this);
        messages.setOrientation(LinearLayout.VERTICAL);
        messages.setPadding(0, dp(10), 0, dp(10));
        scroll.addView(messages);
        root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));

        LinearLayout bottom = new LinearLayout(this);
        bottom.setOrientation(LinearLayout.HORIZONTAL);
        bottom.setGravity(Gravity.CENTER_VERTICAL);
        bottom.setPadding(0, dp(10), 0, dp(4));

        input = new EditText(this);
        input.setSingleLine(false);
        input.setMaxLines(4);
        input.setTextSize(15);
        input.setTextColor(Color.WHITE);
        input.setHintTextColor(Color.GRAY);
        input.setHint("כתוב ל-GRAVIS...");
        input.setPadding(dp(15), dp(11), dp(15), dp(11));
        input.setBackground(shape(Color.rgb(19, 30, 49), 22));
        bottom.addView(input, new LinearLayout.LayoutParams(0, -2, 1));

        microphone = new Button(this);
        microphone.setText("🎙");
        microphone.setTextSize(17);
        microphone.setAllCaps(false);
        microphone.setTextColor(CYAN);
        microphone.setBackground(shape(Color.rgb(19, 30, 49), 22));
        LinearLayout.LayoutParams micParams = new LinearLayout.LayoutParams(dp(52), dp(49));
        micParams.setMargins(dp(7), 0, 0, 0);
        bottom.addView(microphone, micParams);
        microphone.setOnClickListener(v -> startVoiceInput());

        voiceToggle = new Button(this);
        updateVoiceToggle();
        voiceToggle.setAllCaps(false);
        voiceToggle.setTextSize(12);
        voiceToggle.setTextColor(CYAN);
        voiceToggle.setBackground(shape(Color.rgb(19, 30, 49), 22));
        LinearLayout.LayoutParams voiceParams = new LinearLayout.LayoutParams(dp(54), dp(49));
        voiceParams.setMargins(dp(6), 0, 0, 0);
        bottom.addView(voiceToggle, voiceParams);
        voiceToggle.setOnClickListener(v -> {
            voiceEnabled = !voiceEnabled;
            getSharedPreferences("gravis", MODE_PRIVATE).edit().putBoolean("voice_enabled", voiceEnabled).apply();
            updateVoiceToggle();
            Toast.makeText(this, voiceEnabled ? "הקראה קולית הופעלה" : "הקראה קולית הושתקה", Toast.LENGTH_SHORT).show();
        });

        send = new Button(this);
        send.setText("שלח");
        send.setTextColor(Color.BLACK);
        send.setTextSize(14);
        send.setAllCaps(false);
        send.setBackground(shape(CYAN, 22));
        LinearLayout.LayoutParams sendParams = new LinearLayout.LayoutParams(dp(76), dp(49));
        sendParams.setMargins(dp(8), 0, 0, 0);
        bottom.addView(send, sendParams);
        root.addView(bottom);

        setContentView(root);
        if (history.length() <= 1) {
            addMessage("שלום. אני GRAVIS. אפשר להתחיל בשיחה.", false);
        } else {
            for (int i = 1; i < history.length(); i++) {
                JSONObject item = history.optJSONObject(i);
                if (item != null) {
                    String role = item.optString("role", "");
                    String content = item.optString("content", "");
                    if (!content.isEmpty()) addMessage(content, "user".equals(role));
                }
            }
        }
        send.setOnClickListener(v -> sendMessage());
        input.setOnEditorActionListener((v, action, event) -> {
            sendMessage();
            return true;
        });
    }

    private void showSystem() {
        pageBase("מרכז מערכת • מצב יכולות");
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(0, dp(18), 0, 0);

        addStatusRow(content, "חיבור למנוע AI בענן", "בדיקת מפתח Groq וזמינות המודל בזמן אמת", Color.rgb(80, 220, 160));
        addStatusRow(content, "אישור מפורש חד-פעמי", "אימות ביומטרי חזק + אישור חד-פעמי בבדיקת מערכת בלבד • ללא ביצוע פעולות", Color.rgb(235, 190, 80));
        addStatusRow(content, "אימות ביומטרי", "מחובר לבדיקת אישור בלבד • זיהוי קולי אישי טרם מומש", Color.rgb(235, 190, 80));
        addStatusRow(content, "פעולות Android מוגבלות", "חייגן ופתיחת טיוטת SMS בלבד, לאחר אישור ביומטרי • אין חיוג או שליחה אוטומטיים", Color.rgb(235, 190, 80));
        addStatusRow(content, "מודיעין פיננסי ושבעת הסוכנים", "טרם מומשו", Color.LTGRAY);
        addStatusRow(content, "מחוות ידיים וחלונות", "טרם מומשו", Color.LTGRAY);

        Button approvalTest = navButton("בדיקת אימות ביומטרי (ללא פעולה)");
        approvalTest.setTextColor(Color.WHITE);
        approvalTest.setBackground(shape(Color.rgb(0, 115, 145), 16));
        LinearLayout.LayoutParams approvalParams = new LinearLayout.LayoutParams(-1, dp(50));
        approvalParams.setMargins(0, dp(8), 0, dp(8));
        content.addView(approvalTest, approvalParams);
        approvalTest.setOnClickListener(v -> showApprovalTest());

        Button actionTest = navButton("פעולה מאושרת: חייגן או טיוטת SMS");
        actionTest.setTextColor(Color.WHITE);
        actionTest.setBackground(shape(Color.rgb(0, 135, 155), 16));
        LinearLayout.LayoutParams actionParams = new LinearLayout.LayoutParams(-1, dp(50));
        actionParams.setMargins(0, 0, 0, dp(8));
        content.addView(actionTest, actionParams);
        actionTest.setOnClickListener(v -> showApprovedActionComposer());

        TextView note = text(
            "הערה: המסך הזה מציג מצב פיתוח אמיתי. אין עדיין רישום קול או אימות בעלים פעיל, ולא תתבצע פעולה בטלפון בלי הרשאה ואישור מפורש.",
            13, Color.rgb(170, 190, 205), false);
        note.setPadding(dp(14), dp(16), dp(14), dp(16));
        note.setBackground(shape(Color.rgb(19, 30, 49), 14));
        LinearLayout.LayoutParams noteParams = new LinearLayout.LayoutParams(-1, -2);
        noteParams.setMargins(0, dp(16), 0, 0);
        content.addView(note, noteParams);

        root.addView(content, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(root);
    }

    private void showApprovalTest() {
        requestBiometricApproval(null);
    }

    private void showApprovedActionComposer() {
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(18), dp(8), dp(18), 0);
        EditText phone = new EditText(this);
        phone.setSingleLine(true);
        phone.setInputType(android.text.InputType.TYPE_CLASS_PHONE);
        phone.setHint("מספר טלפון");
        phone.setTextColor(Color.WHITE);
        phone.setHintTextColor(Color.GRAY);
        panel.addView(phone);
        EditText message = new EditText(this);
        message.setMinLines(2);
        message.setMaxLines(5);
        message.setGravity(Gravity.TOP);
        message.setHint("תוכן הודעה (טיוטה בלבד)");
        message.setTextColor(Color.WHITE);
        message.setHintTextColor(Color.GRAY);
        panel.addView(message);

        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle("בחירת פעולה מוגבלת")
            .setMessage("אפשר לפתוח חייגן או להכין טיוטת SMS. GRAVIS לא יחייג ולא ישלח הודעה.")
            .setView(panel)
            .setNegativeButton("סגור", null)
            .setNeutralButton("פתיחת חייגן", null)
            .setPositiveButton("הכנת טיוטת SMS", null)
            .create();
        dialog.setOnShowListener(ignored -> {
            dialog.getButton(AlertDialog.BUTTON_NEUTRAL).setOnClickListener(v -> {
                try {
                    ApprovedAndroidAction action = ApprovedAndroidAction.openDialer(phone.getText().toString());
                    dialog.dismiss();
                    requestBiometricApproval(action);
                } catch (IllegalArgumentException error) {
                    phone.setError("הזן מספר טלפון תקין");
                }
            });
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
                try {
                    ApprovedAndroidAction action = ApprovedAndroidAction.composeSms(
                        phone.getText().toString(), message.getText().toString());
                    dialog.dismiss();
                    requestBiometricApproval(action);
                } catch (IllegalArgumentException error) {
                    if (phone.getText().toString().trim().length() < 3) {
                        phone.setError("הזן מספר טלפון תקין");
                    } else {
                        message.setError("הזן הודעה באורך 1–1000 תווים");
                    }
                }
            });
        });
        dialog.show();
    }

    private void requestBiometricApproval(ApprovedAndroidAction action) {
        final String actionId = action == null
            ? "approval-test:" + UUID.randomUUID().toString()
            : action.actionId;
        final String description = action == null
            ? "בדיקת מנגנון האישור בלבד. לא תתבצע פעולה בטלפון."
            : action.description;
        final ApprovalGate.PendingApproval request;
        try {
            request = approvalGate.request(actionId, description, android.os.SystemClock.elapsedRealtime());
        } catch (Exception error) {
            Toast.makeText(this, "לא ניתן ליצור בקשת אישור", Toast.LENGTH_SHORT).show();
            return;
        }

        BiometricManager biometricManager = BiometricManager.from(this);
        int availability = biometricManager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG);
        if (availability != BiometricManager.BIOMETRIC_SUCCESS) {
            approvalGate.cancel(request.requestId);
            String reason = availability == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED
                ? "לא הוגדרה במכשיר ביומטריה חזקה. יש להגדיר טביעת אצבע בהגדרות Android."
                : "אימות ביומטרי חזק אינו זמין כרגע במכשיר.";
            Toast.makeText(this, reason, Toast.LENGTH_LONG).show();
            return;
        }

        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle("אישור פעולה מאובטח")
            .setMessage(description + "\n\nתוקף הבקשה: 60 שניות. נדרש אימות ביומטרי חזק.")
            .setNegativeButton("ביטול", (d, which) -> approvalGate.cancel(request.requestId))
            .setPositiveButton("אימות ביומטרי", null)
            .create();

        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> {
            BiometricPrompt.AuthenticationCallback callback = new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    super.onAuthenticationSucceeded(result);
                    boolean accepted = approvalGate.consume(request.requestId, request.actionId,
                        true, android.os.SystemClock.elapsedRealtime());
                    runOnUiThread(() -> {
                        if (!accepted) {
                            Toast.makeText(MainActivity.this, "האישור נדחה או שפג תוקפו.", Toast.LENGTH_LONG).show();
                        } else if (action == null) {
                            Toast.makeText(MainActivity.this, "האימות אומת. לא בוצעה פעולה.", Toast.LENGTH_LONG).show();
                        } else {
                            executeApprovedAndroidAction(action);
                        }
                    });
                }

                @Override
                public void onAuthenticationError(int errorCode, CharSequence errString) {
                    super.onAuthenticationError(errorCode, errString);
                    approvalGate.cancel(request.requestId);
                    runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "האימות בוטל או נכשל: " + errString, Toast.LENGTH_LONG).show());
                }

                @Override
                public void onAuthenticationFailed() {
                    super.onAuthenticationFailed();
                }
            };
            BiometricPrompt prompt = new BiometricPrompt(
                MainActivity.this, ContextCompat.getMainExecutor(MainActivity.this), callback);
            BiometricPrompt.PromptInfo promptInfo = new BiometricPrompt.PromptInfo.Builder()
                .setTitle("אימות בעלים – GRAVIS")
                .setSubtitle("אשר רק את הפעולה המוצגת")
                .setDescription(description)
                .setNegativeButtonText("ביטול")
                .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                .build();
            prompt.authenticate(promptInfo);
            dialog.dismiss();
        }));
        dialog.show();
    }

    private void executeApprovedAndroidAction(ApprovedAndroidAction action) {
        if (isFinishing() || isDestroyed()) return;
        try {
            Intent intent;
            if (action.type == ApprovedAndroidAction.Type.OPEN_DIALER) {
                intent = new Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", action.destination, null));
            } else if (action.type == ApprovedAndroidAction.Type.COMPOSE_SMS) {
                intent = new Intent(Intent.ACTION_SENDTO, Uri.fromParts("smsto", action.destination, null));
                intent.putExtra("sms_body", action.message);
            } else {
                Toast.makeText(this, "סוג הפעולה אינו מורשה", Toast.LENGTH_LONG).show();
                return;
            }
            if (intent.resolveActivity(getPackageManager()) == null) {
                Toast.makeText(this, "לא נמצאה אפליקציה מתאימה לביצוע הפעולה", Toast.LENGTH_LONG).show();
                return;
            }
            startActivity(intent);
        } catch (Exception error) {
            Toast.makeText(this, "לא ניתן לפתוח את הפעולה המאושרת", Toast.LENGTH_LONG).show();
        }
    }

    private void addStatusRow(LinearLayout parent, String title, String detail, int color) {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.VERTICAL);
        row.setPadding(dp(14), dp(12), dp(14), dp(12));
        row.setBackground(shape(Color.rgb(19, 30, 49), 14));
        TextView heading = text(title, 15, Color.WHITE, true);
        TextView description = text(detail, 12, color, false);
        description.setPadding(0, dp(5), 0, 0);
        row.addView(heading);
        row.addView(description);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.setMargins(0, 0, 0, dp(9));
        parent.addView(row, params);
    }

    private void addMessage(String value, boolean fromUser) {
        if (messages == null) return;
        LinearLayout row = new LinearLayout(this);
        row.setGravity(fromUser ? Gravity.RIGHT : Gravity.LEFT);
        TextView bubble = text(value, 15, Color.WHITE, false);
        bubble.setPadding(dp(15), dp(11), dp(15), dp(11));
        bubble.setTextDirection(View.TEXT_DIRECTION_FIRST_STRONG);
        bubble.setBackground(shape(fromUser ? Color.rgb(12, 75, 100) : Color.rgb(24, 39, 60), 17));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
            Math.min(getResources().getDisplayMetrics().widthPixels - dp(68), dp(320)), -2);
        params.setMargins(0, dp(5), 0, dp(5));
        row.addView(bubble, params);
        messages.addView(row);
        scroll.post(() -> scroll.fullScroll(View.FOCUS_DOWN));
    }

    private void startVoiceInput() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQUEST_AUDIO_PERMISSION);
            return;
        }
        launchSpeechRecognizer();
    }

    private void launchSpeechRecognizer() {
        try {
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "he-IL");
            intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "דבר אל GRAVIS בעברית");
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            startActivityForResult(intent, REQUEST_SPEECH_INPUT);
        } catch (Exception error) {
            Toast.makeText(this, "שירות זיהוי הדיבור אינו זמין במכשיר כרגע", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQUEST_AUDIO_PERMISSION) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                launchSpeechRecognizer();
            } else {
                Toast.makeText(this, "נדרשת הרשאת מיקרופון כדי לדבר עם GRAVIS", Toast.LENGTH_LONG).show();
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_SPEECH_INPUT && resultCode == RESULT_OK && data != null) {
            ArrayList<String> results = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (results != null && !results.isEmpty() && input != null) {
                input.setText(results.get(0));
                input.setSelection(input.getText().length());
            }
        }
    }

    private void sendMessage() {
        if (requestInFlight || input == null) return;
        String question = input.getText().toString().trim();
        if (question.isEmpty()) return;
        if (question.length() > 12000) {
            Toast.makeText(this, "ההודעה ארוכה מדי (מקסימום 12,000 תווים)", Toast.LENGTH_LONG).show();
            return;
        }

        input.setText("");
        addMessage(question, true);
        status.setText("● GRAVIS מעבד...");
        status.setTextColor(CYAN);
        send.setEnabled(false);
        requestInFlight = true;

        executor.execute(() -> {
            HttpURLConnection connection = null;
            try {
                URL url = new URL(CHAT_URL);
                connection = (HttpURLConnection) url.openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(60000);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=UTF-8");

                // Keep the system prompt plus the most recent 38 messages.
                while (history.length() > 39) history.remove(1);
                JSONObject userMessage = new JSONObject();
                userMessage.put("role", "user");
                userMessage.put("content", question);
                history.put(userMessage);
                saveHistory();

                JSONObject body = new JSONObject();
                body.put("messages", history);
                try (OutputStream output = connection.getOutputStream()) {
                    output.write(body.toString().getBytes("UTF-8"));
                }

                int code = connection.getResponseCode();
                InputStream stream = (code >= 200 && code < 300)
                    ? connection.getInputStream() : connection.getErrorStream();
                StringBuilder responseText = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, "UTF-8"))) {
                    String line;
                    while ((line = reader.readLine()) != null) responseText.append(line);
                }
                if (code < 200 || code >= 300) {
                    if (code == 504) {
                        throw new Exception("שירות ה-AI לא השיב בזמן. אפשר לנסות שוב.");
                    }
                    if (code == 502) {
                        throw new Exception("ספק ה-AI החזיר שגיאה. בדוק את מצב השירות ונסה שוב.");
                    }
                    if (code == 413) {
                        throw new Exception("השיחה ארוכה מדי. התחל שיחה חדשה.");
                    }
                    throw new Exception("השרת דחה את הבקשה (קוד " + code + ").");
                }

                JSONObject response = new JSONObject(responseText.toString());
                String answer = response.getJSONArray("choices")
                    .getJSONObject(0).getJSONObject("message").getString("content");
                JSONObject assistant = new JSONObject();
                assistant.put("role", "assistant");
                assistant.put("content", answer);
                history.put(assistant);
                saveHistory();

                runOnUiThread(() -> {
                    addMessage(answer, false);
                    speakAnswer(answer);
                    status.setText("● תגובה התקבלה מהשרת");
                    status.setTextColor(Color.rgb(80, 220, 160));
                    send.setEnabled(true);
                    requestInFlight = false;
                });
            } catch (Exception error) {
                runOnUiThread(() -> {
                    addMessage("לא הצלחתי לקבל תשובה מ-GRAVIS. " + error.getMessage(), false);
                    status.setText("● שגיאת חיבור");
                    status.setTextColor(Color.RED);
                    send.setEnabled(true);
                    requestInFlight = false;
                    if (history.length() > 1) {
                        JSONObject last = history.optJSONObject(history.length() - 1);
                        if (last != null && "user".equals(last.optString("role"))) {
                            history.remove(history.length() - 1);
                            saveHistory();
                        }
                    }
                });
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        // Never let a pending approval survive the Activity lifecycle.
        approvalGate.clearAll();
        executor.shutdownNow();
        if (voicePlayer != null) {
            voicePlayer.release();
            voicePlayer = null;
        }
    }
}
