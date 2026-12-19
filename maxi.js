const fs = require('fs');
const path = require('path');
const MAXI_PREFIX = '!'; // everything — economy + games
const ALT_PREFIX = '-';
const DB_PATH = path.join(__dirname, 'maxi_db.json');
let DB = {};
try { DB = JSON.parse(fs.readFileSync(DB_PATH,'utf8') || '{}'); } catch(e){ DB = {}; }
function save(){ try{ fs.writeFileSync(DB_PATH, JSON.stringify(DB, null, 2)); }catch(e){} }
const OWNER_NUMBER = '2348037069698'; // <-- YOUR NUMBER HERE
const isOwner = (jid) => {
  const num = String(jid||'').replace(/[^0-9]/g,'');
  if (!num) return false;
  if (num.endsWith(OWNER_NUMBER.slice(-10))) return true;
  const sudo = String(process.env.SUDO||'').replace(/[^0-9]/g,'');
  if (sudo && num.endsWith(sudo.slice(-10))) return true;
  return false;
};
let CASES = {}; let CASE_NUM = 12; let BJ_GAMES = {}; let WORKING = {};
const fmt = n => Number(n||0).toLocaleString('en-US');
const now = () => Date.now()/1000;
const tag = (id) => '@' + String(id||'').split('@')[0];
const tax = (amt, rate=0.02) => { const t = Math.floor(amt*rate); return [t, amt-t]; };
function hasImmunity(jid){ return DB[jid] && DB[jid].immunityUntil && now() < DB[jid].immunityUntil; }
function immunityLeft(jid){ if(!hasImmunity(jid)) return 0; return Math.ceil((DB[jid].immunityUntil - now())/3600); }
function getSender(message){ return message.sender || message.participant || message.key?.participant || message.key?.remoteJid || message.from || ''; }
function getMention(message){
  try {
    if (message.mention && message.mention[0]) return message.mention[0];
    if (message.mentionedJid && message.mentionedJid[0]) return message.mentionedJid[0];
    const ctx = message.message?.extendedTextMessage?.contextInfo || message.quoted?.contextInfo;
    if (ctx?.mentionedJid?.[0]) return ctx.mentionedJid[0];
    if (ctx?.participant) return ctx.participant;
  } catch(e){} return null;
}
function getGroupId(message){ return message.jid || message.key?.remoteJid || ''; }
function getText(message){ return message.text || message.body || message.message?.conversation || message.message?.extendedTextMessage?.text || ''; }
async function reply(message, text, extraMentions=[]){
  const sender = getSender(message);
  const nums = [...new Set([...text.matchAll(/@(\d{5,15})/g)].map(m => m[1]))];
  const jids = nums.map(n => n + '@s.whatsapp.net');
  const mentions = [...new Set([sender, ...extraMentions, ...jids].filter(Boolean))];
  const opts = { mentions, mentionedJid: mentions };
  try { if (message.sendReply) return await message.sendReply(text, opts); } catch(e){}
  try { if (message.send) return await message.send(text, opts); } catch(e){}
  try { if (message.reply) return await message.reply(text, opts); } catch(e){}
  try { if (message.client && message.jid) return await message.client.sendMessage(message.jid, { text, mentions }); } catch(e){}
}
function needRegister(jid){
  if(isOwner(jid) && !DB[jid]){
    DB[jid] = { username:'owner', name:'Owner', no:'0000001', wallet:999999999, vault:999999999, level:100, xp:0, credit:850, reputation:999, wanted:0, married:false, partner:null, streak:999, last_daily:0, last_weekly:0, member_since: new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}), vehicles:['Lamborghini'], houses:['Mansion'], job:'Owner', failed_steal_against:{}, immunityUntil:0 };
    save();
  }
  if(!DB[jid]) return `mortal. you need an account first.\n${MAXI_PREFIX}register <username>, e.g. ${MAXI_PREFIX}register maxi`;
  return null;
}
function addXp(jid, xp){ const u=DB[jid]; u.xp+=xp; while(u.xp>=50*u.level){ u.xp-=50*u.level; u.level++; } }
function register(jid, username){
  if(!/^[a-z][a-z0-9_]{2,19}$/.test(username||'')) return `usernames are 3 to 20 chars: lowercase, numbers, _, start with a letter.\nusage: ${MAXI_PREFIX}register <username>`;
  if(DB[jid]) return `you already have an account, mortal.`;
  DB[jid] = { username, name: username, no: String(Object.keys(DB).length+1).padStart(7,'0'), wallet:0, vault:0, level:1, xp:0, credit:600, reputation:0, wanted:0, married:false, partner:null, streak:0, last_daily:0, last_weekly:0, member_since: new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}), vehicles:[], houses:[], job:'Unemployed', failed_steal_against:{}, immunityUntil:0 };
  save(); return `welcome, ${tag(jid)}. account created as @${username}. don't waste it.`;
}
function balance(jid){
  const e = needRegister(jid); if(e) return e;
  const u = DB[jid];
  const w = isOwner(jid) ? '∞' : fmt(u.wallet);
  const v = fmt(u.vault);
  const total = isOwner(jid) ? '∞' : fmt(u.wallet+u.vault);
  return `💰 ${tag(jid)}'s Balance\nWALLET: ₻${w}\nVAULT: ₻${v}\nTOTAL: ₻${total}`;
}
function immunity(jid, hours){
  const e = needRegister(jid); if(e) return e;
  hours = parseInt(hours);
  if(!hours || hours < 1) return `usage: ${MAXI_PREFIX}immunity <hours> (₻2,000/hr)\nexample: ${MAXI_PREFIX}immunity 5 = ₻10,000 for 5hrs protection from steal / rob.`;
  const cost = hours * 2000; const u = DB[jid];
  if(isOwner(jid)){ u.immunityUntil = now() + hours*3600; save(); return `done, boss. ${hours}hrs immunity.`; }
  if(u.wallet < cost) return `you need ₻${fmt(cost)} for ${hours}hrs. you're nowhere close.`;
  u.wallet -= cost; const base = hasImmunity(jid) ? u.immunityUntil : now(); u.immunityUntil = base + hours*3600; save();
  return `🛡️ ${tag(jid)} bought ${hours}hrs of immunity for ₻${fmt(cost)}. scared?`;
}
function daily(jid){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  if(!isOwner(jid) && now() - u.last_daily < 86400){ const left = 86400 - (now()-u.last_daily); return `already claimed. come back in ${Math.floor(left/3600)}h ${String(Math.floor(left%3600/60)).padStart(2,'0')}m.`; }
  u.last_daily = now(); u.streak++; const base = 5252, house = u.houses.length ? 50 : 0, total = base+house, bonus = Math.min(u.streak*2,50);
  if(!isOwner(jid)) u.wallet += total; save();
  return isOwner(jid) ? `here you go, boss. ₻${fmt(total)} (+₻${fmt(house)} house). 🔥 ${u.streak}-day streak.` : `here's your ₻${fmt(total)} (+₻${fmt(house)} from your house), ${tag(jid)}. 🔥 ${u.streak}-day streak (+${bonus}%) don't waste it all in one ${MAXI_PREFIX}flip.`;
}
function weekly(jid){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  if(!isOwner(jid) && now() - u.last_weekly < 7*86400){ const left = 7*86400 - (now()-u.last_weekly); return `come back in ${Math.floor(left/86400)}d ${Math.floor(left%86400/3600)}h.`; }
  u.last_weekly = now(); if(!isOwner(jid)) u.wallet += 37730; save();
  return isOwner(jid) ? `weekly claimed, boss. ₻37,730.` : `📅 weekly claimed! ${tag(jid)} received ₻37,730 (₻770 income tax withheld).`;
}
const JOBS = { cashier:500, driver:800, chef:1200 };
function work(jid, job){ const e = needRegister(jid); if(e) return e; const pay = JOBS[(job||'cashier').toLowerCase()] || 500; WORKING[jid] = { job: job||'cashier', until: now()+300, pay }; return isOwner(jid) ? `clocked in as ${job||'cashier'}, boss. come back in 5m for ₻${fmt(pay)}.` : `🛠️ ${tag(jid)} clocked in as *${job||'cashier'}*. come back in 5m to collect ₻${fmt(pay)}. ${MAXI_PREFIX}steal, ${MAXI_PREFIX}rob, ${MAXI_PREFIX}flip are off limits till then.`; }
function isWorking(jid){ return WORKING[jid] && now() < WORKING[jid].until; }
function collectWork(jid){
  const e = needRegister(jid); if(e) return e;
  if(!WORKING[jid]) return `you're not working. ${MAXI_PREFIX}work <job>`;
  if(now() < WORKING[jid].until) return `shift not done. wait.`;
  const pay = WORKING[jid].pay; delete WORKING[jid];
  if(!isOwner(jid)) DB[jid].wallet += pay; save();
  return isOwner(jid) ? `here, boss. ₻${fmt(pay)} for your shift.` : `shift done. ₻${fmt(pay)}. try not to lose it.`;
}
const ANIMALS = ['stag','wild boar','pig','bear','deer','rabbit','fox'];
const ORES = ['iron ore','gold','diamond','coal','copper','emerald'];
const FISH = ['bass','salmon','tuna','catfish','trout','shark'];
function grind(jid, kind){
  const e = needRegister(jid); if(e) return e;
  if(isWorking(jid) && !isOwner(jid)) return `you're at work. finish your shift first.`;
  const amount = Math.floor(Math.random()*2000)+1000; const [t, keep] = tax(amount, 0.02);
  if(!isOwner(jid)){ DB[jid].wallet += keep; addXp(jid,5); } save();
  if(kind==='hunt') return `🏹 ${tag(jid)} tracked down a ${ANIMALS[Math.floor(Math.random()*ANIMALS.length)]} and sold it for ₻${fmt(amount)} (market boom bonus!)\n💵 you keep ₻${fmt(keep)} after ₻${fmt(t)} income tax.`;
  if(kind==='mine') return `⛏️ ${tag(jid)} dug up ${ORES[Math.floor(Math.random()*ORES.length)]} and sold it for ₻${fmt(amount)} (market boom bonus!)\n💵 you keep ₻${fmt(keep)} after ₻${fmt(t)} income tax.`;
  return `🎣 ${tag(jid)} hooked a ${FISH[Math.floor(Math.random()*FISH.length)]} and sold it for ₻${fmt(amount)} (market boom bonus!)\n💵 you keep ₻${fmt(keep)} after ₻${fmt(t)} income tax.`;
}
function beg(jid){
  const e = needRegister(jid); if(e) return e;
  if(isOwner(jid)) return `🙏 a kind stranger gave ${tag(jid)} ₻100,000. owner luck, boss.`;
  if(Math.random()<0.3) return `🙏 no one stopped for ${tag(jid)}. tough luck.`;
  const amt = Math.floor(Math.random()*250)+50; DB[jid].wallet+=amt; save(); return `🙏 a kind stranger gave ${tag(jid)} ₻${fmt(amt)}.`;
}
function flip(jid, stake){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  if(isOwner(jid)) return `🪙 ${tag(jid)} actually won. pure luck, boss. +₻${fmt(stake)}`;
  if(u.wallet < stake) return `you need ₻${fmt(stake)} for a flip. you're nowhere close.`;
  if(Math.random()<0.5){ u.wallet+=stake; save(); return `🪙 ${tag(jid)} actually won. pure luck. +₻${fmt(stake)}`; }
  u.wallet-=stake; save(); return `🪙 ${tag(jid)} lost it all. as expected. -₻${fmt(stake)}`;
}
function steal(stealer, victim){
  const e = needRegister(stealer) || needRegister(victim); if(e) return e;
  if(hasImmunity(victim) && !isOwner(stealer)) return `🛡️ ${tag(victim)} is under immunity for ${immunityLeft(victim)}h. your steal bounced off.`;
  if(isOwner(stealer)){ const amt = Math.min(Math.floor(Math.random()*900)+100, DB[victim].wallet); DB[victim].wallet-=amt; save(); return `✅ ${tag(stealer)}'s steal on ${tag(victim)} succeeded, boss! stole ₻${fmt(amt)}. _(roll 1 vs 50% )_`; }
  if(isOwner(victim)){ DB[stealer].wallet = Math.max(0, DB[stealer].wallet-200); DB[stealer].wanted++; DB[victim].failed_steal_against[stealer]=now(); save(); return `❌ ${tag(stealer)}'s steal on ${tag(victim)} failed! you tried to steal from the boss? fined ₻200 and wanted +1. _(roll 99 vs 50% )_`; }
  const chance = 50, roll = Math.floor(Math.random()*100)+1;
  if(roll <= chance){ const amt = Math.min(Math.floor(Math.random()*900)+100, DB[victim].wallet); DB[victim].wallet-=amt; DB[stealer].wallet+=amt; save(); return `✅ ${tag(stealer)}'s steal on ${tag(victim)} succeeded! stole ₻${fmt(amt)}.\n_(roll ${roll} vs ${chance}% )_`; }
  const fine = 200; DB[stealer].wallet = Math.max(0, DB[stealer].wallet-fine); DB[stealer].wanted++; DB[victim].failed_steal_against[stealer]=now(); save(); return `❌ ${tag(stealer)}'s steal on ${tag(victim)} failed! fined ₻${fmt(fine)} and wanted +1.\n_(roll ${roll} vs ${chance}% )_`;
}
function court(groupId, victimId, stealerId){
  if(isOwner(stealerId)) return `⚖️ you can't take the owner to court.`;
  if(!DB[victimId]?.failed_steal_against?.[stealerId]) return `⚖️ no failed crime against you in the last 30m.`;
  if(now() - DB[victimId].failed_steal_against[stealerId] > 1800) return `⚖️ no failed crime against you in the last 30m.`;
  CASE_NUM++; CASES[groupId] = { num:CASE_NUM, stealer:stealerId, victim:victimId, votes:{}, ends: now()+180 };
  return `⚖️ *SOCIETY COURT, case #${CASE_NUM}*\n${tag(stealerId)} is accused of a failed steal against ${tag(victimId)}.\njury: ${MAXI_PREFIX}verdict guilty or ${MAXI_PREFIX}verdict notguilty within 3m. at least 3 votes needed.`;
}
function verdict(groupId, voterId, vote){
  const c = CASES[groupId]; if(!c || now() > c.ends) return `no open case in this group.`;
  if(voterId===c.stealer || voterId===c.victim) return `parties cannot sit on their own jury.`;
  c.votes[voterId]=vote; return `🗳️ vote recorded.`;
}
function rob(jid, victim){
  const e = needRegister(jid); if(e) return e;
  if(hasImmunity(victim) && !isOwner(jid)) return `🛡️ ${tag(victim)} is under immunity for ${immunityLeft(victim)}h. your heist bounced off.`;
  if(isOwner(jid)) return steal(jid, victim);
  if(!DB[jid].vehicles.length) return `❌ you need a vehicle to run a heist, ${tag(jid)}. ${MAXI_PREFIX}shop to buy one.`;
  return steal(jid, victim);
}
const CARDS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
function bjVal(hand){ let t=0, a=0; for(const c of hand){ if(c==='A'){a++; t+=11;} else if(['J','Q','K'].includes(c)) t+=10; else t+=parseInt(c);} while(t>21 && a){t-=10; a--;} return t; }
function bjStart(jid, bet){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  if(!isOwner(jid) && u.wallet < bet) return `you need ₻${fmt(bet)} for a blackjack bet. you're nowhere close.`;
  if(!isOwner(jid)) u.wallet-=bet; save();
  const hand = isOwner(jid) ? ['A','K'] : [CARDS[Math.floor(Math.random()*13)], CARDS[Math.floor(Math.random()*13)]];
  const dealer=[CARDS[Math.floor(Math.random()*13)], CARDS[Math.floor(Math.random()*13)]];
  BJ_GAMES[jid]={bet, hand, dealer, owner:isOwner(jid)};
  return `🃏 *BLACKJACK* — bet ₻${fmt(bet)}\nyou: ${hand.join(' ')} = *${bjVal(hand)}*\ndealer shows: ${dealer[0]}\n\n${MAXI_PREFIX}hit or ${MAXI_PREFIX}stand`;
}
function bjEnd(jid, bust=false){
  const g = BJ_GAMES[jid]; if(!g) return `no blackjack game. use ${MAXI_PREFIX}bj <bet>`;
  delete BJ_GAMES[jid]; const u = DB[jid];
  if(g.owner) return `🃏 *BLACKJACK*\nyou: ${g.hand.join(' ')} = *${bjVal(g.hand)}*\ndealer: ${g.dealer.join(' ')} = *${bjVal(g.dealer)}*\n\n✅ ${tag(jid)} wins +₻${fmt(g.bet)}, boss.`;
  while(bjVal(g.dealer) < 17) g.dealer.push(CARDS[Math.floor(Math.random()*13)]);
  const you=bjVal(g.hand), d=bjVal(g.dealer);
  const header=`🃏 *BLACKJACK*\nyou: ${g.hand.join(' ')} = *${you}*\ndealer: ${g.dealer.join(' ')} = *${d}*`;
  if(bust || you>21) return `${header}\n\n❌ ${tag(jid)} loses ₻${fmt(g.bet)}`;
  if(d>21 || you>d){ u.wallet+=g.bet*2; save(); return `${header}\n\n✅ ${tag(jid)} wins +₻${fmt(g.bet)}`; }
  if(you===d){ u.wallet+=g.bet; save(); return `${header}\n\n🤝 push. stake refunded.`; }
  return `${header}\n\n❌ ${tag(jid)} loses ₻${fmt(g.bet)}`;
}
function bjHit(jid){
  const g=BJ_GAMES[jid]; if(!g) return `no blackjack game. use ${MAXI_PREFIX}bj <bet>`;
  if(g.owner) return bjEnd(jid, false);
  g.hand.push(CARDS[Math.floor(Math.random()*13)]);
  if(bjVal(g.hand)>21) return bjEnd(jid, true);
  return `🃏 you: ${g.hand.join(' ')} = *${bjVal(g.hand)}*\n${MAXI_PREFIX}hit or ${MAXI_PREFIX}stand`;
}
function shopText(jid){
  const e = needRegister(jid); if(e) return e;
  return `shop:\n\nvehicles: bike ₻5000 | car ₻15000 | lamborghini ₻500000\nhouses: apartment ₻50000 | mansion ₻500000\nbuy: ${MAXI_PREFIX}buy <item>\nimmunity: ${MAXI_PREFIX}immunity <hours>`;
}
function buy(jid, item){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  const PRICES = { bike:5000, car:15000, lamborghini:500000, apartment:50000, mansion:500000 };
  item = (item||'').toLowerCase();
  if(!PRICES[item]) return `not in shop. ${MAXI_PREFIX}shop`;
  if(!isOwner(jid) && u.wallet < PRICES[item]) return `you need ₻${fmt(PRICES[item])}. you're nowhere close.`;
  if(!isOwner(jid)) u.wallet -= PRICES[item];
  if(['bike','car','lamborghini'].includes(item)) u.vehicles.push(item);
  else u.houses.push(item);
  save(); return isOwner(jid) ? `bought ${item}, boss.` : `bought ${item} for ₻${fmt(PRICES[item])}.`;
}
function deposit(jid, amt){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  if(amt==='all') amt = u.wallet;
  amt = parseInt(amt); if(!amt) return `usage: ${MAXI_PREFIX}deposit <amount|all>`;
  if(!isOwner(jid) && amt > u.wallet) return `you dont have that much.`;
  if(!isOwner(jid)) u.wallet -= amt; u.vault += amt; save();
  return isOwner(jid) ? `deposited ₻${fmt(amt)}, boss. vault: ₻${fmt(u.vault)}` : `deposited ₻${fmt(amt)}. vault: ₻${fmt(u.vault)}`;
}
function withdraw(jid, amt){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  if(amt==='all') amt = u.vault;
  amt = parseInt(amt); if(!amt) return `usage: ${MAXI_PREFIX}withdraw <amount|all>`;
  if(!isOwner(jid) && amt > u.vault) return `your vault is that broke? no.`;
  if(!isOwner(jid)) u.vault -= amt; u.wallet += amt; save();
  return isOwner(jid) ? `withdrew ₻${fmt(amt)}, boss. wallet: ₻${fmt(u.wallet)}` : `withdrew ₻${fmt(amt)}. wallet: ₻${fmt(u.wallet)}`;
}
function leaderboard(){
  const s = Object.entries(DB).sort((a,b)=>(b[1].wallet+b[1].vault)-(a[1].wallet+a[1].vault)).slice(0,10);
  let t='leaderboard:\n\n'; s.forEach(([jid,d],i)=>{ t+=`${i+1}. ${d.username||jid.split('@')[0]} - ₻${fmt(d.wallet+d.vault)}\n`; }); return t;
}
function give(jid, target, amt){
  const e = needRegister(jid) || needRegister(target); if(e) return e;
  amt = parseInt(amt); if(!amt) return `usage: ${MAXI_PREFIX}give @user <amount>`;
  if(!isOwner(jid) && amt > DB[jid].wallet) return `you dont have that much to give.`;
  if(!isOwner(jid)) DB[jid].wallet -= amt; DB[target].wallet += amt; save();
  return isOwner(jid) ? `gave ₻${fmt(amt)} to ${tag(target)}, boss.` : `gave ₻${fmt(amt)} to ${tag(target)}. generous. weird.`;
}
function addmoney(jid, target, amt){
  if(!isOwner(jid)) return `no. owner only.`;
  const e = needRegister(target); if(e) return e;
  amt = parseInt(amt); if(!amt) return `usage: ${MAXI_PREFIX}addmoney <amount> [@user], boss.`;
  DB[target].wallet += amt; save(); return `done, boss. added ₻${fmt(amt)} to ${tag(target)}.`;
}
function maxiMenu(jid){
  const p = MAXI_PREFIX;
  const list = `${p}register <name>\n${p}bal\n${p}daily / ${p}weekly\n${p}work <job> / ${p}collect\n${p}hunt / ${p}mine / ${p}fish\n${p}beg / ${p}flip <amt>\n${p}steal @user / ${p}rob @user\n${p}court / ${p}verdict\n${p}bj <bet> / ${p}hit / ${p}stand\n${p}shop / ${p}buy <item>\n${p}immunity <hours>\n${p}deposit / ${p}withdraw\n${p}leaderboard / ${p}give`;
  const ownerExtra = `\n${p}addmoney <amt> [@user]`;
  return isOwner(jid) ? `speak, boss. i'm maxi.\n\n${list}${ownerExtra}` : `speak, mortal. i'm maxi.\n\n${list}\n\nread it. don't ask again.`;
}
async function handleMaxi(message){
  const text = getText(message).trim();
  let prefix = null;
  if (text.startsWith(MAXI_PREFIX)) prefix = MAXI_PREFIX;
  else if (text.startsWith(ALT_PREFIX)) prefix = ALT_PREFIX;
  else return;
  const without = text.slice(prefix.length).trim();
  if (!without) return;
  const parts = without.split(/\s+/);
  const cmd = parts[0].toLowerCase();
  const arg = parts[1] || '';
  const s = getSender(message);
  const m = getMention(message);
  const gid = getGroupId(message);
  if (cmd === 'register') await reply(message, register(s, arg.toLowerCase()), [s]);
  else if (cmd === 'bal' || cmd === 'balance') { const t = m || s; await reply(message, balance(t), [t]); }
  else if (cmd === 'immunity') await reply(message, immunity(s, arg), [s]);
  else if (cmd === 'daily') await reply(message, daily(s), [s]);
  else if (cmd === 'weekly') await reply(message, weekly(s), [s]);
  else if (cmd === 'work') await reply(message, work(s, arg || 'cashier'), [s]);
  else if (cmd === 'collect') await reply(message, collectWork(s), [s]);
  else if (cmd === 'hunt') await reply(message, grind(s,'hunt'), [s]);
  else if (cmd === 'mine') await reply(message, grind(s,'mine'), [s]);
  else if (cmd === 'fish') await reply(message, grind(s,'fish'), [s]);
  else if (cmd === 'beg') await reply(message, beg(s), [s]);
  else if (cmd === 'flip') await reply(message, flip(s, parseInt(arg)||0), [s]);
  else if (cmd === 'steal') { if(!m) return await reply(message, `tag someone to steal from.`, [s]); await reply(message, steal(s,m), [s,m]); }
  else if (cmd === 'court') { if(!m) return await reply(message, `tag the stealer.`, [s]); await reply(message, court(gid, s, m), [s,m]); }
  else if (cmd === 'verdict') await reply(message, verdict(gid, s, arg.toLowerCase()==='guilty'?'guilty':'notguilty'), [s]);
  else if (cmd === 'rob') { if(!m) return await reply(message, `tag someone to rob.`, [s]); await reply(message, rob(s,m), [s,m]); }
  else if (cmd === 'bj') await reply(message, bjStart(s, parseInt(arg)||0), [s]);
  else if (cmd === 'hit') await reply(message, bjHit(s), [s]);
  else if (cmd === 'stand') await reply(message, bjEnd(s, false), [s]);
  else if (cmd === 'shop') await reply(message, shopText(s), [s]);
  else if (cmd === 'buy') await reply(message, buy(s, arg), [s]);
  else if (cmd === 'deposit') await reply(message, deposit(s, arg), [s]);
  else if (cmd === 'withdraw') await reply(message, withdraw(s, arg), [s]);
  else if (cmd === 'leaderboard' || cmd === 'lb') await reply(message, leaderboard(), [s]);
  else if (cmd === 'give') { if(!m) return await reply(message, `usage: ${MAXI_PREFIX}give @user <amount>`, [s]); await reply(message, give(s, m, parts[2]), [s,m]); }
  else if (cmd === 'addmoney') {
    if (!isOwner(s) && !message.fromMe) return await reply(message, `no. owner only.`, [s]);
    const amt = parseInt((parts[1]||'').replace(/[^0-9]/g,'')) || parseInt((parts[2]||'').replace(/[^0-9]/g,'')) || 0;
    const target = m || s;
    await reply(message, addmoney(s, target, amt), [s, target]);
  }
  else if (cmd === 'maxi' || cmd === 'menu' || cmd === 'help') await reply(message, maxiMenu(s), [s]);
}
function deepFindFn(obj, depth){
  if (!obj || depth > 2) return null;
  if (typeof obj === 'function') return obj;
  if (typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)){
    try { const v = obj[k]; if (typeof v === 'function') return v; if (v && typeof v === 'object'){ const f = deepFindFn(v, depth+1); if (f) return f; } } catch {}
  }
  return null;
}
let ModuleFn = null; const candidates = [];
try { candidates.push(require('../core/plugins/Module')); } catch {}
try { candidates.push(require('../core/plugins/plugin')); } catch {}
try { candidates.push(require('../core/plugins/registry')); } catch {}
try { candidates.push(require('../core/plugins/loader')); } catch {}
try { candidates.push(require('../core/plugins')); } catch {}
try { candidates.push(require('../core/Module')); } catch {}
try { candidates.push(globalThis.Module); } catch {}
try { candidates.push(globalThis.Plugin); } catch {}
for (const c of candidates){ const f = deepFindFn(c, 0); if (f){ ModuleFn = f; break; } }
function reg(pattern, fn){
  try { ModuleFn({ name: 'maxi-'+pattern, pattern: pattern, fromMe: false, desc: 'Maxi '+pattern, type: 'maxi' }, fn); } catch(e){ console.log('[MAXI] reg fail', pattern, e.message); }
}
if (ModuleFn){
  try {
    const cmds = ['register','bal','balance','immunity','daily','weekly','work','collect','hunt','mine','fish','beg','flip','steal','court','verdict','rob','bj','hit','stand','shop','buy','deposit','withdraw','leaderboard','lb','give','addmoney','maxi','menu','help'];
    for (const c of cmds){
      reg(c, async (message, match) => { try { await handleMaxi({ ...message, text: (getText(message) || '').startsWith('!') || (getText(message) || '').startsWith('-') ? getText(message) : MAXI_PREFIX + getText(message).replace(/^[.!-]/,'') }); } catch(e){ console.log('[MAXI ERROR]', e.message); } });
      reg('!'+c, async (message, match) => { try { await handleMaxi(message); } catch(e){ console.log('[MAXI ERROR]', e.message); } });
    }
    reg('.*', async (message) => { try { await handleMaxi(message); } catch(e){} });
    console.log('[MAXI] Loaded ✅ Prefix:', MAXI_PREFIX);
  } catch (e) { console.log('[MAXI] register fail:', e.message); }
}
module.exports = { name: 'maxi', desc: 'Maxi Economy', type: 'maxi' };
