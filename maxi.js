const fs = require('fs');
const path = require('path');
const DB_PATH = path.join(__dirname, 'maxi_db.json');
let DB = {};
try { DB = JSON.parse(fs.readFileSync(DB_PATH,'utf8') || '{}'); } catch(e){ DB = {}; }
function save(){ try{ fs.writeFileSync(DB_PATH, JSON.stringify(DB, null, 2)); }catch(e){} }
const OWNER_JID = '2348037069698@s.whatsapp.net';
const isOwner = (jid) => jid === OWNER_JID || String(jid||'').includes('234XXXXXXXXXX');
let CASES = {}; let CASE_NUM = 12; let BJ_GAMES = {}; let WORKING = {};
const fmt = n => Number(n||0).toLocaleString('en-US');
const now = () => Date.now()/1000;
const tag = (id) => '@' + String(id||'').split('@')[0];
const tax = (amt, rate=0.02) => { const t = Math.floor(amt*rate); return [t, amt-t]; };
function hasImmunity(jid){ return DB[jid] && DB[jid].immunityUntil && now() < DB[jid].immunityUntil; }
function immunityLeft(jid){ if(!hasImmunity(jid)) return 0; return Math.ceil((DB[jid].immunityUntil - now())/3600); }
async function reply(message, text){
  try { if (message.sendReply) return await message.sendReply(text); } catch(e){}
  try { if (message.send) return await message.send(text); } catch(e){}
  try { if (message.client && message.jid) return await message.client.sendMessage(message.jid, { text }); } catch(e){}
  try { if (message.reply) return await message.reply(text); } catch(e){}
  console.log('[MAXI REPLY FAIL]', text);
}
function getSender(message){ return message.sender || message.participant || message.key?.participant || message.key?.remoteJid || message.from || ''; }
function getMention(message){
  try {
    if (message.mention && message.mention[0]) return message.mention[0];
    if (message.mentionedJid && message.mentionedJid[0]) return message.mentionedJid[0];
    const ctx = message.message?.extendedTextMessage?.contextInfo || message.quoted?.contextInfo;
    if (ctx?.mentionedJid?.[0]) return ctx.mentionedJid[0];
    if (ctx?.participant) return ctx.participant;
  } catch(e){}
  return null;
}
function getGroupId(message){ return message.jid || message.key?.remoteJid || ''; }
function needRegister(jid){
  if(isOwner(jid) && !DB[jid]){
    DB[jid] = { username:'owner', name:'Owner', no:'0000001', wallet:999999999, vault:999999999, level:100, xp:0, credit:850, reputation:999, wanted:0, married:false, partner:null, streak:999, last_daily:0, last_weekly:0, member_since: new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}), vehicles:['Lamborghini'], houses:['Mansion'], job:'Owner', failed_steal_against:{}, immunityUntil:0 };
    save();
  }
  if(!DB[jid]) return `mortal. you need an account first.\n.register <username>, e.g. .register maxi`;
  return null;
}
function addXp(jid, xp){ const u=DB[jid]; u.xp+=xp; while(u.xp>=50*u.level){ u.xp-=50*u.level; u.level++; } }
function register(jid, username){
  if(!/^[a-z][a-z0-9_]{2,19}$/.test(username||'')) return `usernames are 3 to 20 chars: lowercase, numbers, _, start with a letter.\nusage: .register <username>`;
  if(DB[jid]) return `you already have an account, mortal.`;
  DB[jid] = { username, name: username, no: String(Object.keys(DB).length+1).padStart(7,'0'), wallet:0, vault:0, level:1, xp:0, credit:600, reputation:0, wanted:0, married:false, partner:null, streak:0, last_daily:0, last_weekly:0, member_since: new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}), vehicles:[], houses:[], job:'Unemployed', failed_steal_against:{}, immunityUntil:0 };
  save(); return `welcome, ${tag(jid)}. account created as @${username}. don't waste it.`;
}
function profile(jid){
  const e = needRegister(jid); if(e) return e;
  const u = DB[jid]; const walletText = isOwner(jid) ? '∞' : fmt(u.wallet);
  const imm = hasImmunity(jid) ? ` | 🛡️ IMMUNITY ${immunityLeft(jid)}h` : '';
  return isOwner(jid) ? `boss. your maxi id:\nWALLET ₻${walletText} | VAULT ₻${fmt(u.vault)} | LEVEL ${u.level} | ${u.xp}/${50*u.level} XP | CREDIT ${u.credit} | REP ${u.reputation} | WANTED ${u.wanted}${imm}` : `${tag(jid)}'s maxi id\nWALLET ₻${walletText} | VAULT ₻${fmt(u.vault)} | LEVEL ${u.level} | ${u.xp}/${50*u.level} XP | CREDIT ${u.credit} | REP ${u.reputation} | WANTED ${u.wanted}${imm}`;
}
function immunity(jid, hours){
  const e = needRegister(jid); if(e) return e;
  hours = parseInt(hours);
  if(!hours || hours < 1) return `usage: .immunity <hours> (₻2,000/hr)\nexample: .immunity 5 = ₻10,000 for 5hrs protection from steal / rob.`;
  const cost = hours * 2000; const u = DB[jid];
  if(isOwner(jid)){ u.immunityUntil = now() + hours*3600; save(); return `done, boss. ${hours}hrs immunity. nobody touches you.`; }
  if(u.wallet < cost) return `you need ₻${fmt(cost)} for ${hours}hrs. you're nowhere close.`;
  u.wallet -= cost; const base = hasImmunity(jid) ? u.immunityUntil : now(); u.immunityUntil = base + hours*3600; save();
  return `🛡️ ${tag(jid)} bought ${hours}hrs of immunity for ₻${fmt(cost)}. scared?`;
}
function daily(jid){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  if(!isOwner(jid) && now() - u.last_daily < 86400){ const left = 86400 - (now()-u.last_daily); return `already claimed. come back in ${Math.floor(left/3600)}h ${String(Math.floor(left%3600/60)).padStart(2,'0')}m.`; }
  u.last_daily = now(); u.streak++; const base = 5252, house = u.houses.length ? 50 : 0, total = base+house, bonus = Math.min(u.streak*2,50);
  if(!isOwner(jid)) u.wallet += total; save();
  return isOwner(jid) ? `here you go, boss. ₻${fmt(total)} (+₻${fmt(house)} house). 🔥 ${u.streak}-day streak.` : `here's your ₻${fmt(total)} (+₻${fmt(house)} from your house), ${tag(jid)}. 🔥 ${u.streak}-day streak (+${bonus}%) don't waste it all in one .flip.`;
}
function weekly(jid){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  if(!isOwner(jid) && now() - u.last_weekly < 7*86400){ const left = 7*86400 - (now()-u.last_weekly); return `already claimed. come back in ${Math.floor(left/86400)}d ${Math.floor(left%86400/3600)}h.`; }
  u.last_weekly = now(); if(!isOwner(jid)) u.wallet += 37730; save();
  return isOwner(jid) ? `weekly claimed, boss. ₻37,730.` : `📅 weekly claimed! ${tag(jid)} received ₻37,730 (₻770 income tax withheld).`;
}
const JOBS = { cashier:500, driver:800, chef:1200 };
function work(jid, job){ const e = needRegister(jid); if(e) return e; const pay = JOBS[(job||'cashier').toLowerCase()] || 500; WORKING[jid] = { job: job||'cashier', until: now()+300, pay }; return isOwner(jid) ? `clocked in as ${job||'cashier'}, boss. come back in 5m for ₻${fmt(pay)}.` : `🛠️ ${tag(jid)} clocked in as *${job||'cashier'}*. come back in 5m to collect ₻${fmt(pay)}. .steal, .rob, .flip are off limits till then.`; }
function isWorking(jid){ return WORKING[jid] && now() < WORKING[jid].until; }
function collectWork(jid){
  const e = needRegister(jid); if(e) return e;
  if(!WORKING[jid]) return `you're not working. .work <job>`;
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
  return `⚖️ *SOCIETY COURT, case #${CASE_NUM}*\n${tag(stealerId)} is accused of a failed steal against ${tag(victimId)}.\njury (not the parties): \`.verdict guilty\` or \`.verdict notguilty\` within 3m. at least 3 votes needed.`;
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
  if(!DB[jid].vehicles.length) return `❌ you need a vehicle to run a heist, ${tag(jid)}. .shop to buy one.`;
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
  return `🃏 *BLACKJACK* — bet ₻${fmt(bet)}\nyou: ${hand.join(' ')} = *${bjVal(hand)}*\ndealer shows: ${dealer[0]}\n\n\`.hit\` or \`.stand\``;
}
function bjEnd(jid, bust=false){
  const g = BJ_GAMES[jid]; if(!g) return `no blackjack game. use \`.bj <bet>\``;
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
  const g=BJ_GAMES[jid]; if(!g) return `no blackjack game. use \`.bj <bet>\``;
  if(g.owner) return bjEnd(jid, false);
  g.hand.push(CARDS[Math.floor(Math.random()*13)]);
  if(bjVal(g.hand)>21) return bjEnd(jid, true);
  return `🃏 you: ${g.hand.join(' ')} = *${bjVal(g.hand)}*\n\`.hit\` or \`.stand\``;
}
function shopText(jid){
  const e = needRegister(jid); if(e) return e;
  return isOwner(jid) ? `shop, boss:\n\nvehicles: bike ₻5000 | car ₻15000 | lamborghini ₻500000\n houses: apartment ₻50000 | mansion ₻500000\nbuy: .buy <item>\n immunity: .immunity <hours>` : `shop, mortal:\n\nvehicles: bike ₻5000 | car ₻15000 | lamborghini ₻500000\n houses: apartment ₻50000 | mansion ₻500000\nbuy: .buy <item>\n immunity: .immunity <hours> — if you're scared`;
}
function buy(jid, item){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  const PRICES = { bike:5000, car:15000, lamborghini:500000, apartment:50000, mansion:500000 };
  item = (item||'').toLowerCase();
  if(!PRICES[item]) return `not in shop. .shop`;
  if(!isOwner(jid) && u.wallet < PRICES[item]) return `you need ₻${fmt(PRICES[item])}. you're nowhere close.`;
  if(!isOwner(jid)) u.wallet -= PRICES[item];
  if(['bike','car','lamborghini'].includes(item)) u.vehicles.push(item);
  else u.houses.push(item);
  save(); return isOwner(jid) ? `bought ${item}, boss.` : `bought ${item} for ₻${fmt(PRICES[item])}.`;
}
function balAlias(jid){ return profile(jid); }
function deposit(jid, amt){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  if(amt==='all') amt = u.wallet;
  amt = parseInt(amt); if(!amt) return `usage: .deposit <amount|all>`;
  if(!isOwner(jid) && amt > u.wallet) return `you dont have that much.`;
  if(!isOwner(jid)) u.wallet -= amt; u.vault += amt; save();
  return isOwner(jid) ? `deposited ₻${fmt(amt)}, boss. vault: ₻${fmt(u.vault)}` : `deposited ₻${fmt(amt)}. vault: ₻${fmt(u.vault)}`;
}
function withdraw(jid, amt){
  const e = needRegister(jid); if(e) return e; const u = DB[jid];
  if(amt==='all') amt = u.vault;
  amt = parseInt(amt); if(!amt) return `usage: .withdraw <amount|all>`;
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
  amt = parseInt(amt); if(!amt) return `usage: .give @user <amount>`;
  if(!isOwner(jid) && amt > DB[jid].wallet) return `you dont have that much to give.`;
  if(!isOwner(jid)) DB[jid].wallet -= amt; DB[target].wallet += amt; save();
  return isOwner(jid) ? `gave ₻${fmt(amt)} to ${tag(target)}, boss.` : `gave ₻${fmt(amt)} to ${tag(target)}. generous. weird.`;
}
function addmoney(jid, target, amt){
  if(!isOwner(jid)) return `no. owner only.`;
  const e = needRegister(target); if(e) return e;
  amt = parseInt(amt); if(!amt) return `usage: .addmoney @user <amount>, boss.`;
  DB[target].wallet += amt; save(); return `done, boss. added ₻${fmt(amt)} to ${tag(target)}.`;
}
function maxiMenu(jid){
  return isOwner(jid) ? `speak, boss. i'm maxi.\n\n.register <name>\n.p / .bal\n.daily / .weekly\n.work <job> / .collect\n.hunt / .mine / .fish\n.beg / .flip <amt>\n.steal @user / .rob @user\n.court / .verdict\n.bj <bet> / .hit / .stand\n.shop / .buy <item>\n.immunity <hours>\n.deposit / .withdraw\n.leaderboard / .give\n.addmoney @user <amt>` : `speak, mortal. i'm maxi.\n\n.register <name>\n.p / .bal\n.daily / .weekly\n.work <job> / .collect\n.hunt / .mine / .fish\n.beg / .flip <amt>\n.steal @user / .rob @user\n.court / .verdict\n.bj <bet> / .hit / .stand\n.shop / .buy <item>\n.immunity <hours>\n.deposit / .withdraw\n.leaderboard / .give\n\nread it. don't ask again.`;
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
if (ModuleFn){
  try {
    ModuleFn({ pattern: 'register ?(.*)', fromMe: false, desc: 'Create Maxi account', type: 'maxi' }, async (message, match) => { await reply(message, register(getSender(message), (match[1]||'').trim().toLowerCase())); });
    ModuleFn({ pattern: 'p ?(.*)', fromMe: false, desc: 'Maxi ID', type: 'maxi' }, async (message) => { await reply(message, profile(getMention(message) || getSender(message))); });
    ModuleFn({ pattern: 'bal', fromMe: false, desc: 'Balance', type: 'maxi' }, async (message) => { await reply(message, balAlias(getSender(message))); });
    ModuleFn({ pattern: 'balance', fromMe: false, desc: 'Balance', type: 'maxi' }, async (message) => { await reply(message, balAlias(getSender(message))); });
    ModuleFn({ pattern: 'immunity ?(.*)', fromMe: false, desc: 'Buy immunity', type: 'maxi' }, async (message, match) => { await reply(message, immunity(getSender(message), match[1])); });
    ModuleFn({ pattern: 'daily', fromMe: false, desc: 'Daily', type: 'maxi' }, async (message) => { await reply(message, daily(getSender(message))); });
    ModuleFn({ pattern: 'weekly', fromMe: false, desc: 'Weekly', type: 'maxi' }, async (message) => { await reply(message, weekly(getSender(message))); });
    ModuleFn({ pattern: 'work ?(.*)', fromMe: false, desc: 'Work', type: 'maxi' }, async (message, match) => { await reply(message, work(getSender(message), (match[1]||'cashier').trim())); });
    ModuleFn({ pattern: 'collect', fromMe: false, desc: 'Collect work pay', type: 'maxi' }, async (message) => { await reply(message, collectWork(getSender(message))); });
    ModuleFn({ pattern: 'hunt', fromMe: false, desc: 'Hunt', type: 'maxi' }, async (message) => { await reply(message, grind(getSender(message),'hunt')); });
    ModuleFn({ pattern: 'mine', fromMe: false, desc: 'Mine', type: 'maxi' }, async (message) => { await reply(message, grind(getSender(message),'mine')); });
    ModuleFn({ pattern: 'fish', fromMe: false, desc: 'Fish', type: 'maxi' }, async (message) => { await reply(message, grind(getSender(message),'fish')); });
    ModuleFn({ pattern: 'beg', fromMe: false, desc: 'Beg', type: 'maxi' }, async (message) => { await reply(message, beg(getSender(message))); });
    ModuleFn({ pattern: 'flip ?(.*)', fromMe: false, desc: 'Flip', type: 'maxi' }, async (message, match) => { await reply(message, flip(getSender(message), parseInt(match[1])||0)); });
    ModuleFn({ pattern: 'coinflip ?(.*)', fromMe: false, desc: 'Flip alias', type: 'maxi' }, async (message, match) => { await reply(message, flip(getSender(message), parseInt(match[1])||0)); });
    ModuleFn({ pattern: 'steal', fromMe: false, desc: 'Steal', type: 'maxi' }, async (message) => { const m = getMention(message); if(!m) return await reply(message, `tag someone to steal from.`); await reply(message, steal(getSender(message), m)); });
    ModuleFn({ pattern: 'court', fromMe: false, desc: 'Court', type: 'maxi' }, async (message) => { const m = getMention(message); if(!m) return await reply(message, `tag the stealer.`); await reply(message, court(getGroupId(message), getSender(message), m)); });
    ModuleFn({ pattern: 'verdict ?(.*)', fromMe: false, desc: 'Verdict', type: 'maxi' }, async (message, match) => { await reply(message, verdict(getGroupId(message), getSender(message), (match[1]||'').toLowerCase()==='guilty'?'guilty':'notguilty')); });
    ModuleFn({ pattern: 'rob', fromMe: false, desc: 'Rob', type: 'maxi' }, async (message) => { const m = getMention(message); if(!m) return await reply(message, `tag someone to rob.`); await reply(message, rob(getSender(message), m)); });
    ModuleFn({ pattern: 'bj ?(.*)', fromMe: false, desc: 'Blackjack', type: 'maxi' }, async (message, match) => { await reply(message, bjStart(getSender(message), parseInt(match[1])||0)); });
    ModuleFn({ pattern: 'hit', fromMe: false, desc: 'Hit', type: 'maxi' }, async (message) => { await reply(message, bjHit(getSender(message))); });
    ModuleFn({ pattern: 'stand', fromMe: false, desc: 'Stand', type: 'maxi' }, async (message) => { await reply(message, bjEnd(getSender(message), false)); });
    ModuleFn({ pattern: 'shop', fromMe: false, desc: 'Shop', type: 'maxi' }, async (message) => { await reply(message, shopText(getSender(message))); });
    ModuleFn({ pattern: 'buy ?(.*)', fromMe: false, desc: 'Buy', type: 'maxi' }, async (message, match) => { await reply(message, buy(getSender(message), (match[1]||'').trim())); });
    ModuleFn({ pattern: 'deposit ?(.*)', fromMe: false, desc: 'Deposit', type: 'maxi' }, async (message, match) => { await reply(message, deposit(getSender(message), (match[1]||'').trim())); });
    ModuleFn({ pattern: 'withdraw ?(.*)', fromMe: false, desc: 'Withdraw', type: 'maxi' }, async (message, match) => { await reply(message, withdraw(getSender(message), (match[1]||'').trim())); });
    ModuleFn({ pattern: 'leaderboard', fromMe: false, desc: 'Leaderboard', type: 'maxi' }, async (message) => { await reply(message, leaderboard()); });
    ModuleFn({ pattern: 'lb', fromMe: false, desc: 'Leaderboard', type: 'maxi' }, async (message) => { await reply(message, leaderboard()); });
    ModuleFn({ pattern: 'give', fromMe: false, desc: 'Give', type: 'maxi' }, async (message) => { const m = getMention(message); const amt = (message.body||'').split(/\s+/)[2]; if(!m) return await reply(message, `usage: .give @user <amount>`); await reply(message, give(getSender(message), m, amt)); });
    ModuleFn({ pattern: 'addmoney', fromMe: false, desc: 'Addmoney', type: 'maxi' }, async (message) => { const m = getMention(message); const amt = (message.body||'').split(/\s+/)[2]; if(!m) return await reply(message, `tag someone, boss.`); await reply(message, addmoney(getSender(message), m, amt)); });
    ModuleFn({ pattern: 'maxi', fromMe: false, desc: 'Maxi menu', type: 'maxi' }, async (message) => { await reply(message, maxiMenu(getSender(message))); });
    ModuleFn({ pattern: 'menu', fromMe: false, desc: 'Maxi menu', type: 'maxi' }, async (message) => { await reply(message, maxiMenu(getSender(message))); });
    ModuleFn({ pattern: 'help', fromMe: false, desc: 'Maxi menu', type: 'maxi' }, async (message) => { await reply(message, maxiMenu(getSender(message))); });
    console.log('[MAXI] Loaded ✅');
  } catch (e) { console.log('[MAXI] register fail:', e.message); }
}
