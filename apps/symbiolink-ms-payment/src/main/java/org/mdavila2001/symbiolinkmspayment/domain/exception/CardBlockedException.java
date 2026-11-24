package org.mdavila2001.symbiolinkmspayment.domain.exception;

import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.CardBrand;

public class CardBlockedException extends RuntimeException {

    private final UUID blockedCardId;
    private final String cardLast4;
    private final CardBrand cardBrand;

    public CardBlockedException(UUID blockedCardId, String cardLast4, CardBrand cardBrand, String detail) {
        super(detail);
        this.blockedCardId = blockedCardId;
        this.cardLast4 = cardLast4;
        this.cardBrand = cardBrand;
    }

    public UUID blockedCardId() { return blockedCardId; }
    public String cardLast4() { return cardLast4; }
    public CardBrand cardBrand() { return cardBrand; }
}
