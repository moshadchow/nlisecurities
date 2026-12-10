import { useState, useEffect } from 'react';

const RenderTable = ({ activeTab, sharePrice }) => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const tableColors = {
    Gainer: { headerBg: "#16a34a", headerText: "#fff", bodyBg: "#f0fdf4" },
    Loser: { headerBg: "#dc2626", headerText: "#fff", bodyBg: "#fef2f2" },
    Value: { headerBg: "#2563eb", headerText: "#fff", bodyBg: "#eff6ff" },
    Volume: { headerBg: "#9333ea", headerText: "#fff", bodyBg: "#faf5ff" },
  };

  const { headerBg, headerText, bodyBg } =
    tableColors[activeTab] || tableColors.Value;

  const showChangeColumns = !(activeTab === "Value" || activeTab === "Volume");
  const valueHeader = activeTab === "Value" ? "Value(mn)" : "Volume";

  // Add sticky first column class for mobile
  const cellClasses = (isFirst) =>
    isFirst
      ? "sticky-first-col"
      : "tabular-nums";

  return (
    <div className="table-responsive">
      <table className="table table-bordered">
        <thead style={{ backgroundColor: headerBg, color: headerText }}>
          <tr>
            <th className={cellClasses(true)}>Instrument</th>
            <th className={cellClasses(false)}>LTP</th>
            <th className={cellClasses(false)}>YCP</th>
            {showChangeColumns ? (
              <>
                <th className={cellClasses(false)}>Change</th>
                <th className={cellClasses(false)}>Change(%)</th>
              </>
            ) : (
              <th className={cellClasses(false)}>{valueHeader}</th>
            )}
          </tr>
        </thead>

        <tbody style={{ backgroundColor: bodyBg }}>
          {sharePrice &&
            sharePrice.slice(0, 10).map((item, index) => (
              <tr key={index}>
                <td className={cellClasses(true)}>{item.symbol}</td>
                <td className={cellClasses(false)}>{item.ltp}</td>
                <td className={cellClasses(false)}>{item.ycp}</td>

                {showChangeColumns ? (
                  <>
                    <td className={cellClasses(false)}>{item.change_val}</td>
                    <td className={cellClasses(false)}>{item.change_per}%</td>
                  </>
                ) : activeTab === "Value" ? (
                  <td className={cellClasses(false)}>{item.value_mn}</td>
                ) : (
                  <td className={cellClasses(false)}>{item.volume}</td>
                )}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
};

export default RenderTable;