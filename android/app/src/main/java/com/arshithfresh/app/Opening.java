package com.arshithfresh.app;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.SharedPreferences;
import android.content.res.AssetFileDescriptor;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Rect;
import android.media.MediaCodecInfo;
import android.media.MediaCodecList;
import android.media.MediaPlayer;
import android.media.PlaybackParams;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import android.view.Gravity;
import android.view.PixelCopy;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.view.animation.DecelerateInterpolator;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.ProgressBar;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;

/**
 * The opening video. It lies over the page, which loads underneath at the same time, and fades away
 * when the video has ended and the page is ready. It is shown once for each cold start of the app.
 *
 * The video has its own layer on the screen (SurfaceView), so it keeps running smoothly while a slow phone
 * is busy loading the page. Phones that cannot play the full size video get a lighter copy of the same one.
 */
final class Opening implements SurfaceHolder.Callback {
    private static final int TEAL = Color.rgb(1, 50, 48);
    private static final int CREAM = Color.rgb(243, 235, 221);
    private static final int VIDEO_WIDTH = 1080, VIDEO_HEIGHT = 2340;
    /** The middle of the name and logo in the video, and the height that must always stay visible around it. */
    private static final float LOGO_MIDDLE = 1063, LOGO_HEIGHT = 1000;
    private static final int FADE = 200;
    private static final int PICTURE_TIME = 700;        // instead of the video, when it cannot or must not be played
    private static final int FIRST_FRAME_LIMIT = 1800;
    private static final int START_LIMIT = 3000;
    private static final int RETRY_DELAY = 4000;
    private static final int TARGET_MS = 3000;
    private static final int RENDER_ALLOWANCE = 500;
    private static final float MAX_SPEED = 2.2f;
    private static final int STALL_LIMIT = 2500;

    /** Stays set while the app's process lives, so coming back to the app never plays the video again. */
    private static boolean shown;
    private static Opening current;
    private static boolean pageReady;
    private static int pageGeneration;

    static boolean firstStart() { return !shown; }
    static boolean running() { return current != null; }
    static boolean pageIsReady() { return pageReady; }

    private final Activity activity;
    private final Runnable whenGone;
    private final Handler clock = new Handler(Looper.getMainLooper());
    private final List<PluginCall> waiting = new ArrayList<>();
    private MediaPlayer player;
    private FrameLayout cover, curtain;
    private SurfaceView video;
    private ImageView sides, picture;
    private Bitmap lastPicture;
    private Runnable reloadPage;
    private ProgressBar wait;
    private Button retry;
    private boolean light, prepared, surfaceReady, playing, ended, leaving, still;
    private long sidesAt, positionChangedAt;
    private int duration, lastPosition;

    /** Starts reading the video at once, before the page is set up. */
    Opening(Activity activity, Runnable whenGone) {
        this.activity = activity;
        this.whenGone = whenGone;
        shown = true;
        current = this;
        pageReady = false;
        // "Remove animations" in the phone's settings: only the last picture is shown. Battery saver also stops
        // the phone's own animations, but the customer did not ask for that, so the video still plays.
        if (Settings.Global.getFloat(activity.getContentResolver(), Settings.Global.ANIMATOR_DURATION_SCALE, 1) == 0) {
            still = true;
            return;
        }
        open(false);
        new Thread(() -> {
            Bitmap last = BitmapFactory.decodeResource(activity.getResources(), R.drawable.opening_last);
            clock.post(() -> lastPicture = last);
        }, "opening-picture").start();
    }

    private SharedPreferences notes() { return activity.getSharedPreferences("opening", Activity.MODE_PRIVATE); }

    /** The full size video needs a hardware decoder for its size and speed, and enough memory. */
    private boolean playsFullSize() {
        if (notes().getBoolean("light", false)) return false; // it did not keep up last time
        try {
            ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
            ActivityManager manager = activity.getSystemService(ActivityManager.class);
            manager.getMemoryInfo(memory);
            if (manager.isLowRamDevice() || memory.totalMem < 4_500_000_000L) return false;
            for (MediaCodecInfo codec : new MediaCodecList(MediaCodecList.REGULAR_CODECS).getCodecInfos()) {
                if (codec.isEncoder()) continue;
                String name = codec.getName().toLowerCase(java.util.Locale.ROOT);
                boolean hardware = android.os.Build.VERSION.SDK_INT >= 29 ? codec.isHardwareAccelerated()
                    : !name.startsWith("omx.google.") && !name.startsWith("c2.android.");
                if (!hardware || name.endsWith(".secure")) continue;
                for (String type : codec.getSupportedTypes())
                    if ("video/avc".equalsIgnoreCase(type) && codec.getCapabilitiesForType(type).getVideoCapabilities()
                        .areSizeAndRateSupported(VIDEO_WIDTH, VIDEO_HEIGHT, 60)) return true;
            }
        } catch (Exception e) { /* the lighter one is always safe */ }
        return false;
    }

    private void open(boolean useLight) {
        new Thread(() -> {
            boolean lighter = useLight || !playsFullSize();
            MediaPlayer media = new MediaPlayer();
            try (AssetFileDescriptor file = activity.getResources().openRawResourceFd(lighter ? R.raw.opening_light : R.raw.opening)) {
                media.setDataSource(file.getFileDescriptor(), file.getStartOffset(), file.getLength());
                sourceReady.post(() -> prepare(media, lighter));
            } catch (Exception e) {
                media.release();
                clock.post(() -> {
                    light = lighter;
                    failed();
                });
            }
        }, "opening-source").start();
    }

    private final Handler sourceReady = new Handler(Looper.getMainLooper());

    private void prepare(MediaPlayer media, boolean lighter) {
        if (ended || leaving) {
            media.release();
            return;
        }
        light = lighter;
        player = media;
        try {
            media.setVolume(0, 0);
            media.setLooping(false);
            media.setOnPreparedListener(m -> { if (m == player) { prepared = true; play(); } });
            media.setOnCompletionListener(m -> { if (m == player) finished(); });
            media.setOnErrorListener((m, what, extra) -> { if (m == player) failed(); return true; });
            media.setOnInfoListener((m, what, extra) -> {
                if (m != player) return false;
                if (what == MediaPlayer.MEDIA_INFO_VIDEO_RENDERING_START) firstFrame();
                if (what == MediaPlayer.MEDIA_INFO_VIDEO_TRACK_LAGGING && !light) notes().edit().putBoolean("light", true).apply();
                return false;
            });
            media.prepareAsync();
        } catch (IllegalStateException e) {
            failed();
        }
    }

    /** The full size video did not work on this phone: try the lighter one, now and from now on. */
    private void failed() {
        if (ended || leaving) return;
        if (light || firstFrameSeen) { showPicture(); return; }
        notes().edit().putBoolean("light", true).apply();
        release();
        light = true;
        prepared = playing = false;
        clock.removeCallbacks(firstFrameTimeout);
        clock.removeCallbacks(follow);
        open(true);
    }

    /** Puts the cover over the page. Until the video's first picture it looks exactly like Android's launch screen. */
    void attach(Runnable reloadPage) {
        this.reloadPage = reloadPage;
        cover = new FrameLayout(activity) {
            @Override protected void onLayout(boolean changed, int l, int t, int r, int b) {
                super.onLayout(changed, l, t, r, b);
                fit(r - l, b - t);
            }
        };
        cover.setBackgroundColor(TEAL);
        cover.setClickable(true); // touches must not reach the page underneath
        cover.setContentDescription("Arshith Fresh");
        cover.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);
        sides = new ImageView(activity);
        sides.setScaleType(ImageView.ScaleType.FIT_XY);
        cover.addView(sides, new FrameLayout.LayoutParams(-1, -1));
        if (!still) {
            video = new SurfaceView(activity);
            video.getHolder().addCallback(this);
            cover.addView(video, new FrameLayout.LayoutParams(-1, -1));
            // Hides the video's empty layer until its first picture is there.
            curtain = new FrameLayout(activity);
            curtain.setBackgroundColor(TEAL);
            ImageView mark = new ImageView(activity);
            mark.setImageResource(R.drawable.opening_mark);
            int size = Math.round(288 * activity.getResources().getDisplayMetrics().density);
            curtain.addView(mark, new FrameLayout.LayoutParams(size, size, Gravity.CENTER));
            cover.addView(curtain, new FrameLayout.LayoutParams(-1, -1));
        }
        // The page keeps clear of the clock and the buttons with a border around it. The cover goes over that border too.
        ViewGroup window = (ViewGroup) activity.getWindow().getDecorView();
        window.setClipToPadding(false);
        window.addView(cover, new FrameLayout.LayoutParams(-1, -1));
        window.getViewTreeObserver().addOnPreDrawListener(edges);
        edges.onPreDraw();
        if (still) showPicture();
        else {
            clock.postDelayed(() -> { if (!firstFrameSeen) showPicture(); }, START_LIMIT);
        }
    }

    private int bars; // 0: all teal, 1: cream behind the buttons, 2: cream behind the clock too

    private final ViewTreeObserver.OnPreDrawListener edges = new ViewTreeObserver.OnPreDrawListener() {
        @Override public boolean onPreDraw() {
            View window = activity.getWindow().getDecorView();
            FrameLayout.LayoutParams at = (FrameLayout.LayoutParams) cover.getLayoutParams();
            boolean moved = at.leftMargin != -window.getPaddingLeft() || at.topMargin != -window.getPaddingTop()
                || at.rightMargin != -window.getPaddingRight() || at.bottomMargin != -window.getPaddingBottom();
            if (moved) {
                at.setMargins(-window.getPaddingLeft(), -window.getPaddingTop(), -window.getPaddingRight(), -window.getPaddingBottom());
                cover.setLayoutParams(at);
            }
            // The page's own setup asks for dark clock icons; over the teal part they must be white.
            WindowInsetsControllerCompat icons = new WindowInsetsControllerCompat(activity.getWindow(), window);
            if (icons.isAppearanceLightStatusBars() != (bars == 2)) icons.setAppearanceLightStatusBars(bars == 2);
            if (icons.isAppearanceLightNavigationBars() != (bars > 0)) icons.setAppearanceLightNavigationBars(bars > 0);
            return !moved;
        }
    };

    /** Same shape as the video, filling the screen. Only on very wide screens is there room left beside it. */
    private Matrix place(int width, int height) {
        float scale = Math.max(width / (float) VIDEO_WIDTH, height / (float) VIDEO_HEIGHT);
        if (height / scale < LOGO_HEIGHT) scale = height / LOGO_HEIGHT;
        float left = (width - VIDEO_WIDTH * scale) / 2;
        float top = -(VIDEO_HEIGHT - height / scale) * (LOGO_MIDDLE / VIDEO_HEIGHT) * scale;
        Matrix matrix = new Matrix();
        matrix.setScale(scale, scale);
        matrix.postTranslate(left, top);
        return matrix;
    }

    private void fit(int width, int height) {
        if (width <= 0 || height <= 0) return;
        Matrix matrix = place(width, height);
        if (video != null) {
            android.graphics.RectF at = new android.graphics.RectF(0, 0, VIDEO_WIDTH, VIDEO_HEIGHT);
            matrix.mapRect(at);
            int w = Math.round(at.width()), h = Math.round(at.height()), left = Math.round(at.left), top = Math.round(at.top);
            video.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY));
            video.layout(left, top, left + w, top + h);
        }
        if (picture != null) picture.setImageMatrix(matrix);
    }

    private void play() {
        if (!prepared || !surfaceReady || playing || ended || leaving || player == null) return;
        try {
            player.setDisplay(video.getHolder());
            // Reserve time for cold startup and the fade. Bound the speed on slow launches
            // so the whole clip stays visible even when Android starts late.
            long elapsed = SystemClock.uptimeMillis() - android.os.Process.getStartUptimeMillis();
            long budget = Math.max(1, TARGET_MS - elapsed - FADE - RENDER_ALLOWANCE);
            duration = Math.max(1, player.getDuration());
            float speed = Math.max(1f, Math.min(MAX_SPEED, duration / (float) budget));
            try {
                player.setPlaybackParams(new PlaybackParams()
                    .setAudioFallbackMode(PlaybackParams.AUDIO_FALLBACK_MODE_MUTE)
                    .setSpeed(speed));
            } catch (IllegalArgumentException unsupportedSpeed) {
                speed = 1f;
            }
            player.start();
            Log.i("FreshOpening", "speed=" + speed + " light=" + light);
            playing = true;
            lastPosition = 0;
            positionChangedAt = SystemClock.uptimeMillis();
            clock.postDelayed(firstFrameTimeout, FIRST_FRAME_LIMIT);
            clock.post(follow);
        } catch (IllegalStateException | IllegalArgumentException e) {
            failed();
        }
    }

    /** The cream part of the video rises from the bottom: first behind the buttons, then behind the clock. */
    private final Runnable follow = new Runnable() {
        @Override public void run() {
            if (player == null || ended || leaving || !playing) return;
            int at = player.getCurrentPosition();
            long now = SystemClock.uptimeMillis();
            if (at != lastPosition) {
                lastPosition = at;
                positionChangedAt = now;
            } else if (firstFrameSeen && now - positionChangedAt >= STALL_LIMIT) {
                showPicture();
                return;
            }
            // Match the original timeline even when the lighter clip is encoded faster.
            float progress = at / (float) duration;
            bars = progress < 1500f / 3600 ? 0 : progress < 1900f / 3600 ? 1 : 2;
            edges.onPreDraw();
            if (firstFrameSeen) colourSides();
            clock.postDelayed(this, 50);
        }
    };

    private boolean firstFrameSeen;

    private void firstFrame() {
        if (firstFrameSeen || curtain == null || ended) return;
        firstFrameSeen = true;
        clock.removeCallbacks(firstFrameTimeout);
        Log.i("FreshOpening", "first frame");
        // The video draws the same letter itself, so the still one goes away softly while it begins.
        curtain.animate().alpha(0).setDuration(160).start();
    }

    private final Runnable firstFrameTimeout = this::showPictureIfNothingPlays;

    private void showPictureIfNothingPlays() {
        if (firstFrameSeen || ended || leaving) return;
        // Some phones do not report the first picture.
        if (player != null && player.isPlaying() && player.getCurrentPosition() > 100) firstFrame();
        else failed();
    }

    /** The last picture of the video, over the video itself. */
    private void coverWithPicture() {
        picture = new ImageView(activity);
        picture.setScaleType(ImageView.ScaleType.MATRIX);
        if (lastPicture != null) picture.setImageBitmap(lastPicture);
        else picture.setImageResource(R.drawable.opening_last);
        picture.setBackgroundColor(CREAM);
        cover.addView(picture, new FrameLayout.LayoutParams(-1, -1));
        fit(cover.getWidth(), cover.getHeight());
        bars = 2;
    }

    /** For when the video cannot be played or motion is switched off. */
    private void showPicture() {
        if (ended || leaving) return;
        still = true;
        ended = true;
        Log.i("FreshOpening", "using still frame");
        if (cover == null) return;
        coverWithPicture();
        if (video != null) video.setVisibility(View.INVISIBLE);
        release();
        clock.postDelayed(this::waitForPage, PICTURE_TIME);
    }

    private void finished() {
        if (ended || leaving) return;
        ended = true;
        // The video's own layer cannot fade away, so its last picture takes over and fades instead.
        coverWithPicture();
        if (video != null) video.setVisibility(View.INVISIBLE);
        release();
        Log.i("FreshOpening", "completed ready=" + pageReady);
        waitForPage();
    }

    private boolean pageWait;

    private void waitForPage() {
        pageWait = true;
        if (pageReady) { leave(); return; }
        cover.setContentDescription("Loading Arshith Fresh");
        wait = new ProgressBar(activity);
        wait.setIndeterminateTintList(ColorStateList.valueOf(Color.rgb(255, 106, 31)));
        cover.addView(wait, loadingPosition(32, 32, 0.3f));
        clock.postDelayed(this::offerRetry, RETRY_DELAY);
    }

    private FrameLayout.LayoutParams loadingPosition(int width, int height, float bottom) {
        float density = activity.getResources().getDisplayMetrics().density;
        FrameLayout.LayoutParams at = new FrameLayout.LayoutParams(width < 0 ? width : Math.round(width * density),
            Math.round(height * density),
            Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        at.bottomMargin = Math.round(cover.getHeight() * bottom);
        return at;
    }

    private void offerRetry() {
        if (leaving) return;
        if (retry == null) {
            retry = new Button(activity);
            retry.setText("Retry");
            retry.setOnClickListener(view -> {
                retry.setVisibility(View.GONE);
                reloadPage.run();
                clock.postDelayed(this::offerRetry, RETRY_DELAY);
            });
            cover.addView(retry, loadingPosition(-2, 48, 0.2f));
        } else {
            retry.setVisibility(View.VISIBLE);
        }
    }

    private void leave() {
        if (leaving) return;
        leaving = true;
        cover.animate().alpha(0).setDuration(FADE).setInterpolator(new DecelerateInterpolator())
            .withLayer().withEndAction(this::remove).start();
    }

    /** Also used when the customer leaves the app during the video: it does not start again on return. */
    void remove() {
        if (current != this) return;
        leaving = true;
        Log.i("FreshOpening", "removed ready=" + pageReady);
        current = null;
        clock.removeCallbacksAndMessages(null);
        if (cover != null) {
            cover.animate().cancel();
            ViewGroup window = (ViewGroup) activity.getWindow().getDecorView();
            window.getViewTreeObserver().removeOnPreDrawListener(edges);
            window.setClipToPadding(true);
            if (cover.getParent() != null) ((ViewGroup) cover.getParent()).removeView(cover);
        }
        release();
        WindowInsetsControllerCompat icons = new WindowInsetsControllerCompat(activity.getWindow(), activity.getWindow().getDecorView());
        icons.setAppearanceLightStatusBars(true);
        icons.setAppearanceLightNavigationBars(true);
        for (PluginCall call : waiting) call.resolve();
        waiting.clear();
        whenGone.run();
    }

    private void release() {
        if (player != null) {
            player.setOnCompletionListener(null);
            player.setOnErrorListener(null);
            player.setOnInfoListener(null);
            player.setOnPreparedListener(null);
            player.release();
            player = null;
        }
    }

    static void stopNow() {
        if (current != null) current.remove();
    }

    /** Another page began to load, for example the login page after an expired session. */
    static void pageStarted() {
        pageGeneration++;
        pageReady = false;
    }

    @Override public void surfaceCreated(SurfaceHolder holder) {
        surfaceReady = true;
        if (playing && player != null && !ended) {
            try { player.setDisplay(holder); }
            catch (IllegalStateException e) { showPicture(); }
            return;
        }
        play();
    }
    @Override public void surfaceChanged(SurfaceHolder holder, int format, int width, int height) {}
    @Override public void surfaceDestroyed(SurfaceHolder holder) {
        surfaceReady = false;
        if (player != null) try { player.setDisplay(null); } catch (IllegalStateException ignored) { /* already over */ }
    }

    /** On very wide screens the colours at the edge of the video continue to the edge of the screen. */
    private void colourSides() {
        int width = cover.getWidth(), height = cover.getHeight();
        if (height / Math.max(width / (float) VIDEO_WIDTH, height / (float) VIDEO_HEIGHT) >= LOGO_HEIGHT || SystemClock.uptimeMillis() - sidesAt < 60) return;
        sidesAt = SystemClock.uptimeMillis();
        float part = player.getVideoHeight() / (float) video.getHeight();
        int from = Math.max(0, Math.round(-video.getTop() * part)), to = Math.min(player.getVideoHeight(), from + Math.round(height * part));
        if (to - from < 8) return;
        Bitmap line = Bitmap.createBitmap(1, 128, Bitmap.Config.ARGB_8888);
        try {
            PixelCopy.request(video, new Rect(3, from, 5, to), line, result -> {
                if (result == PixelCopy.SUCCESS && !ended && !leaving) sides.setImageBitmap(line);
            }, clock);
        } catch (IllegalArgumentException ignored) { /* the layer is not there yet */ }
    }

    /** The page says when it is ready, and waits here until the opening is over before it shows an offer. */
    @CapacitorPlugin(name = "Opening")
    public static class Plugin extends com.getcapacitor.Plugin {
        @PluginMethod
        public void ready(PluginCall call) {
            getActivity().runOnUiThread(() -> {
                if (current == null) {
                    pageReady = true;
                    call.resolve();
                    return;
                }
                int generation = pageGeneration;
                getBridge().getWebView().postVisualStateCallback(generation, new WebView.VisualStateCallback() {
                    @Override public void onComplete(long requestId) {
                        if (requestId != pageGeneration) { call.resolve(); return; }
                        pageReady = true;
                        Opening opening = current;
                        if (opening == null) { call.resolve(); return; }
                        opening.waiting.add(call);
                        if (opening.pageWait) opening.leave();
                    }
                });
            });
        }
    }
}
