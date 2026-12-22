package com.apexcoach.api.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

/** Older sets have a null metric. Never multiply their stored load on read. */
@Embeddable
public record SetMetric(
        @NotNull @Pattern(regexp="strength|body|assisted|timed|carry|cardio") String kind,
        @Pattern(regexp="KG|LBS") String unit,
        @Pattern(regexp="total|perHand|single|alternating|added|assistance") String loadMode,
        @Min(1) @Max(604800) Integer durationSec,
        @Positive @Digits(integer=9,fraction=3) @Column(name="distance_m",precision=12,scale=3) BigDecimal distanceM,
        @Positive @DecimalMax("500") @Digits(integer=3,fraction=5) @Column(precision=10,scale=5) BigDecimal assistanceKg,
        @Min(0) @Max(100) Integer leftReps,
        @Min(0) @Max(100) Integer rightReps,
        @Min(1) @Max(999) Integer rounds,
        @Size(max=8192) @Column(name="interval_timeline",columnDefinition="text") String intervalTimeline
) {
    // Active duration is rounded down only once, after summing all positive intervals.
    private boolean validIntervals() {
        if (intervalTimeline == null) return true;
        if (durationSec == null || intervalTimeline.length() > 8192) return false;
        long activeMs = 0;
        long pausedMs = 0;
        boolean active = true;
        for (String value : intervalTimeline.split(",", -1)) {
            if (!value.matches("-?[1-9][0-9]{0,8}")) return false;
            int ms = Integer.parseInt(value);
            if ((ms > 0) != active) return false;
            if (active) activeMs += ms;
            else pausedMs -= ms;
            active = !active;
        }
        return activeMs <= 604800000L && pausedMs <= 604800000L && activeMs / 1000 == durationSec;
    }

    public boolean matches(int reps, BigDecimal kg) {
        if (kind == null || kg == null || !validIntervals()) return false;
        if ((leftReps != null || rightReps != null) &&
            (!"strength".equals(kind) && !"body".equals(kind) || leftReps == null || rightReps == null || leftReps + rightReps != reps)) return false;
        if (assistanceKg != null && !"assisted".equals(kind)) return false;
        if (distanceM != null && !"carry".equals(kind) && !"cardio".equals(kind)) return false;
        if ((durationSec != null || rounds != null) && !"timed".equals(kind) && !"cardio".equals(kind)) return false;
        if (reps > 100 && leftReps == null) return false;
        return switch (kind) {
            case "timed", "cardio" -> durationSec != null && reps == 0 && kg.signum() == 0 && loadMode == null;
            case "carry" -> distanceM != null && reps == 0 && kg.signum() > 0 && validExternalLoad();
            case "assisted" -> reps > 0 && assistanceKg != null && kg.signum() == 0 &&
                    (loadMode == null || "assistance".equals(loadMode));
            case "body" -> reps > 0 && (loadMode == null || "added".equals(loadMode));
            case "strength" -> reps > 0 && kg.signum() > 0 && validExternalLoad();
            default -> false;
        };
    }

    private boolean validExternalLoad() {
        return !"assistance".equals(loadMode) && !"added".equals(loadMode);
    }
}
