import type { TradeOffer, ResourceBundle } from "@super-world/shared";
import { TRADE_OFFER_EXPIRY_TICKS } from "@super-world/shared";
import { canAfford } from "./resources.js";

let tradeOfferCounter = 0;

export function createOffer(
  sellerId: string,
  offering: ResourceBundle,
  requesting: ResourceBundle,
  currentTick: number,
  buyerId?: string,
): TradeOffer {
  tradeOfferCounter++;
  return {
    id: `trade_${tradeOfferCounter}`,
    sellerId,
    buyerId: buyerId ?? null,
    offering: { ...offering },
    requesting: { ...requesting },
    createdAt: currentTick,
    expiresAt: currentTick + TRADE_OFFER_EXPIRY_TICKS,
    status: "open",
  };
}

export function acceptOffer(
  offer: TradeOffer,
  buyerId: string,
  buyerResources: ResourceBundle,
): { success: boolean; error?: string } {
  if (offer.status !== "open") {
    return { success: false, error: "Offer is no longer open" };
  }

  if (offer.buyerId !== null && offer.buyerId !== buyerId) {
    return { success: false, error: "Offer is reserved for another buyer" };
  }

  if (!canAfford(buyerResources, offer.requesting)) {
    return { success: false, error: "Buyer cannot afford the requested resources" };
  }

  offer.status = "accepted";
  offer.buyerId = buyerId;
  return { success: true };
}

export function cancelOffer(offer: TradeOffer): void {
  offer.status = "cancelled";
}

export function isOfferExpired(offer: TradeOffer, currentTick: number): boolean {
  return currentTick >= offer.expiresAt;
}
