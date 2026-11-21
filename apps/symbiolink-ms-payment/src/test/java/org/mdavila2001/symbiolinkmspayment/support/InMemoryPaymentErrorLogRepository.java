package org.mdavila2001.symbiolinkmspayment.support;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.mdavila2001.symbiolinkmspayment.domain.model.PagedResult;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentErrorLog;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentErrorLogRepository;

public final class InMemoryPaymentErrorLogRepository implements PaymentErrorLogRepository {

    private final List<PaymentErrorLog> logs = new ArrayList<>();

    @Override
    public PaymentErrorLog save(PaymentErrorLog log) {
        logs.add(log);
        return log;
    }

    @Override
    public PagedResult<PaymentErrorLog> findAllFiltered(
            Optional<String> last4,
            Optional<String> errorCode,
            int page,
            int size) {
        List<PaymentErrorLog> filtered = logs.stream()
                .filter(log -> last4.isEmpty() || log.cardLast4().equals(last4.get()))
                .filter(log -> errorCode.isEmpty() || log.errorCode().equals(errorCode.get()))
                .sorted(Comparator.comparing(PaymentErrorLog::createdAt).reversed())
                .toList();
        int from = Math.min(page * size, filtered.size());
        int to = Math.min(from + size, filtered.size());
        int totalPages = size == 0 ? 0 : (int) Math.ceil((double) filtered.size() / size);
        return new PagedResult<>(filtered.subList(from, to), page, size, filtered.size(), totalPages);
    }

    public List<PaymentErrorLog> all() {
        return List.copyOf(logs);
    }
}
