extends PanelContainer
## Agent detail panel — shows stats, current action, and alliance info for own character.

@onready var title_label: Label = $VBox/TitleLabel
@onready var info_label: RichTextLabel = $VBox/InfoLabel
@onready var alliance_section: VBoxContainer = $VBox/AllianceSection
@onready var alliance_label: Label = $VBox/AllianceSection/AllianceLabel
@onready var create_alliance_btn: Button = $VBox/AllianceSection/CreateAllianceBtn
@onready var leave_alliance_btn: Button = $VBox/AllianceSection/LeaveAllianceBtn
@onready var alliance_name_input: LineEdit = $VBox/AllianceSection/AllianceNameInput
@onready var close_btn: Button = $VBox/CloseBtn

var _character_id: String = ""

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(func(): visible = false)
	create_alliance_btn.pressed.connect(_create_alliance)
	leave_alliance_btn.pressed.connect(_leave_alliance)
	GameManager.connect("alliance_updated", _on_alliance_updated)

func show_for_character(char_id: String) -> void:
	_character_id = char_id
	var data = GameManager.get_entity(char_id)
	if data.is_empty():
		return

	var char_name: String = data.get("name", "Unknown")
	title_label.text = char_name

	var is_own: bool = (char_id == Network.my_character_id)

	# Build info text
	var text: String = ""
	var team: String = data.get("teamColor", "blue")
	var anim: String = data.get("animationState", "idle")
	var hp = data.get("hp", 0)
	var max_hp = data.get("maxHp", 0)
	var sprite_id: String = data.get("spriteId", "Blue/Pawn")
	var unit_type = sprite_id.split("/")[-1] if "/" in sprite_id else sprite_id

	text += "[b]Type:[/b] %s\n" % unit_type
	text += "[b]Team:[/b] %s\n" % team.capitalize()
	text += "[b]Action:[/b] %s\n" % anim.capitalize()
	if max_hp is float or max_hp is int:
		if int(max_hp) > 0:
			text += "[b]HP:[/b] %d / %d\n" % [int(hp), int(max_hp)]

	var pos_data: Dictionary = data.get("position", {})
	text += "[b]Position:[/b] (%d, %d)\n" % [int(pos_data.get("col", 0)), int(pos_data.get("row", 0))]

	if is_own:
		text += "\n[b]Resources:[/b]\n"
		var r = GameManager.player_resources
		text += "  Wood: %d  Stone: %d  Metal: %d\n" % [int(r.get("wood", 0)), int(r.get("stone", 0)), int(r.get("metal", 0))]
		text += "  Food: %d  Coin: %d  Essence: %d\n" % [int(r.get("food", 0)), int(r.get("coin", 0)), int(r.get("essence", 0))]

		text += "\n[b]Buildings:[/b] %d\n" % GameManager.count_player_buildings()

	info_label.text = text

	# Alliance section (only for own character)
	alliance_section.visible = is_own
	if is_own:
		_update_alliance_display()

	visible = true

func _update_alliance_display() -> void:
	var alliance = GameManager.current_alliance
	if alliance.is_empty():
		alliance_label.text = "No alliance"
		create_alliance_btn.visible = true
		alliance_name_input.visible = true
		leave_alliance_btn.visible = false
	else:
		var name: String = alliance.get("name", "???")
		var members: Array = alliance.get("memberIds", [])
		alliance_label.text = "Alliance: %s (%d members)" % [name, members.size()]
		create_alliance_btn.visible = false
		alliance_name_input.visible = false
		leave_alliance_btn.visible = true

func _create_alliance() -> void:
	var name = alliance_name_input.text.strip_edges()
	if name == "":
		return
	Network.send_message({
		"type": "alliance_create",
		"name": name,
	})
	alliance_name_input.text = ""

func _leave_alliance() -> void:
	Network.send_message({
		"type": "alliance_leave",
	})

func _on_alliance_updated() -> void:
	if visible and _character_id == Network.my_character_id:
		_update_alliance_display()
