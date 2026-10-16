extends Node2D
## Main scene — wires world events to UI panels.

@onready var world_node: Node2D = $World
@onready var entity_info: PanelContainer = $EntityInfo
@onready var build_menu: PanelContainer = $BuildMenu
@onready var train_menu: PanelContainer = $TrainMenu
@onready var raid_panel: PanelContainer = $RaidPanel
@onready var trade_panel: PanelContainer = $TradePanel
@onready var agent_panel: PanelContainer = $AgentPanel

## Military buildings that can train troops.
const MILITARY_BUILDINGS: Array = ["barracks", "archery_range", "monastery", "homestead"]
## Market buildings that open the trade panel.
const MARKET_BUILDINGS: Array = ["market_stall"]

func _ready() -> void:
	world_node.entity_clicked.connect(_on_entity_clicked)
	build_menu.building_selected.connect(_on_building_selected)

func _on_entity_clicked(entity_id: String) -> void:
	var data = GameManager.get_entity(entity_id)
	if data.is_empty():
		return

	var entity_type = data.get("entityType", "character")

	# Character clicks
	if entity_type == "character":
		agent_panel.show_for_character(entity_id)
		return

	# Building clicks
	if entity_type == "building":
		var def_id: String = data.get("definitionId", "")
		var owner: String = data.get("ownerId", "")
		var constructed: bool = data.get("constructed", false)

		if owner == Network.my_character_id and constructed:
			# Military building → training menu
			if def_id in MILITARY_BUILDINGS:
				train_menu.show_for_building(entity_id, def_id)
				return
			# Market building → trade panel
			if def_id in MARKET_BUILDINGS:
				trade_panel.show_panel()
				return

	# Otherwise show info popup
	entity_info.show_entity(entity_id)

func _on_building_selected(def_id: String) -> void:
	world_node.enter_placement_mode(def_id)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed:
		if event.keycode == KEY_B:
			build_menu.toggle()
			get_viewport().set_input_as_handled()
		elif event.keycode == KEY_T:
			trade_panel.show_panel()
			get_viewport().set_input_as_handled()
