import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { io } from 'socket.io-client';
import { createWorld } from './world.js';
import './style.css';

function App() {
  const [me, setMe] = useState(null), [hud, setHud] = useState({ online: 0, nearby: [] });
  const [female, setFemale] = useState(false), [color, setColor] = useState(0), [adult, setAdult] = useState(false);
  const [ask, setAsk] = useState(null), [chat, setChat] = useState(null), [log, setLog] = useState([]);
  const [text, setText] = useState(''), [note, setNote] = useState('');
  const socket = useRef(), world = useRef(), el = useRef(), chatRef = useRef(), input = useRef({ x: 0, y: 0 });
  chatRef.current = chat;

  useEffect(() => {
    const s = socket.current = io();
    s.on('ask', setAsk);
    s.on('open', c => { setChat(c); setLog([]); setAsk(null); });
    s.on('msg', m => m.from === chatRef.current?.id && setLog(l => [...l, m]));
    s.on('closed', id => { setChat(c => c?.id === id ? null : c); setAsk(a => a?.id === id ? null : a); });
    s.on('disconnect', () => { setMe(null); setChat(null); setNote('Disconnected. Enter again to rejoin.'); if (!s.active) s.connect(); });
    const esc = e => e.key === 'Escape' && setChat(null);
    addEventListener('keydown', esc);
    return () => { s.close(); removeEventListener('keydown', esc); };
  }, []);
  useEffect(() => {
    if (!me) return;
    world.current = createWorld(el.current, socket.current, me, input.current, setHud);
    return () => world.current.dispose();
  }, [me]);

  const enter = () => socket.current.emit('join', { token: localStorage.getItem('ls-token'), female, color }, res => {
    if (res.error) return setNote(res.error);
    localStorage.setItem('ls-token', res.token); setNote(''); setMe({ ...res, female, color });
  });
  const send = e => {
    e.preventDefault();
    socket.current.emit('msg', { to: chat.id, text }, res => {
      setNote(res.error || '');
      if (res.text) { setLog(l => [...l, { mine: true, text: res.text }]); setText(''); }
    });
  };
  const safety = kind => { socket.current.emit(kind, chat.id); setNote(kind === 'block' ? 'Player blocked.' : 'Report sent.'); if (kind === 'block') setChat(null); };
  const stick = e => {
    if (!e.buttons) return;
    const b = e.currentTarget.getBoundingClientRect(), c = v => Math.max(-1, Math.min(1, v));
    input.current.x = c((e.clientX - b.x) / b.width * 2 - 1); input.current.y = c((e.clientY - b.y) / b.height * 2 - 1);
  };
  const release = () => input.current.x = input.current.y = 0;

  if (!me) return <main className="menu">
    <h1>LoadShedding</h1><p>A little world, a lot of connections.</p>
    <div>{['Male', 'Female'].map((g, i) => <button key={g} aria-pressed={female === !!i} onClick={() => setFemale(!!i)}>{g}</button>)}</div>
    <div>{['Teal', 'Red', 'Yellow', 'Indigo'].map((c, i) => <button key={c} aria-pressed={color === i} onClick={() => setColor(i)}>{c}</button>)}</div>
    <label><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} /> I am 18 or older and will be kind</label>
    <button className="go" disabled={!adult} onClick={enter}>Enter world</button>
    <small role="status">{note}</small>
  </main>;

  return <>
    <div ref={el} className="view" />
    <header className="panel">{hud.online} online
      <button onClick={() => world.current.night()}>Sunset / night</button>
      <button onClick={() => location.reload()}>Exit</button>
    </header>
    <aside className="panel">{hud.nearby.length ? hud.nearby.slice(0, 4).map(p => <div key={p.id}>{p.name}
      {p.close && <button onClick={() => { socket.current.emit('ask', p.id); setNote('Chat request sent.'); }}>Chat</button>}</div>) : 'No one nearby'}</aside>
    {ask && <div className="panel ask">{ask.name} wants to chat
      <button onClick={() => socket.current.emit('accept', ask.id)}>Accept</button>
      <button onClick={() => setAsk(null)}>Ignore</button>
      <button onClick={() => { socket.current.emit('block', ask.id); setAsk(null); }}>Block</button></div>}
    {chat && <section className="panel chat">
      <header>{chat.name}<button onClick={() => safety('report')}>Report</button><button onClick={() => safety('block')}>Block</button><button onClick={() => setChat(null)}>Close</button></header>
      <ol>{log.map((m, i) => <li key={i} className={m.mine ? 'mine' : ''}>{m.text}</li>)}</ol>
      <form onSubmit={send}><input value={text} maxLength={300} onChange={e => setText(e.target.value)} placeholder="Say something kind" /><button>Send</button></form>
    </section>}
    <div className="note" role="status">{note}</div>
    <div className="stick" onPointerDown={stick} onPointerMove={stick} onPointerUp={release} onPointerCancel={release} onPointerLeave={release}>Move</div>
    <nav className="actions">
      <button onClick={() => input.current.jump = true}>Jump</button>
      <button onClick={() => world.current.interact()}>Sit (E)</button>
      <button onClick={() => world.current.wave()}>Wave</button>
    </nav>
  </>;
}
createRoot(document.getElementById('root')).render(<App />);
