package org.mdavila2001.symbiolinkmspayment.domain.port;

import java.util.Optional;
import org.mdavila2001.symbiolinkmspayment.domain.model.PagedResult;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentErrorLog;

public interface PaymentErrorLogRepository {

    PaymentErrorLog save(PaymentErrorLog log);

    PagedResult<PaymentErrorLog> findAllFiltered(
            Optional<String> last4,
            Optional<String> errorCode,
            int page,
            int size);
}
