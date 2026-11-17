package org.mdavila2001.symbiolinkmsprofile.application.port;

import java.util.List;
import org.mdavila2001.symbiolinkmsprofile.domain.model.SocialLink;

public interface SocialLinksCodec {

    String serialize(List<SocialLink> links);

    List<SocialLink> deserialize(String rawConfiguration);
}
