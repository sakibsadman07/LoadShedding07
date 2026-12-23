import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { createHash, randomUUID } from 'crypto';
import fs from 'fs';
import { moderate } from './moderation.js';

const app = express();
app.use(express.static('dist'));
const http = createServer(app);
const io = new Server(http, { maxHttpBufferSize: 4096 });

// Small JSON store; swap for Postgres or SQLite before scaling.
const db = fs.existsSync('data.json') ? JSON.parse(fs.readFileSync('data.json')) : { users: {}, reports: [] };
const save = () => fs.writeFileSync('data.json', JSON.stringify(db));
const players = new Map();
const A = ['Quiet','Sunny','Misty','Gentle','Lucky','Rainy'], N = ['Doel','Shapla','Ilish','Kodom','Nodi','Jonaki'];
const pick = a => a[Math.random() * a.length | 0];
const blocked = (a, b) => db.users[a.uid].blocks.includes(b.uid) || db.users[b.uid].blocks.includes(a.uid);
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 4;
const num = (v, m = 60) => Math.max(-m, Math.min(m, Number(v) || 0));

io.on('connection', socket => {
  let me, hits = [];
  const limit = (max, ms) => { const t = Date.now(); hits = hits.filter(h => t - h < ms); hits.push(t); return hits.length > max; };
  const other = id => { const o = players.get(id); return me && o && o !== me && !blocked(me, o) ? o : null; };

  socket.on('join', (d, ack) => {
    if (me || typeof ack !== 'function') return;
    const token = typeof d?.token === 'string' && d.token.length === 36 ? d.token : randomUUID();
    const uid = createHash('sha256').update(token).digest('hex').slice(0, 16);
    const user = db.users[uid] ||= { name: `${pick(A)} ${pick(N)} ${100 + Math.random() * 900 | 0}`, blocks: [], reporters: [] };
    if (user.reporters.length >= 3) return ack({ error: 'This profile is suspended pending review.' });
    if ([...players.values()].some(p => p.uid === uid)) return ack({ error: 'You are already in the town in another tab.' });
    save();
    me = { id: socket.id, uid, name: user.name, female: !!d?.female, color: num(d?.color, 3) | 0, x: 0, y: 0, z: 8, ry: 0, anim: 'idle', chats: new Set(), asked: new Set() };
    players.set(socket.id, me);
    ack({ token, id: socket.id, name: user.name });
  });

  socket.on('move', d => {
    if (!me || !d) return;
    Object.assign(me, { x: num(d.x), y: num(d.y, 3), z: num(d.z), ry: num(d.ry, 7), anim: ['idle','walk','run','wave','sit'].includes(d.anim) ? d.anim : 'idle' });
  });

  // A private chat opens only after the other person accepts.
  socket.on('ask', id => {
    const o = other(id);
    if (!o || !near(me, o) || me.asked.has(id) || limit(8, 10000)) return;
    me.asked.add(id);
    io.to(id).emit('ask', { id: me.id, name: me.name });
  });
  socket.on('accept', id => {
    const o = other(id);
    if (!o?.asked.has(me.id)) return;
    me.chats.add(id); o.chats.add(me.id);
    io.to(id).emit('open', { id: me.id, name: me.name });
    socket.emit('open', { id, name: o.name });
  });
  socket.on('msg', (d, ack) => {
    const o = other(d?.to);
    if (typeof ack !== 'function') return;
    if (!o || !me.chats.has(o.id) || !near(me, o)) return ack({ error: 'Move closer to keep chatting.' });
    if (limit(6, 8000)) return ack({ error: 'Slow down a little.' });
    const text = String(d.text || '').trim().slice(0, 300);
    const error = text ? moderate(text) : 'Empty message.';
    if (error) return ack({ error });
    io.to(o.id).emit('msg', { from: me.id, text });
    ack({ text });
  });

  socket.on('block', id => {
    const o = other(id);
    if (!o) return;
    db.users[me.uid].blocks.push(o.uid); save();
    me.chats.delete(id); o.chats.delete(me.id);
    io.to(id).emit('closed', me.id);
  });
  socket.on('report', id => {
    const o = players.get(id);
    if (!me || !o || o === me || !(me.chats.has(id) || o.asked.has(me.id) || near(me, o))) return;
    const u = db.users[o.uid];
    if (u.reporters.includes(me.uid)) return;
    u.reporters.push(me.uid);
    db.reports.push({ by: me.uid, about: o.uid, at: new Date().toISOString() }); save();
    if (u.reporters.length >= 3) io.sockets.sockets.get(id)?.disconnect(true);
  });

  socket.on('disconnect', () => {
    players.delete(socket.id);
    for (const p of players.values()) { p.chats.delete(socket.id); p.asked.delete(socket.id); }
    io.emit('closed', socket.id);
  });
});

setInterval(() => {
  for (const me of players.values())
    io.to(me.id).volatile.emit('world', { online: players.size, players: [...players.values()]
      .filter(p => p !== me && !blocked(me, p))
      .map(({ id, name, female, color, x, y, z, ry, anim }) => ({ id, name, female, color, x, y, z, ry, anim })) });
}, 70);
http.listen(process.env.PORT || 3001);
