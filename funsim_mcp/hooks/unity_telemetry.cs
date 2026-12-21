// FunSim v2.0 Unity C# Telemetry Recorder Hook
// Drop onto a persistent GameObject in your Unity scene to emit Universal JSONL
// Contract logs compatible with FunSim MCP, CLI, HTTP API, and Visual Debugger.
using System;
using System.Globalization;
using System.IO;
using UnityEngine;

public class FunSimTelemetry : MonoBehaviour
{
    public static FunSimTelemetry Instance { get; private set; }

    [Header("Recording Settings")]
    public string outputFileName = "funsim_telemetry.jsonl";
    public float sampleIntervalSeconds = 0.5f;
    public string currentZone = "sector_1";

    private StreamWriter _writer;
    private float _elapsed;
    private float _sampleAccum;
    private int _inputsSinceSample;
    private bool _recording;

    private void Awake()
    {
        if (Instance != null && Instance != this)
        {
            Destroy(gameObject);
            return;
        }
        Instance = this;
        DontDestroyOnLoad(gameObject);
    }

    public void StartSession(string customPath = null)
    {
        StopSession();
        string path = string.IsNullOrEmpty(customPath)
            ? Path.Combine(Application.persistentDataPath, outputFileName)
            : customPath;

        Directory.CreateDirectory(Path.GetDirectoryName(path) ?? Application.persistentDataPath);
        _writer = new StreamWriter(path, false);
        _elapsed = 0f;
        _sampleAccum = 0f;
        _inputsSinceSample = 0;
        _recording = true;
    }

    public void RegisterPlayerInput()
    {
        if (_recording) _inputsSinceSample++;
    }

    public void TickSample(float dt, float tempo, float threat, float progressRate = 0f)
    {
        if (!_recording || _writer == null) return;
        _elapsed += dt;
        _sampleAccum += dt;
        if (_sampleAccum < sampleIntervalSeconds) return;

        float inputRate = Mathf.Clamp01(_inputsSinceSample / (_sampleAccum * 4f));
        _inputsSinceSample = 0;
        _sampleAccum = 0f;

        string line = string.Format(
            CultureInfo.InvariantCulture,
            "{{\"kind\":\"sample\",\"t\":{0:F2},\"zone\":\"{1}\",\"tempo\":{2:F3},\"threat\":{3:F3},\"input_rate\":{4:F3},\"progress_rate\":{5:F3}}}",
            _elapsed,
            EscapeJson(currentZone),
            Mathf.Clamp01(tempo),
            Mathf.Clamp01(threat),
            inputRate,
            Mathf.Clamp(progressRate, -1f, 1f)
        );
        _writer.WriteLine(line);
    }

    public void LogEvent(
        string eventType,
        string mechanic,
        float intensity,
        float outcome,
        float difficulty,
        float agencyCoherence = 0.9f)
    {
        if (!_recording || _writer == null) return;
        string line = string.Format(
            CultureInfo.InvariantCulture,
            "{{\"kind\":\"event\",\"t\":{0:F2},\"zone\":\"{1}\",\"type\":\"{2}\",\"mechanic\":\"{3}\",\"intensity\":{4:F3},\"outcome\":{5:F3},\"difficulty\":{6:F3},\"agency_coherence\":{7:F3}}}",
            _elapsed,
            EscapeJson(currentZone),
            EscapeJson(eventType),
            EscapeJson(mechanic),
            Mathf.Clamp01(intensity),
            Mathf.Clamp(outcome, -1f, 1f),
            Mathf.Clamp01(difficulty),
            Mathf.Clamp01(agencyCoherence)
        );
        _writer.WriteLine(line);
    }

    public void StopSession()
    {
        _recording = false;
        if (_writer != null)
        {
            _writer.Flush();
            _writer.Dispose();
            _writer = null;
        }
    }

    private void OnDestroy() => StopSession();

    private static string EscapeJson(string s) =>
        (s ?? "unknown").Replace("\\", "\\\\").Replace("\"", "\\\"");
}
