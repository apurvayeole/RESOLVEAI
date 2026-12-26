import { useState } from 'react';
import { apiFetch } from './api';

function AskBox({ onUnauthorized }) {
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState(null); // { answer, sources }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await apiFetch('/ask', {
        method: 'POST',
        body: JSON.stringify({ question }),
      });
      if (onUnauthorized(response)) return;

      const data = await response.json();

      if (response.ok) {
        setResult(data);
      } else {
        setError(data.message);
      }
    } catch (error) {
      console.error('Ask failed:', error);
      setError('Could not reach the server');
    } finally {
      setLoading(false);
    }
  }

  // Two chunks can come from the same article, so remove repeated titles
  const sources = result ? [...new Set(result.sources)] : [];

  return (
    <section>
      <form onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Ask a question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button type="submit" disabled={loading || question.trim() === ''}>
          {loading ? 'Asking...' : 'Ask'}
        </button>
      </form>

      {error && <p className="summary-error">{error}</p>}

      {result && (
        <div className="summary">
          <p>{result.answer}</p>
          {sources.length > 0 && (
            <>
              <strong>Sources</strong>
              <ul>
                {sources.map((title) => (
                  <li key={title}>{title}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export default AskBox;
