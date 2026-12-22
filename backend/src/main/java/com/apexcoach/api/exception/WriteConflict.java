package com.apexcoach.api.exception;

public final class WriteConflict extends RuntimeException {
    /** A missing base revision signals an older client that has no concurrency support. */
    public static void check(Long expected, long actual) {
        if (expected != null && expected != actual) throw new WriteConflict();
    }
}
