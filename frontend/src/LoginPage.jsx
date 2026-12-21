import { Link } from 'react-router-dom';

function LoginPage({ email, password, onEmailChange, onPasswordChange, onSubmit }) {
  return (
    <>
      <form onSubmit={onSubmit}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
        />
        <button type="submit">Log in</button>
      </form>
      <Link to="/register">No account? Register</Link>
    </>
  );
}

export default LoginPage;
