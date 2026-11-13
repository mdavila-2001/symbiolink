package org.mdavila2001.symbiolinkmsprofile;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class SymbiolinkMsProfileApplication {

    public static void main(String[] args) {
        SpringApplication.run(SymbiolinkMsProfileApplication.class, args);
    }

}
