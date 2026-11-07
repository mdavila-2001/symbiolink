package org.mdavila2001.symbiolinkmsidentity.presentation.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.mdavila2001.symbiolinkmsidentity.application.dto.LoginCommand;
import org.mdavila2001.symbiolinkmsidentity.application.dto.RefreshSessionCommand;
import org.mdavila2001.symbiolinkmsidentity.application.dto.RegisterAccountCommand;
import org.mdavila2001.symbiolinkmsidentity.application.usecase.LoginUseCase;
import org.mdavila2001.symbiolinkmsidentity.application.usecase.RefreshSessionUseCase;
import org.mdavila2001.symbiolinkmsidentity.application.usecase.RegisterAccountUseCase;
import org.mdavila2001.symbiolinkmsidentity.domain.model.ClientContext;
import org.mdavila2001.symbiolinkmsidentity.presentation.dto.AccountResponse;
import org.mdavila2001.symbiolinkmsidentity.presentation.dto.LoginRequest;
import org.mdavila2001.symbiolinkmsidentity.presentation.dto.RefreshRequest;
import org.mdavila2001.symbiolinkmsidentity.presentation.dto.RegisterRequest;
import org.mdavila2001.symbiolinkmsidentity.presentation.dto.TokenResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    /** Injected by the gateway from the socket address; any client-supplied copy is stripped there. */
    static final String CLIENT_IP_HEADER = "X-Client-IP";

    private final RegisterAccountUseCase registerAccount;
    private final LoginUseCase login;
    private final RefreshSessionUseCase refreshSession;

    public AuthController(
            RegisterAccountUseCase registerAccount, LoginUseCase login, RefreshSessionUseCase refreshSession) {
        this.registerAccount = registerAccount;
        this.login = login;
        this.refreshSession = refreshSession;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AccountResponse register(@Valid @RequestBody RegisterRequest request) {
        var result = registerAccount.execute(new RegisterAccountCommand(request.email(), request.password()));
        return AccountResponse.from(result);
    }

    @PostMapping("/login")
    public TokenResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        var command = new LoginCommand(request.email(), request.password(), clientOf(http));
        return TokenResponse.from(login.execute(command));
    }

    @PostMapping("/refresh")
    public TokenResponse refresh(@Valid @RequestBody RefreshRequest request, HttpServletRequest http) {
        var command = new RefreshSessionCommand(request.refreshToken(), clientOf(http));
        return TokenResponse.from(refreshSession.execute(command));
    }

    private static ClientContext clientOf(HttpServletRequest http) {
        return ClientContext.of(http.getHeader(CLIENT_IP_HEADER), http.getHeader(HttpHeaders.USER_AGENT));
    }
}
