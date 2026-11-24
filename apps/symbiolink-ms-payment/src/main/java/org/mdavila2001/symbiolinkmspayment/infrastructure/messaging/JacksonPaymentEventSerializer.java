package org.mdavila2001.symbiolinkmspayment.infrastructure.messaging;

import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentResultEventPayload;
import org.mdavila2001.symbiolinkmspayment.application.port.PaymentEventSerializer;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

@Component
public class JacksonPaymentEventSerializer implements PaymentEventSerializer {

    private final ObjectMapper objectMapper;

    public JacksonPaymentEventSerializer(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public String serialize(PaymentResultEventPayload payload) {
        return objectMapper.writeValueAsString(payload);
    }
}
