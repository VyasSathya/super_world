extends Node2D
## Main world scene — renders characters, buildings, resources, and handles camera.

const TILE_SIZE: int = 32
const WORLD_TILES: int = 64

@onready var camera: Camera2D = $Camera2D
@onready var entities_node: Node2D = $Entities
@onready var buildings_node: Node2D = $Buildings
@onready var resources_node: Node2D = $Resources
@onready var ground: ColorRect = $Ground
@onready var day_night: CanvasModulate = $DayNightOverlay

var character_scene: PackedScene = preload("res://scenes/entities/character.tscn")
var building_scene: PackedScene = preload("res://scenes/buildings/building.tscn")

## Active nodes by entity type.
var _char_nodes: Dictionary = {}
var _building_nodes: Dictionary = {}
var _resource_nodes: Dictionary = {}
var _troop_nodes: Dictionary = {}

## Camera state.
var _zoom_level: float = 1.0
var _dragging: bool = false
var _drag_start: Vector2 = Vector2.ZERO
var _following_player: bool = true

## Placement mode state.
var _placement_mode: bool = false
var _placement_def_id: String = ""
var _placement_ghost: Sprite2D = null

## Resource sprite mappings.
const RESOURCE_SPRITES: Dictionary = {
	"Tree": "res://assets/tiny_swords/Terrain/Resources/Wood/Trees/Tree1.png",
	"Rock": "res://assets/tiny_swords/Terrain/Resources/Gold/Gold Stones/Gold Stone 1.png",
	"Mine": "res://assets/tiny_swords/Terrain/Resources/Gold/Gold Stones/Gold Stone 3.png",
	"Gold": "res://assets/tiny_swords/Terrain/Resources/Gold/Gold Resource/Gold_Resource.png",
	"Bush": "res://assets/tiny_swords/Terrain/Decorations/Bushes/Bushe1.png",
	"Crop": "res://assets/tiny_swords/Terrain/Decorations/Bushes/Bushe2.png",
}

## Alternate tree sprites for variety.
const TREE_SPRITES: Array = [
	"res://assets/tiny_swords/Terrain/Resources/Wood/Trees/Tree1.png",
	"res://assets/tiny_swords/Terrain/Resources/Wood/Trees/Tree2.png",
	"res://assets/tiny_swords/Terrain/Resources/Wood/Trees/Tree3.png",
	"res://assets/tiny_swords/Terrain/Resources/Wood/Trees/Tree4.png",
]

const ROCK_SPRITES: Array = [
	"res://assets/tiny_swords/Terrain/Resources/Gold/Gold Stones/Gold Stone 1.png",
	"res://assets/tiny_swords/Terrain/Resources/Gold/Gold Stones/Gold Stone 2.png",
	"res://assets/tiny_swords/Terrain/Resources/Gold/Gold Stones/Gold Stone 4.png",
]

## Decoration sprites for scatter.
const DECO_SPRITES: Array = [
	"res://assets/tiny_swords/Terrain/Decorations/Bushes/Bushe1.png",
	"res://assets/tiny_swords/Terrain/Decorations/Bushes/Bushe2.png",
	"res://assets/tiny_swords/Terrain/Decorations/Bushes/Bushe3.png",
	"res://assets/tiny_swords/Terrain/Decorations/Rocks/Rock1.png",
	"res://assets/tiny_swords/Terrain/Decorations/Rocks/Rock2.png",
]

func _ready() -> void:
	# Ground
	ground.size = Vector2(WORLD_TILES * TILE_SIZE, WORLD_TILES * TILE_SIZE)
	ground.color = Color(0.28, 0.52, 0.25)

	# Scatter decorations
	_scatter_decorations()

	# Connect signals
	GameManager.entity_updated.connect(_on_entity_updated)
	GameManager.entity_removed.connect(_on_entity_removed)
	GameManager.world_state_updated.connect(_on_world_updated)
	GameManager.chat_bubble_received.connect(_on_chat_bubble)

	queue_redraw()

func _scatter_decorations() -> void:
	var rng = RandomNumberGenerator.new()
	rng.seed = 42  # deterministic
	for _i in range(40):
		var col = rng.randi_range(0, WORLD_TILES - 1)
		var row = rng.randi_range(0, WORLD_TILES - 1)
		var tex_path = DECO_SPRITES[rng.randi_range(0, DECO_SPRITES.size() - 1)]
		if ResourceLoader.exists(tex_path):
			var spr = Sprite2D.new()
			spr.texture = load(tex_path)
			var s = 0.3 + rng.randf() * 0.3
			spr.scale = Vector2(s, s)
			spr.position = Vector2(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE + TILE_SIZE / 2)
			spr.modulate.a = 0.6
			resources_node.add_child(spr)

func _draw() -> void:
	var grid_color = Color(0.22, 0.44, 0.20, 0.2)
	for i in range(WORLD_TILES + 1):
		var x = i * TILE_SIZE
		draw_line(Vector2(x, 0), Vector2(x, WORLD_TILES * TILE_SIZE), grid_color, 1.0)
		draw_line(Vector2(0, x), Vector2(WORLD_TILES * TILE_SIZE, x), grid_color, 1.0)

# ─── Entity routing ──────────────────────────────────────────────────────────

func _on_entity_updated(id: String, data: Dictionary) -> void:
	var entity_type: String = data.get("entityType", "character")
	match entity_type:
		"character":
			_handle_character_update(id, data)
		"building":
			_handle_building_update(id, data)
		"resource_node":
			_handle_resource_update(id, data)
		"troop":
			_handle_troop_update(id, data)
		_:
			# Fallback: legacy character (no entityType field)
			_handle_character_update(id, data)

func _on_entity_removed(id: String) -> void:
	if id in _char_nodes:
		_char_nodes[id].queue_free()
		_char_nodes.erase(id)
	elif id in _building_nodes:
		_building_nodes[id].queue_free()
		_building_nodes.erase(id)
	elif id in _resource_nodes:
		_resource_nodes[id].queue_free()
		_resource_nodes.erase(id)
	elif id in _troop_nodes:
		_troop_nodes[id].queue_free()
		_troop_nodes.erase(id)

func _on_world_updated() -> void:
	if _following_player and Network.my_character_id != "":
		if Network.my_character_id in _char_nodes:
			var player_node: Node2D = _char_nodes[Network.my_character_id]
			var target = player_node.get_meta("target_pos", player_node.position)
			camera.position = camera.position.lerp(target, 0.1)

	# Day/night cycle tint
	_update_day_night_tint()

# ─── Character handling ──────────────────────────────────────────────────────

func _handle_character_update(id: String, data: Dictionary) -> void:
	var pos_data: Dictionary = data.get("position", {})
	var col: float = pos_data.get("col", 0)
	var row: float = pos_data.get("row", 0)
	var target_pos = Vector2(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE + TILE_SIZE / 2)

	if id in _char_nodes:
		var node: Node2D = _char_nodes[id]
		node.set_meta("target_pos", target_pos)
		node.set_meta("entity_data", data)
		_update_character_visuals(node, data)
	else:
		var node = character_scene.instantiate()
		node.position = target_pos
		node.set_meta("target_pos", target_pos)
		node.set_meta("entity_data", data)
		entities_node.add_child(node)
		_char_nodes[id] = node

		var sprite_id: String = data.get("spriteId", "Blue/Pawn")
		var char_name: String = data.get("name", "???")
		node.setup(sprite_id, char_name)
		_update_character_visuals(node, data)

func _update_character_visuals(node: Node2D, data: Dictionary) -> void:
	# Animation state
	var anim_state: String = data.get("animationState", "idle")
	node.set_animation_state(anim_state)

	# Facing direction
	var target_pos: Vector2 = node.get_meta("target_pos", node.position)
	node.update_facing(target_pos)

	# Health
	var hp = data.get("hp", 0)
	var max_hp = data.get("maxHp", 0)
	if max_hp is float or max_hp is int:
		if max_hp > 0:
			node.update_health(float(hp), float(max_hp))

	# Player highlight
	var is_player: bool = (data.get("id", "") == Network.my_character_id)
	node.set_player_highlight(is_player)

# ─── Building handling ────────────────────────────────────────────────────────

func _handle_building_update(id: String, data: Dictionary) -> void:
	var pos_data: Dictionary = data.get("position", {})
	var col: float = pos_data.get("col", 0)
	var row: float = pos_data.get("row", 0)
	var pos = Vector2(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE + TILE_SIZE / 2)

	if id in _building_nodes:
		var node = _building_nodes[id]
		node.update_construction(
			data.get("constructionProgress", 0.0),
			data.get("constructed", false),
		)
		node.update_level(int(data.get("level", 1)))
	else:
		var node = building_scene.instantiate()
		node.position = pos
		buildings_node.add_child(node)
		_building_nodes[id] = node

		var def_id: String = data.get("definitionId", "homestead")
		var team_color: String = data.get("teamColor", "blue")
		node.setup(def_id, team_color)
		node.update_construction(
			data.get("constructionProgress", 0.0),
			data.get("constructed", false),
		)
		node.update_level(int(data.get("level", 1)))

# ─── Resource node handling ───────────────────────────────────────────────────

func _handle_resource_update(id: String, data: Dictionary) -> void:
	var pos_data: Dictionary = data.get("position", {})
	var col: float = pos_data.get("col", 0)
	var row: float = pos_data.get("row", 0)
	var pos = Vector2(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE + TILE_SIZE / 2)

	if id in _resource_nodes:
		var node: Node2D = _resource_nodes[id]
		var depleted: bool = data.get("depleted", false)
		var sprite_node: Sprite2D = node.get_node_or_null("Sprite")
		if sprite_node:
			sprite_node.modulate.a = 0.3 if depleted else 1.0
	else:
		var node = Node2D.new()
		node.position = pos

		var sprite_node = Sprite2D.new()
		sprite_node.name = "Sprite"

		var sprite_id: String = data.get("spriteId", "Tree")
		var tex_path: String = _get_resource_texture(sprite_id, id)
		if ResourceLoader.exists(tex_path):
			sprite_node.texture = load(tex_path)
			var tex_size = sprite_node.texture.get_size()
			var target_size = TILE_SIZE * 1.5
			var s = target_size / maxf(tex_size.x, tex_size.y)
			sprite_node.scale = Vector2(s, s)

		var depleted: bool = data.get("depleted", false)
		sprite_node.modulate.a = 0.3 if depleted else 1.0

		node.add_child(sprite_node)
		resources_node.add_child(node)
		_resource_nodes[id] = node

# ─── Troop handling ───────────────────────────────────────────────────────────

func _handle_troop_update(id: String, data: Dictionary) -> void:
	var pos_data: Dictionary = data.get("position", {})
	var col: float = pos_data.get("col", 0)
	var row: float = pos_data.get("row", 0)
	var target_pos = Vector2(col * TILE_SIZE + TILE_SIZE / 2, row * TILE_SIZE + TILE_SIZE / 2)

	if id in _troop_nodes:
		var node: Node2D = _troop_nodes[id]
		node.set_meta("target_pos", target_pos)
		# Update state
		var troop_state: String = data.get("state", "idle")
		match troop_state:
			"idle": node.set_animation_state("idle")
			"fighting": node.set_animation_state("fighting")
			"deployed": node.set_animation_state("walking")
			"dead":
				node.modulate.a = 0.3
		# Health
		var hp = data.get("currentHp", 0)
		var max_hp = data.get("maxHp", 0)
		if max_hp > 0:
			node.update_health(float(hp), float(max_hp))
	else:
		# Troops reuse the character scene
		var node = character_scene.instantiate()
		node.position = target_pos
		node.set_meta("target_pos", target_pos)
		entities_node.add_child(node)
		_troop_nodes[id] = node

		var sprite_id: String = data.get("spriteId", "Blue/Pawn")
		var def_id: String = data.get("definitionId", "pawn")
		node.setup(sprite_id, def_id.capitalize())
		# Scale troops slightly smaller than characters
		node.scale = Vector2(0.9, 0.9)

func _on_chat_bubble(character_id: String, message: String) -> void:
	if character_id in _char_nodes:
		var node: Node2D = _char_nodes[character_id]
		node.show_speech_bubble(message)

func _get_resource_texture(sprite_id: String, entity_id: String) -> String:
	# Use hash of entity ID for variety
	var h = entity_id.hash()
	match sprite_id:
		"Tree":
			return TREE_SPRITES[absi(h) % TREE_SPRITES.size()]
		"Rock":
			return ROCK_SPRITES[absi(h) % ROCK_SPRITES.size()]
		_:
			return RESOURCE_SPRITES.get(sprite_id, RESOURCE_SPRITES["Tree"])

# ─── Process ─────────────────────────────────────────────────────────────────

func _process(delta: float) -> void:
	# Smooth movement interpolation for characters
	for id in _char_nodes:
		var node: Node2D = _char_nodes[id]
		var target: Vector2 = node.get_meta("target_pos", node.position)
		node.position = node.position.lerp(target, delta * 10.0)

	# Smooth zoom transitions
	if Input.is_action_just_pressed("zoom_in"):
		_zoom_level = clamp(_zoom_level - 0.1, 0.3, 3.0)
	if Input.is_action_just_pressed("zoom_out"):
		_zoom_level = clamp(_zoom_level + 0.1, 0.3, 3.0)
	camera.zoom = camera.zoom.lerp(Vector2(_zoom_level, _zoom_level), delta * 8.0)

	# Camera shake
	if _shake_amount > 0:
		camera.offset = Vector2(
			randf_range(-_shake_amount, _shake_amount),
			randf_range(-_shake_amount, _shake_amount),
		)
		_shake_amount = maxf(0, _shake_amount - _shake_decay * delta)
	else:
		camera.offset = Vector2.ZERO

	# Camera bounds
	var world_size = WORLD_TILES * TILE_SIZE
	camera.position.x = clampf(camera.position.x, 0, world_size)
	camera.position.y = clampf(camera.position.y, 0, world_size)

	# Update ghost position in placement mode
	if _placement_mode and _placement_ghost:
		var mouse_pos = get_global_mouse_position()
		var grid_col = int(mouse_pos.x / TILE_SIZE)
		var grid_row = int(mouse_pos.y / TILE_SIZE)
		grid_col = clampi(grid_col, 0, WORLD_TILES - 1)
		grid_row = clampi(grid_row, 0, WORLD_TILES - 1)
		_placement_ghost.position = Vector2(
			grid_col * TILE_SIZE + TILE_SIZE / 2,
			grid_row * TILE_SIZE + TILE_SIZE / 2,
		)

signal entity_clicked(entity_id: String)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_MIDDLE or event.button_index == MOUSE_BUTTON_RIGHT:
			_dragging = event.pressed
			_drag_start = event.position
			if _dragging:
				_following_player = false

		# Left click
		if event.button_index == MOUSE_BUTTON_LEFT and event.pressed and not _dragging:
			if _placement_mode:
				_confirm_placement()
			else:
				var world_pos = get_global_mouse_position()
				var clicked_id = _find_entity_at(world_pos)
				if clicked_id != "":
					entity_clicked.emit(clicked_id)

	if event is InputEventMouseMotion and _dragging:
		camera.position -= event.relative / camera.zoom

	# Cancel placement with Escape or right click
	if event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		if _placement_mode:
			cancel_placement()
			get_viewport().set_input_as_handled()

func _find_entity_at(world_pos: Vector2) -> String:
	var best_id: String = ""
	var best_dist: float = 30.0  # max click distance in pixels

	# Check characters
	for id in _char_nodes:
		var node: Node2D = _char_nodes[id]
		var dist = node.position.distance_to(world_pos)
		if dist < best_dist:
			best_dist = dist
			best_id = id

	# Check buildings
	for id in _building_nodes:
		var node: Node2D = _building_nodes[id]
		var dist = node.position.distance_to(world_pos)
		if dist < best_dist * 1.5:  # buildings are larger
			best_dist = dist
			best_id = id

	# Check resource nodes
	for id in _resource_nodes:
		var node: Node2D = _resource_nodes[id]
		var dist = node.position.distance_to(world_pos)
		if dist < best_dist:
			best_dist = dist
			best_id = id

	return best_id

# ─── Placement mode ──────────────────────────────────────────────────────────

func enter_placement_mode(def_id: String) -> void:
	_placement_def_id = def_id
	_placement_mode = true

	# Create ghost sprite
	if _placement_ghost:
		_placement_ghost.queue_free()

	_placement_ghost = Sprite2D.new()
	var sprite_name: String = "House1"
	var building_sprites: Dictionary = {
		"hearth": "Castle", "homestead": "House1", "house": "House3",
		"watchtower": "Tower", "barracks": "Barracks", "archery_range": "Archery",
		"library": "Monastery", "monastery": "Monastery", "market_stall": "Castle",
		"farm": "House1", "kitchen": "House1", "silo": "House2",
		"mine": "House2", "lumberyard": "House2", "forge": "House2",
		"workshop": "House2", "warehouse": "House2",
	}
	sprite_name = building_sprites.get(def_id, "House1")
	var tex_path = "res://assets/tiny_swords/Buildings/Blue Buildings/%s.png" % sprite_name
	if ResourceLoader.exists(tex_path):
		_placement_ghost.texture = load(tex_path)
		var tex = _placement_ghost.texture
		var s = (TILE_SIZE * 2.0) / maxf(tex.get_width(), tex.get_height())
		_placement_ghost.scale = Vector2(s, s)

	_placement_ghost.modulate = Color(0.5, 1.0, 0.5, 0.6)
	_placement_ghost.z_index = 100
	add_child(_placement_ghost)

func _confirm_placement() -> void:
	if not _placement_mode or not _placement_ghost:
		return

	var pos = _placement_ghost.position
	var col = int(pos.x / TILE_SIZE)
	var row = int(pos.y / TILE_SIZE)

	# Dust burst effect at placement
	_spawn_dust_burst(pos)

	Network.send_message({
		"type": "player_build",
		"buildingDefId": _placement_def_id,
		"position": {"col": col, "row": row},
	})

	cancel_placement()

func cancel_placement() -> void:
	_placement_mode = false
	_placement_def_id = ""
	if _placement_ghost:
		_placement_ghost.queue_free()
		_placement_ghost = null

# ─── Day/Night Cycle ──────────────────────────────────────────────────────

func _update_day_night_tint() -> void:
	var hour: float = GameManager.game_time
	var tint: Color

	if hour >= 6.0 and hour < 8.0:
		# Dawn: blue-ish to warm
		var t = (hour - 6.0) / 2.0
		tint = Color(0.6, 0.6, 0.8).lerp(Color(1.0, 0.95, 0.85), t)
	elif hour >= 8.0 and hour < 16.0:
		# Day: warm white
		tint = Color(1.0, 0.98, 0.92)
	elif hour >= 16.0 and hour < 18.0:
		# Sunset: warm to orange
		var t = (hour - 16.0) / 2.0
		tint = Color(1.0, 0.98, 0.92).lerp(Color(0.95, 0.7, 0.5), t)
	elif hour >= 18.0 and hour < 20.0:
		# Dusk: orange to blue
		var t = (hour - 18.0) / 2.0
		tint = Color(0.95, 0.7, 0.5).lerp(Color(0.35, 0.35, 0.55), t)
	elif hour >= 20.0 or hour < 4.0:
		# Night: dark blue
		tint = Color(0.35, 0.35, 0.55)
	else:
		# Pre-dawn (4-6): dark blue to blue-ish
		var t = (hour - 4.0) / 2.0
		tint = Color(0.35, 0.35, 0.55).lerp(Color(0.6, 0.6, 0.8), t)

	day_night.color = tint

# ─── Camera Shake ──────────────────────────────────────────────────────────

var _shake_amount: float = 0.0
var _shake_decay: float = 5.0

func screen_shake(intensity: float = 5.0) -> void:
	_shake_amount = intensity

# ─── Floating Text ─────────────────────────────────────────────────────────

func spawn_floating_text(world_pos: Vector2, text: String, color: Color = Color.WHITE) -> void:
	var label = Label.new()
	label.text = text
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.position = world_pos - Vector2(30, 10)
	label.add_theme_color_override("font_color", color)
	label.add_theme_font_size_override("font_size", 12)
	label.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
	label.add_theme_constant_override("shadow_offset_x", 1)
	label.add_theme_constant_override("shadow_offset_y", 1)
	add_child(label)

	var tween = create_tween()
	tween.tween_property(label, "position:y", world_pos.y - 40, 1.0)
	tween.parallel().tween_property(label, "modulate:a", 0.0, 1.0)
	tween.tween_callback(label.queue_free)

# ─── Dust Burst Effect ────────────────────────────────────────────────────

func _spawn_dust_burst(pos: Vector2) -> void:
	# Create simple particle-like dust clouds using sprites
	for i in range(6):
		var dust = ColorRect.new()
		dust.size = Vector2(4, 4)
		dust.color = Color(0.7, 0.6, 0.4, 0.8)
		dust.position = pos + Vector2(randf_range(-10, 10), randf_range(-10, 10))
		add_child(dust)

		var angle = randf() * TAU
		var dist = randf_range(10, 25)
		var target_pos = dust.position + Vector2(cos(angle) * dist, sin(angle) * dist - 10)

		var tw = create_tween()
		tw.tween_property(dust, "position", target_pos, 0.4).set_ease(Tween.EASE_OUT)
		tw.parallel().tween_property(dust, "modulate:a", 0.0, 0.5)
		tw.parallel().tween_property(dust, "size", Vector2(8, 8), 0.3)
		tw.tween_callback(dust.queue_free)
