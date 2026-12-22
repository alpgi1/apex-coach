package com.apexcoach.api;

import static org.junit.jupiter.api.Assertions.*;
import com.apexcoach.api.entity.SetMetric;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class SetMetricTest {
    private SetMetric cardio(String trace) {
        return new SetMetric("cardio","KG",null,3,null,null,null,null,null,trace);
    }
    @Test void manualDurationAndAlternatingMilliseconds() {
        assertTrue(cardio(null).matches(0,BigDecimal.ZERO));
        assertTrue(cardio("1650,-2200,1520").matches(0,BigDecimal.ZERO));
        assertTrue(cardio("3000,-40").matches(0,BigDecimal.ZERO));
    }
    @Test void malformedOrContradictoryTraceIsRejected() {
        for(String trace : new String[]{"","-3000","3000,","3000,-0","1000,2000","3000,-bad","2000","3000,-999999999999999999999","2".repeat(8200)}) {
            assertFalse(cardio(trace).matches(0,BigDecimal.ZERO));
        }
        assertFalse(cardio(null).matches(1,BigDecimal.ZERO));
        assertFalse(cardio(null).matches(0,BigDecimal.ONE));
    }
    @Test void incompatibleModesAndSidesAreRejected() {
        assertFalse(new SetMetric("strength","KG","assistance",null,null,null,null,null,null,null).matches(5,BigDecimal.TEN));
        assertFalse(new SetMetric("strength","KG","single",null,null,null,2,4,null,null).matches(5,BigDecimal.TEN));
        assertTrue(new SetMetric("strength","KG","single",null,null,null,2,4,null,null).matches(6,BigDecimal.TEN));
    }
}
