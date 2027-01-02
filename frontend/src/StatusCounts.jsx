import { useState, useEffect } from 'react';
import { apiFetch } from './api';

const STATUSES = ['open', 'in_progress', 'resolved'];

function StatusCounts({ tickets, onUnauthorized }) {
  const [counts, setCounts] = useState(null); // [{ status, count }]
  const [error, setError] = useState('');

  // Fetch on first render, and again whenever the ticket list changes
  useEffect(() => {
    let ignore = false;

    async function loadCounts() {
      try {
        const response = await apiFetch('/analytics/status-counts');
        if (ignore || onUnauthorized(response)) return;

        const data = await response.json();
        if (ignore) return;

        if (response.ok) {
          setCounts(data);
          setError('');
        } else {
          setError(data.message);
        }
      } catch (error) {
        console.error('Loading status counts failed:', error);
        if (!ignore) setError('Could not load status counts');
      }
    }

    loadCounts();
    return () => {
      ignore = true;
    };
  }, [tickets]);

  if (error) return <p className="summary-error">{error}</p>;
  if (!counts) return <p>Loading counts...</p>;

  const text = STATUSES.map((status) => {
    const row = counts.find((c) => c.status === status);
    return `${status}: ${row ? row.count : 0}`;
  }).join(', ');

  return <p>{text}</p>;
}

export default StatusCounts;
