package org.mdavila2001.symbiolinkmspayment.presentation.dto;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import java.util.Set;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;

class CreateCheckoutSessionRequestTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void openValidator() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void closeValidator() {
        factory.close();
    }

    @Test
    void monthlyCheckoutIsValid() {
        assertThat(validate(BillingPeriod.MONTHLY)).isEmpty();
    }

    @Test
    void annualCheckoutIsRejectedBecauseOnlyOneMonthIsGranted() {
        assertThat(validate(BillingPeriod.ANNUAL))
                .extracting(ConstraintViolation::getMessage)
                .containsExactly("only MONTHLY billing is offered");
    }

    @Test
    void missingPeriodReportsOnlyTheRequiredFieldError() {
        assertThat(validate(null))
                .extracting(ConstraintViolation::getMessage)
                .containsExactly("billingPeriod is required (MONTHLY)");
    }

    private Set<ConstraintViolation<CreateCheckoutSessionRequest>> validate(BillingPeriod period) {
        return validator.validate(new CreateCheckoutSessionRequest(PlanCode.PRO, period, "key-1"));
    }
}
