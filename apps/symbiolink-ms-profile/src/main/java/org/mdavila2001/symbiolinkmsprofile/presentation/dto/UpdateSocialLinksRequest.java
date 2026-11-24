package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.util.List;

public record UpdateSocialLinksRequest(List<SocialLinkItemRequest> socialLinks) {
}
