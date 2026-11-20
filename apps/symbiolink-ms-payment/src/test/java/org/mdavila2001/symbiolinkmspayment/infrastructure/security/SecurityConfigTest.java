package org.mdavila2001.symbiolinkmspayment.infrastructure.security;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class SecurityConfigTest {

    @Test
    void serializesUnauthorizedProblemDetailsEscapingUriCharacters() {
        String rawUri = "/api/v1/payments/\"quoted\"\\path";

        String json = SecurityConfig.serializeUnauthorizedProblem(rawUri);
        JsonNode parsed = JsonMapper.builder().build().readTree(json);

        assertEquals(401, parsed.get("status").asInt());
        assertEquals("ERR_UNAUTHENTICATED_401", parsed.get("code").asString());
        assertEquals(rawUri, parsed.get("instance").asString());
    }
}
