extends CanvasLayer
## HUD overlay — resource bar, notifications, command input, minimap.

@onready var status_label: Label = $TopBar/StatusLabel
@onready var notification_log: RichTextLabel = $NotificationPanel/NotificationLog
@onready var command_input: LineEdit = $CommandBar/CommandInput
@onready var connection_label: Label = $TopBar/ConnectionLabel

# Resource labels
@onready var wood_label: Label = $ResourceBar/WoodCount
@onready var stone_label: Label = $ResourceBar/StoneCount
@onready var metal_label: Label = $ResourceBar/MetalCount
@onready var food_label: Label = $ResourceBar/FoodCount
@onready var coin_label: Label = $ResourceBar/CoinCount

# Minimap
@onready var minimap: TextureRect = $Minimap

var _minimap_image: Image
var _minimap_texture: ImageTexture
var _unread_count: int = 0

func _ready() -> void:
	GameManager.notification_received.connect(_on_notification)
	GameManager.world_state_updated.connect(_on_world_updated)
	GameManager.resources_updated.connect(_on_resources_updated)
	Network.connected.connect(func(): connection_label.text = "ONLINE")
	Network.disconnected.connect(func(): connection_label.text = "OFFLINE")

	command_input.text_submitted.connect(_on_command_submitted)
	connection_label.text = "CONNECTING..."

	# Initialize minimap
	_minimap_image = Image.create(128, 128, false, Image.FORMAT_RGBA8)
	_minimap_texture = ImageTexture.create_from_image(_minimap_image)
	minimap.texture = _minimap_texture

func _on_world_updated() -> void:
	var time_hours = int(GameManager.game_time)
	var time_mins = int(fmod(GameManager.game_time * 60, 60))
	var time_str: String
	if time_hours >= 6 and time_hours < 18:
		time_str = "Day"
	else:
		time_str = "Night"
	status_label.text = "Day %d  %02d:%02d (%s)  |  Tick %d" % [
		GameManager.game_day,
		time_hours,
		time_mins,
		time_str,
		GameManager.tick,
	]

	# Update minimap every 20 ticks (~1 second)
	if GameManager.tick % 20 == 0:
		_update_minimap()

func _on_resources_updated() -> void:
	_update_resource_display()

func _update_resource_display() -> void:
	var r = GameManager.player_resources
	wood_label.text = str(int(r.get("wood", 0)))
	stone_label.text = str(int(r.get("stone", 0)))
	metal_label.text = str(int(r.get("metal", 0)))
	food_label.text = str(int(r.get("food", 0)))
	coin_label.text = str(int(r.get("coin", 0)))

func _on_notification(text: String, category: String) -> void:
	var color: String = "white"
	match category:
		"warning": color = "yellow"
		"combat": color = "red"
		"economy": color = "green"
		"social": color = "cyan"
		"quest": color = "magenta"
		"info": color = "white"

	notification_log.append_text("[color=%s]%s[/color]\n" % [color, text])

	# Track unread notifications
	_unread_count += 1
	connection_label.text = "ONLINE (%d)" % _unread_count if _unread_count > 0 else "ONLINE"

	# Auto-scroll
	await get_tree().process_frame
	notification_log.scroll_to_line(notification_log.get_line_count())

func _on_command_submitted(text: String) -> void:
	if text.strip_edges() == "":
		return

	var trimmed = text.strip_edges()

	# Chat commands — send as chat bubble
	if trimmed.begins_with("/say ") or trimmed.begins_with("/chat "):
		var chat_text = trimmed.substr(trimmed.find(" ") + 1)
		Network.send_message({"type": "player_chat", "message": chat_text})
		notification_log.append_text("[color=cyan]You: %s[/color]\n" % chat_text)
	else:
		Network.send_command(trimmed)
		notification_log.append_text("[color=gray]> %s[/color]\n" % trimmed)

	command_input.text = ""

func _unhandled_input(event: InputEvent) -> void:
	# Focus command input on Enter or /
	if event is InputEventKey and event.pressed:
		if event.keycode == KEY_ENTER or event.keycode == KEY_SLASH:
			if not command_input.has_focus():
				command_input.grab_focus()
				if event.keycode == KEY_SLASH:
					command_input.text = ""
				get_viewport().set_input_as_handled()
		elif event.keycode == KEY_ESCAPE:
			command_input.release_focus()

	# WASD movement (when command input not focused)
	if event is InputEventKey and event.pressed and not command_input.has_focus():
		match event.keycode:
			KEY_W: Network.send_command("go north")
			KEY_S: Network.send_command("go south")
			KEY_A: Network.send_command("go west")
			KEY_D: Network.send_command("go east")
			KEY_B: _toggle_build_menu()

func _toggle_build_menu() -> void:
	# Delegated to main.gd via B key handling
	pass

func _update_minimap() -> void:
	# Clear to dark green
	_minimap_image.fill(Color(0.15, 0.3, 0.15))

	# Scale: 64 world tiles -> 128 minimap pixels = 2px per tile
	var scale = 128.0 / 64.0

	# Draw entities
	for id in GameManager.entities:
		var ent = GameManager.entities[id]
		var entity_type = ent.get("entityType", "character")
		var pos = ent.get("position", {})
		var px = int(pos.get("col", 0) * scale)
		var py = int(pos.get("row", 0) * scale)
		px = clampi(px, 0, 127)
		py = clampi(py, 0, 127)

		var color: Color
		match entity_type:
			"character":
				var team = ent.get("teamColor", "blue")
				match team:
					"blue": color = Color(0.3, 0.5, 1.0)
					"red": color = Color(1.0, 0.3, 0.3)
					"purple": color = Color(0.7, 0.3, 0.9)
					"yellow": color = Color(1.0, 0.9, 0.3)
					_: color = Color(0.7, 0.7, 0.7)
				# Draw 3x3 dot for characters
				for dx in range(-1, 2):
					for dy in range(-1, 2):
						var nx = clampi(px + dx, 0, 127)
						var ny = clampi(py + dy, 0, 127)
						_minimap_image.set_pixel(nx, ny, color)
			"building":
				color = Color(0.8, 0.6, 0.3)
				# Draw 4x4 block for buildings
				for dx in range(0, 4):
					for dy in range(0, 4):
						var nx = clampi(px + dx, 0, 127)
						var ny = clampi(py + dy, 0, 127)
						_minimap_image.set_pixel(nx, ny, color)
			"resource_node":
				color = Color(0.2, 0.7, 0.2)
				# Draw 2x2 dot
				for dx in range(0, 2):
					for dy in range(0, 2):
						var nx = clampi(px + dx, 0, 127)
						var ny = clampi(py + dy, 0, 127)
						_minimap_image.set_pixel(nx, ny, color)

	# Highlight player position
	if Network.my_character_id != "" and Network.my_character_id in GameManager.entities:
		var pent = GameManager.entities[Network.my_character_id]
		var ppos = pent.get("position", {})
		var ppx = int(ppos.get("col", 0) * scale)
		var ppy = int(ppos.get("row", 0) * scale)
		for dx in range(-2, 3):
			for dy in range(-2, 3):
				var nx = clampi(ppx + dx, 0, 127)
				var ny = clampi(ppy + dy, 0, 127)
				_minimap_image.set_pixel(nx, ny, Color(1.0, 1.0, 1.0))

	_minimap_texture.update(_minimap_image)
