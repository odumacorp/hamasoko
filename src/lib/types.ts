export type ItemCardData = {
  id: string; saleId: string; name: string; priceKes: number; originalPriceKes: number; priceType: string;
  priceDropped: boolean; condition: string; status: string; isBundle: boolean; categoryId: string;
  covers: string[]; area: string; distanceKm: number; moveOutDate: string; daysLeft: number;
  saleStatus: "active" | "ending_soon" | "ended"; interested: number; createdAt: string; lat: number; lng: number;
};

export type SaleCardData = {
  id: string; sellerName: string; sellerPhoto: string | null; area: string; moveOutDate: string; daysLeft: number;
  status: "active" | "ending_soon" | "ended"; itemCount: number; thumbs: string[]; distanceKm: number;
  createdAt: string; lat: number; lng: number;
};

export type WantedData = {
  id: string; userId: string; name: string; title: string; categoryIcon: string; maxPriceKes: number | null;
  area: string; radiusKm: number; neededBy: string | null; distanceKm: number;
};

export type CategoryData = { id: string; slug: string; name: string; nameSw: string; icon: string; tint: string };
