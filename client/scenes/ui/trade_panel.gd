extends PanelContainer
## Trade panel — create and accept trade offers at the market stall.

@onready var title_label: Label = $VBox/TitleLabel
@onready var offer_list: VBoxContainer = $VBox/ScrollContainer/OfferList
@onready var close_btn: Button = $VBox/CloseBtn
@onready var create_section: VBoxContainer = $VBox/CreateSection

# Create offer widgets
@onready var offer_resource: OptionButton = $VBox/CreateSection/OfferRow/OfferResource
@onready var offer_amount: SpinBox = $VBox/CreateSection/OfferRow/OfferAmount
@onready var request_resource: OptionButton = $VBox/CreateSection/RequestRow/RequestResource
@onready var request_amount: SpinBox = $VBox/CreateSection/RequestRow/RequestAmount
@onready var create_btn: Button = $VBox/CreateSection/CreateBtn

const RESOURCES: Array = ["wood", "stone", "metal", "food", "coin", "essence"]

var _trade_offers: Array = []

func _ready() -> void:
	visible = false
	close_btn.pressed.connect(func(): visible = false)
	create_btn.pressed.connect(_create_offer)
	GameManager.connect("trade_list_updated", _on_trade_list_updated)

	# Populate resource dropdowns
	for r in RESOURCES:
		offer_resource.add_item(r.capitalize())
		request_resource.add_item(r.capitalize())
	offer_amount.min_value = 1
	offer_amount.max_value = 999
	offer_amount.value = 10
	request_amount.min_value = 1
	request_amount.max_value = 999
	request_amount.value = 10

func show_panel() -> void:
	visible = true
	_refresh_offers()

func _on_trade_list_updated() -> void:
	if visible:
		_refresh_offers()

func _refresh_offers() -> void:
	# Clear old
	for child in offer_list.get_children():
		child.queue_free()

	_trade_offers = GameManager.trade_offers
	if _trade_offers.is_empty():
		var lbl = Label.new()
		lbl.text = "No open offers. Create one!"
		offer_list.add_child(lbl)
		return

	for offer in _trade_offers:
		var hbox = HBoxContainer.new()

		# Seller
		var seller_lbl = Label.new()
		seller_lbl.text = str(offer.get("sellerName", "???"))
		seller_lbl.custom_minimum_size = Vector2(80, 0)
		hbox.add_child(seller_lbl)

		# Offering
		var offer_lbl = Label.new()
		var offering: Dictionary = offer.get("offering", {})
		var offer_parts: Array = []
		for key in offering:
			offer_parts.append("%d %s" % [int(offering[key]), str(key)])
		offer_lbl.text = " ".join(offer_parts) if offer_parts.size() > 0 else "?"
		offer_lbl.custom_minimum_size = Vector2(100, 0)
		hbox.add_child(offer_lbl)

		# Arrow
		var arrow = Label.new()
		arrow.text = " -> "
		hbox.add_child(arrow)

		# Requesting
		var req_lbl = Label.new()
		var requesting: Dictionary = offer.get("requesting", {})
		var req_parts: Array = []
		for key in requesting:
			req_parts.append("%d %s" % [int(requesting[key]), str(key)])
		req_lbl.text = " ".join(req_parts) if req_parts.size() > 0 else "?"
		req_lbl.custom_minimum_size = Vector2(100, 0)
		hbox.add_child(req_lbl)

		# Action button
		var offer_id: String = offer.get("id", "")
		var seller_id: String = offer.get("sellerId", "")
		if seller_id == Network.my_character_id:
			var cancel_btn = Button.new()
			cancel_btn.text = "Cancel"
			cancel_btn.pressed.connect(_cancel_offer.bind(offer_id))
			hbox.add_child(cancel_btn)
		else:
			var accept_btn = Button.new()
			accept_btn.text = "Accept"
			accept_btn.pressed.connect(_accept_offer.bind(offer_id))
			hbox.add_child(accept_btn)

		offer_list.add_child(hbox)

func _create_offer() -> void:
	var offer_res = RESOURCES[offer_resource.selected]
	var req_res = RESOURCES[request_resource.selected]
	var offer_amt = int(offer_amount.value)
	var req_amt = int(request_amount.value)

	Network.send_message({
		"type": "player_trade_create",
		"offering": {offer_res: offer_amt},
		"requesting": {req_res: req_amt},
	})

func _accept_offer(offer_id: String) -> void:
	Network.send_message({
		"type": "player_trade_accept",
		"offerId": offer_id,
	})

func _cancel_offer(offer_id: String) -> void:
	Network.send_message({
		"type": "player_trade_cancel",
		"offerId": offer_id,
	})
