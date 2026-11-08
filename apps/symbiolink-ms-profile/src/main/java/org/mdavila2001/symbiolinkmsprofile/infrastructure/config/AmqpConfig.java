package org.mdavila2001.symbiolinkmsprofile.infrastructure.config;

import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class AmqpConfig {

    @Bean
    public MessageConverter amqpMessageConverter() {
        return new JacksonJsonMessageConverter();
    }
}
