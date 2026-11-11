export interface VisitBeaconDto {
  profileId: string;
  username?: string;
  referrer?: string;
}

export interface DashboardResponse {
  profileId: string;
  todayVisits: number;
  totalVisits: number;
  todayClicks: number;
  totalClicks: number;
  links: Array<{
    linkId: string;
    todayClicks: number;
    totalClicks: number;
  }>;
}
