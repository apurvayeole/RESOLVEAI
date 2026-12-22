import { Link } from 'react-router-dom';

function RegisterPage({ name, email, password, onNameChange, onEmailChange, onPasswordChange, onSubmit, onLinkClick }) {
  return (
    <>
      <form onSubmit={onSubmit}>
        <input
          type="text"
          placeholder="Name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
        />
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
        <button type="submit">Register</button>
      </form>
      <Link to="/login" onClick={onLinkClick}>Already have an account? Log in</Link>
    </>
  );
}

export default RegisterPage;
