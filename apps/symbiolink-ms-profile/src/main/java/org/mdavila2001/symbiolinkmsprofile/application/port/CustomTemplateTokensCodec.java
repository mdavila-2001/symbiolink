package org.mdavila2001.symbiolinkmsprofile.application.port;

import java.util.Map;

public interface CustomTemplateTokensCodec {

    String canonicalizeAndValidate(Map<String, Object> tokens);

    Map<String, Object> toMap(String tokensJson);
}
