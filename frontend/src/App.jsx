import { useState, useEffect } from 'react';
import { apiFetch } from './api';
import './App.css';

function App() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [tickets, setTickets] = useState([]);
  const [loggedIn, setLoggedIn] = useState(() => !!localStorage.getItem('token'));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user')));
  const [name, setName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegister, setShowRegister] = useState(false);

  function showUser(user) {
    setMessage(`Logged in as ${user.name} (${user.email})`);
  }

  async function loadTickets() {
    try {
      const response = await apiFetch('/tickets');
      if (handleUnauthorized(response)) return;

      if (response.ok) {
        setTickets(await response.json());
      } else {
        const data = await response.json();
        setMessage(data.message);
      }
    } catch (error) {
      console.error('Loading tickets failed:', error);
      setMessage('Could not load tickets');
    }
  }

  async function login() {
    try {
      const response = await fetch('http://localhost:3000/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      console.log(data);

      if (response.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        setUser(data.user);
        setLoggedIn(true);
        showUser(data.user);
        loadTickets();
      } else {
        setMessage(data.message);
      }
    } catch (error) {
      console.error('Login request failed:', error);
      setMessage('Could not reach the server');
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    login();
  }

  async function register(e) {
    e.preventDefault();

    try {
      const response = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email: regEmail, password: regPassword }),
      });

      const data = await response.json();

      if (response.ok) {
        setName('');
        setRegEmail('');
        setRegPassword('');
        setShowRegister(false);
        setMessage('Registered, please log in');
      } else {
        // 409 (email already used), 400 (missing fields) and other errors
        setMessage(data.message);
      }
    } catch (error) {
      console.error('Register request failed:', error);
      setMessage('Could not reach the server');
    }
  }

  async function createTicket(e) {
    e.preventDefault();

    try {
      const response = await apiFetch('/tickets', {
        method: 'POST',
        body: JSON.stringify({ title, description }),
      });
      if (handleUnauthorized(response)) return;

      const data = await response.json();

      if (response.ok) {
        setTitle('');
        setDescription('');
        loadTickets();
      } else {
        setMessage(data.message);
      }
    } catch (error) {
      console.error('Creating ticket failed:', error);
      setMessage('Could not reach the server');
    }
  }

  async function changeStatus(id, status) {
    try {
      const response = await apiFetch('/tickets/' + id + '/status', {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (handleUnauthorized(response)) return;

      if (response.ok) {
        loadTickets();
      } else {
        const data = await response.json();
        setMessage(data.message);
      }
    } catch (error) {
      console.error('Changing status failed:', error);
      setMessage('Could not reach the server');
    }
  }

  // Returns true if the response was a 401 and the user was logged out
  function handleUnauthorized(response) {
    if (response.status === 401) {
      logout();
      setMessage('Session expired, please log in again');
      return true;
    }
    return false;
  }

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setTickets([]);
    setMessage('');
    setLoggedIn(false);
  }

  // On page load: if a token was saved earlier, restore the user and load tickets
  useEffect(() => {
    if (localStorage.getItem('token')) {
      const savedUser = localStorage.getItem('user');
      if (savedUser) showUser(JSON.parse(savedUser));
      loadTickets();
    }
  }, []);

  return (
    <>
      {!loggedIn && !showRegister && (
        <>
          <form onSubmit={handleSubmit}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="submit">Log in</button>
          </form>
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setShowRegister(true);
              setMessage('');
            }}
          >
            No account? Register
          </button>
        </>
      )}

      {!loggedIn && showRegister && (
        <>
          <form onSubmit={register}>
            <input
              type="text"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              type="email"
              placeholder="Email"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
            />
            <input
              type="password"
              placeholder="Password"
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
            />
            <button type="submit">Register</button>
          </form>
          <button
            type="button"
            className="link-button"
            onClick={() => {
              setShowRegister(false);
              setMessage('');
            }}
          >
            Already have an account? Log in
          </button>
        </>
      )}

      {loggedIn && (
        <>
          <button onClick={logout}>Log out</button>

          <form onSubmit={createTicket}>
            <input
              type="text"
              placeholder="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <textarea
              placeholder="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <button type="submit">Create ticket</button>
          </form>
        </>
      )}

      {message && <p>{message}</p>}

      <ul>
        {tickets.map((t) => (
          <li key={t.id}>
            {t.title} -{' '}
            {user?.role === 'agent' || user?.role === 'admin' ? (
              <select
                value={t.status}
                onChange={(e) => changeStatus(t.id, e.target.value)}
              >
                <option value="open">open</option>
                <option value="in_progress">in_progress</option>
                <option value="resolved">resolved</option>
              </select>
            ) : (
              t.status
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

export default App;
