import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import "../MachineDetails/MachineDetails.css";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const endpoint =
  `${import.meta.env.VITE_BACK_END_SERVER_URL}/api/vibration/latest`;
  
const formatTime = (seconds) => new Date(seconds * 1000).toLocaleTimeString();


export default function FanVibrationMonitoring() {

  const [reading, setReading] = useState(undefined);
  const [apiError, setApiError] = useState(false);
  const [history, setHistory] = useState([]);
  const lastAlarmCount = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    let timer;

async function loadReading() {
  try {
    const response = await fetch(endpoint, {
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error("Vibration request failed");
    }

    const data = await response.json();
    if (controller.signal.aborted) return;

    const alarmCount = data.alarm_events;

    if (lastAlarmCount.current !== null && alarmCount > lastAlarmCount.current) {
      toast.error("High vibration detected on the fan.");
    }

    lastAlarmCount.current = alarmCount;
    setReading(data.reading);
    if (data.reading) {
  const latest = data.reading;

  setHistory((previous) => {
    if (previous.at(-1)?.received_at === latest.received_at) {
      return previous;
    }

    return [...previous.slice(-59), latest];
  });
}
    setApiError(false);
  } catch {
    if (controller.signal.aborted) return;

    setReading(null);
    setApiError(true);
  } finally {
    if (!controller.signal.aborted) {
      timer = setTimeout(loadReading, 300);
    }
  }
}

    loadReading();

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);

  let status = "Connecting…";
  if (apiError) {
    status = "API unavailable";
  } else if (reading === null) {
    status = "Sensor offline";
  } else if (reading) {
    status = reading.alarm ? "High vibration" : "Normal";
  }

  return (
    <main>
      <h2>Fan Vibration Monitoring</h2>

      <div className="info-cards">
        <div className="card comments">
          <span>Status</span>
          <p>{status}</p>
        </div>

        <div className="card followers">
          <span>Vibration Intensity</span>
          <p>{reading ? `${reading.rms_g.toFixed(4)} g RMS` : "—"}</p>
        </div>

        <div className="card views">
          <span>
            {reading ? `Alarm ${reading.alarm ? "ON" : "OFF"}` : "Alarm"}
          </span>
          <p>
            {reading
              ? `Threshold: ${reading.threshold_g.toFixed(3)} g`
              : "Threshold: —"}
          </p>
        </div>
      </div>

      <div className="charts-grid">
        <div className="chart-container">
          <h3>Vibration Over Time</h3>

          {history.length === 0 ? (
            <p>Waiting for vibration readings…</p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="received_at"
                  type="number"
                  domain={["dataMin", "dataMax"]}
                  tickFormatter={formatTime}
                />
                <YAxis unit=" g" />
                <Tooltip
                  labelFormatter={formatTime}
                  formatter={(value) => [`${Number(value).toFixed(4)} g`, "RMS"]}
                />
                <ReferenceLine
                  y={history.at(-1).threshold_g}
                  ifOverflow="extendDomain"
                  stroke="#dc2626"
                  strokeDasharray="5 5"
                  label="Alarm threshold"
                />
                <Line
                  type="linear"
                  dataKey="rms_g"
                  stroke="#8b5cf6"
                  strokeWidth={3}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </main>
  );
}