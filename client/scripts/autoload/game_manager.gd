extends Node
## Global game state singleton.

## Current game tick from server.
var tick: int = 0
## In-game time (0-24 hours).
var game_time: float = 0.0
## In-game day number.
var game_day: int = 0

## All known entities from server (id -> data dict).
var entities: Dictionary = {}
## Player's plot resources.
var player_resources: Dictionary = {
	"wood": 0, "stone": 0, "metal": 0, "food": 0,
	"coin": 0, "essence": 0,
}
## Player's plot defense score.
var plot_defense: int = 0
## Population: current / max.
var population: int = 0
var population_max: int = 0

## Notifications log.
var notifications: Array[String] = []
## Open trade offers from server.
var trade_offers: Array = []
## Current alliance data.
var current_alliance: Dictionary = {}

signal entity_updated(id: String, data: Dictionary)
signal entity_removed(id: String)
signal notification_received(text: String, category: String)
signal world_state_updated
signal resources_updated
signal building_updated(building_id: String, data: Dictionary)
signal trade_list_updated
signal chat_bubble_received(character_id: String, message: String)
signal alliance_updated
signal welcome_back_received(data: Dictionary)

func _ready() -> void:
	Network.message_received.connect(_on_message)

func _on_message(type: String, data: Dictionary) -> void:
	match type:
		"world_state_delta":
			tick = data.get("tick", tick)
			game_time = data.get("gameTime", game_time)
			game_day = data.get("gameDay", game_day)

			var ents: Array = data.get("entities", [])
			for ent in ents:
				var id: String = ent.get("id", "")
				var action: String = ent.get("action", "update")
				if action == "remove":
					entities.erase(id)
					entity_removed.emit(id)
				else:
					var ent_data: Dictionary = ent.get("data", {})
					ent_data["id"] = id
					entities[id] = ent_data
					entity_updated.emit(id, ent_data)

			world_state_updated.emit()

		"notification":
			var text: String = data.get("text", "")
			var category: String = data.get("category", "info")
			notifications.append("[%s] %s" % [category.to_upper(), text])
			if notifications.size() > 50:
				notifications.pop_front()
			notification_received.emit(text, category)

		"building_update":
			var building_id: String = data.get("buildingId", "")
			building_updated.emit(building_id, data)

		"plot_update":
			var res: Dictionary = data.get("storedResources", {})
			for key in res:
				player_resources[key] = res[key]
			plot_defense = int(data.get("defenseScore", 0))
			resources_updated.emit()

		"trade_list":
			trade_offers = data.get("offers", [])
			trade_list_updated.emit()

		"chat_bubble":
			var char_id: String = data.get("characterId", "")
			var chat_msg: String = data.get("message", "")
			if char_id != "" and chat_msg != "":
				chat_bubble_received.emit(char_id, chat_msg)

		"alliance_update":
			var alliance_data: Dictionary = data.get("alliance", {})
			if alliance_data == null:
				current_alliance = {}
			else:
				current_alliance = alliance_data
			alliance_updated.emit()

		"welcome_back":
			welcome_back_received.emit(data)

## Get all entities of a specific type.
func get_entities_by_type(entity_type: String) -> Array:
	var result: Array = []
	for id in entities:
		if entities[id].get("entityType", "character") == entity_type:
			result.append(entities[id])
	return result

## Get entity data by ID.
func get_entity(id: String) -> Dictionary:
	return entities.get(id, {})

## Count buildings owned by the player.
func count_player_buildings() -> int:
	var count: int = 0
	for id in entities:
		var ent = entities[id]
		if ent.get("entityType", "") == "building":
			if ent.get("ownerId", "") == Network.my_character_id:
				count += 1
	return count
