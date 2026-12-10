import { BarChart, Bar, Rectangle, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useState, useEffect } from 'react';

const SectorContainer = ({ title, data, metric }) => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const dataKey1 = metric === "volume" ? "DSE_Volume" : "DSE_Value";
  const dataKey2 = metric === "volume" ? "CSE_Volume" : "CSE_Value";

  // Responsive chart height
  const chartHeight = isMobile ? 300 : 400;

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

  // Reduce margins on mobile
  const chartMargins = {
    top: isMobile ? 15 : 20,
    right: isMobile ? 20 : 30,
    left: isMobile ? 15 : 20,
    bottom: isMobile ? 60 : 95
  };

  return (
    <div className="card shadow-sm p-3 rounded-3">
      <h5 className="text-center mb-3">{title}</h5>
      <ResponsiveContainer width="100%" height={chartHeight}>
        <BarChart
          data={data}
          margin={chartMargins}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="sector"
            angle={isMobile ? -45 : -30}
            textAnchor={isMobile ? "end" : "start"}
            interval={isMobile ? 1 : 0}
            tick={{ fontSize: isMobile ? 10 : 11 }}
          />
          <YAxis tick={{ fontSize: isMobile ? 10 : 11 }} />
          <Tooltip content={<CustomTooltip />} />
          <Legend
            verticalAlign="top"
            align={isMobile ? "center" : "right"}
            wrapperStyle={{ top: 0, right: isMobile ? "auto" : 0, left: isMobile ? "50%" : "auto", transform: isMobile ? "translateX(-50%)" : "none" }}
          />
          <Bar dataKey={dataKey1} fill="#007bff" name="DSE" />
          <Bar dataKey={dataKey2} fill="#28a745" name="CSE" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default SectorContainer;