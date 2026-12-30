import { useCallback, useEffect, useState } from 'react';
import Header from './components/Header';
import Nav from './components/Nav';
import Overview from './sections/Overview';
import Reading from './sections/Reading';
import Projects from './sections/Projects';
import Research from './sections/Research';
import SignIn from './sections/SignIn';
import Write from './sections/Write';
import SignalWave from './components/SignalWave';
import './App.css';

const PUBLIC_SECTIONS = ['overview', 'research', 'projects'];
// The reading notes stay available to the signed-in author, who edits them there.
const AUTHOR_SECTIONS = ['reading', 'write'];
const IDLE_LIMIT_MS = 30 * 60 * 1000;

function App() {
  const [section, setSection] = useState('overview');
  // { token, login } while signed in. Held in memory only: a reload signs out.
  const [session, setSession] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const signOut = useCallback(() => {
    setSession(null);
    setEditingId(null);
    setSection((s) => (AUTHOR_SECTIONS.includes(s) ? 'overview' : s));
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

  const sections = session ? [...PUBLIC_SECTIONS, ...AUTHOR_SECTIONS] : PUBLIC_SECTIONS;

  const select = (name) => {
    if (name === 'write') setEditingId(null);
    setSection(name);
  };

  let content;
  if (section === 'overview') content = <Overview />;
  else if (section === 'research') content = <Research />;
  else if (section === 'reading' && session) {
    content = (
      <Reading
        onEdit={(id) => { setEditingId(id); setSection('write'); }}
      />
    );
  } else if (section === 'projects') content = <Projects />;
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
