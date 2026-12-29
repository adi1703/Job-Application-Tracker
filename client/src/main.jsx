import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

async function api(path, method = 'GET', body) {
  const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.token }, body: body && JSON.stringify(body) });
  const data = await r.json().catch(() => ({ error: 'Server not reachable' }));
  if (r.status === 401) localStorage.removeItem('token');
  if (!r.ok) throw new Error(data.error);
  return data;
}

function Root() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [error, setError] = useState('');
  const logout = () => { localStorage.removeItem('token'); setToken(null); };
  async function login(e) {
    e.preventDefault();
    const mode = e.nativeEvent.submitter.value;
    try {
      const d = await api('/auth/' + mode, 'POST', Object.fromEntries(new FormData(e.target)));
      localStorage.token = d.token; setToken(d.token); setError('');
    } catch (x) { setError(x.message); }
  }
  if (token) return <App logout={logout} />;
  return <form className="box" onSubmit={login}><h2>Sign in</h2>
    <input name="email" type="email" placeholder="Email" required />
    <input name="password" type="password" placeholder="Password" minLength="6" required />
    <button value="login">Login</button><button value="register">Register</button>
    <p>{error}</p></form>;
}

const STATUS = ['Applied', 'Interview', 'Offer', 'Rejected'];
function App({ logout }) {
  const [jobs, setJobs] = useState([]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const run = async f => { try { setError(''); await f(); } catch (x) { setError(x.message); if (!localStorage.token) logout(); } };
  const load = async () => setJobs(await api('/jobs'));
  useEffect(() => { run(load); }, []);
  const change = (path, method, body) => run(async () => { await api(path, method, body); await load(); });
  const add = e => { e.preventDefault(); const f = e.target; change('/jobs', 'POST', Object.fromEntries(new FormData(f))).then(() => f.reset()); };
  const options = STATUS.map(s => <option key={s}>{s}</option>);
  const shown = jobs.filter(j => (!filter || j.status === filter) && (j.company + ' ' + j.role).toLowerCase().includes(q.toLowerCase()));
  return <main><h2>Job Application Tracker</h2><button onClick={logout}>Logout</button>
    <form onSubmit={add}><input name="company" placeholder="Company" required /><input name="role" placeholder="Role" required /><select name="status">{options}</select><button>Add</button></form>
    <input placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />
    <select value={filter} onChange={e => setFilter(e.target.value)}><option value="">All</option>{options}</select>
    {shown.map(j => <div className="card" key={j._id}><b>{j.company}</b> - {j.role}{' '}
      <select value={j.status} onChange={e => change('/jobs/' + j._id, 'PUT', { status: e.target.value })}>{options}</select>
      <button onClick={() => change('/jobs/' + j._id, 'DELETE')}>Delete</button></div>)}
    <p>{error}</p></main>;
}

createRoot(document.getElementById('root')).render(<Root />);
