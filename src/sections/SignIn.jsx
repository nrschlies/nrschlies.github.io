import { useState } from 'react';
import { verifyToken } from '../author/github';
import { hasAuthors, unlockAuthor } from '../author/registry';

function SignIn({ onSignIn }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [failures, setFailures] = useState(0);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      // Each failed attempt waits a little longer before the next one.
      if (failures) await new Promise((r) => setTimeout(r, Math.min(30, 2 ** failures) * 1000));
      let token;
      try {
        token = await unlockAuthor(username, password);
      } catch (err) {
        setFailures((n) => n + 1);
        throw err;
      }
      setPassword('');
      await verifyToken(token);
      onSignIn({ token, login: username.trim().toLowerCase() });
    } catch (err) {
      setError(err.message || 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  if (window.top !== window.self) {
    return <p>Sign-in is disabled inside frames.</p>;
  }

  if (!hasAuthors()) {
    return (
      <section className="sign-in">
        <h2>Sign in</h2>
        <p>No authors are registered.</p>
      </section>
    );
  }

  return (
    <section className="sign-in">
      <h2>Sign in</h2>
      <form onSubmit={submit} className="form-stack">
        <label>
          Username
          <input
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoFocus
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button className="btn primary" disabled={busy || !username || !password}>
            {busy ? 'Checking…' : 'Sign in'}
          </button>
        </div>
      </form>
    </section>
  );
}

export default SignIn;
