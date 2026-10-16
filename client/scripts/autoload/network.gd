extends Node
## WebSocket client — connects to the game server and dispatches messages.

signal connected
signal disconnected
signal message_received(type: String, data: Dictionary)

var _socket: WebSocketPeer = WebSocketPeer.new()
var _url: String = "ws://localhost:8081"
var _connected: bool = false
var _reconnect_delay: float = 1.0
var _max_reconnect_delay: float = 30.0
var _reconnect_timer: float = 0.0
var _should_reconnect: bool = true

## Our character ID assigned by the server.
var my_character_id: String = ""
## Auth token from server.
var auth_token: String = ""

func _ready() -> void:
	_connect_to_server()

func _connect_to_server() -> void:
	var err = _socket.connect_to_url(_url)
	if err != OK:
		print("[Network] Connection failed: ", err)
		_reconnect_timer = _reconnect_delay
	else:
		print("[Network] Connecting to ", _url, "...")

func _process(delta: float) -> void:
	_socket.poll()

	var state = _socket.get_ready_state()

	match state:
		WebSocketPeer.STATE_OPEN:
			if not _connected:
				_connected = true
				_reconnect_delay = 1.0
				print("[Network] Connected!")
				connected.emit()
				# Send initial ping to trigger player creation
				send_message({"type": "ping", "timestamp": Time.get_unix_time_from_system()})

			# Read all pending messages
			while _socket.get_available_packet_count() > 0:
				var packet = _socket.get_packet()
				var text = packet.get_string_from_utf8()
				_handle_message(text)

		WebSocketPeer.STATE_CLOSING:
			pass

		WebSocketPeer.STATE_CLOSED:
			if _connected:
				_connected = false
				print("[Network] Disconnected (code: %d)" % _socket.get_close_code())
				disconnected.emit()

			if _should_reconnect:
				_reconnect_timer -= delta
				if _reconnect_timer <= 0:
					print("[Network] Reconnecting...")
					_reconnect_delay = min(_reconnect_delay * 2, _max_reconnect_delay)
					_reconnect_timer = _reconnect_delay
					_connect_to_server()

func send_message(msg: Dictionary) -> void:
	if _connected:
		_socket.send_text(JSON.stringify(msg))

func send_command(text: String) -> void:
	send_message({"type": "player_command", "text": text})

func send_move(direction: String) -> void:
	send_message({"type": "player_move", "direction": direction})

func _handle_message(text: String) -> void:
	var json = JSON.new()
	var err = json.parse(text)
	if err != OK:
		return

	var data: Dictionary = json.data
	var msg_type: String = data.get("type", "")

	match msg_type:
		"auth_result":
			my_character_id = data.get("characterId", "")
			auth_token = data.get("token", "")
			print("[Network] Authenticated as: ", my_character_id)

		"pong":
			pass  # Heartbeat response

	message_received.emit(msg_type, data)

func is_connected_to_server() -> bool:
	return _connected
