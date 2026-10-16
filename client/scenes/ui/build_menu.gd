extends PanelContainer
## Build menu — slide-up panel listing available buildings.

signal building_selected(def_id: String)

@onready var grid: GridContainer = $VBox/ScrollContainer/Grid
@onready var close_btn: Button = $VBox/HeaderRow/CloseBtn
@onready var title_label: Label = $VBox/HeaderRow/TitleLabel

## Building definitions for the menu.
const BUILDINGS: Array = [
	{
		"id": "hearth", "name": "Hearth", "sprite": "Castle",
		"cost": {"wood": 30, "stone": 20}, "time": "10s",
		"desc": "Town center. Required first.",
	},
	{
		"id": "homestead", "name": "Homestead", "sprite": "House1",
		"cost": {"wood": 20, "stone": 10}, "time": "5s",
		"desc": "+2 population.",
	},
	{
		"id": "farm", "name": "Farm", "sprite": "House1",
		"cost": {"wood": 15, "stone": 5}, "time": "5s",
		"desc": "Produces food.",
	},
	{
		"id": "lumberyard", "name": "Lumberyard", "sprite": "House2",
		"cost": {"wood": 10, "stone": 10}, "time": "5s",
		"desc": "Produces wood.",
	},
	{
		"id": "mine", "name": "Mine", "sprite": "House2",
		"cost": {"wood": 15, "stone": 15}, "time": "6s",
		"desc": "Produces stone & metal.",
	},
	{
		"id": "watchtower", "name": "Watchtower", "sprite": "Tower",
		"cost": {"wood": 25, "stone": 30}, "time": "8s",
		"desc": "Defense +15.",
	},
	{
		"id": "barracks", "name": "Barracks", "sprite": "Barracks",
		"cost": {"wood": 40, "stone": 30, "metal": 15}, "time": "10s",
		"desc": "Train warriors & lancers.",
	},
	{
		"id": "archery_range", "name": "Archery Range", "sprite": "Archery",
		"cost": {"wood": 35, "stone": 20}, "time": "8s",
		"desc": "Train archers.",
	},
	{
		"id": "workshop", "name": "Workshop", "sprite": "House2",
		"cost": {"wood": 20, "stone": 15}, "time": "6s",
		"desc": "Crafting station.",
	},
	{
		"id": "forge", "name": "Forge", "sprite": "House2",
		"cost": {"stone": 20, "metal": 25}, "time": "8s",
		"desc": "Metal crafting.",
	},
	{
		"id": "library", "name": "Library", "sprite": "Monastery",
		"cost": {"wood": 30, "stone": 25}, "time": "8s",
		"desc": "Research & gathering.",
	},
	{
		"id": "market_stall", "name": "Market Stall", "sprite": "Castle",
		"cost": {"wood": 25, "stone": 15}, "time": "6s",
		"desc": "Trading post.",
	},
	{
		"id": "silo", "name": "Silo", "sprite": "House2",
		"cost": {"wood": 20, "stone": 10}, "time": "5s",
		"desc": "Food storage +100.",
	},
	{
		"id": "warehouse", "name": "Warehouse", "sprite": "House2",
		"cost": {"wood": 25, "stone": 15}, "time": "6s",
		"desc": "Resource storage.",
	},
]

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(func(): visible = false)
	_populate_grid()

func _populate_grid() -> void:
	for child in grid.get_children():
		child.queue_free()

	for bld in BUILDINGS:
		var card = _create_card(bld)
		grid.add_child(card)

func _create_card(bld: Dictionary) -> PanelContainer:
	var card = PanelContainer.new()
	card.custom_minimum_size = Vector2(140, 100)

	var vbox = VBoxContainer.new()
	card.add_child(vbox)

	# Name
	var name_lbl = Label.new()
	name_lbl.text = bld["name"]
	name_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	vbox.add_child(name_lbl)

	# Cost
	var cost_lbl = Label.new()
	var cost_parts: Array = []
	for res: String in bld["cost"]:
		cost_parts.append("%s:%d" % [res.substr(0, 1).to_upper(), bld["cost"][res]])
	cost_lbl.text = " ".join(cost_parts)
	cost_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	cost_lbl.add_theme_font_size_override("font_size", 11)
	vbox.add_child(cost_lbl)

	# Description
	var desc_lbl = Label.new()
	desc_lbl.text = bld["desc"]
	desc_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	desc_lbl.add_theme_font_size_override("font_size", 10)
	desc_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	vbox.add_child(desc_lbl)

	# Build button
	var btn = Button.new()
	btn.text = "Build"
	btn.pressed.connect(func(): _on_building_chosen(bld["id"]))
	vbox.add_child(btn)

	return card

func _on_building_chosen(def_id: String) -> void:
	building_selected.emit(def_id)
	visible = false

func toggle() -> void:
	visible = not visible
