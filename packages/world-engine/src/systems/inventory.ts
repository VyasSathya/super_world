import type { Inventory, InventorySlot } from "@super-world/shared";

export function addItem(inventory: Inventory, itemId: string, quantity: number = 1): boolean {
  // Check if item already exists in a slot
  for (const slot of inventory.slots) {
    if (slot.itemId === itemId) {
      slot.quantity += quantity;
      return true;
    }
  }

  // Need a new slot
  if (inventory.slots.length >= inventory.maxSlots) return false;

  inventory.slots.push({ itemId, quantity });
  return true;
}

export function removeItem(inventory: Inventory, itemId: string, quantity: number = 1): boolean {
  for (let i = 0; i < inventory.slots.length; i++) {
    const slot = inventory.slots[i];
    if (slot.itemId === itemId) {
      if (slot.quantity < quantity) return false;
      slot.quantity -= quantity;
      if (slot.quantity <= 0) {
        inventory.slots.splice(i, 1);
      }
      return true;
    }
  }
  return false;
}

export function hasItem(inventory: Inventory, itemId: string, quantity: number = 1): boolean {
  for (const slot of inventory.slots) {
    if (slot.itemId === itemId && slot.quantity >= quantity) return true;
  }
  return false;
}

export function hasSpace(inventory: Inventory): boolean {
  return inventory.slots.length < inventory.maxSlots;
}

export function getItemCount(inventory: Inventory, itemId: string): number {
  for (const slot of inventory.slots) {
    if (slot.itemId === itemId) return slot.quantity;
  }
  return 0;
}

export function createInventory(maxSlots: number = 20): Inventory {
  return {
    slots: [],
    maxSlots,
  };
}
