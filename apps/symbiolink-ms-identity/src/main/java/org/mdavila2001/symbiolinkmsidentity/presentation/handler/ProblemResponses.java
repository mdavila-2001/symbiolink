package org.mdavila2001.symbiolinkmsidentity.presentation.handler;

import java.net.URI;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.ProblemDetail;

/** Single place that builds every RFC 9457 body, shared by the advice and the security entry point. */
public final class ProblemResponses {

    private ProblemResponses() {
    }

    public static ProblemDetail problem(ProblemCode code, String detail, String instance, Clock clock) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(code.status(), detail);
        problem.setType(URI.create(code.typeUri()));
        problem.setTitle(code.title());
        problem.setInstance(URI.create(instance));
        problem.setProperty("code", code.code());
        problem.setProperty("timestamp", Instant.now(clock).toString());
        problem.setProperty("traceId", UUID.randomUUID().toString());
        return problem;
    }
}
