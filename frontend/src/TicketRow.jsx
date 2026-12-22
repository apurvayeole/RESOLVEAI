import { useState } from 'react';

function TicketRow({ ticket, user, onStatusChange, onSummarize }) {
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Display only: the backend's 403 is the real rule
  const canManage = user?.role === 'agent' || user?.role === 'admin';

  async function handleSummarize() {
    setLoading(true);
    setError('');
    try {
      const result = await onSummarize(ticket.id);
      if (result) {
        setSummary(result);
      } else {
        setError('Could not summarize this ticket');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <li>
      {ticket.title} -{' '}
      {canManage ? (
        <>
          <select
            value={ticket.status}
            onChange={(e) => onStatusChange(ticket.id, e.target.value)}
          >
            <option value="open">open</option>
            <option value="in_progress">in_progress</option>
            <option value="resolved">resolved</option>
          </select>{' '}
          <button onClick={handleSummarize} disabled={loading}>
            {loading ? 'Summarizing...' : 'Summarize'}
          </button>
        </>
      ) : (
        <span className={'badge badge-' + ticket.status}>{ticket.status}</span>
      )}
      {summary && <p className="summary">{summary}</p>}
      {error && <p className="summary-error">{error}</p>}
    </li>
  );
}

export default TicketRow;
