package org.mdavila2001.symbiolinkmspayment.domain.model;

public enum CardBrand {
    VISA,
    MASTERCARD,
    AMEX,
    DISCOVER,
    SIMULATED;

    private static final int MASTERCARD_LOW = 2221;
    private static final int MASTERCARD_HIGH = 2720;

    public static CardBrand detectFromDigits(String digits) {
        if (digits == null || digits.isEmpty()) {
            return SIMULATED;
        }
        if (digits.startsWith("4")) {
            return VISA;
        }
        if (isMastercard(digits)) {
            return MASTERCARD;
        }
        if (digits.startsWith("34") || digits.startsWith("37")) {
            return AMEX;
        }
        if (digits.startsWith("6011") || digits.startsWith("65")) {
            return DISCOVER;
        }
        return SIMULATED;
    }

    private static boolean isMastercard(String digits) {
        if (digits.length() >= 2) {
            int prefix2 = Integer.parseInt(digits.substring(0, 2));
            if (prefix2 >= 51 && prefix2 <= 55) {
                return true;
            }
        }
        if (digits.length() >= 4) {
            int prefix4 = Integer.parseInt(digits.substring(0, 4));
            return prefix4 >= MASTERCARD_LOW && prefix4 <= MASTERCARD_HIGH;
        }
        return false;
    }
}
