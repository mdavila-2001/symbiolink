package org.mdavila2001.symbiolinkmspayment.support;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.test.context.ContextConfiguration;

/**
 * Runs the integration test against throwaway Testcontainers PostgreSQL (with the official DDL and DML-only role)
 * and RabbitMQ (with the official definitions.json topology).
 */
@Documented
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@Tag("integration")
@ExtendWith(LocalPostgresCondition.class)
@ContextConfiguration(initializers = TestInfrastructure.Initializer.class)
public @interface RequiresLocalPostgres {}
