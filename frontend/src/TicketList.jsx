function TicketList({ tickets, user, onStatusChange }) {
  return (
    <ul>
      {tickets.map((t) => (
        <li key={t.id}>
          {t.title} -{' '}
          {user?.role === 'agent' || user?.role === 'admin' ? (
            <select
              value={t.status}
              onChange={(e) => onStatusChange(t.id, e.target.value)}
            >
              <option value="open">open</option>
              <option value="in_progress">in_progress</option>
              <option value="resolved">resolved</option>
            </select>
          ) : (
            <span className={'badge badge-' + t.status}>{t.status}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

export default TicketList;
