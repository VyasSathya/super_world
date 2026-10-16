import { createServer } from "http";
import { randomUUID } from "crypto";
import {
  World,
  Character,
  createResourceNode,
  findPath,
  TroopTrainingSystem,
  RaidSystem,
  AllianceSystem,
  createOffer,
  acceptOffer,
  cancelOffer,
  isOfferExpired,
} from "@super-world/world-engine";
import { OpenAIProvider } from "@super-world/llm";
import { LocalEmbeddings } from "@super-world/agent-brain";
import { GameLoop } from "./game-loop.js";
import { WebSocketAdapter } from "./channels/websocket.js";
import { parseLocal } from "./player/command-parser.js";
import type { ParsedCommand } from "./player/command-parser.js";
import { CognitionScheduler } from "./cognition-scheduler.js";
import { getDebugHTML } from "./debug-ui.js";
import { SQLiteDatabase } from "./persistence/database.js";
import { WorldStore } from "./persistence/world-store.js";
import { MemoryStore } from "./persistence/memory-store.js";
import { generateToken, generateGuestId, verifyToken } from "./player/auth.js";
import type { AgentState, AgentProfile, AgentCognitiveState, ResourceType, TradeOffer } from "@super-world/shared";

// ─── Types ──────────────────────────────────────────────────────────────────

interface ConnectedPlayer {
  clientId: string;
  characterId: string;
  name: string;
  playerId: string;
  connectedAtTick: number;
}

/** Track last online tick per character for welcome back. */
const lastOnlineTicks: Map<string, number> = new Map();

interface ServerMetrics {
  startTime: number;
  tickCount: number;
  connectedPlayers: number;
  agentCount: number;
  llmCallCount: number;
  lastTickDurationMs: number;
  memoryUsageMb: number;
  wsMessageCount: number;
}

// ─── Rate Limiter ───────────────────────────────────────────────────────────

class RateLimiter {
  private counts: Map<string, { count: number; resetAt: number }> = new Map();
  private maxPerWindow: number;
  private windowMs: number;

  constructor(maxPerWindow: number, windowMs: number) {
    this.maxPerWindow = maxPerWindow;
    this.windowMs = windowMs;
  }

  allow(key: string): boolean {
    const now = Date.now();
    const entry = this.counts.get(key);
    if (!entry || now >= entry.resetAt) {
      this.counts.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }
    if (entry.count >= this.maxPerWindow) return false;
    entry.count++;
    return true;
  }

  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.counts) {
      if (now >= entry.resetAt) this.counts.delete(key);
    }
  }
}

// ─── Bootstrap ──────────────────────────────────────────────────────────────

export async function bootstrap(): Promise<void> {
  console.log("Super World Server starting...");

  const wsPort = parseInt(process.env.WS_PORT || "8081");
  const httpPort = parseInt(process.env.PORT || "8080");
  const moonshotKey = process.env.MOONSHOT_API_KEY;
  const dbPath = process.env.DB_PATH || "data/super_world.db";

  // ─── Init Database ──────────────────────────────────────────────────────

  const db = new SQLiteDatabase(dbPath);
  const worldStore = new WorldStore(db);
  const memoryStore = new MemoryStore(db);
  console.log(`Database initialized at ${dbPath}`);

  // ─── Init LLM ───────────────────────────────────────────────────────────

  const llmProvider = moonshotKey
    ? new OpenAIProvider(moonshotKey, "kimi-k2.5", "https://api.moonshot.cn/v1", "moonshot")
    : null;
  if (!llmProvider) {
    console.log("No MOONSHOT_API_KEY set - running without LLM support");
  }

  const embeddings = new LocalEmbeddings();

  // ─── Create World ───────────────────────────────────────────────────────

  const world = new World(64, 64);

  // Try to load from database first
  const loaded = worldStore.exists();
  if (loaded) {
    worldStore.restoreInto(world);
    console.log(
      `World loaded from database: tick=${world.tick}, day=${world.gameDay}, ` +
      `${world.getAllCharacters().length} characters`,
    );
  } else {
    setupStarterWorld(world);
    console.log("Fresh world created (no save found)");
  }

  // ─── Troops & Raids ────────────────────────────────────────────────────

  const troopSystem = new TroopTrainingSystem();
  const raidSystem = new RaidSystem();
  const allianceSystem = new AllianceSystem();
  const tradeOffers: Map<string, TradeOffer> = new Map();

  // ─── Game Loop ──────────────────────────────────────────────────────────

  const gameLoop = new GameLoop(world);

  // ─── Cognition Scheduler ────────────────────────────────────────────────

  const cognitionScheduler = new CognitionScheduler(world, llmProvider, embeddings);
  cognitionScheduler.onDecision = (agentId, action) => {
    gameLoop.queueDecision(agentId, action);
  };

  // Register NPCs for cognition
  registerNPCsForCognition(world, cognitionScheduler, memoryStore);

  // ─── Metrics ────────────────────────────────────────────────────────────

  const metrics: ServerMetrics = {
    startTime: Date.now(),
    tickCount: 0,
    connectedPlayers: 0,
    agentCount: cognitionScheduler.agentCount,
    llmCallCount: 0,
    lastTickDurationMs: 0,
    memoryUsageMb: 0,
    wsMessageCount: 0,
  };

  // ─── Players & Rate Limiting ────────────────────────────────────────────

  const players = new Map<string, ConnectedPlayer>();
  const PLAYER_NAMES = [
    "Hero", "Wanderer", "Adventurer", "Traveler",
    "Explorer", "Knight", "Sage", "Ranger",
  ];
  let nameIdx = 0;
  const rateLimiter = new RateLimiter(30, 1000); // 30 messages per second

  // ─── WebSocket Adapter ──────────────────────────────────────────────────

  const wsAdapter = new WebSocketAdapter(wsPort);

  const notify = (cid: string, text: string, category = "info") => {
    wsAdapter.send(cid, JSON.stringify({
      type: "notification", category, text, tick: world.tick,
    }));
  };

  wsAdapter.onMessage((clientId, _channelType, rawMessage) => {
    metrics.wsMessageCount++;

    // Rate limit
    if (!rateLimiter.allow(clientId)) {
      wsAdapter.send(clientId, JSON.stringify({
        type: "notification", category: "warning",
        text: "Rate limited - slow down", tick: world.tick,
      }));
      return;
    }

    // Size limit (16KB)
    if (rawMessage.length > 16384) return;

    let msg: any;
    try {
      msg = JSON.parse(rawMessage);
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== "string") return;

    // Auto-create player character on first message if not exists
    let player = players.get(clientId);
    if (!player && msg.type !== "ping") {
      const name = PLAYER_NAMES[nameIdx % PLAYER_NAMES.length]!;
      nameIdx++;
      const charId = `player-${randomUUID().slice(0, 8)}`;
      const playerId = generateGuestId();
      const spawnCol = 30 + Math.floor(Math.random() * 5);
      const spawnRow = 30 + Math.floor(Math.random() * 5);
      const character = new Character(charId, name, {
        col: spawnCol,
        row: spawnRow,
      });
      character.spriteId = "Blue/Pawn";
      character.teamColor = "blue";
      world.addCharacter(character);

      player = { clientId, characterId: charId, name, playerId, connectedAtTick: world.tick };
      players.set(clientId, player);
      metrics.connectedPlayers = players.size;

      // Generate auth token
      const token = generateToken(playerId, true);

      wsAdapter.send(clientId, JSON.stringify({
        type: "notification", category: "info",
        text: `Welcome, ${name}! You spawned at (${spawnCol}, ${spawnRow}). Try: go north, build a farm, gather wood, status, help`,
        tick: world.tick,
      }));

      wsAdapter.send(clientId, JSON.stringify({
        type: "auth_result",
        success: true,
        characterId: charId,
        token,
        playerId,
      }));

      // Create plot with starter resources
      const plot = world.createPlot(charId, { col: spawnCol, row: spawnRow });
      character.plotId = plot.id;
      plot.storedResources = { wood: 50, stone: 30, metal: 10, food: 20 };

      // Send initial plot resources
      wsAdapter.send(clientId, JSON.stringify({
        type: "plot_update",
        plotId: plot.id,
        storedResources: plot.storedResources,
        defenseScore: plot.defenseScore,
      }));

      // Check for welcome back
      const lastTick = lastOnlineTicks.get(charId);
      if (lastTick !== undefined) {
        const ticksAway = world.tick - lastTick;
        const realSecondsAway = ticksAway / 20;
        if (realSecondsAway > 300) { // 5 real minutes
          const events = db.getGameEventsSince(charId, lastTick);
          const highlights = events.map((e) => ({
            id: e.eventType,
            type: e.eventType,
            description: e.description,
            tick: e.tick,
          }));
          const summaryParts: string[] = [];
          summaryParts.push(`You were away for ${Math.floor(realSecondsAway / 60)} minutes.`);
          const buildEvents = events.filter((e) => e.eventType === "building_completed");
          if (buildEvents.length > 0) summaryParts.push(`${buildEvents.length} building(s) completed.`);
          const raidEvents = events.filter((e) => e.eventType === "raid");
          if (raidEvents.length > 0) summaryParts.push(`${raidEvents.length} raid(s) occurred.`);
          const tradeEvents = events.filter((e) => e.eventType === "trade");
          if (tradeEvents.length > 0) summaryParts.push(`${tradeEvents.length} trade(s) happened.`);

          wsAdapter.send(clientId, JSON.stringify({
            type: "welcome_back",
            characterId: charId,
            summary: summaryParts.join(" "),
            highlights,
            timeAway: realSecondsAway,
          }));
        }
      }
      lastOnlineTicks.set(charId, world.tick);

      console.log(`Player "${name}" (${charId}) connected at (${spawnCol}, ${spawnRow})`);
    }

    if (!player) return;
    const character = world.getCharacter(player.characterId);
    if (!character) return;

    switch (msg.type) {
      case "player_command": {
        const text = msg.text?.trim();
        if (!text) return;
        const parsed = parseLocal(text);
        if (parsed) {
          handleParsedCommand(parsed, character, player, world, wsAdapter, gameLoop);
        } else {
          wsAdapter.send(clientId, JSON.stringify({
            type: "notification", category: "warning",
            text: `Unknown command: "${text}". Type "help" for available commands.`, tick: world.tick,
          }));
        }
        break;
      }
      case "player_move": {
        const dir = msg.direction;
        const delta: Record<string, { col: number; row: number }> = {
          north: { col: 0, row: -1 },
          south: { col: 0, row: 1 },
          east: { col: 1, row: 0 },
          west: { col: -1, row: 0 },
        };
        const d = delta[dir];
        if (d) {
          const target = {
            col: character.position.col + d.col,
            row: character.position.row + d.row,
          };
          if (world.grid.isWalkable(target.col, target.row)) {
            character.position = target;
            world.spatialIndex.updateEntityPosition(character.id, character.position);
          }
        }
        break;
      }
      case "player_build": {
        const buildingDefId = msg.buildingDefId;
        const position = msg.position;
        if (!buildingDefId || !position) return;
        const plot =
          world.plotManager.getPlotByOwner(character.id) ??
          world.createPlot(character.id, character.position);
        const building = world.placeBuilding(
          buildingDefId,
          character.id,
          plot.id,
          { col: position.col, row: position.row },
          character.teamColor,
        );
        if (building) {
          character.animationState = "building";
          db.logGameEvent(character.id, "building_started", `Started building ${buildingDefId}`, world.tick);
          wsAdapter.send(clientId, JSON.stringify({
            type: "building_update",
            buildingId: building.id,
            definitionId: building.definitionId,
            position: building.position,
            progress: building.constructionProgress,
            constructed: building.constructed,
            level: building.level,
          }));
        } else {
          wsAdapter.send(clientId, JSON.stringify({
            type: "notification", category: "warning",
            text: `Can't build "${buildingDefId}" here.`, tick: world.tick,
          }));
        }
        break;
      }
      case "player_upgrade": {
        const buildingId = msg.buildingId;
        if (!buildingId) return;
        const building = world.getBuilding(buildingId);
        if (!building) {
          notify(clientId, "Building not found.", "warning");
          return;
        }
        if (building.ownerId !== character.id) {
          notify(clientId, "Not your building.", "warning");
          return;
        }
        if (!building.constructed) {
          notify(clientId, "Building not yet finished.", "warning");
          return;
        }
        const def = world.getBuildingDefinition(building.definitionId);
        if (!def) return;
        if (building.level >= def.maxLevel) {
          notify(clientId, "Already max level.", "warning");
          return;
        }
        const nextLevel = def.levels.find((l: any) => l.level === building.level + 1);
        if (!nextLevel) return;
        const plot = world.plotManager.getPlotByOwner(character.id);
        if (!plot) return;
        // Check affordability
        const stored = plot.storedResources as Record<string, number>;
        const costs = nextLevel.cost as Record<string, number>;
        const canAfford = Object.entries(costs).every(
          ([res, amt]) => (stored[res] ?? 0) >= amt,
        );
        if (!canAfford) {
          notify(clientId, "Not enough resources to upgrade.", "warning");
          return;
        }
        // Deduct resources
        for (const [res, amt] of Object.entries(costs)) {
          stored[res] = (stored[res] ?? 0) - amt;
        }
        building.level += 1;
        building.constructionProgress = 0;
        building.constructed = false;
        notify(clientId, `Upgrading ${def.name} to level ${building.level}!`);
        // Send plot update
        wsAdapter.send(clientId, JSON.stringify({
          type: "plot_update",
          plotId: plot.id,
          storedResources: plot.storedResources,
          defenseScore: plot.defenseScore,
        }));
        break;
      }
      case "player_demolish": {
        const buildingId = msg.buildingId;
        if (!buildingId) return;
        const building = world.getBuilding(buildingId);
        if (!building) {
          notify(clientId, "Building not found.", "warning");
          return;
        }
        if (building.ownerId !== character.id) {
          notify(clientId, "Not your building.", "warning");
          return;
        }
        world.removeBuilding(building.id);
        notify(clientId, "Building demolished.");
        break;
      }
      case "player_train": {
        const troopDefId = msg.troopDefId;
        const bldId = msg.buildingId;
        if (!troopDefId || !bldId) return;
        const bld = world.getBuilding(bldId);
        if (!bld) { notify(clientId, "Building not found.", "warning"); return; }
        if (bld.ownerId !== character.id) { notify(clientId, "Not your building.", "warning"); return; }
        const plot = world.plotManager.getPlotByOwner(character.id);
        if (!plot) { notify(clientId, "No plot found.", "warning"); return; }
        const err = troopSystem.startTraining(troopDefId, bldId, bld, plot);
        if (err) {
          notify(clientId, err, "warning");
        } else {
          notify(clientId, `Training ${troopDefId}...`);
          wsAdapter.send(clientId, JSON.stringify({
            type: "plot_update", plotId: plot.id,
            storedResources: plot.storedResources, defenseScore: plot.defenseScore,
          }));
        }
        break;
      }
      case "player_raid": {
        const targetPlotId = msg.targetPlotId;
        const troopIds: string[] = msg.troopIds || [];
        if (!targetPlotId || troopIds.length === 0) { notify(clientId, "Select troops first.", "warning"); return; }
        const attackerPlot = world.plotManager.getPlotByOwner(character.id);
        if (!attackerPlot) { notify(clientId, "No plot found.", "warning"); return; }
        const defenderPlot = world.getPlot(targetPlotId);
        if (!defenderPlot) { notify(clientId, "Target not found.", "warning"); return; }
        if (defenderPlot.ownerId === character.id) { notify(clientId, "Can't raid yourself!", "warning"); return; }
        if (allianceSystem.areAllied(character.id, defenderPlot.ownerId)) {
          notify(clientId, "Can't raid an ally!", "warning"); return;
        }
        const aTroops = troopSystem.deployTroops(troopIds);
        const dTroops = troopSystem.getTroopsByOwner(defenderPlot.ownerId).filter(t => t.state === "idle");
        const result = raidSystem.startRaid(
          character.id, defenderPlot.ownerId,
          attackerPlot.id, targetPlotId,
          aTroops, dTroops, world.tick,
        );
        if (result.error) {
          notify(clientId, result.error, "warning");
        } else {
          notify(clientId, `Raid launched! (${aTroops.length} troops)`, "combat");
        }
        break;
      }
      case "player_chat": {
        const chatMsg: string = msg.message?.trim();
        if (!chatMsg || chatMsg.length > 200) return;
        // Broadcast chat bubble to all nearby clients
        wsAdapter.broadcast(JSON.stringify({
          type: "chat_bubble",
          characterId: player.characterId,
          message: chatMsg,
        }));
        // Also send as notification to nearby players
        const nearbyChars = world.getCharactersInRadius(character.position, 8);
        for (const nc of nearbyChars) {
          if (nc.id === player.characterId) continue;
          const ncClient = Array.from(players.entries()).find(([, p]) => p.characterId === nc.id)?.[0];
          if (ncClient) {
            notify(ncClient, `${player.name}: ${chatMsg}`, "social");
          }
        }
        break;
      }
      case "player_trade_create": {
        const offering = msg.offering;
        const requesting = msg.requesting;
        if (!offering || !requesting) return;
        const plot = world.plotManager.getPlotByOwner(character.id);
        if (!plot) { notify(clientId, "No plot found.", "warning"); return; }
        // Check if player can afford offering
        const stored = plot.storedResources as Record<string, number>;
        const canAffordOffering = Object.entries(offering).every(
          ([res, amt]: [string, any]) => (stored[res] ?? 0) >= amt,
        );
        if (!canAffordOffering) {
          notify(clientId, "Can't afford to offer those resources.", "warning");
          return;
        }
        // Deduct offered resources
        for (const [res, amt] of Object.entries(offering)) {
          stored[res] = (stored[res] ?? 0) - (amt as number);
        }
        const offer = createOffer(character.id, offering, requesting, world.tick);
        tradeOffers.set(offer.id, offer);
        notify(clientId, "Trade offer created!", "economy");
        // Broadcast updated trade list
        broadcastTradeList();
        break;
      }
      case "player_trade_accept": {
        const offerId = msg.offerId;
        if (!offerId) return;
        const offer = tradeOffers.get(offerId);
        if (!offer) { notify(clientId, "Offer not found.", "warning"); return; }
        if (offer.sellerId === character.id) { notify(clientId, "Can't accept your own offer.", "warning"); return; }
        const buyerPlot = world.plotManager.getPlotByOwner(character.id);
        if (!buyerPlot) { notify(clientId, "No plot found.", "warning"); return; }
        const buyerStored = buyerPlot.storedResources as Record<string, number>;
        // Check if buyer can afford requesting
        const canPayReq = Object.entries(offer.requesting).every(
          ([res, amt]: [string, any]) => (buyerStored[res] ?? 0) >= amt,
        );
        if (!canPayReq) {
          notify(clientId, "Can't afford the requested resources.", "warning");
          return;
        }
        // Deduct from buyer, give offering to buyer
        for (const [res, amt] of Object.entries(offer.requesting)) {
          buyerStored[res] = (buyerStored[res] ?? 0) - (amt as number);
        }
        for (const [res, amt] of Object.entries(offer.offering)) {
          buyerStored[res] = (buyerStored[res] ?? 0) + (amt as number);
        }
        // Give requesting to seller
        const sellerPlot = world.plotManager.getPlotByOwner(offer.sellerId);
        if (sellerPlot) {
          const sellerStored = sellerPlot.storedResources as Record<string, number>;
          for (const [res, amt] of Object.entries(offer.requesting)) {
            sellerStored[res] = (sellerStored[res] ?? 0) + (amt as number);
          }
        }
        offer.status = "accepted";
        offer.buyerId = character.id;
        notify(clientId, "Trade accepted!", "economy");
        // Log trade event for both parties
        db.logGameEvent(character.id, "trade", `Accepted a trade offer`, world.tick);
        db.logGameEvent(offer.sellerId, "trade", `Trade offer accepted by ${player.name}`, world.tick);
        // Notify seller
        const sellerClient = Array.from(players.entries()).find(([, p]) => p.characterId === offer.sellerId)?.[0];
        if (sellerClient) {
          notify(sellerClient, `${player.name} accepted your trade!`, "economy");
        }
        broadcastTradeList();
        break;
      }
      case "player_trade_cancel": {
        const offerId = msg.offerId;
        if (!offerId) return;
        const offer = tradeOffers.get(offerId);
        if (!offer) return;
        if (offer.sellerId !== character.id) { notify(clientId, "Not your offer.", "warning"); return; }
        // Refund offered resources
        const refundPlot = world.plotManager.getPlotByOwner(character.id);
        if (refundPlot) {
          const refundStored = refundPlot.storedResources as Record<string, number>;
          for (const [res, amt] of Object.entries(offer.offering)) {
            refundStored[res] = (refundStored[res] ?? 0) + (amt as number);
          }
        }
        offer.status = "cancelled";
        notify(clientId, "Trade cancelled. Resources refunded.", "economy");
        broadcastTradeList();
        break;
      }
      case "alliance_create": {
        const allianceName: string = msg.name?.trim();
        if (!allianceName || allianceName.length > 24) { notify(clientId, "Invalid name (max 24 chars).", "warning"); return; }
        try {
          const alliance = allianceSystem.create(character.id, allianceName);
          notify(clientId, `Alliance "${alliance.name}" created!`, "social");
          sendAllianceUpdate(clientId, character.id);
        } catch (e: any) {
          notify(clientId, e.message, "warning");
        }
        break;
      }
      case "alliance_invite": {
        const targetId: string = msg.targetCharacterId;
        if (!targetId) return;
        const result = allianceSystem.invite(character.id, targetId);
        if (result.success) {
          notify(clientId, "Invite sent!", "social");
          const targetClient = Array.from(players.entries()).find(([, p]) => p.characterId === targetId)?.[0];
          if (targetClient) {
            const alliance = allianceSystem.getAllianceByMember(character.id);
            notify(targetClient, `${player.name} invited you to alliance "${alliance?.name}". Use /join to accept.`, "social");
            sendAllianceUpdate(targetClient, targetId);
          }
        } else {
          notify(clientId, result.error!, "warning");
        }
        break;
      }
      case "alliance_join": {
        const allianceId: string = msg.allianceId;
        if (!allianceId) return;
        const result = allianceSystem.join(character.id, allianceId);
        if (result.success) {
          const alliance = allianceSystem.getAlliance(allianceId);
          notify(clientId, `Joined alliance "${alliance?.name}"!`, "social");
          // Notify all members
          if (alliance) {
            for (const memberId of alliance.memberIds) {
              const memberClient = Array.from(players.entries()).find(([, p]) => p.characterId === memberId)?.[0];
              if (memberClient && memberClient !== clientId) {
                notify(memberClient, `${player.name} joined the alliance!`, "social");
              }
              if (memberClient) sendAllianceUpdate(memberClient, memberId);
            }
          }
        } else {
          notify(clientId, result.error!, "warning");
        }
        break;
      }
      case "alliance_leave": {
        const result = allianceSystem.leave(character.id);
        if (result.success) {
          notify(clientId, "Left alliance.", "social");
          sendAllianceUpdate(clientId, character.id);
        } else {
          notify(clientId, result.error!, "warning");
        }
        break;
      }
      case "ping": {
        wsAdapter.send(clientId, JSON.stringify({
          type: "pong",
          timestamp: msg.timestamp,
          serverTime: Date.now(),
        }));
        break;
      }
    }
  });

  // ─── Helper: broadcast trade list ──────────────────────────────────────────

  function broadcastTradeList(): void {
    // Clean expired offers
    for (const [id, offer] of tradeOffers) {
      if (isOfferExpired(offer, world.tick) && offer.status === "open") {
        offer.status = "expired";
        // Refund
        const refundPlot = world.plotManager.getPlotByOwner(offer.sellerId);
        if (refundPlot) {
          const s = refundPlot.storedResources as Record<string, number>;
          for (const [res, amt] of Object.entries(offer.offering)) {
            s[res] = (s[res] ?? 0) + (amt as number);
          }
        }
      }
      if (offer.status !== "open") {
        tradeOffers.delete(id);
      }
    }

    const openOffers = Array.from(tradeOffers.values())
      .filter((o) => o.status === "open")
      .map((o) => {
        const sellerChar = world.getCharacter(o.sellerId);
        return {
          id: o.id,
          sellerId: o.sellerId,
          sellerName: sellerChar?.name ?? "Unknown",
          offering: o.offering as Record<string, number>,
          requesting: o.requesting as Record<string, number>,
          status: o.status,
        };
      });

    wsAdapter.broadcast(JSON.stringify({ type: "trade_list", offers: openOffers }));
  }

  function sendAllianceUpdate(clientId: string, characterId: string): void {
    const alliance = allianceSystem.getAllianceByMember(characterId);
    wsAdapter.send(clientId, JSON.stringify({
      type: "alliance_update",
      alliance: alliance ? {
        id: alliance.id,
        name: alliance.name,
        leaderId: alliance.leaderId,
        memberIds: alliance.memberIds,
        pendingInvites: alliance.pendingInvites,
      } : null,
    }));
  }

  // Handle disconnect
  wsAdapter.onDisconnect((clientId) => {
    const player = players.get(clientId);
    if (player) {
      lastOnlineTicks.set(player.characterId, world.tick);
      world.removeCharacter(player.characterId);
      players.delete(clientId);
      metrics.connectedPlayers = players.size;
      console.log(`Player "${player.name}" disconnected`);
    }
  });

  // Initialize with retry for EADDRINUSE
  let retries = 0;
  const maxRetries = 3;
  while (retries <= maxRetries) {
    try {
      await wsAdapter.initialize();
      console.log(`WebSocket server listening on port ${wsPort}`);
      break;
    } catch (err: any) {
      if (err?.code === "EADDRINUSE" && retries < maxRetries) {
        retries++;
        console.log(`Port ${wsPort} in use, retrying in 2s... (attempt ${retries}/${maxRetries})`);
        await new Promise((r) => setTimeout(r, 2000));
      } else {
        throw err;
      }
    }
  }

  // ─── Broadcast state every tick ─────────────────────────────────────────

  gameLoop.onTick = (_tick) => {
    metrics.tickCount++;
    const tickStart = performance.now();

    // Tick troop training
    const spawnedTroops = troopSystem.tick(
      new Map(world.getAllBuildings().map((b) => [b.id, b])),
    );
    for (const troop of spawnedTroops) {
      const ownerClientId = Array.from(players.entries()).find(
        ([, p]) => p.characterId === troop.ownerId,
      )?.[0];
      if (ownerClientId) {
        notify(ownerClientId, `${troop.definitionId} trained!`);
      }
    }

    // Tick raids
    const allPlots = new Map<string, any>();
    for (const plot of world.plotManager.getAllPlots()) {
      allPlots.set(plot.id, plot);
    }
    const raidResults = raidSystem.tick(
      new Map(world.getAllBuildings().map((b) => [b.id, b])),
      allPlots,
    );
    for (const result of raidResults) {
      // Apply shield to defender
      const defRaid = raidSystem.getRaid(result.raidId);
      if (defRaid) {
        raidSystem.applyShield(defRaid.defenderPlotId, world.tick);
      }
      // Log raid events
      if (defRaid) {
        db.logGameEvent(defRaid.attackerId, "raid", `Raid ${result.attackerWon ? "won" : "lost"}: ${result.destructionPercent}% destruction`, world.tick);
        db.logGameEvent(defRaid.defenderId, "raid", `Base ${result.attackerWon ? "raided" : "defended"}: ${result.destructionPercent}% damage`, world.tick);
      }
      // Notify participants
      for (const [cid, p] of players) {
        if (defRaid && (p.characterId === defRaid.attackerId || p.characterId === defRaid.defenderId)) {
          wsAdapter.send(cid, JSON.stringify({
            type: "raid_result", ...result,
          }));
        }
      }
      // Remove dead troops
      if (defRaid) {
        for (const t of [...defRaid.attackerTroops, ...defRaid.defenderTroops]) {
          if (t.currentHp <= 0) troopSystem.removeTroop(t.id);
        }
      }
    }

    const entities: Array<{
      id: string;
      action: "add" | "update" | "remove";
      data?: Record<string, unknown>;
    }> = [];

    // Characters
    for (const c of world.getAllCharacters()) {
      entities.push({
        id: c.id,
        action: "update",
        data: {
          entityType: "character",
          name: c.name,
          position: c.position,
          animationState: c.animationState,
          spriteId: c.spriteId,
          teamColor: c.teamColor,
          hp: c.stats.currentHp,
          maxHp: c.stats.maxHp,
        },
      });
    }

    // Buildings
    for (const b of world.getAllBuildings()) {
      entities.push({
        id: b.id,
        action: "update",
        data: {
          entityType: "building",
          definitionId: b.definitionId,
          ownerId: b.ownerId,
          position: b.position,
          constructionProgress: b.constructionProgress,
          constructed: b.constructed,
          level: b.level,
          hitPoints: b.hitPoints,
          teamColor: b.teamColor,
        },
      });
    }

    // World objects (resource nodes, decorations)
    for (const o of world.getAllWorldObjects()) {
      entities.push({
        id: o.id,
        action: "update",
        data: {
          entityType: o.type,
          name: o.name,
          position: o.position,
          spriteId: o.spriteId,
          resourceType: o.resourceType,
          resourceAmount: o.resourceAmount,
          depleted: o.depleted,
        },
      });
    }

    // Troops
    for (const t of troopSystem.getAllTroops()) {
      entities.push({
        id: t.id,
        action: "update",
        data: {
          entityType: "troop",
          definitionId: t.definitionId,
          ownerId: t.ownerId,
          position: t.position,
          currentHp: t.currentHp,
          maxHp: t.maxHp,
          teamColor: t.teamColor,
          state: t.state,
          spriteId: `${String(t.teamColor).charAt(0).toUpperCase() + String(t.teamColor).slice(1)}/${t.definitionId.charAt(0).toUpperCase() + t.definitionId.slice(1)}`,
        },
      });
    }

    const state = {
      type: "world_state_delta" as const,
      tick: world.tick,
      gameTime: world.gameTime,
      gameDay: world.gameDay,
      entities,
      events: [],
    };
    wsAdapter.broadcast(JSON.stringify(state));

    // Broadcast trade list every 3 seconds (60 ticks)
    if (world.tick % 60 === 0) {
      broadcastTradeList();
    }

    // Send plot resource updates every second (20 ticks)
    if (world.tick % 20 === 0) {
      for (const [cid, p] of players) {
        const plot = world.plotManager.getPlotByOwner(p.characterId);
        if (plot) {
          wsAdapter.send(cid, JSON.stringify({
            type: "plot_update",
            plotId: plot.id,
            storedResources: plot.storedResources,
            defenseScore: plot.defenseScore,
          }));
        }
      }
    }

    metrics.lastTickDurationMs = performance.now() - tickStart;
  };

  // ─── HTTP server ────────────────────────────────────────────────────────

  const httpServer = createServer((req, res) => {
    // CORS headers
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");

    if (req.method === "OPTIONS") {
      res.writeHead(200);
      res.end();
      return;
    }

    switch (req.url) {
      case "/":
      case "/index.html": {
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(getDebugHTML(wsPort));
        break;
      }
      case "/health": {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          status: "ok",
          uptime: Math.floor((Date.now() - metrics.startTime) / 1000),
          tick: world.tick,
          gameDay: world.gameDay,
          running: gameLoop.isRunning,
        }));
        break;
      }
      case "/api/metrics": {
        const mem = process.memoryUsage();
        metrics.memoryUsageMb = Math.round(mem.heapUsed / 1024 / 1024);
        metrics.agentCount = cognitionScheduler.agentCount;

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          uptime: Math.floor((Date.now() - metrics.startTime) / 1000),
          tick: world.tick,
          gameTime: world.gameTime,
          gameDay: world.gameDay,
          tickRate: gameLoop.tickRate,
          lastTickDurationMs: metrics.lastTickDurationMs,
          connectedPlayers: metrics.connectedPlayers,
          agentCount: metrics.agentCount,
          totalCharacters: world.getAllCharacters().length,
          llmCallCount: metrics.llmCallCount,
          wsMessageCount: metrics.wsMessageCount,
          memoryUsageMb: metrics.memoryUsageMb,
          heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
          rssMb: Math.round(mem.rss / 1024 / 1024),
        }));
        break;
      }
      case "/api/status": {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({
          tick: world.tick,
          gameTime: world.gameTime,
          gameDay: world.gameDay,
          characters: world.getAllCharacters().map((c) => ({
            id: c.id,
            name: c.name,
            position: c.position,
            animationState: c.animationState,
            spriteId: c.spriteId,
            teamColor: c.teamColor,
          })),
          running: gameLoop.isRunning,
        }));
        break;
      }
      default: {
        res.writeHead(404);
        res.end("Not found");
      }
    }
  });

  httpServer.listen(httpPort, () => {
    console.log(`Debug UI: http://localhost:${httpPort}`);
    console.log(`Health: http://localhost:${httpPort}/health`);
    console.log(`Metrics: http://localhost:${httpPort}/api/metrics`);
  });

  // ─── Auto-save ──────────────────────────────────────────────────────────

  const AUTO_SAVE_INTERVAL_MS = 60_000; // 60 seconds
  const autoSaveTimer = setInterval(() => {
    try {
      worldStore.save(world);
      // Save agent memories
      for (const [agentId, stream] of cognitionScheduler.getAllMemoryStreams()) {
        memoryStore.saveMemories(agentId, stream.getAll());
      }
      // Save agent states
      for (const [agentId, state] of cognitionScheduler.getAllAgentStates()) {
        memoryStore.saveAgentState(state);
      }
      console.log(`Auto-saved world at tick ${world.tick} (day ${world.gameDay})`);
    } catch (err) {
      console.error("Auto-save failed:", err);
    }
  }, AUTO_SAVE_INTERVAL_MS);

  // Rate limiter cleanup
  const cleanupTimer = setInterval(() => rateLimiter.cleanup(), 60_000);

  // ─── Start ──────────────────────────────────────────────────────────────

  gameLoop.start();
  cognitionScheduler.start();
  console.log(`Super World Server running. Tick rate: ${gameLoop.tickRate} TPS`);

  // ─── Graceful shutdown ──────────────────────────────────────────────────

  const shutdown = async () => {
    console.log("Shutting down...");
    gameLoop.stop();
    cognitionScheduler.stop();
    clearInterval(autoSaveTimer);
    clearInterval(cleanupTimer);

    // Final save
    try {
      worldStore.save(world);
      for (const [agentId, stream] of cognitionScheduler.getAllMemoryStreams()) {
        memoryStore.saveMemories(agentId, stream.getAll());
      }
      for (const [agentId, state] of cognitionScheduler.getAllAgentStates()) {
        memoryStore.saveAgentState(state);
      }
      console.log("Final save complete");
    } catch (err) {
      console.error("Final save failed:", err);
    }

    db.close();
    await wsAdapter.shutdown();
    httpServer.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

// ─── NPC Registration ───────────────────────────────────────────────────────

function registerNPCsForCognition(
  world: World,
  scheduler: CognitionScheduler,
  memoryStore: MemoryStore,
): void {
  const npcProfiles: Array<{
    characterId: string;
    profile: AgentProfile;
  }> = [
    {
      characterId: "npc-merchant",
      profile: {
        id: "merchant-profile",
        name: "Elara the Merchant",
        backstory: "A shrewd trader who traveled from the eastern ports. She values fair deals but always ensures a profit.",
        traits: ["shrewd", "friendly", "ambitious", "social"],
        archetype: "merchant",
        autonomy: "full_auto",
        goals: ["Become the wealthiest merchant in the settlement", "Establish trade routes with all neighbors"],
        lifestyle: "Wakes early to set up shop. Spends mornings trading, afternoons sourcing goods, evenings counting profits.",
      },
    },
    {
      characterId: "npc-guard",
      profile: {
        id: "guard-profile",
        name: "Captain Bron",
        backstory: "A veteran soldier who chose to guard this settlement after years of campaigning. Loyal and stoic.",
        traits: ["disciplined", "protective", "cautious", "honorable"],
        archetype: "warrior",
        autonomy: "full_auto",
        goals: ["Keep the settlement safe from all threats", "Train new recruits"],
        lifestyle: "Patrols the perimeter at dawn and dusk. Trains during midday. Rests briefly at night.",
      },
    },
    {
      characterId: "npc-scholar",
      profile: {
        id: "scholar-profile",
        name: "Mira the Scholar",
        backstory: "A curious scholar researching ancient ruins near the settlement. She seeks knowledge above all else.",
        traits: ["curious", "introverted", "meticulous", "kind"],
        archetype: "scholar",
        autonomy: "full_auto",
        goals: ["Uncover the secrets of the ancient ruins", "Build the finest library in the land"],
        lifestyle: "Studies in the morning, explores ruins in the afternoon, writes findings in the evening.",
      },
    },
  ];

  for (const { characterId, profile } of npcProfiles) {
    const character = world.getCharacter(characterId);
    if (!character) continue;

    // Try to load saved state
    const savedState = memoryStore.loadAgentState(characterId);

    const cognitive: AgentCognitiveState = savedState?.cognitive ?? {
      dailyPlan: [],
      hourlyPlan: [],
      currentPlanIndex: 0,
      currentAction: "idle",
      currentAddress: [],
      currentEmoji: "",
      importanceAccumulator: 0,
      lastReflectionTick: 0,
      lastPlanTick: 0,
      conversationCooldowns: {},
      inConversation: false,
    };

    const agentState: AgentState = {
      profile: savedState?.profile ?? profile,
      cognitive,
      characterId,
    };

    scheduler.registerAgent(agentState);

    // Restore memories if any
    const savedMemories = memoryStore.loadMemories(characterId);
    if (savedMemories.length > 0) {
      const stream = scheduler.getMemoryStream(characterId);
      if (stream) {
        for (const mem of savedMemories) {
          stream.add(mem);
        }
      }
      console.log(`Restored ${savedMemories.length} memories for ${profile.name}`);
    }

    console.log(`Registered NPC for cognition: ${profile.name} (${profile.archetype})`);
  }
}

// ─── Command Handler ────────────────────────────────────────────────────────

function handleParsedCommand(
  parsed: ParsedCommand,
  character: Character,
  player: ConnectedPlayer,
  world: World,
  wsAdapter: WebSocketAdapter,
  gameLoop: GameLoop,
): void {
  const notify = (msg: string, category = "info") => {
    wsAdapter.send(
      player.clientId,
      JSON.stringify({ type: "notification", category, text: msg, tick: world.tick }),
    );
  };

  switch (parsed.type) {
    case "move": {
      const dirMap: Record<string, { col: number; row: number }> = {
        north: { col: 0, row: -3 }, south: { col: 0, row: 3 },
        east: { col: 3, row: 0 }, west: { col: -3, row: 0 },
        up: { col: 0, row: -3 }, down: { col: 0, row: 3 },
        left: { col: -3, row: 0 }, right: { col: 3, row: 0 },
      };
      const dir = dirMap[parsed.target.toLowerCase()];
      if (dir) {
        const target = {
          col: Math.max(0, Math.min(63, character.position.col + dir.col)),
          row: Math.max(0, Math.min(63, character.position.row + dir.row)),
        };
        const path = findPath(world.grid, character.position, target);
        if (path.length > 1) {
          character.setPath(path);
          character.animationState = "walking";
          notify(`Walking ${parsed.target}...`);
        } else {
          character.position = target;
          world.spatialIndex.updateEntityPosition(character.id, target);
          notify(`Moved to (${target.col}, ${target.row})`);
        }
      } else {
        const allChars = world.getAllCharacters();
        const target = allChars.find(
          (c) => c.id !== character.id &&
            c.name.toLowerCase().includes(parsed.target.toLowerCase()),
        );
        if (target) {
          const path = findPath(world.grid, character.position, target.position);
          if (path.length > 1) {
            character.setPath(path);
            character.animationState = "walking";
            notify(`Walking to ${target.name}...`);
          } else {
            notify(`Already near ${target.name}`);
          }
        } else {
          const newCol = Math.max(0, Math.min(63, character.position.col + (Math.random() > 0.5 ? 2 : -2)));
          const newRow = Math.max(0, Math.min(63, character.position.row + (Math.random() > 0.5 ? 2 : -2)));
          character.position = { col: Math.round(newCol), row: Math.round(newRow) };
          world.spatialIndex.updateEntityPosition(character.id, character.position);
          notify(`Exploring toward "${parsed.target}"... now at (${character.position.col}, ${character.position.row})`);
        }
      }
      break;
    }
    case "build": {
      const plot =
        world.plotManager.getPlotByOwner(character.id) ??
        world.createPlot(character.id, character.position);
      const building = world.placeBuilding(
        parsed.buildingType.toLowerCase().replace(/\s+/g, "_"),
        character.id,
        plot.id,
        character.position,
        character.teamColor,
      );
      if (building) {
        character.animationState = "building";
        notify(`Started building ${parsed.buildingType}! Construction in progress...`);
      } else {
        notify(
          `Can't build "${parsed.buildingType}" here. Available: farm, mine, lumberyard, hearth, homestead, watchtower, barracks, library, workshop, forge`,
          "warning",
        );
      }
      break;
    }
    case "gather": {
      gameLoop.queueDecision(character.id, {
        type: "gather",
        targetPosition: character.position,
        description: `Gather ${parsed.resourceType}`,
      });
      notify(`Gathering ${parsed.resourceType}...`);
      break;
    }
    case "craft": {
      gameLoop.queueDecision(character.id, {
        type: "craft",
        targetEntityId: parsed.recipe.toLowerCase().replace(/\s+/g, "_"),
        targetPosition: character.position,
        description: `Craft ${parsed.recipe}`,
      });
      notify(`Crafting ${parsed.recipe}...`);
      break;
    }
    case "talk": {
      const allChars = world.getAllCharacters();
      const target = allChars.find(
        (c) => c.id !== character.id &&
          c.name.toLowerCase().includes(parsed.targetName.toLowerCase()),
      );
      if (target) {
        gameLoop.queueDecision(character.id, {
          type: "talk",
          targetEntityId: target.id,
          targetPosition: target.position,
          description: `Talk to ${target.name}`,
        });
        notify(`Talking to ${target.name}...`);
      } else {
        notify(`Can't find "${parsed.targetName}" nearby`, "warning");
      }
      break;
    }
    case "attack": {
      const allChars = world.getAllCharacters();
      const target = allChars.find(
        (c) => c.id !== character.id &&
          c.name.toLowerCase().includes(parsed.targetName.toLowerCase()),
      );
      if (target) {
        gameLoop.queueDecision(character.id, {
          type: "fight",
          targetEntityId: target.id,
          targetPosition: target.position,
          description: `Attack ${target.name}`,
        });
        notify(`Attacking ${target.name}!`, "combat");
      } else {
        notify(`Can't find "${parsed.targetName}" to attack`, "warning");
      }
      break;
    }
    case "trade": {
      notify(
        `${parsed.action === "buy" ? "Buying" : "Selling"} ${parsed.quantity ?? 1}x ${parsed.item}...`,
        "economy",
      );
      break;
    }
    case "status": {
      const pos = character.position;
      const nearby = world
        .getCharactersInRadius(pos, 5)
        .filter((c) => c.id !== character.id);
      notify(
        `${character.name} | Pos: (${pos.col}, ${pos.row}) | State: ${character.animationState} | Nearby: ${nearby.length > 0 ? nearby.map((c) => c.name).join(", ") : "nobody"}`,
      );
      break;
    }
    case "explore": {
      const newCol = Math.max(0, Math.min(63, character.position.col + Math.floor(Math.random() * 10 - 5)));
      const newRow = Math.max(0, Math.min(63, character.position.row + Math.floor(Math.random() * 10 - 5)));
      character.position = { col: newCol, row: newRow };
      world.spatialIndex.updateEntityPosition(character.id, character.position);
      character.animationState = "walking";
      notify(`Exploring${parsed.area ? " " + parsed.area : ""}... moved to (${newCol}, ${newRow})`);
      break;
    }
    case "rest": {
      gameLoop.queueDecision(character.id, {
        type: "rest",
        targetPosition: character.position,
        description: "Rest and recover",
      });
      notify("Resting...");
      break;
    }
    case "defend": {
      character.animationState = "idle";
      notify("Defending position!");
      break;
    }
    case "help": {
      notify(
        "Commands: go <direction/name> | build <type> | gather <resource> | craft <item> | talk to <name> | attack <name> | buy/sell <item> | status | explore | rest | help",
      );
      break;
    }
    case "unknown": {
      notify(`Unknown command: "${parsed.rawText}". Type "help" for available commands.`, "warning");
      break;
    }
  }
}

// ─── Starter World Setup ────────────────────────────────────────────────────

function setupStarterWorld(world: World): void {
  // ─── NPCs with plots and starter resources ────────────────────────
  const npcs: Array<{
    id: string; name: string; pos: { col: number; row: number };
    sprite: string; profileId: string; teamColor: "blue" | "red" | "purple";
  }> = [
    { id: "npc-merchant", name: "Elara the Merchant", pos: { col: 10, row: 10 }, sprite: "Blue/Pawn", profileId: "merchant-profile", teamColor: "blue" },
    { id: "npc-guard", name: "Captain Bron", pos: { col: 15, row: 8 }, sprite: "Red/Warrior", profileId: "guard-profile", teamColor: "red" },
    { id: "npc-scholar", name: "Mira the Scholar", pos: { col: 40, row: 40 }, sprite: "Purple/Monk", profileId: "scholar-profile", teamColor: "purple" },
  ];

  for (const npc of npcs) {
    const char = new Character(npc.id, npc.name, npc.pos);
    char.spriteId = npc.sprite;
    char.agentProfileId = npc.profileId;
    char.teamColor = npc.teamColor;
    world.addCharacter(char);

    // Give each NPC a plot with starter resources
    const plot = world.createPlot(npc.id, npc.pos);
    char.plotId = plot.id;
    plot.storedResources = { wood: 60, stone: 40, metal: 10, food: 20 };
  }

  // ─── Resource nodes spread across the map ─────────────────────────
  const resources: Array<[string, string, { col: number; row: number }, string, number, string]> = [
    ["tree-1", "Oak Tree", { col: 5, row: 5 }, "wood", 10, "Tree"],
    ["tree-2", "Pine Tree", { col: 7, row: 3 }, "wood", 8, "Tree"],
    ["tree-3", "Birch Tree", { col: 35, row: 28 }, "wood", 8, "Tree"],
    ["tree-4", "Willow Tree", { col: 40, row: 35 }, "wood", 12, "Tree"],
    ["tree-5", "Cedar Tree", { col: 12, row: 12 }, "wood", 10, "Tree"],
    ["tree-6", "Elm Tree", { col: 18, row: 5 }, "wood", 8, "Tree"],
    ["tree-7", "Maple Tree", { col: 42, row: 42 }, "wood", 10, "Tree"],
    ["rock-1", "Stone Boulder", { col: 12, row: 15 }, "stone", 15, "Rock"],
    ["rock-2", "Granite Rock", { col: 45, row: 20 }, "stone", 10, "Rock"],
    ["rock-3", "Limestone", { col: 8, row: 8 }, "stone", 12, "Rock"],
    ["rock-4", "Slate Outcrop", { col: 38, row: 38 }, "stone", 10, "Rock"],
    ["mine-1", "Iron Vein", { col: 25, row: 25 }, "metal", 20, "Mine"],
    ["mine-2", "Copper Deposit", { col: 18, row: 12 }, "metal", 15, "Mine"],
    ["gold-1", "Gold Deposit", { col: 50, row: 50 }, "coin", 30, "Gold"],
    ["berry-1", "Berry Bush", { col: 13, row: 9 }, "food", 8, "Bush"],
    ["berry-2", "Wild Wheat", { col: 43, row: 38 }, "food", 10, "Crop"],
  ];

  for (const [id, name, pos, type, amount, sprite] of resources) {
    world.addWorldObject(createResourceNode(id, name, pos, type as ResourceType, amount, sprite));
  }

  console.log(
    `Starter world created: ${world.getAllCharacters().length} NPCs, ${resources.length} resources, 64x64 map`,
  );
}
