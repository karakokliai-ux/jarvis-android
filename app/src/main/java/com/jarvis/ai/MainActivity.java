package com.jarvis.ai;

import android.app.Activity;
import android.app.AlertDialog;
import android.os.Bundle;
import android.os.SystemClock;
import android.os.Handler;
import android.os.Looper;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.*;
import android.media.MediaPlayer;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.RecognitionListener;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.Manifest;
import java.util.Locale;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Set;
import org.json.*;
import java.net.*;
import java.io.*;
import java.util.concurrent.*;
import java.util.UUID;

public class MainActivity extends Activity {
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
    private TextToSpeech localTts;
    private boolean localTtsReady = false;
    private boolean greetingPending = true;
    private static final int REQUEST_AUDIO_PERMISSION = 701;
    private static final int REQUEST_SPEECH_INPUT = 702;
    private static final int REQUEST_TTS_DATA_INSTALL = 703;
    private SpeechRecognizer speechRecognizer;
    private boolean speechListening = false;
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
        initializeLocalVoice();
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
                    label = "● מנוע GRAVIS מחובר";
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


    private void initializeLocalVoice() {
        localTts = new TextToSpeech(this, result -> {
            if (result == TextToSpeech.SUCCESS && localTts != null) {
                int languageResult = localTts.setLanguage(new Locale("he", "IL"));
                if (languageResult == TextToSpeech.LANG_MISSING_DATA ||
                    languageResult == TextToSpeech.LANG_NOT_SUPPORTED) {
                    languageResult = localTts.setLanguage(new Locale("he"));
                }
                localTtsReady = languageResult != TextToSpeech.LANG_MISSING_DATA &&
                    languageResult != TextToSpeech.LANG_NOT_SUPPORTED;
                if (localTtsReady) {
                    String savedVoiceName = getSharedPreferences("gravis", MODE_PRIVATE).getString("voice_name", "");
                    Set<Voice> installedVoices = localTts.getVoices();
                    ArrayList<Voice> offlineHebrewVoices = new ArrayList<>();
                    if (installedVoices != null) {
                        for (Voice installedVoice : installedVoices) {
                            if (installedVoice.getLocale() != null &&
                                "he".equalsIgnoreCase(installedVoice.getLocale().getLanguage()) &&
                                !installedVoice.isNetworkConnectionRequired()) {
                                offlineHebrewVoices.add(installedVoice);
                            }
                        }
                    }
                    if (offlineHebrewVoices.isEmpty()) {
                        localTtsReady = false;
                    } else {
                        Voice selectedVoice = offlineHebrewVoices.get(0);
                        for (Voice installedVoice : offlineHebrewVoices) {
                            if (savedVoiceName.equals(installedVoice.getName())) {
                                selectedVoice = installedVoice;
                                break;
                            }
                        }
                        localTts.setVoice(selectedVoice);
                    }
                    localTts.setSpeechRate(0.92f);
                    localTts.setPitch(0.88f);
                    if (greetingPending && voiceEnabled) {
                        greetingPending = false;
                        new Handler(Looper.getMainLooper()).postDelayed(() ->
                            speakAnswer("שלום. אני GRAVIS. מה שלומך היום? איך אוכל לעזור לך כרגע?"),
                            650
                        );
                    }
                }
            }
        });
    }

    private void showHebrewVoicePicker() {
        if (localTts == null) {
            Toast.makeText(this, "מנוע הדיבור העברי עדיין נטען", Toast.LENGTH_SHORT).show();
            return;
        }
        Set<Voice> installed = localTts.getVoices();
        ArrayList<Voice> hebrewVoices = new ArrayList<>();
        if (installed != null) {
            for (Voice voice : installed) {
                if (voice.getLocale() != null &&
                    "he".equalsIgnoreCase(voice.getLocale().getLanguage()) &&
                    !voice.isNetworkConnectionRequired()) {
                    hebrewVoices.add(voice);
                }
            }
        }
        if (hebrewVoices.isEmpty()) {
            new AlertDialog.Builder(this)
                .setTitle("אין קול עברי מקומי מותקן")
                .setMessage("יש להתקין קול עברי שאינו דורש רשת בהגדרות מנוע הטקסט-לדיבור של Android. GRAVIS משתמש בקול מקומי ואינו שולח את הטקסט לשירות בתשלום.")
                .setPositiveButton("פתח הגדרות קול", (dialog, which) -> {
                    try {
                        startActivityForResult(new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA), REQUEST_TTS_DATA_INSTALL);
                    } catch (Exception error) {
                        Toast.makeText(this, "לא ניתן לפתוח את הגדרות הדיבור במכשיר", Toast.LENGTH_SHORT).show();
                    }
                })
                .setNegativeButton("ביטול", null)
                .show();
            return;
        }
        Collections.sort(hebrewVoices, (left, right) ->
            left.getName().compareToIgnoreCase(right.getName()));
        String[] labels = new String[hebrewVoices.size()];
        for (int i = 0; i < hebrewVoices.size(); i++) {
            Voice voice = hebrewVoices.get(i);
            labels[i] = voice.getName() + " · איכות " + voice.getQuality();
        }
        new AlertDialog.Builder(this)
            .setTitle("בחר קול עברי ל-GRAVIS")
            .setItems(labels, (dialog, which) -> {
                Voice selected = hebrewVoices.get(which);
                int result = localTts.setVoice(selected);
                if (result == TextToSpeech.SUCCESS) {
                    getSharedPreferences("gravis", MODE_PRIVATE).edit()
                        .putString("voice_name", selected.getName()).apply();
                    speakAnswer("שלום. זה הקול שבחרת עבור GRAVIS. איך אוכל לעזור לך היום?");
                    Toast.makeText(this, "הקול נשמר במכשיר", Toast.LENGTH_SHORT).show();
                } else {
                    Toast.makeText(this, "לא ניתן להפעיל את הקול שנבחר", Toast.LENGTH_SHORT).show();
                }
            })
            .setNegativeButton("ביטול", null)
            .show();
    }

    // Prefer the configured cloud Hebrew voice; fall back to the device voice if unavailable.
    private void speakAnswer(String answer) {
        if (!voiceEnabled || answer == null || answer.trim().isEmpty()) return;
        String cleanText = answer
            .replaceAll("```[\\s\\S]*?```", " ")
            .replaceAll("(?m)^\\s{0,3}#{1,6}\\s*", "")
            .replaceAll("[*_~`]", "")
            .replaceAll("\\[(.*?)\\]\\((https?://[^)]+)\\)", "$1")
            .replaceAll("https?://\\S+", "")
            .replaceAll("[<>]", " ")
            .trim();
        if (cleanText.isEmpty()) return;
        final String speechText = cleanText.length() > 3000 ? cleanText.substring(0, 3000) : cleanText;
        executor.execute(() -> {
            HttpURLConnection connection = null;
            File audioFile = null;
            try {
                URL url = new URL(CHAT_URL.replace("/api/chat", "/api/tts"));
                connection = (HttpURLConnection) url.openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(50000);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                JSONObject payload = new JSONObject();
                payload.put("text", speechText);
                try (OutputStream output = connection.getOutputStream()) {
                    output.write(payload.toString().getBytes("UTF-8"));
                }
                int code = connection.getResponseCode();
                if (code == 200) {
                    audioFile = File.createTempFile("gravis-voice-", ".mp3", getCacheDir());
                    try (InputStream inputStream = connection.getInputStream();
                         FileOutputStream output = new FileOutputStream(audioFile)) {
                        byte[] buffer = new byte[8192];
                        int count;
                        while ((count = inputStream.read(buffer)) != -1) output.write(buffer, 0, count);
                    }
                    final String path = audioFile.getAbsolutePath();
                    runOnUiThread(() -> playCloudVoice(path));
                    return;
                }
            } catch (Exception ignored) {
                // Fall through to the local Hebrew engine.
            } finally {
                if (connection != null) connection.disconnect();
            }
            runOnUiThread(() -> speakLocally(speechText));
        });
    }

    private void playCloudVoice(String path) {
        try {
            if (voicePlayer != null) {
                voicePlayer.release();
                voicePlayer = null;
            }
            voicePlayer = new MediaPlayer();
            voicePlayer.setDataSource(path);
            voicePlayer.setOnCompletionListener(player -> {
                player.release();
                voicePlayer = null;
                new File(path).delete();
            });
            voicePlayer.setOnErrorListener((player, what, extra) -> {
                player.release();
                voicePlayer = null;
                new File(path).delete();
                return false;
            });
            voicePlayer.setOnPreparedListener(MediaPlayer::start);
            voicePlayer.prepareAsync();
        } catch (Exception error) {
            new File(path).delete();
            speakLocally("");
        }
    }

    private void speakLocally(String text) {
        if (!voiceEnabled || text == null || text.trim().isEmpty()) return;
        if (localTtsReady && localTts != null) {
            localTts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "gravis-answer");
        } else {
            Toast.makeText(this, "שירות הקול אינו זמין כרגע", Toast.LENGTH_SHORT).show();
        }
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
        addModuleCard(content, "02  •  שבעת הסוכנים", "שבעה תפקידי מומחה ומסכם מרכזי, מופעלים לפי דרישה דרך שרת GRAVIS", "זמין לפי דרישה", Color.rgb(80, 220, 160));
        addModuleCard(content, "03  •  מודיעין פיננסי", "שערי מטבע מבנק ישראל; חיפוש מניות, ציטוטים היסטוריים וחדשות ציבוריות ללא מפתח. פרופילים ומדדים מורחבים תלויים בזכאות ספק.", "פעיל חלקית • מקורות חינמיים", Color.rgb(235, 190, 80));
        addModuleCard(content, "04  •  אבטחה והרשאות", "ב-WebShell קיים אימות ביומטרי/נעילת מכשיר ויומן מוצפן; מחובר לפתיחת אפליקציות מורשות ולטיוטות בלבד", "אישור מערכת פעיל • פעולות מוגבלות", Color.rgb(80, 220, 160));
        addModuleCard(content, "05  •  קול ושליטה", "הקראת תשובות בעברית דרך מנוע הדיבור המקומי במכשיר, ללא שירות TTS בתשלום. פעולות Android עדיין מוגבלות ודורשות אישור.", "קול מקומי זמין • שליטה מוגבלת", Color.rgb(235, 190, 80));
        addModuleCard(content, "06  •  ממשק מחוות", "חלונות אינטראקטיביים ושליטה בתנועות ידיים", "בתכנון • טרם מומש", Color.LTGRAY);

        Button openChat = navButton("פתח שיחה עם GRAVIS");
        openChat.setTextSize(15);
        openChat.setBackground(shape(Color.rgb(0, 160, 195), 18));
        openChat.setTextColor(Color.WHITE);
        LinearLayout.LayoutParams actionParams = new LinearLayout.LayoutParams(-1, dp(52));
        actionParams.setMargins(0, dp(14), 0, dp(4));
        content.addView(openChat, actionParams);
        openChat.setOnClickListener(v -> showChat());

        Button voicePicker = navButton("בחר קול עברי והאזן לדוגמה");
        voicePicker.setTextSize(14);
        voicePicker.setTextColor(CYAN);
        voicePicker.setBackground(shape(Color.rgb(17, 40, 58), 18));
        LinearLayout.LayoutParams voicePickerParams = new LinearLayout.LayoutParams(-1, dp(48));
        voicePickerParams.setMargins(0, dp(8), 0, dp(4));
        content.addView(voicePicker, voicePickerParams);
        voicePicker.setOnClickListener(v -> showHebrewVoicePicker());

        Button agentsButton = navButton("הפעל את מועצת שבעת הסוכנים");
        agentsButton.setTextSize(14);
        agentsButton.setTextColor(Color.WHITE);
        agentsButton.setBackground(shape(Color.rgb(0, 115, 145), 18));
        LinearLayout.LayoutParams agentsParams = new LinearLayout.LayoutParams(-1, dp(50));
        agentsParams.setMargins(0, dp(8), 0, dp(4));
        content.addView(agentsButton, agentsParams);
        agentsButton.setOnClickListener(v -> showAgentCouncilDialog());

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

    private void showAgentCouncilDialog() {
        EditText taskInput = new EditText(this);
        taskInput.setTextColor(Color.WHITE);
        taskInput.setHintTextColor(Color.GRAY);
        taskInput.setHint("תאר את המשימה שתרצה ששבעת הסוכנים ינתחו...");
        taskInput.setMinLines(3);
        taskInput.setMaxLines(6);
        taskInput.setGravity(Gravity.TOP | Gravity.RIGHT);
        taskInput.setPadding(dp(14), dp(12), dp(14), dp(12));
        taskInput.setBackground(shape(Color.rgb(19, 30, 49), 14));

        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(18), dp(8), dp(18), 0);
        panel.addView(taskInput, new LinearLayout.LayoutParams(-1, dp(130)));

        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle("מועצת שבעת הסוכנים")
            .setMessage("המשימה תנותח בנפרד על ידי סוכני פיקוד, מחקר, פיננסים, אבטחה, Android, קול וחוויית משתמש, וזיכרון ובקרת איכות. לא תתבצע פעולה חיצונית.")
            .setView(panel)
            .setNegativeButton("ביטול", null)
            .setPositiveButton("הפעל ניתוח", null)
            .create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> {
            String task = taskInput.getText().toString().trim();
            if (task.isEmpty() || task.length() > 5000) {
                Toast.makeText(this, "יש להזין משימה באורך 1 עד 5,000 תווים", Toast.LENGTH_LONG).show();
                return;
            }
            dialog.dismiss();
            runAgentCouncil(task);
        }));
        dialog.show();
    }

    private void runAgentCouncil(String task) {
        Toast.makeText(this, "מועצת הסוכנים התחילה לעבוד...", Toast.LENGTH_SHORT).show();
        executor.execute(() -> {
            HttpURLConnection connection = null;
            String resultText = null;
            String errorText = null;
            try {
                URL url = new URL("https://jarvis-android-cyan.vercel.app/api/agents");
                connection = (HttpURLConnection) url.openConnection();
                connection.setRequestMethod("POST");
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(150000);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
                JSONObject payload = new JSONObject();
                payload.put("task", task);
                try (OutputStream output = connection.getOutputStream()) {
                    output.write(payload.toString().getBytes("UTF-8"));
                }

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
                if (code >= 200 && code < 300) {
                    resultText = response.optString("result", "");
                    int successful = response.optInt("successfulAgents", 0);
                    int total = response.optInt("totalAgents", 7);
                    resultText += "\n\nסוכנים שהשלימו: " + successful + " מתוך " + total;
                    if (response.optInt("incompleteAgents", 0) > 0) {
                        resultText += "\nחלק מהסוכנים לא השלימו את הניתוח.";
                    }
                } else {
                    errorText = response.optString("error", "שירות הסוכנים החזיר שגיאה") + " (HTTP " + code + ")";
                }
            } catch (Exception error) {
                errorText = "לא ניתן להשלים את ניתוח הסוכנים: " + error.getMessage();
            } finally {
                if (connection != null) connection.disconnect();
            }

            final String finalResult = resultText;
            final String finalError = errorText;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                if (finalResult != null && !finalResult.trim().isEmpty()) {
                    TextView output = text(finalResult, 14, Color.WHITE, false);
                    output.setTextIsSelectable(true);
                    output.setPadding(dp(16), dp(12), dp(16), dp(12));
                    ScrollView resultScroll = new ScrollView(this);
                    resultScroll.addView(output);
                    new AlertDialog.Builder(this)
                        .setTitle("תוצאות מועצת GRAVIS")
                        .setView(resultScroll)
                        .setPositiveButton("סגור", null)
                        .show();
                } else {
                    new AlertDialog.Builder(this)
                        .setTitle("מועצת הסוכנים")
                        .setMessage(finalError == null ? "לא התקבלה תוצאה." : finalError)
                        .setPositiveButton("סגור", null)
                        .show();
                }
            });
        });
    }

    private void showSystem() {
        pageBase("מרכז מערכת • מצב יכולות");
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(0, dp(18), 0, 0);

        addStatusRow(content, "חיבור למנוע AI בענן", "בדיקת מפתח Groq וזמינות המודל בזמן אמת", Color.rgb(80, 220, 160));
        addStatusRow(content, "אישור מפורש חד-פעמי", "ב-WebShell: BiometricPrompt + יומן אירועים מוצפן • פתיחת אפליקציות מורשות וטיוטות בלבד", Color.rgb(80, 220, 160));
        addStatusRow(content, "זיהוי קולי אישי ואימות ביומטרי", "טרם מומשו", Color.LTGRAY);
        addStatusRow(content, "שליטה בפעולות Android", "טרם מומשה", Color.LTGRAY);
        addStatusRow(content, "מודיעין פיננסי ושבעת הסוכנים", "מועצת סוכנים זמינה לפי דרישה; שערי מטבע מבנק ישראל זמינים. חדשות ומניות עדיין לא מחוברות", Color.rgb(235, 190, 80));
        addStatusRow(content, "מחוות ידיים וחלונות", "טרם מומשו", Color.LTGRAY);

        Button approvalTest = navButton("בדיקת אישור חד-פעמי (ללא פעולה)");
        approvalTest.setTextColor(Color.WHITE);
        approvalTest.setBackground(shape(Color.rgb(0, 115, 145), 16));
        LinearLayout.LayoutParams approvalParams = new LinearLayout.LayoutParams(-1, dp(50));
        approvalParams.setMargins(0, dp(8), 0, dp(8));
        content.addView(approvalTest, approvalParams);
        approvalTest.setOnClickListener(v -> showApprovalTest());

        TextView note = text(
            "הערה: WebShell כולל אימות מערכת Android ויומן מקומי מוצפן. האישור מחובר לפתיחת אפליקציות מורשות, חייגן וטיוטות SMS/יומן בלבד; שליחה ושמירה אוטומטית אינן מתבצעות.",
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
        final String action = "בדיקת מנגנון האישור בלבד. לא תישלח הודעה ולא תתבצע פעולה בטלפון.";
        final ApprovalGate.PendingApproval request;
        try {
            String actionId = "approval-test:" + UUID.randomUUID().toString();
            request = approvalGate.request(actionId, action, SystemClock.elapsedRealtime());
        } catch (Exception error) {
            Toast.makeText(this, "לא ניתן ליצור בקשת אישור", Toast.LENGTH_SHORT).show();
            return;
        }

        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding(dp(20), dp(8), dp(20), 0);
        TextView description = text(action + "\n\nתוקף הבקשה: 60 שניות. כדי לבדוק את מנגנון האישור, הקלד בדיוק: מאשר", 14, Color.WHITE, false);
        panel.addView(description);
        EditText confirmation = new EditText(this);
        confirmation.setSingleLine(true);
        confirmation.setHint("הקלד: מאשר");
        confirmation.setTextColor(Color.WHITE);
        confirmation.setHintTextColor(Color.GRAY);
        panel.addView(confirmation);

        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle("אישור פעולה")
            .setView(panel)
            .setNegativeButton("ביטול", (d, which) -> approvalGate.cancel(request.requestId))
            .setPositiveButton("אשר בדיקה", null)
            .create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(button -> {
            boolean accepted = approvalGate.consume(request.requestId, request.actionId,
                request.actionDescription, confirmation.getText().toString(), SystemClock.elapsedRealtime());
            if (accepted) {
                Toast.makeText(this, "האישור החד-פעמי אומת. לא בוצעה פעולה.", Toast.LENGTH_LONG).show();
                dialog.dismiss();
            } else {
                Toast.makeText(this, "האישור נדחה או שפג תוקפו.", Toast.LENGTH_SHORT).show();
                approvalGate.cancel(request.requestId);
                dialog.dismiss();
            }
        }));
        dialog.show();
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
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            Toast.makeText(this, "שירות זיהוי דיבור אינו זמין במכשיר", Toast.LENGTH_LONG).show();
            return;
        }
        try {
            if (speechRecognizer != null) {
                speechRecognizer.destroy();
                speechRecognizer = null;
            }
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle params) {
                    speechListening = true;
                    if (status != null) {
                        status.setText("● GRAVIS מאזין...");
                        status.setTextColor(CYAN);
                    }
                }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float rmsdB) { }
                @Override public void onBufferReceived(byte[] buffer) { }
                @Override public void onEndOfSpeech() {
                    speechListening = false;
                    if (status != null) status.setText("● מעבד את הדיבור...");
                }
                @Override public void onError(int error) {
                    speechListening = false;
                    String message;
                    switch (error) {
                        case SpeechRecognizer.ERROR_NO_MATCH:
                        case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                            message = "לא זיהיתי דיבור. אפשר לנסות שוב.";
                            break;
                        case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                            message = "אין הרשאת מיקרופון ל-GRAVIS.";
                            break;
                        case SpeechRecognizer.ERROR_NETWORK:
                        case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                            message = "שירות זיהוי הדיבור אינו זמין ברשת כרגע.";
                            break;
                        default:
                            message = "זיהוי הדיבור נכשל. נסה שוב.";
                            break;
                    }
                    Toast.makeText(MainActivity.this, message, Toast.LENGTH_LONG).show();
                    if (status != null) {
                        status.setText("● GRAVIS מוכן");
                        status.setTextColor(Color.rgb(150, 180, 195));
                    }
                }
                @Override public void onResults(Bundle results) {
                    speechListening = false;
                    ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (matches != null && !matches.isEmpty() && input != null) {
                        input.setText(matches.get(0));
                        input.setSelection(input.getText().length());
                        input.requestFocus();
                        if (status != null) {
                            status.setText("● הטקסט זוהה — בדוק ושלח");
                            status.setTextColor(Color.rgb(80, 220, 160));
                        }
                    }
                }
                @Override public void onPartialResults(Bundle partialResults) { }
                @Override public void onEvent(int eventType, Bundle params) { }
            });

            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "he-IL");
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "he-IL");
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
            speechRecognizer.startListening(intent);
        } catch (Exception error) {
            speechListening = false;
            if (speechRecognizer != null) {
                speechRecognizer.destroy();
                speechRecognizer = null;
            }
            Toast.makeText(this, "לא ניתן להפעיל את המיקרופון כרגע", Toast.LENGTH_LONG).show();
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
        if (requestCode == REQUEST_TTS_DATA_INSTALL) {
            if (localTts != null) {
                localTts.stop();
                localTts.shutdown();
                localTts = null;
            }
            localTtsReady = false;
            initializeLocalVoice();
            return;
        }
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
        executor.shutdownNow();
        if (speechRecognizer != null) {
            try {
                if (speechListening) speechRecognizer.cancel();
                speechRecognizer.destroy();
            } catch (Exception ignored) { }
            speechRecognizer = null;
            speechListening = false;
        }
        if (voicePlayer != null) {
            voicePlayer.release();
            voicePlayer = null;
        }
        if (localTts != null) {
            localTts.stop();
            localTts.shutdown();
            localTts = null;
            localTtsReady = false;
        }
    }
}
