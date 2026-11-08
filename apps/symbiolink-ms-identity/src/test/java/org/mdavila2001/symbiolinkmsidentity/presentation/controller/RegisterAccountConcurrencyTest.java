package org.mdavila2001.symbiolinkmsidentity.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Without a row lock on a not-yet-existing row, only the unique constraint can arbitrate the race. */
class RegisterAccountConcurrencyTest extends IntegrationTestBase {

    private static final String BODY = "{\"email\":\"race@symbiolink.io\",\"password\":\"s3cret-pass\"}";

    @Autowired
    private JdbcClient jdbc;

    private int register() throws Exception {
        return mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andReturn().getResponse().getStatus();
    }

    private List<Integer> raceWith(int threads) throws Exception {
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch go = new CountDownLatch(1);
        try (ExecutorService pool = Executors.newFixedThreadPool(threads)) {
            List<Future<Integer>> results = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                Callable<Integer> attempt = () -> {
                    ready.countDown();
                    go.await();
                    return register();
                };
                results.add(pool.submit(attempt));
            }
            ready.await();
            go.countDown();
            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> result : results) {
                statuses.add(result.get());
            }
            return statuses;
        }
    }

    @ParameterizedTest
    @ValueSource(ints = {2, 6})
    void exactlyOneSimultaneousRegistrationWinsAndTheRestAreConflicts(int threads) throws Exception {
        List<Integer> statuses = raceWith(threads);

        assertThat(statuses.stream().filter(s -> s == 201).count()).isEqualTo(1);
        assertThat(statuses.stream().filter(s -> s == 409).count()).isEqualTo(threads - 1L);
        assertThat(jdbc.sql("SELECT count(*) FROM identity_core.accounts").query(Integer.class).single()).isEqualTo(1);
        assertThat(jdbc.sql("SELECT count(*) FROM identity_infra.outbox_messages").query(Integer.class).single())
                .isEqualTo(1);
    }

    @Test
    void aSequentialRetryAfterTheRaceIsStillAConflict() throws Exception {
        raceWith(2);

        assertThat(register()).isEqualTo(409);
    }
}
