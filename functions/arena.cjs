'use strict';
const { randomInt, randomUUID } = require('node:crypto');
const { fields, fail } = require('./domain.cjs');

const waitMs = 30000, roundMs = 15000, answerMs = 12000, count = 3;
const seat = uid => 'arenaSeats/' + uid;
function draw(bank) {
  const pool = bank.filter(q => q.options.length === 4 && q.q.length <= 88 && q.options.every(a => a.length <= 24));
  if (pool.length < count) fail('failed-precondition','Arena content unavailable');
  const deck = [];
  while (deck.length < count) {
    const [q] = pool.splice(randomInt(pool.length), 1);
    const order = [0,1,2,3];
    for (let i=3; i>0; --i) {
      const j = randomInt(i+1);
      [order[i],order[j]] = [order[j],order[i]];
    }
    deck.push({text:q.q, options:order.map(n => q.options[n]), correct:order.indexOf(q.correct)});
  }
  return deck;
}

// Each approved UID uses one seat and at most one room as host. Never trust client scores,
// device clocks, branch labels, avatar selections or caller-supplied opponent identities.
module.exports = function createArena({db, bank, roster, clock = Date.now}) {
  return async function arena(uid, data, token) {
    if (!roster.has(uid)) fail('permission-denied','Roster membership required');
    const command = data?.command;
    if (!['join','poll','answer','leave'].includes(command)) fail('invalid-argument','Unknown command');
    fields(data, command === 'answer' ? ['command','match','round','choice'] : ['command']);
    if (command === 'answer' && (!Number.isInteger(data.choice) || data.choice < 0 || data.choice > 3))
      fail('invalid-argument','Invalid choice');
    return db.runTransaction(async tx => {
      const now = clock();
      const get = async path => (await tx.get(db.doc(path))).data();
      const self = await get('users/'+uid);
      if (self?.status !== 'active' || token.auth_time <= (self.sessionCutoff || 0)) fail('permission-denied','Session ended');
      const mine = await get(seat(uid));
      if (mine && now - mine.last < 400 && command !== 'leave') fail('resource-exhausted','Slow down');
      const save = value => tx.set(db.doc(seat(uid)),{...value,last:now});
      const queue = 'arenaQueue/newton';
      const live = mine?.until > now;
      if (command === 'leave') {
        if (live && mine.host) {
          const path = 'arenaRooms/'+mine.host;
          const match = await get(path);
          if (match?.id === mine.id && now < match.start + roundMs*count) tx.delete(db.doc(path));
        } else if (live && (await get(queue))?.uid === uid) tx.delete(db.doc(queue));
        if (mine) tx.delete(db.doc(seat(uid)));
        return {phase:'closed'};
      }
      if (!live && command !== 'join') return {phase:'closed'};
      if (live && !mine.host) {
        if ((await get(queue))?.uid !== uid) { tx.delete(db.doc(seat(uid))); return {phase:"closed"}; }
        if (command === 'answer') fail('failed-precondition','Waiting for opponent');
        save(mine);
        return {phase:'waiting',remaining:mine.until-now};
      }
      let room, path;
      if (!live) {
        const other = await get(queue);
        const eligible = other && other.uid !== uid && roster.has(other.uid) && other.until > now;
        const peer = eligible && await get(seat(other.uid));
        const rival = peer && await get('users/'+other.uid);
        if (!peer || peer.host || peer.until !== other.until || now-peer.last > 8000 ||
            rival?.status !== 'active' || peer.authTime <= (rival.sessionCutoff||0)) {
          const until = now+waitMs;
          tx.set(db.doc(queue),{uid,until});
          save({until,authTime:token.auth_time});
          return {phase:'waiting',remaining:waitMs};
        }
        room = {id:randomUUID(),start:now+4000,players:[other.uid,uid],
          avatars:[rival.profile.avatarConfig,self.profile.avatarConfig],deck:draw(bank()),
          picks:{0:Array(count).fill(null),1:Array(count).fill(null)}};
        path = 'arenaRooms/'+other.uid;
        const shared = {host:other.uid,id:room.id,until:room.start+roundMs*count+30000};
        tx.delete(db.doc(queue));
        tx.set(db.doc(seat(other.uid)),{...shared,last:peer.last});
        save(shared);
        tx.set(db.doc(path),room);
      } else {
        path = 'arenaRooms/'+mine.host;
        room = await get(path);
        if (!room || room.id !== mine.id || !room.players.includes(uid)) {
          tx.delete(db.doc(seat(uid)));
          return {phase:'closed'};
        }
        save(mine);
      }
      const me = room.players.indexOf(uid);
      const elapsed = now-room.start;
      const round = Math.floor(elapsed/roundMs);
      const offset = elapsed-round*roundMs;
      const open = round>=0 && round<count && offset<answerMs;
      if (command==='answer') {
        if (!open || data.match !== room.id || data.round !== round) fail('failed-precondition','Round closed');
        const prev = room.picks[me][round];
        if (prev !== null && prev !== data.choice) fail('already-exists','Answer locked');
        room.picks[me][round] = data.choice;
        tx.set(db.doc(path),room);
      }
      const visible = Math.max(0,round+(open ? 0 : 1));
      const scores = [me,1-me].map(p => room.deck.reduce((sum,q,n) =>
        sum + Number(n<visible && room.picks[p][n]===q.correct)*2, 0));
      const base = {match:room.id,avatar:room.avatars[1-me],scores};
      if (elapsed<0) return {...base,phase:'ready',remaining:-elapsed};
      if (round>=count) return {...base,phase:'finished'};
      const {text,options,correct} = room.deck[round];
      return {...base,phase:open?'playing':'review',round,text,options,
        remaining:(open?answerMs:roundMs)-offset,choice:room.picks[me][round],
        ...(!open ? {correct,opponent:room.picks[1-me][round]} : {})};
    });
  };
};
