/** Simple alliance system — create, invite, join, leave. */

export interface Alliance {
  id: string;
  name: string;
  leaderId: string;
  memberIds: string[];
  pendingInvites: string[];
}

let allianceCounter = 0;

export class AllianceSystem {
  private alliances: Map<string, Alliance> = new Map();
  /** characterId → allianceId */
  private memberIndex: Map<string, string> = new Map();

  create(leaderId: string, name: string): Alliance {
    // Can't create if already in an alliance
    if (this.memberIndex.has(leaderId)) {
      throw new Error("Already in an alliance");
    }

    allianceCounter++;
    const alliance: Alliance = {
      id: `alliance_${allianceCounter}`,
      name,
      leaderId,
      memberIds: [leaderId],
      pendingInvites: [],
    };
    this.alliances.set(alliance.id, alliance);
    this.memberIndex.set(leaderId, alliance.id);
    return alliance;
  }

  invite(inviterId: string, targetId: string): { success: boolean; error?: string } {
    const allianceId = this.memberIndex.get(inviterId);
    if (!allianceId) return { success: false, error: "You are not in an alliance" };

    const alliance = this.alliances.get(allianceId)!;
    if (alliance.leaderId !== inviterId) {
      return { success: false, error: "Only the leader can invite" };
    }

    if (this.memberIndex.has(targetId)) {
      return { success: false, error: "That player is already in an alliance" };
    }

    if (alliance.pendingInvites.includes(targetId)) {
      return { success: false, error: "Already invited" };
    }

    if (alliance.memberIds.length >= 8) {
      return { success: false, error: "Alliance is full (max 8)" };
    }

    alliance.pendingInvites.push(targetId);
    return { success: true };
  }

  join(characterId: string, allianceId: string): { success: boolean; error?: string } {
    if (this.memberIndex.has(characterId)) {
      return { success: false, error: "Already in an alliance" };
    }

    const alliance = this.alliances.get(allianceId);
    if (!alliance) return { success: false, error: "Alliance not found" };

    const inviteIdx = alliance.pendingInvites.indexOf(characterId);
    if (inviteIdx === -1) {
      return { success: false, error: "No pending invite" };
    }

    alliance.pendingInvites.splice(inviteIdx, 1);
    alliance.memberIds.push(characterId);
    this.memberIndex.set(characterId, allianceId);
    return { success: true };
  }

  leave(characterId: string): { success: boolean; error?: string } {
    const allianceId = this.memberIndex.get(characterId);
    if (!allianceId) return { success: false, error: "Not in an alliance" };

    const alliance = this.alliances.get(allianceId)!;
    alliance.memberIds = alliance.memberIds.filter((id) => id !== characterId);
    this.memberIndex.delete(characterId);

    // If leader left, promote next member or dissolve
    if (alliance.leaderId === characterId) {
      if (alliance.memberIds.length > 0) {
        alliance.leaderId = alliance.memberIds[0]!;
      } else {
        this.alliances.delete(allianceId);
      }
    }

    return { success: true };
  }

  /** Check if two characters are allied. */
  areAllied(charA: string, charB: string): boolean {
    const a = this.memberIndex.get(charA);
    const b = this.memberIndex.get(charB);
    return a !== undefined && a === b;
  }

  getAlliance(allianceId: string): Alliance | undefined {
    return this.alliances.get(allianceId);
  }

  getAllianceByMember(characterId: string): Alliance | undefined {
    const id = this.memberIndex.get(characterId);
    return id ? this.alliances.get(id) : undefined;
  }

  getAllAlliances(): Alliance[] {
    return Array.from(this.alliances.values());
  }
}
