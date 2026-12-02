import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, LifeBuoy, LogOut, Plus, Search, Send, Ticket, X } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const statusOptions = ['open', 'in-progress', 'resolved', 'closed'];
const priorities = ['low', 'medium', 'high', 'urgent'];
const titleCase = (s = '') => s.replace('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const initials = (s = '') => s.split(/\s+/).map((x) => x[0]).join('').slice(0, 2).toUpperCase();
const dateTime = (s) => new Date(s).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

export default function App() {
  const [session, setSession] = useState(() => ({ token: localStorage.getItem('supportdesk-token'), user: JSON.parse(localStorage.getItem('supportdesk-user') || 'null') }));
  const [authMode, setAuthMode] = useState('login');
  const [authError, setAuthError] = useState('');
  const [tickets, setTickets] = useState([]);
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [reload, setReload] = useState(0);

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${API}${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(session.token ? { Authorization: `Bearer ${session.token}` } : {}), ...options.headers } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
    return data;
  }, [session.token]);

  useEffect(() => {
    const timer = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!session.token) return;
    let cancelled = false;
    setLoading(true); setError('');
    const params = new URLSearchParams({ page: String(page), limit: '8', search, status, priority });
    request(`/tickets?${params}`).then((data) => {
      if (cancelled) return;
      setTickets(data.tickets); setTotal(data.total); setPages(data.pages);
      if (ticket) setTicket(data.tickets.find((t) => t._id === ticket._id) || ticket);
    }).catch((err) => { if (!cancelled) { setError(err.message); notify(err.message, 'error'); } }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [request, session.token, page, search, status, priority, reload]);

  useEffect(() => {
    if (!session.token || session.user?.role !== 'admin') return;
    request('/users').then(setUsers).catch((err) => notify(err.message, 'error'));
  }, [request, session.token, session.user?.role, reload]);

  const authenticate = async (form) => {
    setAuthError('');
    try {
      const result = await request(`/auth/${authMode === 'signup' ? 'signup' : 'login'}`, { method: 'POST', body: JSON.stringify(form) });
      localStorage.setItem('supportdesk-token', result.token); localStorage.setItem('supportdesk-user', JSON.stringify(result.user));
      setSession({ token: result.token, user: result.user });
    } catch (err) { setAuthError(err.message); notify(err.message, 'error'); }
  };
  const signOut = () => { localStorage.removeItem('supportdesk-token'); localStorage.removeItem('supportdesk-user'); setSession({ token: null, user: null }); setTickets([]); setTicket(null); };
  const notify = (message, type = 'success') => { setToast({ message, type }); setTimeout(() => setToast(null), 3000); };
  const openTicket = async (item) => {
    try { setTicket(await request(`/tickets/${item._id}`)); }
    catch (err) { setError(err.message); notify(err.message, 'error'); }
  };
  const createTicket = async (body) => {
    const created = await request('/tickets', { method: 'POST', body: JSON.stringify(body) });
    setCreateOpen(false); setTicket(created); setPage(1); setReload((v) => v + 1); notify('Ticket created');
  };
  const updateTicket = async (body) => {
    try { const updated = await request(`/tickets/${ticket._id}`, { method: 'PATCH', body: JSON.stringify(body) });
      setTicket(updated); setTickets((list) => list.map((t) => t._id === updated._id ? updated : t)); notify('Ticket updated');
    } catch (err) { notify(err.message, 'error'); }
  };
  const addComment = async (body) => {
    try {
      const updated = await request(`/tickets/${ticket._id}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
      setTicket(updated); setTickets((list) => list.map((t) => t._id === updated._id ? updated : t)); notify('Message sent');
    } catch (err) { notify(err.message, 'error'); throw err; }
  };

  if (!session.token || !session.user) return <><AuthPage mode={authMode} setMode={(mode) => { setAuthError(''); setAuthMode(mode); }} onSubmit={authenticate} error={authError} />{toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}</>;
  const staff = ['agent', 'admin'].includes(session.user.role);

  return <div className="app"><header className="topbar"><button className="brand" onClick={() => setTicket(null)}><span className="brand-mark"><LifeBuoy size={18}/></span>Helpdesk</button><div className="top-right"><span className="user-chip"><span className="avatar">{initials(session.user.name)}</span>{session.user.name} <small>{session.user.role}</small></span><button className="text-button" onClick={signOut}><LogOut size={16}/> Sign out</button></div></header>
    <main className="container">{ticket ? <TicketPage ticket={ticket} user={session.user} request={request} onBack={() => { setTicket(null); setReload((v) => v + 1); }} onUpdate={updateTicket} onComment={addComment} /> : <>
      <div className="heading-row"><div><h1>Tickets</h1><p>{staff ? 'Search and manage support requests.' : 'Your support requests and replies.'}</p></div><button className="button primary" onClick={() => setCreateOpen(true)}><Plus size={16}/> New ticket</button></div>
      <section className="panel"><div className="filters"><label className="search"><Search size={17}/><input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by title"/></label><select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="all">All statuses</option>{statusOptions.map((x) => <option key={x} value={x}>{titleCase(x)}</option>)}</select><select aria-label="Filter by priority" value={priority} onChange={(e) => { setPriority(e.target.value); setPage(1); }}><option value="all">All priorities</option>{priorities.map((x) => <option key={x} value={x}>{titleCase(x)}</option>)}</select></div>
        {error && <StateBlock kind="error" title="Couldn’t load tickets" text={error} action="Try again" onAction={() => setReload((v) => v + 1)}/>}
        {!error && loading && <StateBlock title="Loading tickets…" text="Please wait while we load your queue."/>}
        {!error && !loading && tickets.length === 0 && <StateBlock title="No tickets found" text={search || status !== 'all' || priority !== 'all' ? 'Try changing your search or filters.' : 'Create a ticket when you need support.'} action="Create ticket" onAction={() => setCreateOpen(true)}/>}
        {!error && !loading && tickets.length > 0 && <><div className="table-scroll"><table><thead><tr><th>Ticket</th><th>Requester</th><th>Priority</th><th>Status</th><th>Updated</th></tr></thead><tbody>{tickets.map((item) => <tr key={item._id} onClick={() => openTicket(item)}><td><strong>{item.title}</strong><small>#{item._id.slice(-6).toUpperCase()}</small></td><td>{item.createdBy?.name || '—'}</td><td><Badge value={item.priority} type="priority"/></td><td><Badge value={item.status} type="status"/></td><td>{new Date(item.updatedAt).toLocaleDateString()}</td></tr>)}</tbody></table></div><div className="pagination"><span>{total} ticket{total === 1 ? '' : 's'}</span><div><button className="button secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft size={15}/>Previous</button><span>Page {page} of {pages}</span><button className="button secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next<ChevronRight size={15}/></button></div></div></>}
      </section></>}
      {session.user.role === 'admin' && <AdminUsers users={users} onRole={async (id, role) => { try { const updated = await request(`/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }); setUsers((items) => items.map((item) => item._id === id ? updated : item)); notify(`${updated.name}'s role updated`); } catch (err) { notify(err.message, 'error'); } }} />}
    </main>{createOpen && <CreateDialog onClose={() => setCreateOpen(false)} onCreate={createTicket} onError={(message) => notify(message, 'error')}/ >}{toast && <div className={`toast ${toast.type}`}>{toast.type === 'success' && <Check size={16}/>} {toast.message}</div>}</div>;
}

function AdminUsers({ users, onRole }) {
  return <section className="panel admin-panel"><div className="admin-heading"><h2>Manage user roles</h2><p>Only administrators can change roles.</p></div><div className="table-scroll"><table><thead><tr><th>User</th><th>Email</th><th>Role</th></tr></thead><tbody>{users.map((user) => <tr key={user._id}><td>{user.name}</td><td>{user.email}</td><td><select aria-label={`Change role for ${user.name}`} value={user.role} onChange={(e) => onRole(user._id, e.target.value)}><option value="employee">Employee</option><option value="agent">Agent</option><option value="admin">Admin</option></select></td></tr>)}</tbody></table></div></section>;
}

function AuthPage({ mode, setMode, onSubmit, error }) {
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); await onSubmit({ ...(mode === 'signup' ? { name } : {}), email, password }); setBusy(false); };
  return <main className="auth-wrap"><section className="auth-card"><div className="auth-logo"><span className="brand-mark"><LifeBuoy size={19}/></span><strong>Helpdesk</strong></div><h1>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1><p>{mode === 'signup' ? 'Sign up as an employee to submit support tickets.' : 'Sign in to view and manage your support tickets.'}</p><form onSubmit={submit} className="form">{mode === 'signup' && <label>Full name<input required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name"/></label>}<label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email"/></label><label>Password<input type="password" required minLength={mode === 'signup' ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}/></label>{error && <div className="inline-error">{error}</div>}<button className="button primary full" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}</button></form><div className="auth-switch">{mode === 'signup' ? 'Already registered?' : 'Need an employee account?'} <button onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')}>{mode === 'signup' ? 'Sign in' : 'Sign up'}</button></div></section></main>;
}

function Badge({ value, type }) { return <span className={`badge ${type}-${value}`}><i/>{titleCase(value)}</span>; }
function StateBlock({ title, text, action, onAction, kind }) { return <div className={`state ${kind || ''}`}><span className="state-icon">{kind === 'error' ? '!' : <Ticket size={20}/>}</span><strong>{title}</strong><p>{text}</p>{action && <button className="button secondary" onClick={onAction}>{action}</button>}</div>; }

function TicketPage({ ticket, user, request, onBack, onUpdate, onComment }) {
  const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false); const staff = ['agent', 'admin'].includes(user.role);
  const submit = async (e) => { e.preventDefault(); if (!message.trim()) return; setBusy(true); try { await onComment(message.trim()); setMessage(''); } finally { setBusy(false); } };
  const assignMe = async () => onUpdate({ assignedTo: user.id });
  const comments = staff ? ticket.comments : ticket.comments.filter((c) => ['agent', 'admin'].includes(c.author?.role));
  return <><button className="back-link" onClick={onBack}><ArrowLeft size={16}/> Back to tickets</button><article className="detail-panel"><div className="detail-head"><div><small>Ticket #{ticket._id.slice(-6).toUpperCase()}</small><h1>{ticket.title}</h1></div><div className="detail-badges"><Badge value={ticket.status} type="status"/><Badge value={ticket.priority} type="priority"/></div></div><div className="detail-grid"><div><small>Created by</small><strong>{ticket.createdBy?.name || '—'} <span>{ticket.createdBy?.email}</span></strong></div><div><small>Assigned to</small><strong>{ticket.assignedTo?.name || 'Unassigned'}</strong></div><div><small>Created</small><strong>{dateTime(ticket.createdAt)}</strong></div><div><small>Last updated</small><strong>{dateTime(ticket.updatedAt)}</strong></div></div>{staff && <div className="staff-controls"><button className="button secondary" disabled={ticket.assignedTo?._id === user.id} onClick={assignMe}>{ticket.assignedTo?._id === user.id ? 'Assigned to me' : 'Assign to me'}</button><label>Status<select value={ticket.status} onChange={(e) => onUpdate({ status: e.target.value })}>{statusOptions.map((x) => <option value={x} key={x}>{titleCase(x)}</option>)}</select></label></div>}<section className="description"><h2>Description</h2><p>{ticket.description}</p></section><section className="conversation"><h2>Messages <span>{comments.length}</span></h2>{comments.length === 0 ? <p className="muted">No support replies yet.</p> : comments.map((comment) => <div className="message" key={comment._id}><div className="avatar">{initials(comment.author?.name || 'Support')}</div><div><div className="message-meta"><strong>{comment.author?.name || 'Support'}</strong><span>{titleCase(comment.author?.role || 'agent')}</span><time>{dateTime(comment.createdAt)}</time></div><p>{comment.body}</p></div></div>)}</section><form className="comment-form" onSubmit={submit}><label htmlFor="comment">Add a comment</label><textarea id="comment" rows="3" value={message} onChange={(e) => setMessage(e.target.value)} placeholder={staff ? 'Write a reply to the employee…' : 'Write a message to support…'}/><button className="button primary" disabled={busy || !message.trim()}>{busy ? 'Sending…' : 'Send message'} <Send size={15}/></button></form></article></>;
}

function CreateDialog({ onClose, onCreate, onError }) {
  const [title, setTitle] = useState(''); const [description, setDescription] = useState(''); const [priority, setPriority] = useState('medium'); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setError(''); try { await onCreate({ title, description, priority }); } catch (err) { setError(err.message); onError(err.message); } finally { setBusy(false); } };
  return <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}><form className="dialog" onSubmit={submit}><div className="dialog-head"><h2>New ticket</h2><button className="icon-button" type="button" onClick={onClose}><X size={18}/></button></div><label>Title<input autoFocus required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)}/></label><label>Description<textarea required rows={5} value={description} onChange={(e) => setDescription(e.target.value)}/></label><label>Priority<select value={priority} onChange={(e) => setPriority(e.target.value)}>{priorities.map((x) => <option key={x} value={x}>{titleCase(x)}</option>)}</select></label>{error && <div className="inline-error">{error}</div>}<div className="dialog-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>{busy ? 'Creating…' : 'Create ticket'}</button></div></form></div>;
}
