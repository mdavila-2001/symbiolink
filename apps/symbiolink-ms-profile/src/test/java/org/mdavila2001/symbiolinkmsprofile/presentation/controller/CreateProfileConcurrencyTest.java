package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

class CreateProfileConcurrencyTest extends IntegrationTestBase {

    private static final String PROFILES_PATH = "/api/v1/profiles";
    private static final String ACCOUNT_ID_HEADER = "X-Account-Id";

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private EntitlementsRepository entitlementsRepository;

    @Autowired
    private ProfileRepository profileRepository;

    private MockMvc mockMvc;

    @BeforeEach
    void setUpMockMvc() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @ParameterizedTest
    @ValueSource(ints = {2, 10})
    void allowsExactlyOne201AndRejectsRemainingWith403UnderConcurrentRequests(int concurrency)
            throws Exception {
        UUID rawAccountId = UUID.randomUUID();
        AccountId accountId = new AccountId(rawAccountId);
        entitlementsRepository.createIfAbsent(Entitlements.basicFor(accountId));

        List<Integer> statuses = executeConcurrentCreates(rawAccountId, concurrency);

        long createdCount = statuses.stream()
                .filter(code -> code == HttpStatus.CREATED.value())
                .count();
        long forbiddenCount = statuses.stream()
                .filter(code -> code == HttpStatus.FORBIDDEN.value())
                .count();

        assertThat(createdCount).isEqualTo(1L);
        assertThat(forbiddenCount).isEqualTo(concurrency - 1L);
        assertThat(profileRepository.countByAccountId(accountId)).isEqualTo(1L);
    }

    private List<Integer> executeConcurrentCreates(UUID accountId, int concurrency)
            throws Exception {
        CountDownLatch readyLatch = new CountDownLatch(concurrency);
        CountDownLatch startGate = new CountDownLatch(1);
        List<Future<Integer>> futures = new ArrayList<>(concurrency);
        try (ExecutorService executor = Executors.newFixedThreadPool(concurrency)) {
            for (int i = 0; i < concurrency; i++) {
                futures.add(executor.submit(createTask(accountId, readyLatch, startGate)));
            }
            readyLatch.await();
            startGate.countDown();
            return collectResults(futures);
        }
    }

    private Callable<Integer> createTask(
            UUID accountId,
            CountDownLatch readyLatch,
            CountDownLatch startGate) {
        return () -> {
            readyLatch.countDown();
            startGate.await();
            return mockMvc.perform(
                            post(PROFILES_PATH).header(ACCOUNT_ID_HEADER, accountId.toString()))
                    .andReturn()
                    .getResponse()
                    .getStatus();
        };
    }

    private List<Integer> collectResults(List<Future<Integer>> futures) throws Exception {
        List<Integer> statuses = new ArrayList<>(futures.size());
        for (Future<Integer> future : futures) {
            statuses.add(future.get());
        }
        return statuses;
    }
}
