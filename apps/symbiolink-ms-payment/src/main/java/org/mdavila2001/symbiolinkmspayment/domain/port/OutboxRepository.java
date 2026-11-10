package org.mdavila2001.symbiolinkmspayment.domain.port;

import java.util.List;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;

public interface OutboxRepository {

    void save(OutboxMessage message);

    List<OutboxMessage> findPendingMessages(int limit);
}

