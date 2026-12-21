# FunSim v2.0 Telemetry Autoload Hook for Godot 4 (GDScript)
# Add as Autoload named "FunSimTelemetry" in Project Settings -> Autoload.
extends Node

var _file: FileAccess
var _t: float = 0.0
var _sample_accum: float = 0.0
var _sample_interval: float = 0.5
var _recent_inputs: int = 0
var current_zone: String = "start_zone"

func start_session(filename: String = "user://funsim_telemetry.jsonl") -> void:
	_file = FileAccess.open(filename, FileAccess.WRITE)
	_t = 0.0
	_sample_accum = 0.0
	_recent_inputs = 0

func _unhandled_input(event: InputEvent) -> void:
	if event.is_pressed() and not event.is_echo():
		_recent_inputs += 1

func tick_sample(delta: float, tempo: float, threat: float, progress_rate: float = 0.0) -> void:
	if _file == null:
		return
	_t += delta
	_sample_accum += delta
	if _sample_accum >= _sample_interval:
		var input_rate := clampf(float(_recent_inputs) / (_sample_accum * 4.0), 0.0, 1.0)
		_recent_inputs = 0
		_write_record({
			"kind": "sample",
			"t": snappedf(_t, 0.01),
			"zone": current_zone,
			"tempo": clampf(tempo, 0.0, 1.0),
			"threat": clampf(threat, 0.0, 1.0),
			"input_rate": input_rate,
			"progress_rate": clampf(progress_rate, -1.0, 1.0),
		})
		_sample_accum = 0.0

func log_event(event_type: String, mechanic: String, intensity: float, outcome: float, difficulty: float, agency_coherence: float = 0.9) -> void:
	if _file == null:
		return
	_write_record({
		"kind": "event",
		"t": snappedf(_t, 0.01),
		"zone": current_zone,
		"type": event_type,
		"mechanic": mechanic,
		"intensity": clampf(intensity, 0.0, 1.0),
		"outcome": clampf(outcome, -1.0, 1.0),
		"difficulty": clampf(difficulty, 0.0, 1.0),
		"agency_coherence": clampf(agency_coherence, 0.0, 1.0),
	})

func end_session() -> void:
	if _file != null:
		_file.flush()
		_file.close()
		_file = null

func _write_record(rec: Dictionary) -> void:
	_file.store_line(JSON.stringify(rec))
