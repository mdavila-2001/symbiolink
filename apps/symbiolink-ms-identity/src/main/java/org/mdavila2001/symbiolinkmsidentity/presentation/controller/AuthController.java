package org.mdavila2001.symbiolinkmsidentity.presentation.controller;

import jakarta.validation.Valid;
import org.mdavila2001.symbiolinkmsidentity.application.dto.RegisterAccountCommand;
import org.mdavila2001.symbiolinkmsidentity.application.usecase.RegisterAccountUseCase;
import org.mdavila2001.symbiolinkmsidentity.presentation.dto.AccountResponse;
import org.mdavila2001.symbiolinkmsidentity.presentation.dto.RegisterRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final RegisterAccountUseCase registerAccount;

    public AuthController(RegisterAccountUseCase registerAccount) {
        this.registerAccount = registerAccount;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AccountResponse register(@Valid @RequestBody RegisterRequest request) {
        var result = registerAccount.execute(new RegisterAccountCommand(request.email(), request.password()));
        return AccountResponse.from(result);
    }
}
