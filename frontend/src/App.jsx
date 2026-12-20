import { useState, useEffect } from 'react';

function App() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [tickets, setTickets] = useState([]);
  const [loggedIn, setLoggedIn] = useState(() => !!localStorage.getItem('token'));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user')));

  function showUser(user) {
    setMessage(`Logged in as ${user.name} (${user.email})`);
  }

  async function loadTickets() {
    try {
      const response = await fetch('http://localhost:3000/tickets', {
        headers: { Authorization: 'Bearer ' + localStorage.getItem('token') },
      });

      if (response.ok) {
        setTickets(await response.json());
      } else if (response.status === 401) {
        // Token missing or expired: log out and tell the user
        logout();
        setMessage('Session expired, please log in again');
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

  async function createTicket(e) {
    e.preventDefault();

    try {
      const response = await fetch('http://localhost:3000/tickets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + localStorage.getItem('token'),
        },
        body: JSON.stringify({ title, description }),
      });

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
      const response = await fetch('http://localhost:3000/tickets/' + id + '/status', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + localStorage.getItem('token'),
        },
        body: JSON.stringify({ status }),
      });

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
      {!loggedIn && (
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
