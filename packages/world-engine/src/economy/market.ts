import type { ResourceType, ResourceBundle, MarketPrice } from "@super-world/shared";
import { MARKET_ELASTICITY, MARKET_SUPPLY_RECOVERY } from "@super-world/shared";

const BASE_PRICES: Record<ResourceType, number> = {
  coin: 1,
  essence: 25,
  arcana: 50,
  stardust: 75,
  wood: 5,
  stone: 8,
  metal: 15,
  food: 4,
};

const ALL_RESOURCE_TYPES: ResourceType[] = [
  "coin", "essence", "arcana", "stardust", "wood", "stone", "metal", "food",
];

export class Market {
  private prices: Map<ResourceType, MarketPrice>;

  constructor() {
    this.prices = new Map();
    for (const resourceType of ALL_RESOURCE_TYPES) {
      const basePrice = BASE_PRICES[resourceType];
      this.prices.set(resourceType, {
        resourceType,
        buyPrice: basePrice,
        sellPrice: Math.floor(basePrice * 0.7),
        supply: 100,
        basePrice,
      });
    }
  }

  getPrice(resourceType: ResourceType): MarketPrice {
    return this.prices.get(resourceType)!;
  }

  buy(
    resourceType: ResourceType,
    quantity: number,
    buyerResources: ResourceBundle,
  ): { success: boolean; cost: number; error?: string } {
    const price = this.prices.get(resourceType);
    if (!price) {
      return { success: false, cost: 0, error: "Unknown resource type" };
    }

    const totalCost = price.buyPrice * quantity;
    const buyerCoins = buyerResources.coin ?? 0;

    if (buyerCoins < totalCost) {
      return { success: false, cost: totalCost, error: "Not enough coins" };
    }

    // Reduce supply, increase price
    price.supply = Math.max(0, price.supply - quantity);
    this.recalculatePrices(resourceType);

    return { success: true, cost: totalCost };
  }

  sell(
    resourceType: ResourceType,
    quantity: number,
  ): { revenue: number } {
    const price = this.prices.get(resourceType);
    if (!price) {
      return { revenue: 0 };
    }

    const revenue = price.sellPrice * quantity;

    // Increase supply, decrease price
    price.supply += quantity;
    this.recalculatePrices(resourceType);

    return { revenue };
  }

  /** Tick supply recovery toward equilibrium. */
  tickMarket(): void {
    for (const price of this.prices.values()) {
      // Recover supply toward 100 (equilibrium)
      if (price.supply < 100) {
        price.supply += MARKET_SUPPLY_RECOVERY * (100 - price.supply);
      } else if (price.supply > 100) {
        price.supply -= MARKET_SUPPLY_RECOVERY * (price.supply - 100);
      }
      this.recalculatePrices(price.resourceType);
    }
  }

  getAllPrices(): MarketPrice[] {
    return Array.from(this.prices.values());
  }

  private recalculatePrices(resourceType: ResourceType): void {
    const price = this.prices.get(resourceType);
    if (!price) return;

    // Price increases when supply is low, decreases when high
    const supplyFactor = 1 + MARKET_ELASTICITY * (100 - price.supply) / 100;
    price.buyPrice = Math.max(1, Math.round(price.basePrice * supplyFactor));
    price.sellPrice = Math.max(1, Math.floor(price.buyPrice * 0.7));
  }
}
