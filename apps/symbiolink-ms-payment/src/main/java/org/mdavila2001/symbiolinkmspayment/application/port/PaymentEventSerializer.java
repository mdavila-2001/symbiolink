package org.mdavila2001.symbiolinkmspayment.application.port;

import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentResultEventPayload;

public interface PaymentEventSerializer {

    String serialize(PaymentResultEventPayload payload);
}
