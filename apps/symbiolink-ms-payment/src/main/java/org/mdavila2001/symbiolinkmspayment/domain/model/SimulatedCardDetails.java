package org.mdavila2001.symbiolinkmspayment.domain.model;

import java.util.regex.Pattern;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidSimulatedCardException;

/**
 * Ephemeral simulated card value object validated in memory; PAN and CVV are never persisted or logged.
 */
public record SimulatedCardDetails(
        String holderName,
        String digits,
        String expiryMonth,
        String expiryYear,
        String cvv) {

    private static final Pattern CARD_NUMBER_PATTERN = Pattern.compile("^[0-9]{13,19}$");
    private static final Pattern MONTH_PATTERN = Pattern.compile("^(0[1-9]|1[0-2])$");
    private static final Pattern YEAR_PATTERN = Pattern.compile("^([0-9]{2}|20[0-9]{2})$");
    private static final Pattern CVV_PATTERN = Pattern.compile("^[0-9]{3,4}$");
    private static final int MAX_HOLDER_LENGTH = 120;
    private static final int MIN_EXPIRY_YEAR_2D = 25;
    private static final String DECLINED_VISA_TEST = "4000000000000002";
    private static final String DECLINED_MC_TEST = "5100000000000002";
    private static final String DECLINED_SUFFIX = "0002";

    public static SimulatedCardDetails parseAndValidate(
            String holderName,
            String rawCardNumber,
            String expiryMonth,
            String expiryYear,
            String cvv) {
        String normalizedHolder = requireHolder(holderName);
        String normalizedDigits = requireDigits(rawCardNumber);
        String normalizedMonth = requireMonth(expiryMonth);
        String normalizedYear = requireYear(expiryYear);
        String normalizedCvv = requireCvv(cvv);
        return new SimulatedCardDetails(normalizedHolder, normalizedDigits, normalizedMonth, normalizedYear, normalizedCvv);
    }

    public boolean isDeclinedTestCard() {
        return digits.equals(DECLINED_VISA_TEST)
                || digits.equals(DECLINED_MC_TEST)
                || digits.endsWith(DECLINED_SUFFIX);
    }

    public String last4() {
        return digits.substring(digits.length() - 4);
    }

    @Override
    public String toString() {
        return "SimulatedCardDetails[last4=" + last4() + "]";
    }

    private static String requireHolder(String holderName) {
        if (holderName == null || holderName.isBlank()) {
            throw new InvalidSimulatedCardException("Simulated card holder name is required");
        }
        String trimmed = holderName.trim();
        if (trimmed.length() > MAX_HOLDER_LENGTH) {
            throw new InvalidSimulatedCardException("Simulated card holder name exceeds max length");
        }
        return trimmed;
    }

    private static String requireDigits(String rawCardNumber) {
        if (rawCardNumber == null || rawCardNumber.isBlank()) {
            throw new InvalidSimulatedCardException("Simulated card number is required");
        }
        String stripped = rawCardNumber.replaceAll("[\\s-]+", "");
        if (!CARD_NUMBER_PATTERN.matcher(stripped).matches()) {
            throw new InvalidSimulatedCardException("Simulated card number must have between 13 and 19 digits");
        }
        return stripped;
    }

    private static String requireMonth(String expiryMonth) {
        String trimmed = expiryMonth == null ? "" : expiryMonth.trim();
        if (!MONTH_PATTERN.matcher(trimmed).matches()) {
            throw new InvalidSimulatedCardException("Simulated card expiry month must be 01-12");
        }
        return trimmed;
    }

    private static String requireYear(String expiryYear) {
        String trimmed = expiryYear == null ? "" : expiryYear.trim();
        if (!YEAR_PATTERN.matcher(trimmed).matches()) {
            throw new InvalidSimulatedCardException("Simulated card expiry year must be YY or YYYY");
        }
        int twoDigit = trimmed.length() == 4 ? Integer.parseInt(trimmed.substring(2)) : Integer.parseInt(trimmed);
        if (twoDigit < MIN_EXPIRY_YEAR_2D) {
            throw new InvalidSimulatedCardException("Simulated card expiry year is expired");
        }
        return trimmed;
    }

    private static String requireCvv(String cvv) {
        String trimmed = cvv == null ? "" : cvv.trim();
        if (!CVV_PATTERN.matcher(trimmed).matches()) {
            throw new InvalidSimulatedCardException("Simulated card CVV must be 3 or 4 digits");
        }
        return trimmed;
    }
}
