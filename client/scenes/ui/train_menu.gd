extends PanelContainer
## Training menu — shown when clicking a military building.

@onready var title_label: Label = $VBox/TitleLabel
@onready var troop_list: VBoxContainer = $VBox/TroopList
@onready var queue_label: Label = $VBox/QueueLabel
@onready var close_btn: Button = $VBox/CloseBtn

var _building_id: String = ""
var _building_def_id: String = ""

const TROOP_DATA: Dictionary = {
	"homestead": [
		{"id": "pawn", "name": "Pawn", "cost": "10 Food", "time": "3s", "desc": "HP:30 ATK:5"},
	],
	"barracks": [
		{"id": "warrior", "name": "Warrior", "cost": "30 Metal, 20 Food", "time": "6s", "desc": "HP:80 ATK:15"},
		{"id": "lancer", "name": "Lancer", "cost": "40 Metal, 30 Food", "time": "8s", "desc": "HP:100 ATK:10 (Lv2)"},
	],
	"archery_range": [
		{"id": "archer", "name": "Archer", "cost": "20 Wood, 15 Metal", "time": "5s", "desc": "HP:50 ATK:12 R:4"},
	],
	"monastery": [
		{"id": "monk", "name": "Monk", "cost": "50 Essence", "time": "7s", "desc": "HP:40 Healer"},
	],
}

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(func(): visible = false)

func show_for_building(building_id: String, building_def_id: String) -> void:
	_building_id = building_id
	_building_def_id = building_def_id
	title_label.text = "Train - %s" % building_def_id.replace("_", " ").capitalize()

	# Clear old list
	for child in troop_list.get_children():
		child.queue_free()

	# Populate troop options
	var troops: Array = TROOP_DATA.get(building_def_id, [])
	if troops.is_empty():
		var lbl = Label.new()
		lbl.text = "No troops available here."
		troop_list.add_child(lbl)
	else:
		for troop_info: Dictionary in troops:
			var hbox = HBoxContainer.new()

			var info_lbl = Label.new()
			info_lbl.text = "%s (%s) - %s" % [troop_info["name"], troop_info["cost"], troop_info["desc"]]
			info_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			hbox.add_child(info_lbl)

			var btn = Button.new()
			btn.text = "Train"
			var troop_id: String = troop_info["id"]
			btn.pressed.connect(func(): _train_troop(troop_id))
			hbox.add_child(btn)

			troop_list.add_child(hbox)

	queue_label.text = "Queue: loading..."
	visible = true

func _train_troop(troop_def_id: String) -> void:
	Network.send_message({
		"type": "player_train",
		"troopDefId": troop_def_id,
		"buildingId": _building_id,
	})
