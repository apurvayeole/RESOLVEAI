import { useState, useEffect } from 'react';
import { apiFetch } from './api';
import { socket } from './socket';
import './App.css';
import TicketList from './TicketList';
import CreateTicketForm from './CreateTicketForm';
import AskBox from './AskBox';
import StatusCounts from './StatusCounts';
import LoginPage from './LoginPage';
import RegisterPage from './RegisterPage';
import ProtectedRoute from './ProtectedRoute';
import { Link, Routes, Route, Navigate, useNavigate } from 'react-router-dom';

function App() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [tickets, setTickets] = useState([]);
  const [loggedIn, setLoggedIn] = useState(() => !!localStorage.getItem('token'));
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user')));
  const [name, setName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const navigate = useNavigate();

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
        navigate('/tickets');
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
        navigate('/login');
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

  async function createTicket(title, description) {
    try {
      const response = await apiFetch('/tickets', {
        method: 'POST',
        body: JSON.stringify({ title, description }),
      });
      if (handleUnauthorized(response)) return false;

      const data = await response.json();

      if (response.ok) {
        loadTickets();
        return true;
      } else {
        setMessage(data.message);
        return false;
      }
    } catch (error) {
      console.error('Creating ticket failed:', error);
      setMessage('Could not reach the server');
      return false;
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

  // Returns the summary text, or null on any error (the row shows the error)
  async function summarizeTicket(id) {
    try {
      const response = await apiFetch('/tickets/' + id + '/summary', { method: 'POST' });
      if (handleUnauthorized(response)) return null;

      if (response.ok) {
        const data = await response.json();
        return data.summary;
      }
      return null;
    } catch (error) {
      console.error('Summarizing ticket failed:', error);
      return null;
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

  // Keep the socket connected only while the user is logged in
  useEffect(() => {
    if (!loggedIn) return;

    // Swap the updated ticket into the list; prev is always the latest list
    function handleTicketUpdated(updated) {
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    }

    // Add a new ticket to the top, unless it's already in the list
    function handleTicketCreated(newTicket) {
      setTickets((prev) =>
        prev.some((t) => t.id === newTicket.id) ? prev : [newTicket, ...prev]
      );
    }

    socket.on('ticket:updated', handleTicketUpdated);
    socket.on('ticket:created', handleTicketCreated);
    socket.connect();

    return () => {
      socket.off('ticket:updated', handleTicketUpdated);
      socket.off('ticket:created', handleTicketCreated);
      socket.disconnect();
    };
  }, [loggedIn]);

 
  return (
    <div className="container">
      <nav>
        <Link to="/login" onClick={() => setMessage('')}>Login</Link> |{' '}
        <Link to="/tickets" onClick={() => setMessage('')}>Tickets</Link>
      </nav>

      <Routes>
        <Route
          path="/login"
          element={
            <LoginPage
              email={email}
              password={password}
              onEmailChange={setEmail}
              onPasswordChange={setPassword}
              onSubmit={handleSubmit}
              onLinkClick={() => setMessage('')}
            />
          }
        />
        <Route
          path="/register"
          element={
            <RegisterPage
              name={name}
              email={regEmail}
              password={regPassword}
              onNameChange={setName}
              onEmailChange={setRegEmail}
              onPasswordChange={setRegPassword}
              onSubmit={register}
              onLinkClick={() => setMessage('')}
            />
          }
        />
        <Route
          path="/tickets"
          element={
            <ProtectedRoute loggedIn={loggedIn}>
              <button onClick={logout}>Log out</button>
              {user?.role === 'customer' && <AskBox onUnauthorized={handleUnauthorized} />}
              {(user?.role === 'agent' || user?.role === 'admin') && (
                <StatusCounts tickets={tickets} onUnauthorized={handleUnauthorized} />
              )}
              <CreateTicketForm onCreate={createTicket} />
              <TicketList
                tickets={tickets}
                user={user}
                onStatusChange={changeStatus}
                onSummarize={summarizeTicket}
              />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>

      {message && <p className="message">{message}</p>}
    </div>
  );
}

export default App;
