package org.mdavila2001.symbiolinkmspayment.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.usecase.HandleGatewayWebhookUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.SimulateMockOutcomeUseCase;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

/**
 * The simulated gateway confirms payments without charging anything, so its endpoints must exist only when
 * {@code payment.gateway.provider=mock} is set explicitly: a missing or different provider never enables them.
 */
class MockGatewayActivationTest {

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withBean(SimulateMockOutcomeUseCase.class, () -> mock(SimulateMockOutcomeUseCase.class))
            .withBean(HandleGatewayWebhookUseCase.class, () -> mock(HandleGatewayWebhookUseCase.class))
            .withUserConfiguration(MockPaymentOutcomeController.class, PaymentWebhookController.class);

    @Test
    void mockEndpointsAreAbsentWhenTheProviderIsNotConfigured() {
        runner.run(context -> {
            assertThat(context).doesNotHaveBean(MockPaymentOutcomeController.class);
            assertThat(context).doesNotHaveBean(PaymentWebhookController.class);
        });
    }

    @Test
    void mockEndpointsAreAbsentForAnyOtherProvider() {
        runner.withPropertyValues("payment.gateway.provider=stripe").run(context -> {
            assertThat(context).doesNotHaveBean(MockPaymentOutcomeController.class);
            assertThat(context).doesNotHaveBean(PaymentWebhookController.class);
        });
    }

    @Test
    void mockEndpointsExistOnlyWithTheExplicitMockProvider() {
        runner.withPropertyValues("payment.gateway.provider=mock").run(context -> {
            assertThat(context).hasSingleBean(MockPaymentOutcomeController.class);
            assertThat(context).hasSingleBean(PaymentWebhookController.class);
        });
    }
}
