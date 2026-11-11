package org.mdavila2001.symbiolinkmspayment.support;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.junit.jupiter.api.extension.ExtendWith;

/**
 * Runs the test only when the PostgreSQL of application-test.properties answers (the local Docker database with
 * the official DDL applied). Without it the test is skipped with the reason instead of failing the whole build.
 */
@Documented
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@ExtendWith(LocalPostgresCondition.class)
public @interface RequiresLocalPostgres {}
