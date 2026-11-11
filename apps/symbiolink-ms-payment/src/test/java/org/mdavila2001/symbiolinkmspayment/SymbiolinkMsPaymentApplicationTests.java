package org.mdavila2001.symbiolinkmspayment;

import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.support.RequiresLocalPostgres;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
@RequiresLocalPostgres
class SymbiolinkMsPaymentApplicationTests {

    @Test
    void contextLoads() {
    }
}
