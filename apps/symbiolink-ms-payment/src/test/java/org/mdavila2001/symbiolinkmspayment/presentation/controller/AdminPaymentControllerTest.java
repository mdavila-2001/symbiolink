package org.mdavila2001.symbiolinkmspayment.presentation.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.usecase.ListBlockedCardsUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.ListPaymentErrorLogsUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.UnblockCardUseCase;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCard;
import org.mdavila2001.symbiolinkmspayment.domain.model.CardBrand;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentErrorLog;
import org.mdavila2001.symbiolinkmspayment.domain.model.SimulatedCardDescriptor;
import org.mdavila2001.symbiolinkmspayment.infrastructure.security.GatewayIdentityFilter;
import org.mdavila2001.symbiolinkmspayment.presentation.handler.GlobalExceptionHandler;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryBlockedCardRepository;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryPaymentErrorLogRepository;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class AdminPaymentControllerTest {

    private static final Instant FIXED_NOW = Instant.parse("2026-11-20T18:00:00Z");
    private static final String FINGERPRINT = "a".repeat(64);

    private InMemoryBlockedCardRepository blockedCardRepository;
    private InMemoryPaymentErrorLogRepository errorLogRepository;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        blockedCardRepository = new InMemoryBlockedCardRepository();
        errorLogRepository = new InMemoryPaymentErrorLogRepository();
        Clock clock = Clock.fixed(FIXED_NOW, ZoneOffset.UTC);
        AdminPaymentController controller = new AdminPaymentController(
                new ListBlockedCardsUseCase(blockedCardRepository),
                new ListPaymentErrorLogsUseCase(errorLogRepository),
                new UnblockCardUseCase(blockedCardRepository, clock));
        mvc = MockMvcBuilders.standaloneSetup(controller)
                .addFilters(new GatewayIdentityFilter())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Should reject non-admin callers with 403 ERR_FORBIDDEN_403")
    void shouldRejectNonAdmin() throws Exception {
        mvc.perform(get("/api/v1/admin/payments/blocked-cards")
                        .header(GatewayIdentityFilter.ACCOUNT_ID_HEADER, UUID.randomUUID().toString())
                        .header(GatewayIdentityFilter.USER_ROLE_HEADER, "ROLE_USER"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ERR_FORBIDDEN_403"));
    }

    @Test
    @DisplayName("Should list blocked cards, error logs and unblock a card with auditable reason")
    void shouldListAndUnblockCard() throws Exception {
        UUID adminId = UUID.randomUUID();
        SimulatedCardDescriptor descriptor = new SimulatedCardDescriptor(FINGERPRINT, "0002", CardBrand.VISA);
        BlockedCard blocked = blockedCardRepository.save(
                BlockedCard.createBlocked(descriptor, "TEST_CARD_DECLINED", "Rejected in test", FIXED_NOW));
        errorLogRepository.save(PaymentErrorLog.create(
                UUID.randomUUID(), UUID.randomUUID(), descriptor, "TEST_CARD_DECLINED", "Rejected in test", FIXED_NOW));

        mvc.perform(get("/api/v1/admin/payments/blocked-cards")
                        .param("status", "BLOCKED")
                        .param("last4", "0002")
                        .header(GatewayIdentityFilter.ACCOUNT_ID_HEADER, adminId.toString())
                        .header(GatewayIdentityFilter.USER_ROLE_HEADER, "ROLE_ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].cardLast4").value("0002"))
                .andExpect(jsonPath("$.items[0].status").value("BLOCKED"));

        mvc.perform(get("/api/v1/admin/payments/error-logs")
                        .header(GatewayIdentityFilter.ACCOUNT_ID_HEADER, adminId.toString())
                        .header(GatewayIdentityFilter.USER_ROLE_HEADER, "ROLE_ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].errorCode").value("TEST_CARD_DECLINED"));

        mvc.perform(post("/api/v1/admin/payments/blocked-cards/{id}/unblock", blocked.id())
                        .header(GatewayIdentityFilter.ACCOUNT_ID_HEADER, adminId.toString())
                        .header(GatewayIdentityFilter.USER_ROLE_HEADER, "ROLE_ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"User verified identity\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UNBLOCKED"))
                .andExpect(jsonPath("$.unblockReason").value("User verified identity"))
                .andExpect(jsonPath("$.unblockedByAdminId").value(adminId.toString()));

        mvc.perform(post("/api/v1/admin/payments/blocked-cards/{id}/unblock", blocked.id())
                        .header(GatewayIdentityFilter.ACCOUNT_ID_HEADER, adminId.toString())
                        .header(GatewayIdentityFilter.USER_ROLE_HEADER, "ROLE_ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Duplicate\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ERR_INVALID_CARD_STATE_409"));
    }
}
