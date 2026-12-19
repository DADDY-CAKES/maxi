console.log('ZZ-MAXI TOP LOADED - file was read');
const fs = require('fs');
const path = require('path');
const DATA_FILE = path.join(__dirname, 'maxi_db.json');
function loadDB(){ try{ if(!fs.existsSync(DATA_FILE)) return {}; return JSON.parse(fs.readFileSync(DATA_FILE,'utf8')); }catch{ return {}; } }
function saveDB(db){ try{ fs.writeFileSync(DATA_FILE, JSON.stringify(db,null,2)); }catch{} }
function getUser(db,jid){ if(!db[jid]) db[jid]={ bal:1000, bank:0, lastDaily:0, lastWork:0, lastRob:0, inv:{}, lastBeg:0 }; return db[jid]; }
function fmt(n){ return Number(n||0).toLocaleString('en-US'); }
function rand(min,max){ return Math.floor(Math.random()*(max-min+1))+min; }
function pick(a){ return a[Math.floor(Math.random()*a.length)]; }
function isOwnerJid(jid){ const num=(jid||'').split('@')[0].replace(/[^0-9]/g,''); const owners=((process.env.SUDO||'')+','+(process.env.OWNER||'')).split(',').map(s=>s.replace(/[^0-9]/g,'')).filter(Boolean); return owners.includes(num); }
const SHOP={ phone:500, laptop:2500, car:15000, house:50000, sword:800, shield:600, potion:200, diamond:5000, gold:1000, fish:100 };
async function maxiHandler(m,sock,extra){
  try{
    const body=(m.body||m.text||'').trim(); if(!body) return;
    const lower=body.toLowerCase(); const sender=m.sender||m.key?.participant||m.key?.remoteJid||'unknown';
    const isOwner=isOwnerJid(sender)||m.isOwner===true||extra?.isOwner===true;
    const db=loadDB(); const u=getUser(db,sender); const args=body.split(/\s+/).slice(1); const cmd=lower.replace(/^[.\-!]/,'').split(/\s+/)[0];
    const reply=async(t)=>{ if(extra?.reply) return extra.reply(t); if(sock?.sendMessage&&m.key?.remoteJid) return sock.sendMessage(m.key.remoteJid,{text:t},{quoted:m}); if(m.reply) return m.reply(t); };
    if(cmd==='addmoney'){ if(!isOwner) return reply('❌ Owner only!'); const amt=parseInt(args[1]||args[0]); const tj=(m.mentionedJid||extra?.mentionedJid||[])[0]||sender; if(!amt) return reply('Usage: .addmoney <amount> [@user]'); const t=getUser(db,tj); t.bal+=amt; saveDB(db); return reply(`👑 Added ₻${fmt(amt)} to @${tj.split('@')[0]}\n💰 ₻${fmt(t.bal)}`); }
    if(cmd==='bal'||cmd==='balance'||cmd==='wallet'){ saveDB(db); return reply(`💰 *MAXI BALANCE*${isOwner?' 👑 OWNER':''}\n\n👛 Wallet: ₻${fmt(u.bal)}\n🏦 Bank: ₻${fmt(u.bank)}\n📦 Total: ₻${fmt(u.bal+u.bank)}`); }
    if(cmd==='daily'){ const now=Date.now(); if(!isOwner&&now-u.lastDaily<86400000){ const l=Math.ceil((86400000-(now-u.lastDaily))/3600000); return reply(`⏳ Come back in ${l}h`); } const amt=isOwner?5000:rand(200,800); u.bal+=amt; u.lastDaily=now; saveDB(db); return reply(`🎁 +₻${fmt(amt)}${isOwner?' 👑':''}\n💰 ₻${fmt(u.bal)}`); }
    if(cmd==='work'){ const now=Date.now(); if(!isOwner&&now-u.lastWork<60000) return reply('⏳ Wait a bit'); const amt=isOwner?2000:rand(50,300); u.bal+=amt; u.lastWork=now; saveDB(db); return reply(`💼 Earned ₻${fmt(amt)}${isOwner?' 👑':''}\n💰 ₻${fmt(u.bal)}`); }
    if(cmd==='beg'){ const now=Date.now(); if(!isOwner&&now-u.lastBeg<30000) return reply('⏳ Beg in 30s'); const amt=isOwner?1000:rand(10,100); u.bal+=amt; u.lastBeg=now; saveDB(db); return reply(`🥺 Got ₻${fmt(amt)}\n💰 ₻${fmt(u.bal)}`); }
    if(cmd==='deposit'||cmd==='dep'){ let amt=args[0]==='all'?u.bal:parseInt(args[0]); if(!amt) return reply('Usage: .deposit <amount|all>'); if(amt>u.bal) return reply('❌ Not enough'); u.bal-=amt; u.bank+=amt; saveDB(db); return reply(`🏦 Deposited ₻${fmt(amt)}\n👛 ₻${fmt(u.bal)} | 🏦 ₻${fmt(u.bank)}`); }
    if(cmd==='withdraw'||cmd==='with'){ let amt=args[0]==='all'?u.bank:parseInt(args[0]); if(!amt) return reply('Usage: .withdraw <amount|all>'); if(amt>u.bank) return reply('❌ Not enough'); u.bank-=amt; u.bal+=amt; saveDB(db); return reply(`💵 Withdrew ₻${fmt(amt)}\n👛 ₻${fmt(u.bal)} | 🏦 ₻${fmt(u.bank)}`); }
    if(cmd==='rob'){ const now=Date.now(); if(!isOwner&&now-u.lastRob<120000) return reply('⏳ Rob cooldown 2 mins'); if(!m.mentionedJid?.length&&!extra?.mentionedJid?.length) return reply('Usage: .rob @user'); const tj=(m.mentionedJid||extra?.mentionedJid||[])[0]; const t=getUser(db,tj); u.lastRob=now; if(isOwner||Math.random()<0.5){ const st=Math.min(t.bal,rand(50,Math.max(50,Math.floor(t.bal*0.3)))); t.bal-=st; u.bal+=st; saveDB(db); return reply(`🦹 Robbed ₻${fmt(st)}!${isOwner?' 👑 100%':''}`); } else { const f=rand(50,200); u.bal=Math.max(0,u.bal-f); saveDB(db); return reply(`🚔 Caught! Paid ₻${fmt(f)}`); } }
    if(cmd==='coinflip'||cmd==='cf'){ const amt=parseInt(args[1]||args[0]); const ch=(args[0]==='h'||args[0]==='heads'?'heads':args[0]==='t'||args[0]==='tails'?'tails':args[1]?args[0]:null); if(!ch||!amt) return reply('Usage: .coinflip heads/tails <amount>'); if(amt>u.bal) return reply('❌ Not enough'); const res=isOwner?ch:(Math.random()<0.5?'heads':'tails'); if(res===ch){ u.bal+=amt; saveDB(db); return reply(`🪙 ${res}! Won ₻${fmt(amt)}${isOwner?' 👑 100%':''}\n💰 ₻${fmt(u.bal)}`); } else { u.bal-=amt; saveDB(db); return reply(`🪙 ${res}! Lost ₻${fmt(amt)}\n💰 ₻${fmt(u.bal)}`); } }
    if(cmd==='slots'){ const amt=parseInt(args[0]); if(!amt) return reply('Usage: .slots <amount>'); if(amt>u.bal) return reply('❌ Not enough'); const sym=['🍒','🍋','🔔','⭐','💎','7️⃣']; let r; if(isOwner){ const s=pick(sym); r=[s,s,s]; } else r=[pick(sym),pick(sym),pick(sym)]; const txt=r.join(' | '); if(r[0]===r[1]&&r[1]===r[2]){ const w=amt*5; u.bal+=w; saveDB(db); return reply(`🎰 ${txt}\n🎉 JACKPOT! +₻${fmt(w)}${isOwner?' 👑 100%':''}`); } if(r[0]===r[1]||r[1]===r[2]){ u.bal+=amt; saveDB(db); return reply(`🎰 ${txt}\n✨ Small win +₻${fmt(amt)}`); } u.bal-=amt; saveDB(db); return reply(`🎰 ${txt}\n💔 Lost ₻${fmt(amt)}`); }
    if(cmd==='shop'){ let t='🛒 *MAXI SHOP*\n\n'; for(const [k,v] of Object.entries(SHOP)) t+=`${k} - ₻${fmt(v)}\n`; t+='\nBuy: .buy <item>'; return reply(t); }
    if(cmd==='buy'){ const it=(args[0]||'').toLowerCase(); if(!SHOP[it]) return reply('❌ Not in shop. .shop'); if(u.bal<SHOP[it]) return reply('❌ Not enough'); u.bal-=SHOP[it]; u.inv[it]=(u.inv[it]||0)+1; saveDB(db); return reply(`✅ Bought ${it} for ₻${fmt(SHOP[it])}\n💰 ₻${fmt(u.bal)}`); }
    if(cmd==='sell'){ const it=(args[0]||'').toLowerCase(); if(!u.inv[it]) return reply('❌ You dont own that'); const p=Math.floor(SHOP[it]*0.6); u.inv[it]--; if(u.inv[it]<=0) delete u.inv[it]; u.bal+=p; saveDB(db); return reply(`✅ Sold ${it} for ₻${fmt(p)}\n💰 ₻${fmt(u.bal)}`); }
    if(cmd==='inv'||cmd==='inventory'){ const items=Object.entries(u.inv).map(([k,v])=>`${k} x${v}`).join('\n')||'Empty'; return reply(`🎒 *INVENTORY*\n\n${items}`); }
    if(cmd==='leaderboard'||cmd==='lb'||cmd==='top'){ const s=Object.entries(db).sort((a,b)=>(b[1].bal+b[1].bank)-(a[1].bal+a[1].bank)).slice(0,10); let t='🏆 *MAXI LEADERBOARD*\n\n'; s.forEach(([jid,d],i)=>{ t+=`${i+1}. ${jid.split('@')[0]} - ₻${fmt(d.bal+d.bank)}\n`; }); return reply(t); }
    if(cmd==='give'){ const amt=parseInt(args[1]||args[0]); const tj=(m.mentionedJid||extra?.mentionedJid||[])[0]; if(!tj||!amt) return reply('Usage: .give @user <amount>'); if(!isOwner&&amt>u.bal) return reply('❌ Not enough'); const t=getUser(db,tj); if(!isOwner) u.bal-=amt; t.bal+=amt; saveDB(db); return reply(`✅ Gave ₻${fmt(amt)} to @${tj.split('@')[0]}${isOwner?' 👑 free':''}`); }
    if(cmd==='maxi'||cmd==='help'||cmd==='menu'){ return reply(`🤖 *MAXI ECONOMY*${isOwner?' 👑 OWNER - 100% win, no cooldown':''}\n\n.bal\n.daily\n.work\n.beg\n.deposit / .withdraw\n.rob @user\n.coinflip heads/tails <amt>\n.slots <amt>\n.shop / .buy / .sell / .inv\n.leaderboard\n.give @user <amt>${isOwner?'\n.addmoney <amt>':''}`); }
    saveDB(db);
  }catch(e){ console.log('[MAXI] error', e.message); }
}
function deepFindFn(obj, depth) {
  if (!obj || depth > 2) return null;
  if (typeof obj === 'function') return obj;
  if (typeof obj !== 'object') return null;
  for (const k of Object.keys(obj)) {
    try {
      const v = obj[k];
      if (typeof v === 'function') { console.log('[MAXI] Found function under key:', k); return v; }
      if (v && typeof v === 'object') { const f = deepFindFn(v, depth + 1); if (f) return f; }
    } catch {}
  }
  return null;
}
let ModuleFn = null;
const candidates = [];
try { const m = require('../core/plugins/Module'); console.log('[MAXI] core/plugins/Module keys:', Object.keys(m || {})); candidates.push(m); } catch (e) { console.log('[MAXI] Module require fail:', e.message); }
try { const m = require('../core/plugins/plugin'); console.log('[MAXI] core/plugins/plugin keys:', Object.keys(m || {})); candidates.push(m); } catch (e) { console.log('[MAXI] plugin require fail:', e.message); }
try { const m = require('../core/plugins/registry'); console.log('[MAXI] registry keys:', Object.keys(m || {})); candidates.push(m); } catch {}
try { const m = require('../core/plugins/loader'); console.log('[MAXI] loader keys:', Object.keys(m || {})); candidates.push(m); } catch {}
try { const m = require('../core/plugins'); console.log('[MAXI] core/plugins keys:', Object.keys(m || {})); candidates.push(m); } catch {}
try { const m = require('../core/Module'); console.log('[MAXI] core/Module keys:', Object.keys(m || {})); candidates.push(m); } catch {}
try { console.log('[MAXI] globalThis.Module type:', typeof globalThis.Module, 'keys:', globalThis.Module ? Object.keys(globalThis.Module) : 'none'); candidates.push(globalThis.Module); } catch {}
try { console.log('[MAXI] globalThis keys:', Object.keys(globalThis).filter(k => k.toLowerCase().includes('modul') || k.toLowerCase().includes('plugin') || k.toLowerCase().includes('command'))); } catch {}
for (const c of candidates) { const f = deepFindFn(c, 0); if (f) { ModuleFn = f; break; } }
console.log('[MAXI] Final ModuleFn type:', typeof ModuleFn);
if (ModuleFn) {
  try {
    ModuleFn({ pattern: 'bal', fromMe: false, desc: 'Maxi bal', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'balance', fromMe: false, desc: 'Maxi balance', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'wallet', fromMe: false, desc: 'Maxi wallet', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'daily', fromMe: false, desc: 'Maxi daily', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'work', fromMe: false, desc: 'Maxi work', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'beg', fromMe: false, desc: 'Maxi beg', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'deposit', fromMe: false, desc: 'Maxi deposit', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'dep', fromMe: false, desc: 'Maxi dep', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'withdraw', fromMe: false, desc: 'Maxi withdraw', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'with', fromMe: false, desc: 'Maxi with', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'rob', fromMe: false, desc: 'Maxi rob', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'coinflip', fromMe: false, desc: 'Maxi coinflip', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'cf', fromMe: false, desc: 'Maxi cf', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'slots', fromMe: false, desc: 'Maxi slots', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'shop', fromMe: false, desc: 'Maxi shop', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'buy', fromMe: false, desc: 'Maxi buy', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'sell', fromMe: false, desc: 'Maxi sell', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'inv', fromMe: false, desc: 'Maxi inv', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'inventory', fromMe: false, desc: 'Maxi inventory', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'leaderboard', fromMe: false, desc: 'Maxi leaderboard', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'lb', fromMe: false, desc: 'Maxi lb', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'top', fromMe: false, desc: 'Maxi top', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'give', fromMe: false, desc: 'Maxi give', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'maxi', fromMe: false, desc: 'Maxi maxi', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'help', fromMe: false, desc: 'Maxi help', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'menu', fromMe: false, desc: 'Maxi menu', type: 'maxi' }, maxiHandler);
    ModuleFn({ pattern: 'addmoney', fromMe: false, desc: 'Maxi addmoney', type: 'maxi' }, maxiHandler);
    console.log('[MAXI] Loaded ✅');
  } catch (e) { console.log('[MAXI] register fail:', e.message); }
} else {
  console.log('[MAXI] Module NOT found - see keys above');
}
