extends Node2D
## Character entity with animated sprites from Tiny Swords pack.

const FRAME_SIZE := 192

@onready var animated_sprite: AnimatedSprite2D = $AnimatedSprite
@onready var name_label: Label = $NameLabel
@onready var health_bar_bg: ColorRect = $HealthBarBG
@onready var health_bar_fill: ColorRect = $HealthBarFill

var _unit_type: String = "Pawn"
var _team_color: String = "Blue"
var _current_anim: String = "idle"
var _prev_position: Vector2 = Vector2.ZERO
var _loaded: bool = false

## Animation file mappings per unit type.
static var ANIM_FILES: Dictionary = {
	"Pawn": {
		"idle": "Pawn_Idle.png",
		"run": "Pawn_Run.png",
		"build": "Pawn_Interact Hammer.png",
		"gather_wood": "Pawn_Interact Axe.png",
		"gather_stone": "Pawn_Interact Pickaxe.png",
		"gather_food": "Pawn_Interact Knife.png",
	},
	"Warrior": {
		"idle": "Warrior_Idle.png",
		"run": "Warrior_Run.png",
		"attack": "Warrior_Attack1.png",
		"guard": "Warrior_Guard.png",
	},
	"Archer": {
		"idle": "Archer_Idle.png",
		"run": "Archer_Run.png",
		"attack": "Archer_Shoot.png",
	},
	"Lancer": {
		"idle": "Lancer_Idle.png",
		"run": "Lancer_Run.png",
		"attack": "Lancer_Right_Attack.png",
	},
	"Monk": {
		"idle": "Idle.png",
		"run": "Run.png",
		"attack": "Heal.png",
	},
}

func setup(sprite_id: String, char_name: String) -> void:
	var parts = sprite_id.split("/")
	if parts.size() >= 2:
		_team_color = parts[0]
		_unit_type = parts[1]
	name_label.text = char_name
	_load_animations()

func _load_animations() -> void:
	if _loaded:
		return

	var sf = SpriteFrames.new()
	if sf.has_animation("default"):
		sf.remove_animation("default")

	var base_path = "res://assets/tiny_swords/Units/%s Units/%s/" % [_team_color, _unit_type]
	var anims: Dictionary = ANIM_FILES.get(_unit_type, ANIM_FILES["Pawn"])

	for anim_name: String in anims:
		var file_name: String = anims[anim_name]
		var tex_path = base_path + file_name
		if ResourceLoader.exists(tex_path):
			var tex: Texture2D = load(tex_path)
			sf.add_animation(anim_name)
			sf.set_animation_speed(anim_name, 8.0)
			sf.set_animation_loop(anim_name, true)

			var frame_h: int = tex.get_height()
			var frame_count: int = maxi(1, tex.get_width() / frame_h)
			for i in range(frame_count):
				var atlas = AtlasTexture.new()
				atlas.atlas = tex
				atlas.region = Rect2(i * frame_h, 0, frame_h, frame_h)
				sf.add_frame(anim_name, atlas)

	# Ensure idle exists as fallback
	if not sf.has_animation("idle"):
		sf.add_animation("idle")

	animated_sprite.sprite_frames = sf
	animated_sprite.play("idle")
	_loaded = true

func set_animation_state(state: String) -> void:
	var anim_name: String
	match state:
		"idle", "resting", "talking":
			anim_name = "idle"
		"walking":
			anim_name = "run"
		"building":
			anim_name = "build" if _has_anim("build") else "idle"
		"gathering":
			anim_name = "gather_wood" if _has_anim("gather_wood") else "idle"
		"fighting":
			anim_name = "attack" if _has_anim("attack") else "idle"
		_:
			anim_name = "idle"

	if anim_name != _current_anim and _has_anim(anim_name):
		_current_anim = anim_name
		animated_sprite.play(anim_name)

func _has_anim(anim_name: String) -> bool:
	return animated_sprite.sprite_frames != null and animated_sprite.sprite_frames.has_animation(anim_name)

func update_facing(new_pos: Vector2) -> void:
	if _prev_position != Vector2.ZERO:
		var diff = new_pos.x - _prev_position.x
		if abs(diff) > 0.5:
			animated_sprite.flip_h = diff < 0
	_prev_position = new_pos

func update_health(current_hp: float, max_hp: float) -> void:
	if max_hp <= 0:
		health_bar_bg.visible = false
		health_bar_fill.visible = false
		return

	health_bar_bg.visible = true
	health_bar_fill.visible = true
	var ratio = clampf(current_hp / max_hp, 0.0, 1.0)
	var bar_width = health_bar_bg.size.x - 2
	health_bar_fill.size.x = bar_width * ratio

	if ratio > 0.5:
		health_bar_fill.color = Color(0.2, 0.8, 0.2)
	elif ratio > 0.25:
		health_bar_fill.color = Color(0.9, 0.7, 0.1)
	else:
		health_bar_fill.color = Color(0.9, 0.2, 0.2)

func set_player_highlight(is_player: bool) -> void:
	var outline: ColorRect = get_node_or_null("Outline")
	if outline:
		outline.visible = is_player

func show_speech_bubble(text: String) -> void:
	# Remove existing bubble
	var old = get_node_or_null("SpeechBubble")
	if old:
		old.queue_free()

	var bubble = Label.new()
	bubble.name = "SpeechBubble"
	bubble.text = text
	bubble.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bubble.position = Vector2(-60, -50)
	bubble.size = Vector2(120, 0)
	bubble.add_theme_font_size_override("font_size", 10)
	bubble.add_theme_color_override("font_color", Color(1, 1, 1))
	bubble.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.8))
	bubble.add_theme_constant_override("shadow_offset_x", 1)
	bubble.add_theme_constant_override("shadow_offset_y", 1)
	bubble.autowrap_mode = TextServer.AUTOWRAP_WORD
	add_child(bubble)

	# Fade out after 3 seconds
	var tween = create_tween()
	tween.tween_interval(3.0)
	tween.tween_property(bubble, "modulate:a", 0.0, 1.0)
	tween.tween_callback(bubble.queue_free)
