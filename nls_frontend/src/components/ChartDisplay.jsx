import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { useState, useEffect } from "react";

const AreaChartDisplay = ({ type, data }) => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Fallback for missing data
  if (!Array.isArray(data) || data.length === 0) {
    return (
      <div className="flex items-center justify-center h-[350px] text-gray-500">
        No data available.
      </div>
    );
  }

  // --- X-Axis hourly tick logic ---
  const hourlyTicks = data
    .filter((d, i, arr) => i === 0 || d.time.slice(0, 2) !== arr[i - 1].time.slice(0, 2))
    .map((d) => d.time);

  // Reduce tick density on mobile
  const effectiveTicks = isMobile
    ? hourlyTicks.filter((_, i) => i % 2 === 0) // Show every 2nd tick on mobile
    : hourlyTicks;

  // --- Y-Axis range setup ---
  const values = data.map((d) => d.index);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const startValue = Math.floor(minValue / 5) * 5;

  const yTicks = [];
  for (let v = startValue; v <= maxValue + 5; v += 5) {
    yTicks.push(v);
  }
  const CHART_COLORS = {
    DSEX: { stroke: "#2563eb", fill: "#93c5fd" },   // blue
    DSES: { stroke: "#16a34a", fill: "#86efac" },   // green
    DS30: { stroke: "#ea580c", fill: "#fdba74" },   // orange
    CDSET: { stroke: "#9333ea", fill: "#d8b4fe" },  // purple

    CSE50: { stroke: "#15803d", fill: "#86efac" },  // dark green
    CSE30: { stroke: "#0891b2", fill: "#67e8f9" },  // teal
    CSCX:  { stroke: "#ca8a04", fill: "#fde68a" },  // gold
    CASPI: { stroke: "#7c3aed", fill: "#c4b5fd" },  // violet
    CSI:   { stroke: "#db2777", fill: "#f9a8d4" }   // pink
  };
  // --- Pick color by type (default to blue if unknown type) ---
  const { stroke, fill } = CHART_COLORS[type] || CHART_COLORS.DSEX;

  // Responsive chart height
  const chartHeight = isMobile ? 280 : 320;
  const chartWidth = "100%";

  // Custom tooltip with better mobile styling
  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload) return null;
    return (
      <div className="custom-tooltip" style={{
        background: "var(--color-surface)",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-md)",
        padding: "var(--space-2)",
        color: "var(--color-text)",
        fontSize: "0.875rem",
      }}>
        <div style={{ fontWeight: "bold", marginBottom: "0.25rem" }}>{label}</div>
        {payload.map((p) => (
          <div key={p.dataKey} style={{ color: p.color }}>
            {p.name}: {p.value}
          </div>
        ))}
      </div>
    );
  };

  // Format values compactly (e.g., 1.2M, 450K)
  const formatCompact = (value) => {
    if (value >= 1000000) {
      return `${(value / 1000000).toFixed(1)}M`;
    }
    if (value >= 1000) {
      return `${(value / 1000).toFixed(0)}K`;
    }
    return value.toString();
  };

  return (
    <div style={{ width: chartWidth, height: chartHeight }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 10, left: 10, bottom: 20 }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="time"
            ticks={effectiveTicks}
            tickFormatter={(val) => val.slice(0, 2)}
            tick={{ fontSize: isMobile ? 11 : 12 }}
            label={{ value: "Hour", position: "insideBottomRight", offset: 1 }}
            interval={isMobile ? 1 : 0}
          />
          <YAxis
            ticks={yTicks}
            domain={[startValue, maxValue + 5]}
            tick={{ fontSize: isMobile ? 11 : 12 }}
            tickFormatter={formatCompact}
            label={{ value: "Index", angle: -90, position: "insideLeft" }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="index"
            stroke={stroke}
            fill={fill}
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export default AreaChartDisplay;