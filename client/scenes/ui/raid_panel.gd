extends PanelContainer
## Raid panel — select troops and launch raids on enemy plots.

@onready var title_label: Label = $VBox/TitleLabel
@onready var troop_list: VBoxContainer = $VBox/TroopList
@onready var attack_btn: Button = $VBox/ButtonRow/AttackBtn
@onready var close_btn: Button = $VBox/ButtonRow/CloseBtn
@onready var result_label: RichTextLabel = $VBox/ResultLabel

var _target_plot_id: String = ""
var _selected_troop_ids: Array = []

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(func(): visible = false)
	attack_btn.pressed.connect(_launch_raid)
	GameManager.connect("notification_received", _on_notification)

func show_for_target(target_plot_id: String, target_name: String) -> void:
	_target_plot_id = target_plot_id
	_selected_troop_ids.clear()
	title_label.text = "Raid: %s" % target_name
	result_label.text = ""

	# Clear old list
	for child in troop_list.get_children():
		child.queue_free()

	# List player's idle troops
	var troops = _get_player_troops()
	if troops.is_empty():
		var lbl = Label.new()
		lbl.text = "No troops available. Train some first!"
		troop_list.add_child(lbl)
		attack_btn.disabled = true
	else:
		attack_btn.disabled = false
		for troop in troops:
			var hbox = HBoxContainer.new()

			var cb = CheckBox.new()
			cb.text = "%s (HP: %d)" % [
				str(troop.get("definitionId", "pawn")).capitalize(),
				troop.get("currentHp", 0),
			]
			var tid: String = troop.get("id", "")
			cb.toggled.connect(func(pressed: bool):
				if pressed and tid not in _selected_troop_ids:
					_selected_troop_ids.append(tid)
				elif not pressed and tid in _selected_troop_ids:
					_selected_troop_ids.erase(tid)
			)
			hbox.add_child(cb)
			troop_list.add_child(hbox)

	visible = true

func _get_player_troops() -> Array:
	var troops: Array = []
	for id in GameManager.entities:
		var ent = GameManager.entities[id]
		if ent.get("entityType", "") == "troop":
			if ent.get("ownerId", "") == Network.my_character_id:
				if ent.get("state", "") == "idle":
					troops.append(ent)
	return troops

func _launch_raid() -> void:
	if _selected_troop_ids.is_empty():
		result_label.text = "[color=yellow]Select troops first![/color]"
		return

	Network.send_message({
		"type": "player_raid",
		"targetPlotId": _target_plot_id,
		"troopIds": _selected_troop_ids,
	})
	result_label.text = "[color=green]Raid launched![/color]"
	attack_btn.disabled = true

func _on_notification(text: String, category: String) -> void:
	if visible and category == "combat":
		result_label.append_text("[color=red]%s[/color]\n" % text)
