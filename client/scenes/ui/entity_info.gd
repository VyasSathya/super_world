extends PanelContainer
## Popup showing info about a clicked entity.

@onready var title_label: Label = $VBox/TitleLabel
@onready var info_label: RichTextLabel = $VBox/InfoLabel
@onready var upgrade_btn: Button = $VBox/ButtonRow/UpgradeBtn
@onready var demolish_btn: Button = $VBox/ButtonRow/DemolishBtn
@onready var close_btn: Button = $VBox/ButtonRow/CloseBtn

var _current_entity_id: String = ""
var _current_entity_type: String = ""

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(_close)
	upgrade_btn.pressed.connect(_on_upgrade)
	demolish_btn.pressed.connect(_on_demolish)

func show_entity(entity_id: String) -> void:
	_current_entity_id = entity_id
	var data = GameManager.get_entity(entity_id)
	if data.is_empty():
		return

	_current_entity_type = data.get("entityType", "character")

	match _current_entity_type:
		"character":
			_show_character_info(data)
		"building":
			_show_building_info(data)
		"resource_node":
			_show_resource_info(data)

	visible = true

func _show_character_info(data: Dictionary) -> void:
	title_label.text = data.get("name", "Unknown")
	upgrade_btn.visible = false
	demolish_btn.visible = false

	var hp = data.get("hp", 0)
	var max_hp = data.get("maxHp", 0)
	var anim = data.get("animationState", "idle")
	var team = data.get("teamColor", "unknown")
	var sprite_id: String = data.get("spriteId", "")
	var unit_type = sprite_id.split("/")[-1] if "/" in sprite_id else sprite_id

	info_label.text = ""
	info_label.append_text("[b]Type:[/b] %s\n" % unit_type)
	info_label.append_text("[b]Team:[/b] %s\n" % team.capitalize())
	info_label.append_text("[b]Action:[/b] %s\n" % anim)
	if max_hp > 0:
		info_label.append_text("[b]HP:[/b] %d / %d\n" % [hp, max_hp])

func _show_building_info(data: Dictionary) -> void:
	var def_id: String = data.get("definitionId", "unknown")
	title_label.text = def_id.replace("_", " ").capitalize()

	var is_mine = (data.get("ownerId", "") == Network.my_character_id)
	upgrade_btn.visible = is_mine
	demolish_btn.visible = is_mine

	var level = data.get("level", 1)
	var constructed = data.get("constructed", false)
	var progress = data.get("constructionProgress", 0.0)
	var hp = data.get("hitPoints", 0)

	info_label.text = ""
	info_label.append_text("[b]Level:[/b] %d\n" % level)
	if constructed:
		info_label.append_text("[b]Status:[/b] Active\n")
	else:
		info_label.append_text("[b]Status:[/b] Building (%d%%)\n" % int(progress * 100))
	info_label.append_text("[b]HP:[/b] %d\n" % hp)
	info_label.append_text("[b]Owner:[/b] %s\n" % ("You" if is_mine else data.get("ownerId", "?")))

func _show_resource_info(data: Dictionary) -> void:
	title_label.text = data.get("name", "Resource")
	upgrade_btn.visible = false
	demolish_btn.visible = false

	var res_type = data.get("resourceType", "unknown")
	var amount = data.get("resourceAmount", 0)
	var depleted = data.get("depleted", false)

	info_label.text = ""
	info_label.append_text("[b]Resource:[/b] %s\n" % str(res_type).capitalize())
	info_label.append_text("[b]Amount:[/b] %d\n" % amount)
	if depleted:
		info_label.append_text("[color=red][b]DEPLETED[/b][/color]\n")

func _on_upgrade() -> void:
	if _current_entity_id != "":
		Network.send_message({
			"type": "player_upgrade",
			"buildingId": _current_entity_id,
		})

func _on_demolish() -> void:
	if _current_entity_id != "":
		Network.send_message({
			"type": "player_demolish",
			"buildingId": _current_entity_id,
		})
		_close()

func _close() -> void:
	visible = false
	_current_entity_id = ""
