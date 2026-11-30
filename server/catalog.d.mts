export type SeedAuction = {
  id: number;
  title: string;
  category: string;
  price: number;
  bidders: number;
  image: string;
  end: number;
  status: string;
  increment: number;
};

export function createSeedAuctions(now?: number): SeedAuction[];
