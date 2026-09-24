import { useCallback, useEffect, useState } from 'react';
import Header from './components/Header';
import Nav from './components/Nav';
import Overview from './sections/Overview';
import Reading from './sections/Reading';
import Projects from './sections/Projects';
import Simulations from './sections/Simulations';
import SignIn from './sections/SignIn';
import Write from './sections/Write';
import SignalWave from './components/SignalWave';
import './App.css';

const PUBLIC_SECTIONS = ['overview', 'reading', 'projects', 'simulations'];
const IDLE_LIMIT_MS = 30 * 60 * 1000;

function App() {
  const [section, setSection] = useState('overview');
  // { token, login } while signed in. Held in memory only: a reload signs out.
  const [session, setSession] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const signOut = useCallback(() => {
    setSession(null);
    setEditingId(null);
    setSection((s) => (s === 'write' ? 'overview' : s));
  }, []);

  // Sign out after 30 minutes without input.
  useEffect(() => {
    if (!session) return;
    let timer = setTimeout(signOut, IDLE_LIMIT_MS);
    const bump = () => {
      clearTimeout(timer);
      timer = setTimeout(signOut, IDLE_LIMIT_MS);
    };
    const events = ['keydown', 'pointerdown', 'scroll'];
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, bump));
    };
  }, [session, signOut]);

  const sections = session ? [...PUBLIC_SECTIONS, 'write'] : PUBLIC_SECTIONS;

  const select = (name) => {
    if (name === 'write') setEditingId(null);
    setSection(name);
  };

  let content;
  if (section === 'overview') content = <Overview />;
  else if (section === 'reading') {
    content = (
      <Reading
        onEdit={session ? (id) => { setEditingId(id); setSection('write'); } : null}
      />
    );
  } else if (section === 'projects') content = <Projects />;
  else if (section === 'simulations') content = <Simulations />;
  else if (section === 'signin') {
    content = <SignIn onSignIn={(s) => { setSession(s); setSection('write'); }} />;
  } else if (section === 'write' && session) {
    content = (
      <Write
        key={editingId ?? 'new'}
        session={session}
        editingId={editingId}
        onSignOut={signOut}
      />
    );
  }

  return (
    <>
      <div className="top-bar">
        <div className="top-bar-inner">
          <Header />
          <Nav sections={sections} onSelect={select} activeSection={section} />
        </div>
      </div>

      <main className={section === 'write' ? 'wide' : ''}>
        <div className="panel">{content}</div>
        <footer className="site-footer">
          {session ? (
            <button className="btn link" onClick={signOut}>Sign out ({session.login})</button>
          ) : (
            section !== 'signin' && (
              <button className="btn link" onClick={() => setSection('signin')}>Author sign in</button>
            )
          )}
        </footer>
      </main>

      <SignalWave />
    </>
  );
}

export default App;
