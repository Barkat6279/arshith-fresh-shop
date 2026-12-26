package com.arshithfresh.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.core.app.NotificationCompat;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Calendar;
import java.util.Locale;

/**
 * Reminders the phone makes by itself, without the server: an unfinished payment, and a customer who
 * has not opened the app for a week. The app cannot know here whether money arrived in the meantime,
 * so a tap opens the checkout page, which asks the store before anything can be paid again.
 */
public class Reminders extends JobService {
    static final String PAGE = "arshith.page";
    private static final String PAYMENTS = "payment-reminders", VISITS = "shopping-reminders";
    private static final int PAYMENT_JOB = 4102, VISIT_JOB = 4103;
    private static final long MINUTE = 60 * 1000L, DAY = 24 * 60 * MINUTE, AWAY = 7 * DAY;
    /** After this many weekly reminders without a visit the app stays quiet until it is opened again. */
    private static final int MOST_REMINDERS = 4;

    /** What the pages can ask for. */
    @CapacitorPlugin(name = "Reminders")
    public static class Plugin extends com.getcapacitor.Plugin {
        /** The payment window opened. If the app is closed before an answer, ask the customer to look at the order. */
        @PluginMethod
        public void paymentStarted(PluginCall call) {
            cancelPayment(getContext());
            saved(getContext()).edit().putString("amount", rupees(call)).apply();
            schedulePayment(getContext());
            call.resolve();
        }

        /** The customer closed the payment window, or the bank said no. */
        @PluginMethod
        public void paymentStopped(PluginCall call) {
            cancelPayment(getContext());
            if (Boolean.TRUE.equals(call.getBoolean("failed", false)))
                show(getContext(), PAYMENTS, "payment", "Payment not completed",
                    "Your payment of " + rupees(call) + " did not go through. Your items are still in the cart. Tap to try again.");
            else show(getContext(), PAYMENTS, "payment", "You stopped the payment",
                "Your order of " + rupees(call) + " is not placed yet. Your items are still in the cart. Tap to complete it.");
            call.resolve();
        }

        /** The order is placed, or the customer signed out. */
        @PluginMethod
        public void paymentDone(PluginCall call) {
            cancelPayment(getContext());
            call.resolve();
        }

        private static String rupees(PluginCall call) {
            double amount = call.getDouble("amount", 0.0);
            return "\u20B9" + String.format(Locale.ENGLISH, amount == Math.rint(amount) ? "%.0f" : "%.2f", amount);
        }
    }

    static void start(Context context) {
        NotificationChannel payments = new NotificationChannel(PAYMENTS, "Payment reminders", NotificationManager.IMPORTANCE_HIGH);
        payments.setDescription("When a payment was stopped and the order is not placed");
        NotificationChannel visits = new NotificationChannel(VISITS, "Shopping reminders", NotificationManager.IMPORTANCE_DEFAULT);
        visits.setDescription("When you have not shopped for a week");
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(payments);
        manager.createNotificationChannel(visits);
    }

    /** The app is open or was just left: the week starts again. */
    static void visited(Context context) {
        saved(context).edit().putLong("visit", System.currentTimeMillis()).putInt("sent", 0).apply();
        context.getSystemService(NotificationManager.class).cancel("visit", VISIT_JOB);
        scheduleVisit(context, System.currentTimeMillis() + AWAY);
    }

    private static SharedPreferences saved(Context context) {
        return context.getSharedPreferences("reminders", Context.MODE_PRIVATE);
    }

    private static void cancelPayment(Context context) {
        context.getSystemService(JobScheduler.class).cancel(PAYMENT_JOB);
        context.getSystemService(NotificationManager.class).cancel("payment", VISIT_JOB);
    }

    private static void schedulePayment(Context context) {
        schedule(context, PAYMENT_JOB, 10 * MINUTE, 20 * MINUTE);
    }

    /** At eleven in the morning, so nobody is woken up. */
    private static void scheduleVisit(Context context, long earliest) {
        Calendar time = Calendar.getInstance();
        time.setTimeInMillis(earliest);
        time.set(Calendar.HOUR_OF_DAY, 11);
        time.set(Calendar.MINUTE, 0);
        time.set(Calendar.SECOND, 0);
        if (time.getTimeInMillis() < earliest) time.add(Calendar.DAY_OF_MONTH, 1);
        long wait = Math.max(MINUTE, time.getTimeInMillis() - System.currentTimeMillis());
        schedule(context, VISIT_JOB, wait, wait + 4 * 60 * MINUTE);
    }

    private static void schedule(Context context, int job, long wait, long latest) {
        context.getSystemService(JobScheduler.class).schedule(
            new JobInfo.Builder(job, new ComponentName(context, Reminders.class))
                .setMinimumLatency(wait).setOverrideDeadline(latest).setPersisted(true).build());
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        if (params.getJobId() == PAYMENT_JOB) {
            // While the app is on the screen, the checkout page itself is following the payment.
            if (MainActivity.visible) schedulePayment(this);
            else show(this, PAYMENTS, "payment", "Check your order",
                "We could not confirm your payment of " + saved(this).getString("amount", "") + ". Tap to see whether your order is placed, or to complete it.");
        } else if (params.getJobId() == VISIT_JOB && !MainActivity.visible) {
            long now = System.currentTimeMillis(), visit = saved(this).getLong("visit", now);
            int sent = saved(this).getInt("sent", 0), hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
            if (now - visit < AWAY) scheduleVisit(this, visit + AWAY);
            else if (hour < 9 || hour >= 21) scheduleVisit(this, now); // Android was late: not at night.
            else if (sent < MOST_REMINDERS) {
                show(this, VISITS, "visit", "We miss you at Arshith Fresh",
                    "It has been a while. Fresh dry fruits, seeds, oils, ghee and honey are waiting for you. Tap to shop.");
                saved(this).edit().putInt("sent", sent + 1).apply();
                if (sent + 1 < MOST_REMINDERS) scheduleVisit(this, now + AWAY);
            }
        }
        return false;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }

    private static void show(Context context, String channel, String tag, String title, String text) {
        if (!NewProducts.allowed(context)) return;
        start(context);
        Intent open = new Intent(context, MainActivity.class)
            .setAction("arshith.open." + tag)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)
            .putExtra(PAGE, tag);
        context.getSystemService(NotificationManager.class).notify(tag, VISIT_JOB, new NotificationCompat.Builder(context, channel)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(0xFF013230)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(channel.equals(PAYMENTS) ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_DEFAULT)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setContentIntent(PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
            .setAutoCancel(true)
            .build());
    }
}
