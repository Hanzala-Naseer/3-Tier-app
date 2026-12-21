export default function StatsBar({ stats }) {
  const items = [
    { key: 'total', label: 'Total' },
    { key: 'completed', label: 'Completed' },
    { key: 'pending', label: 'Pending' },
  ];
  return (
    <section className="stats" aria-label="Task statistics">
      {items.map((item) => (
        <div key={item.key} className={`stat stat-${item.key}`}>
          <span className="stat-value" data-testid={`stat-${item.key}`}>{stats[item.key]}</span>
          <span className="stat-label">{item.label}</span>
        </div>
      ))}
    </section>
  );
}
