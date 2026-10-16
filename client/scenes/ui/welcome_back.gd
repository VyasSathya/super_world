extends PanelContainer
## Welcome back screen — shown when reconnecting after being away.

@onready var title_label: Label = $VBox/TitleLabel
@onready var summary_label: RichTextLabel = $VBox/SummaryLabel
@onready var highlights_list: VBoxContainer = $VBox/ScrollContainer/HighlightsList
@onready var continue_btn: Button = $VBox/ContinueBtn

func _ready() -> void:
	visible = false
	continue_btn.pressed.connect(func(): visible = false)
	GameManager.connect("welcome_back_received", _on_welcome_back)

func _on_welcome_back(data: Dictionary) -> void:
	var time_away: float = data.get("timeAway", 0)
	var summary: String = data.get("summary", "")
	var highlights: Array = data.get("highlights", [])

	# Format time away
	var minutes = int(time_away / 60)
	var hours = int(minutes / 60)
	if hours > 0:
		title_label.text = "Welcome Back! (%dh %dm away)" % [hours, minutes % 60]
	else:
		title_label.text = "Welcome Back! (%dm away)" % minutes

	# Summary
	summary_label.text = "[b]While you were away:[/b]\n%s" % summary

	# Highlights
	for child in highlights_list.get_children():
		child.queue_free()

	if highlights.is_empty():
		var lbl = Label.new()
		lbl.text = "Nothing notable happened."
		highlights_list.add_child(lbl)
	else:
		for event in highlights:
			var lbl = Label.new()
			var event_type: String = event.get("type", "")
			var desc: String = event.get("description", "")
			var color: String = "white"
			match event_type:
				"raid": color = "red"
				"trade": color = "green"
				"building_completed", "building_started": color = "yellow"
				_: color = "white"
			lbl.text = desc
			lbl.add_theme_color_override("font_color", Color.html(color))
			highlights_list.add_child(lbl)

	visible = true
