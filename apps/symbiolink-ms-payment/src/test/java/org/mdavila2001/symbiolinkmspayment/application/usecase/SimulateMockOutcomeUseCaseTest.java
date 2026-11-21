package org.mdavila2001.symbiolinkmspayment.application.usecase;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.dto.MockOutcomeType;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentStatusResult;
import org.mdavila2001.symbiolinkmspayment.application.dto.SimulateMockOutcomeCommand;
import org.mdavila2001.symbiolinkmspayment.domain.exception.CardBlockedException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidPaymentStateException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidSimulatedCardException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.PaymentNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCardStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmspayment.infrastructure.adapter.HmacCardFingerprintHasher;
import org.mdavila2001.symbiolinkmspayment.infrastructure.messaging.JacksonPaymentEventSerializer;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryBlockedCardRepository;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryPaymentErrorLogRepository;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryPaymentRepository;
import org.mdavila2001.symbiolinkmspayment.support.PaymentFixtures;
import tools.jackson.databind.json.JsonMapper;

class SimulateMockOutcomeUseCaseTest {

    private InMemoryPaymentRepository paymentRepository;
    private RecordingOutboxRepository outboxRepository;
    private InMemoryBlockedCardRepository blockedCardRepository;
    private InMemoryPaymentErrorLogRepository errorLogRepository;
    private Clock clock;
    private SimulateMockOutcomeUseCase useCase;

    @BeforeEach
    void setUp() {
        paymentRepository = new InMemoryPaymentRepository();
        outboxRepository = new RecordingOutboxRepository();
        blockedCardRepository = new InMemoryBlockedCardRepository();
        errorLogRepository = new InMemoryPaymentErrorLogRepository();
        clock = Clock.fixed(Instant.parse("2026-11-20T18:00:00Z"), ZoneOffset.UTC);
        JacksonPaymentEventSerializer serializer =
                new JacksonPaymentEventSerializer(JsonMapper.builder().build());
        PaymentOutcomeRecorder recorder = new PaymentOutcomeRecorder(outboxRepository, serializer, clock);
        useCase = new SimulateMockOutcomeUseCase(
                paymentRepository,
                recorder,
                blockedCardRepository,
                errorLogRepository,
                new HmacCardFingerprintHasher("unit-test-card-secret-32-chars!!"),
                clock);
    }

    @Test
    @DisplayName("Should mark payment SUCCEEDED and queue serialized payment.succeeded event")
    void shouldMarkSucceededAndQueueOutboxEvent() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.pending(accountId, "mock-ok-1"));

        PaymentStatusResult result = useCase.execute(
                new SimulateMockOutcomeCommand(payment.id(), accountId, MockOutcomeType.SUCCEEDED, null));

        assertEquals(PaymentStatus.SUCCEEDED, result.status());
        assertNotNull(result.paidAt());
        assertEquals(1, outboxRepository.saved.size());
        OutboxMessage event = outboxRepository.saved.getFirst();
        assertEquals("payment.succeeded", event.eventType());
        assertTrue(event.payload().contains("\"paymentId\":\"" + payment.id() + "\""));
        assertTrue(event.payload().contains("\"occurredAt\":\""));
    }

    @Test
    @DisplayName("Should mark payment FAILED and queue payment.failed event")
    void shouldMarkFailedAndQueueOutboxEvent() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.pending(accountId, "mock-fail-1"));

        PaymentStatusResult result = useCase.execute(
                new SimulateMockOutcomeCommand(payment.id(), accountId, MockOutcomeType.FAILED, "INSUFFICIENT_FUNDS"));

        assertEquals(PaymentStatus.FAILED, result.status());
        assertEquals(1, outboxRepository.saved.size());
        assertEquals("payment.failed", outboxRepository.saved.getFirst().eventType());
    }

    @Test
    @DisplayName("Should mark payment CANCELED without emitting plan event")
    void shouldMarkCanceledWithoutOutboxEvent() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.pending(accountId, "mock-cancel-1"));

        PaymentStatusResult result = useCase.execute(
                new SimulateMockOutcomeCommand(payment.id(), accountId, MockOutcomeType.CANCELED, null));

        assertEquals(PaymentStatus.CANCELED, result.status());
        assertTrue(outboxRepository.saved.isEmpty());
    }

    @Test
    @DisplayName("Should enforce anti-IDOR by rejecting another account with PaymentNotFoundException")
    void shouldRejectOtherAccountPayment() {
        UUID ownerId = UUID.randomUUID();
        UUID strangerId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.pending(ownerId, "mock-idor-1"));

        SimulateMockOutcomeCommand command =
                new SimulateMockOutcomeCommand(payment.id(), strangerId, MockOutcomeType.SUCCEEDED, null);

        assertThrows(PaymentNotFoundException.class, () -> useCase.execute(command));
    }

    @Test
    @DisplayName("Repeating SUCCEEDED on a paid payment emits no second payment.succeeded")
    void repeatedSuccessEmitsTheEventOnlyOnce() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.pending(accountId, "mock-twice-ok"));
        SimulateMockOutcomeCommand succeed =
                new SimulateMockOutcomeCommand(payment.id(), accountId, MockOutcomeType.SUCCEEDED, null);

        useCase.execute(succeed);
        PaymentStatusResult second = useCase.execute(succeed);

        assertEquals(PaymentStatus.SUCCEEDED, second.status());
        assertEquals(1, outboxRepository.saved.size());
    }

    @Test
    @DisplayName("Repeating FAILED on a failed payment emits no second payment.failed")
    void repeatedFailureEmitsTheEventOnlyOnce() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.pending(accountId, "mock-twice-fail"));
        SimulateMockOutcomeCommand fail =
                new SimulateMockOutcomeCommand(payment.id(), accountId, MockOutcomeType.FAILED, "DECLINED");

        useCase.execute(fail);
        useCase.execute(fail);

        assertEquals(1, outboxRepository.saved.size());
    }

    @Test
    @DisplayName("Should reject repeated transition on already settled payment")
    void shouldRejectRepeatedTransition() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.pending(accountId, "mock-repeat-1"));
        useCase.execute(new SimulateMockOutcomeCommand(payment.id(), accountId, MockOutcomeType.SUCCEEDED, null));

        SimulateMockOutcomeCommand second =
                new SimulateMockOutcomeCommand(payment.id(), accountId, MockOutcomeType.FAILED, "LATE");

        assertThrows(InvalidPaymentStateException.class, () -> useCase.execute(second));
    }

    @Test
    @DisplayName("Should block failed card globally across different accounts and unlock via admin")
    void shouldBlockFailedCardAcrossAccountsAndAllowAfterAdminUnblock() {
        UUID accountA = UUID.randomUUID();
        UUID accountB = UUID.randomUUID();
        UUID adminId = UUID.randomUUID();
        Payment paymentA = paymentRepository.save(PaymentFixtures.pending(accountA, "block-a"));
        Payment paymentB = paymentRepository.save(PaymentFixtures.pending(accountB, "block-b"));

        PaymentStatusResult failedA = useCase.execute(new SimulateMockOutcomeCommand(
                paymentA.id(), accountA, MockOutcomeType.SUCCEEDED, null,
                "Ada Lovelace", "4000 0000 0000 0002", "12", "28", "123"));

        assertEquals(PaymentStatus.FAILED, failedA.status());
        assertEquals(1, blockedCardRepository.all().size());
        assertEquals(BlockedCardStatus.BLOCKED, blockedCardRepository.all().getFirst().status());
        assertEquals("0002", blockedCardRepository.all().getFirst().cardLast4());
        assertEquals(1, errorLogRepository.all().size());

        CardBlockedException blockedEx = assertThrows(CardBlockedException.class, () -> useCase.execute(
                new SimulateMockOutcomeCommand(
                        paymentB.id(), accountB, MockOutcomeType.SUCCEEDED, null,
                        "Grace Hopper", "4000000000000002", "12", "28", "999")));
        assertEquals("0002", blockedEx.cardLast4());
        assertEquals(PaymentStatus.PENDING, paymentRepository.findById(paymentB.id()).orElseThrow().status());
        assertEquals(2, blockedCardRepository.all().getFirst().failedAttempts());
        assertEquals(2, errorLogRepository.all().size());

        UnblockCardUseCase unblockUseCase = new UnblockCardUseCase(blockedCardRepository, clock);
        unblockUseCase.execute(blockedCardRepository.all().getFirst().id(), adminId, "Verified by support");
        assertEquals(BlockedCardStatus.UNBLOCKED, blockedCardRepository.all().getFirst().status());

        PaymentStatusResult retryOk = useCase.execute(new SimulateMockOutcomeCommand(
                paymentB.id(), accountB, MockOutcomeType.SUCCEEDED, null,
                "Grace Hopper", "4242 4242 4242 4242", "12", "28", "999"));
        assertEquals(PaymentStatus.SUCCEEDED, retryOk.status());
    }

    @Test
    @DisplayName("A user-picked FAILED with an ordinary card fails the payment but blocks no card")
    void failedOutcomeWithOrdinaryCardDoesNotBlockIt() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.pending(accountId, "fail-ordinary"));

        PaymentStatusResult result = useCase.execute(new SimulateMockOutcomeCommand(
                payment.id(), accountId, MockOutcomeType.FAILED, "USER_CHOSE_FAILURE",
                "Ada Lovelace", "4242 4242 4242 4242", "12", "28", "123"));

        assertEquals(PaymentStatus.FAILED, result.status());
        assertTrue(blockedCardRepository.all().isEmpty());
        assertTrue(errorLogRepository.all().isEmpty());
    }

    @Test
    @DisplayName("Repeating a call on an already failed payment blocks no further cards and logs nothing new")
    void repeatedCallsOnAFailedPaymentCannotBlockMoreCards() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.pending(accountId, "fail-repeat"));
        useCase.execute(new SimulateMockOutcomeCommand(
                payment.id(), accountId, MockOutcomeType.FAILED, null,
                "Ada Lovelace", "4000 0000 0000 0002", "12", "28", "123"));

        useCase.execute(new SimulateMockOutcomeCommand(
                payment.id(), accountId, MockOutcomeType.FAILED, null,
                "Ada Lovelace", "5100 0000 0000 0002", "12", "28", "123"));

        assertEquals(1, blockedCardRepository.all().size());
        assertEquals(1, errorLogRepository.all().size());
    }

    @Test
    @DisplayName("Should reject malformed simulated card payload")
    void shouldRejectInvalidCardPayload() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.pending(accountId, "bad-card"));
        SimulateMockOutcomeCommand command = new SimulateMockOutcomeCommand(
                payment.id(), accountId, MockOutcomeType.SUCCEEDED, null,
                "Ada", "1234", "13", "28", "12");

        assertThrows(InvalidSimulatedCardException.class, () -> useCase.execute(command));
    }

    private static final class RecordingOutboxRepository implements OutboxRepository {
        private final List<OutboxMessage> saved = new ArrayList<>();

        @Override
        public void save(OutboxMessage message) {
            saved.add(message);
        }

        @Override
        public List<OutboxMessage> lockPendingBatch(int limit) {
            return List.of();
        }

        @Override
        public void markPublished(UUID id, Instant publishedAt) {
            // unused in unit test
        }

        @Override
        public void recordFailedAttempt(UUID id) {
            // unused in unit test
        }
    }
}
