package org.mdavila2001.symbiolinkmspayment.application.usecase;

import java.util.Optional;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentErrorLogView;
import org.mdavila2001.symbiolinkmspayment.domain.model.PagedResult;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentErrorLogRepository;
import org.springframework.transaction.annotation.Transactional;

public class ListPaymentErrorLogsUseCase {

    private static final int DEFAULT_PAGE = 0;
    private static final int MAX_SIZE = 100;

    private final PaymentErrorLogRepository errorLogRepository;

    public ListPaymentErrorLogsUseCase(PaymentErrorLogRepository errorLogRepository) {
        this.errorLogRepository = errorLogRepository;
    }

    @Transactional(readOnly = true)
    public PagedResult<PaymentErrorLogView> execute(
            Optional<String> last4,
            Optional<String> errorCode,
            int page,
            int size) {
        int safePage = Math.max(DEFAULT_PAGE, page);
        int safeSize = Math.clamp(size, 1, MAX_SIZE);
        Optional<String> cleanLast4 = last4.map(String::trim).filter(v -> !v.isEmpty());
        Optional<String> cleanCode = errorCode.map(String::trim).filter(v -> !v.isEmpty());
        var result = errorLogRepository.findAllFiltered(cleanLast4, cleanCode, safePage, safeSize);
        return new PagedResult<>(
                result.items().stream().map(PaymentErrorLogView::from).toList(),
                result.page(),
                result.size(),
                result.totalElements(),
                result.totalPages());
    }
}
