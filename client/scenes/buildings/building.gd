extends Node2D
## A building placed in the world with Tiny Swords sprites.

@onready var sprite: Sprite2D = $Sprite
@onready var level_label: Label = $LevelLabel
@onready var name_label: Label = $NameLabel
@onready var progress_bg: ColorRect = $ProgressBarBG
@onready var progress_fill: ColorRect = $ProgressBarFill

## Maps building definition IDs to Tiny Swords sprite file names.
static var BUILDING_SPRITES: Dictionary = {
	"hearth": "Castle",
	"homestead": "House1",
	"house": "House3",
	"watchtower": "Tower",
	"barracks": "Barracks",
	"archery_range": "Archery",
	"library": "Monastery",
	"monastery": "Monastery",
	"market_stall": "Castle",
	"farm": "House1",
	"kitchen": "House1",
	"silo": "House2",
	"mine": "House2",
	"lumberyard": "House2",
	"forge": "House2",
	"workshop": "House2",
	"warehouse": "House2",
}

## Building footprint in tiles for scaling.
static var BUILDING_SIZES: Dictionary = {
	"hearth": Vector2(3, 3),
	"homestead": Vector2(2, 2),
	"house": Vector2(2, 2),
	"watchtower": Vector2(2, 2),
	"barracks": Vector2(3, 2),
	"archery_range": Vector2(2, 2),
	"library": Vector2(2, 2),
	"monastery": Vector2(2, 2),
	"market_stall": Vector2(2, 1),
	"farm": Vector2(3, 3),
	"kitchen": Vector2(2, 2),
	"silo": Vector2(2, 2),
	"mine": Vector2(2, 2),
	"lumberyard": Vector2(3, 2),
	"forge": Vector2(2, 2),
	"workshop": Vector2(2, 2),
	"warehouse": Vector2(3, 2),
}

## Buildings that need a label overlay because they share sprites.
static var NEEDS_LABEL: Array = [
	"farm", "kitchen", "silo", "mine", "lumberyard",
	"forge", "workshop", "warehouse",
]

var _definition_id: String = ""
var _team_color: String = "Blue"
var _constructed: bool = false
var _level: int = 1

func setup(definition_id: String, team_color: String) -> void:
	_definition_id = definition_id
	_team_color = _capitalize_color(team_color)
	_load_sprite()

	if definition_id in NEEDS_LABEL:
		name_label.text = definition_id.replace("_", " ").capitalize()
		name_label.visible = true
	else:
		name_label.visible = false

func _capitalize_color(color: String) -> String:
	match color.to_lower():
		"blue": return "Blue"
		"red": return "Red"
		"purple": return "Purple"
		"yellow": return "Yellow"
		"black": return "Black"
		_: return "Blue"

func _load_sprite() -> void:
	var sprite_name = BUILDING_SPRITES.get(_definition_id, "House1")
	var tex_path = "res://assets/tiny_swords/Buildings/%s Buildings/%s.png" % [_team_color, sprite_name]

	if ResourceLoader.exists(tex_path):
		var tex: Texture2D = load(tex_path)
		sprite.texture = tex

		# Scale to fit tile footprint
		var tile_size_vec: Vector2 = BUILDING_SIZES.get(_definition_id, Vector2(2, 2))
		var target_px = tile_size_vec * 32.0
		var scale_x = target_px.x / tex.get_width()
		var scale_y = target_px.y / tex.get_height()
		var s = minf(scale_x, scale_y)
		sprite.scale = Vector2(s, s)

func update_construction(progress: float, constructed: bool) -> void:
	_constructed = constructed
	if constructed:
		sprite.modulate.a = 1.0
		progress_bg.visible = false
		progress_fill.visible = false
	else:
		sprite.modulate.a = 0.5
		progress_bg.visible = true
		progress_fill.visible = true
		var bar_width = progress_bg.size.x - 2
		progress_fill.size.x = bar_width * progress

func update_level(level: int) -> void:
	_level = level
	if level > 1:
		level_label.text = "Lv.%d" % level
		level_label.visible = true
	else:
		level_label.visible = false
