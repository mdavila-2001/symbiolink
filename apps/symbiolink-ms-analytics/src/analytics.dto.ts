export interface VisitBeaconDto {
  profileId: string;
  username?: string | null;
  referrer?: string | null;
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
