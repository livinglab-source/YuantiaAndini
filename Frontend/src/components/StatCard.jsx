function StatCard({ title, value, unit }) {
  return (
    <div className="stat-card">

      <div className="stat-title">
        {title}
      </div>

      <div className="stat-value">
        {value}
        <span>{unit}</span>
      </div>

    </div>
  );
}

export default StatCard;