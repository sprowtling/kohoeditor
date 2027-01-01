// Players: everyone who has joined the world, with their inventories.

import { h, clear, toast, confirmBox, coords, fmt, DIM_NAMES, names, nickname, parseCsv } from '../ui.js';
import { itemForm, slotGrid, COMMON_ITEMS } from './itemform.js';
import { petTitle, petWhere } from './pets.js';

const GAME_MODES = ['Survival', 'Creative', 'Adventure', '', '', 'Default', 'Spectator'];

const LISTS = {
  Inventory: { title: 'inventory', slots: 36 },
  Armor: { title: 'armor', slots: 4, labels: ['Head', 'Chest', 'Legs', 'Feet'] },
  Offhand: { title: 'offhand', slots: 1, labels: ['Offhand'] },
  EnderChestInventory: { title: 'ender chest', slots: 27 },
};

function totalItems(s) {
  return [...s.inventory, ...s.armor, ...s.offhand, ...s.enderChest];
}

function itemsOf(s, list) {
  return { Inventory: s.inventory, Armor: s.armor, Offhand: s.offhand, EnderChestInventory: s.enderChest }[list];
}

export class PlayersView {
  constructor(el, app) {
    this.el = el;
    this.app = app;
    this.selected = null;
    this.slot = null; // { list, slot } that is open in the item panel
    this.query = '';
    this.search = '';
    this.sidebarList = h('div', { class: 'sidebar-list' });
    this.content = h('div', { class: 'content' });
    const filter = h('input', { type: 'search', placeholder: 'Filter players by nickname, notes or id', oninput: (e) => { this.query = e.target.value.toLowerCase(); this.renderList(); } });
    const itemSearch = h('input', {
      type: 'search', placeholder: 'Find an item on every player (e.g. netherite, elytra)',
      onkeydown: (e) => { if (e.key === 'Enter') { this.search = e.target.value.trim().toLowerCase(); this.renderSearch(); } },
    });
    this.itemIds = h('datalist', { id: 'item-ids' });
    clear(el,
      h('div', { class: 'sidebar' },
        h('div', { class: 'sidebar-head' }, filter, itemSearch,
          h('div', { class: 'row' },
            h('button', { class: 'small', onclick: () => this.namesDialog() }, 'Names list…'),
          h('button', { class: 'small', title: 'Put every player at the world spawn', onclick: () => this.sendToSpawn(this.app.players.filter((p) => p.summary)) }, 'Everyone to spawn…'),
            h('button', { class: 'small', title: 'Carry everyone\'s ender chests to named chests in another world', onclick: () => this.trovesDialog() }, 'Ender chests…'),
            h('span', { class: 'muted small-text', style: { flex: 1 } }, 'Bedrock doesn\'t save gamertags, so give players nicknames, or import your spreadsheet.'))),
        this.sidebarList),
      this.content, this.itemIds);
    if (app.players.length) this.selected = app.players.find((p) => p.id !== 'local')?.key ?? app.players[0].key;
    this.renderList();
    this.renderPlayer();
  }

  onShow(opts = {}) {
    if (opts.key) { this.selected = opts.key; this.search = ''; this.slot = null; }
    this.renderList();
    this.renderPlayer();
    if (opts.key) this.sidebarList.querySelector('.list-item.active')?.scrollIntoView({ block: 'nearest' });
  }

  visiblePlayers() {
    const q = this.query;
    const list = this.app.players.filter((p) => {
      if (!q) return true;
      const n = names.lookup(p);
      return nickname(p).toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || (n?.notes ?? '').toLowerCase().includes(q) || (p.link?.msaId ?? '').includes(q);
    });
    return list.sort((a, b) => (a.id === 'local') - (b.id === 'local') || (!names.lookup(a)) - (!names.lookup(b)) || nickname(a).localeCompare(nickname(b)));
  }

  renderList() {
    const players = this.visiblePlayers();
    if (!this.app.players.length) {
      clear(this.sidebarList, h('div', { class: 'empty' }, 'No player records were found in this world.'));
      return;
    }
    clear(this.sidebarList, players.map((p) => {
      const s = p.summary;
      const n = names.lookup(p);
      return h('button', {
        class: 'list-item' + (p.key === this.selected ? ' active' : ''),
        onclick: () => { this.selected = p.key; this.slot = null; this.search = ''; this.renderList(); this.renderPlayer(); },
      },
      h('div', { class: 'title' }, h('span', { class: n ? '' : 'muted' }, nickname(p)), p.edited ? h('span', { class: 'badge warn' }, 'edited') : null, s?.dead ? h('span', { class: 'badge' }, 'dead') : null),
      h('div', { class: 'sub' }, s ? `${DIM_NAMES[s.dim] ?? 'Dim ' + s.dim} · ${coords(s.pos)} · level ${s.level}` : p.error ? 'Could not read this player' : ''),
      n?.notes ? h('div', { class: 'sub' }, n.notes) : null);
    }));
  }

  // -------------------------------------------------------------------------
  // The names list: import from and export to a spreadsheet

  namesDialog() {
    const count = () => Object.keys(names.all()).length;
    const matched = () => this.app.players.filter((p) => names.lookup(p)).length;
    const status = h('p', {});
    const refresh = () => { status.textContent = `${fmt(count())} names saved in this browser. ${fmt(matched())} of the ${fmt(this.app.players.length)} players in this world have one.`; };
    refresh();
    const fileInput = h('input', {
      type: 'file', accept: '.csv,.tsv,.txt', hidden: true,
      onchange: async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        const r = names.importRows(parseCsv(await f.text()));
        refresh();
        this.renderList();
        this.renderPlayer();
        toast(`Imported ${fmt(r.added)} new name${r.added === 1 ? '' : 's'}${r.updated ? ` and updated ${fmt(r.updated)}` : ''}${r.skipped ? ` (${fmt(r.skipped)} rows skipped: no id or name found)` : ''}.`);
      },
    });
    const exportCsv = () => {
      const url = URL.createObjectURL(new Blob([names.toCsv()], { type: 'text/csv' }));
      const a = h('a', { href: url, download: 'koho player names.csv' });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    };
    const back = h('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) back.remove(); } },
      h('div', { class: 'modal' },
        h('h2', {}, 'Player names'),
        status,
        h('p', { class: 'muted small-text' }, 'Names and notes are remembered in this browser and work in every world you open here. They are never written into the world.'),
        h('h3', { style: { marginTop: '14px' } }, 'Import a spreadsheet'),
        h('p', { class: 'small-text' }, 'Save your spreadsheet as CSV (in Excel or Google Sheets: File → Download / Save As → CSV). Each row needs a player id and a name; a notes column comes along if there is one. Ids can be the player_server_… tag, just the long id after it, or the Microsoft account id.'),
        h('label', { class: 'button primary' }, 'Choose CSV file…', fileInput),
        h('h3', { style: { marginTop: '14px' } }, 'Back up'),
        h('p', { class: 'small-text' }, 'Download everything as a CSV, to keep somewhere safe or open on another computer.'),
        h('button', { onclick: exportCsv }, 'Download names as CSV'),
        h('div', { class: 'row' }, h('button', { onclick: () => back.remove() }, 'Done'))));
    document.body.append(back);
  }

  // -------------------------------------------------------------------------
  // Ender chests, packed here and put in named chests in another world

  trovesDialog() {
    const body = h('div', {});
    const close = () => back.remove();
    const back = h('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) close(); } }, h('div', { class: 'modal' }, body));
    const pack = async () => {
      try {
        const keys = Object.fromEntries(this.app.players.map((p) => [p.key, nickname(p)]));
        const { blob, count, empty } = await this.app.call('trovesFile', { names: keys });
        const url = URL.createObjectURL(blob);
        const a = h('a', { href: url, download: `${(this.app.info.levelName || 'world').replace(/[\\/:*?"<>|]+/g, '_')} ender chests.kohotroves` });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        clear(body, h('h2', {}, `Packed ${fmt(count)} ender chest${count === 1 ? '' : 's'}`),
          h('p', {}, 'Now open the other world and come back here to unpack them.'),
          empty.length ? h('p', { class: 'small-text' }, `Empty, so not in the file: ${empty.join(', ')}.`) : null,
          h('div', { class: 'row' }, h('button', { class: 'primary', onclick: close }, 'Done')));
      } catch (e) { toast(e.message, true); }
    };
    const picker = (label, cls, show) => h('label', { class: 'button ' + cls }, label, h('input', { type: 'file', accept: '.kohotroves', hidden: true, onchange: async (e) => {
      const file = e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try { show(body, close, await this.app.call('trovesLoad', { file })); } catch (err) { toast(err.message, true); }
    } }));
    clear(body,
      h('h2', {}, 'Ender chests'),
      h('p', {}, 'Carry what\'s in everyone\'s ender chest to another world, exactly as it is: books, names, enchantments, full shulker boxes and map pictures.'),
      h('h3', { style: { marginTop: '14px' } }, '1. In the old world'),
      h('p', { class: 'small-text' }, 'Pack them once everyone has finished putting things in.'),
      h('button', { onclick: pack }, 'Pack everyone\'s ender chests'),
      h('h3', { style: { marginTop: '14px' } }, '2. In the new world'),
      picker('Put them in ender chests…', 'primary', (b, c, p) => this.trovesRestore(b, c, p)),
      h('p', { class: 'small-text', style: { marginTop: '14px' } }, 'Or put them in ordinary chests: in the game, name an empty chest or barrel after each person (their nickname here) on an anvil and place it anywhere.'),
      picker('Fill named chests…', 'small', (b, c, p) => this.trovesFill(b, c, p)),
      h('div', { class: 'row' }, h('button', { onclick: close }, 'Close')));
    document.body.append(back);
  }

  trovesRestore(body, close, pack) {
    const here = pack.owners.filter((o) => o.here), away = pack.owners.filter((o) => !o.here && o.items);
    const full = here.filter((o) => o.items), none = here.filter((o) => !o.items);
    // Someone can have two records here. Where each one is standing tells them apart.
    const whose = h('select', {}, h('option', { value: '' }, 'the same person'), this.app.players.filter((p) => p.summary).map((p) => {
      const s = p.summary, n = s.inventory.length, short = nickname(p).includes(p.id) ? '' : ` (${p.id.slice(0, 8)})`;
      return h('option', { value: p.key }, `${nickname(p)}${short}, at ${(s.pos ?? []).map((v) => Math.floor(v)).join(', ')}, ${n} item${n === 1 ? '' : 's'} on them`);
    }));
    // only: one person's place in pack.owners, or null for everybody.
    const put = async (only) => {
      try {
        const r = await this.app.call('trovesRestore', { only, to: only == null ? null : whose.value || null });
        close();
        await this.afterEdit(only == null ? `${fmt(r.chests)} ender chest${r.chests === 1 ? '' : 's'} put back. Save the world to keep them.` : `Only ${pack.owners[only].name}'s ender chest was put back (${fmt(r.items)} item${r.items === 1 ? '' : 's'}). Save the world to keep it.`);
      } catch (e) { toast(e.message, true); }
    };
    clear(body,
      h('h2', {}, `Put ${fmt(full.length)} ender chest${full.length === 1 ? '' : 's'} back?`),
      h('p', { class: 'small-text muted' }, `From ${pack.world || 'the file'}, packed ${new Date(pack.created).toLocaleString()}.`),
      h('p', {}, 'An ender chest that you put back will hold just what it held when it was packed. Whatever is in it here now is replaced.'),
      h('p', {}, 'Do one person with the button beside their name, and nobody else\'s is touched. Or do everybody at once, at the bottom.'),
      h('label', { class: 'field' }, h('span', { class: 'k' }, 'The “Only” buttons give it to'), whose),
      h('div', { style: { maxHeight: '40vh', overflow: 'auto' } }, h('table', { class: 'kv' }, full.map((o) => h('tr', {}, h('td', {}, o.name), h('td', {}, `${o.items} item${o.items === 1 ? '' : 's'}`), h('td', {}, h('button', { class: 'small', onclick: () => put(pack.owners.indexOf(o)) }, `Only ${o.name}`)))))),
      none.length ? h('p', { class: 'small-text' }, `Empty when packed, so empty here too: ${none.map((o) => o.name).join(', ')}.`) : null,
      away.length ? h('p', { class: 'small-text', style: { color: 'var(--danger)' } }, `Never joined this world, so they have no ender chest here yet: ${away.map((o) => `${o.name} (${o.items} items)`).join(', ')}. Have them join once, or give them a named chest.`) : null,
      h('p', { class: 'small-text muted' }, 'Inventories aren\'t touched. Nothing changes until you save the world, and you can undo this before then.'),
      h('div', { class: 'row' }, h('button', { onclick: close }, 'Cancel'), h('button', { class: 'primary', disabled: !here.length, onclick: () => put(null) }, 'Put everybody\'s back')));
  }

  trovesFill(body, close, pack) {
    const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
    const free = pack.chests.filter((c) => !c.items);
    const taken = new Set();
    const at = (c) => `${c.kind} “${c.name}” at ${c.pos.join(', ')}${c.dim ? ` (${DIM_NAMES[c.dim]})` : ''}`;
    const rows = pack.troves.map((t, i) => {
      const match = free.findIndex((c, k) => !taken.has(k) && same(c.name, t.name));
      if (match >= 0) taken.add(match);
      const full = pack.chests.find((c) => c.items && same(c.name, t.name));
      const pick = h('select', { onchange: () => update() },
        h('option', { value: '' }, full && match < 0 ? 'Their chest already has things in it' : 'No chest yet'),
        free.map((c, k) => h('option', { value: k, selected: k === match }, at(c))));
      return { t, i, pick };
    });
    const go = h('button', { class: 'primary' });
    const say = h('p', { class: 'small-text' });
    const picks = () => rows.filter((r) => r.pick.value !== '');
    const update = () => {
      const p = picks(), left = rows.filter((r) => r.pick.value === '');
      const clash = new Set(p.map((r) => r.pick.value)).size !== p.length;
      go.textContent = `Fill ${fmt(p.length)} chest${p.length === 1 ? '' : 's'}`;
      go.disabled = !p.length || clash;
      say.textContent = clash ? 'Two people are pointing at the same chest.' : left.length ? `Still waiting for a chest: ${left.map((r) => r.t.name).join(', ')}.` : 'Everyone has a chest.';
    };
    go.onclick = async () => {
      try {
        const r = await this.app.call('trovesFill', { picks: picks().map((x) => ({ trove: x.i, recordKey: free[x.pick.value].recordKey, index: free[x.pick.value].index })) });
        close();
        await this.app.refreshPending();
        toast(`Filled ${fmt(r.chests)} chest${r.chests === 1 ? '' : 's'}. Save the world to keep them.`);
      } catch (e) { toast(e.message, true); }
    };
    clear(body,
      h('h2', {}, `${fmt(pack.troves.length)} ender chest${pack.troves.length === 1 ? '' : 's'} from ${pack.world || 'the file'}`),
      h('p', { class: 'small-text muted' }, `Packed ${new Date(pack.created).toLocaleString()}. Chests are matched by name; only empty ones can be chosen.`),
      h('div', { style: { maxHeight: '50vh', overflow: 'auto' } }, h('table', { class: 'kv' }, rows.map((r) => h('tr', {}, h('td', {}, r.t.name), h('td', {}, `${r.t.items} item${r.t.items === 1 ? '' : 's'}`), h('td', {}, r.pick))))),
      say,
      h('p', { class: 'small-text muted' }, 'If this world began as a copy of the old one, everyone still has their old ender chest too. “Everyone to spawn” can empty those, if you tick it.'),
      h('div', { class: 'row' }, h('button', { onclick: close }, 'Cancel'), go));
    update();
  }

  // -------------------------------------------------------------------------
  // Searching every player

  renderSearch() {
    const q = this.search;
    if (!q) { this.renderPlayer(); return; }
    const hits = [];
    const visit = (p, where, items, path = []) => {
      for (const it of items) {
        const hay = `${it.id} ${it.name} ${it.customName ?? ''} ${it.enchants.map((e) => e.name).join(' ')} ${it.book?.title ?? ''} ${it.book?.author ?? ''}`.toLowerCase();
        if (hay.includes(q)) hits.push({ p, where: [where, ...path].join(' › '), it });
        if (it.contents) visit(p, where, it.contents, [...path, it.customName ?? it.name]);
      }
    };
    for (const p of this.app.players) {
      const s = p.summary;
      if (!s) continue;
      visit(p, 'Inventory', s.inventory);
      visit(p, 'Armor', s.armor);
      visit(p, 'Offhand', s.offhand);
      visit(p, 'Ender chest', s.enderChest);
    }
    const byPlayer = new Map();
    for (const hit of hits) {
      if (!byPlayer.has(hit.p.key)) byPlayer.set(hit.p.key, []);
      byPlayer.get(hit.p.key).push(hit);
    }
    clear(this.content,
      h('div', { class: 'row' },
        h('h2', {}, `Search: “${q}”`),
        h('span', { class: 'spacer' }),
        h('button', { onclick: () => { this.search = ''; this.renderPlayer(); } }, 'Back to player')),
      h('p', { class: 'muted' }, hits.length ? `Found on ${byPlayer.size} player${byPlayer.size === 1 ? '' : 's'}. Containers like shulker boxes are searched too.` : 'No player is carrying anything that matches.'),
      h('div', { class: 'search-results' },
        [...byPlayer.values()].map((list) => {
          const p = list[0].p;
          const total = list.reduce((n, x) => n + x.it.count, 0);
          return h('button', { class: 'hit', onclick: () => { this.selected = p.key; this.search = ''; this.renderList(); this.renderPlayer(); } },
            h('div', { class: 'row' }, h('b', {}, nickname(p)), h('span', { class: 'badge' }, `${fmt(total)} total`)),
            h('div', { class: 'muted small-text' }, list.slice(0, 8).map((x) => `${x.it.customName ? `“${x.it.customName}” ` : ''}${x.it.name} ×${x.it.count} (${x.where})`).join(' · '), list.length > 8 ? ` · and ${list.length - 8} more` : ''));
        })));
  }

  // -------------------------------------------------------------------------
  // One player

  renderPlayer() {
    if (this.search) { this.renderSearch(); return; }
    const p = this.app.players.find((x) => x.key === this.selected);
    if (!p) { clear(this.content, h('div', { class: 'empty' }, 'Choose a player on the left.')); return; }
    const saved = names.lookup(p);
    const nick = h('input', {
      class: 'nick', value: saved?.name ?? '', placeholder: nickname(p) + ' (click to name)',
      title: 'Type a nickname to remember who this is',
      onchange: (e) => { names.set(p, { name: e.target.value.trim() }); this.renderList(); },
    });
    const noteBox = h('textarea', {
      class: 'player-notes', rows: 2, placeholder: 'Notes about this player (only in this browser)',
      onchange: (e) => { names.set(p, { notes: e.target.value.trim() }); this.renderList(); },
    });
    noteBox.value = saved?.notes ?? '';
    if (!p.summary) {
      clear(this.content, h('div', { class: 'card' }, nick, noteBox, h('p', {}, p.deleted ? 'This player record is marked for deletion.' : `This player record could not be read: ${p.error}`),
        h('button', { onclick: () => this.app.showRecord(p.key) }, 'Open raw record')));
      return;
    }
    const s = p.summary;
    const fact = (k, v) => h('div', { class: 'fact' }, h('div', { class: 'k' }, k), h('div', { class: 'v' }, v));
    const items = totalItems(s);
    const enchanted = items.filter((i) => i.enchants.length).length;
    this.fillItemIds();
    clear(this.content,
      h('div', { class: 'card' },
        h('div', { class: 'player-head' },
          h('div', { style: { flex: 1, minWidth: '260px' } },
            nick,
            h('div', { class: 'muted small-text mono' }, p.text)),
          h('div', { class: 'row' },
            h('button', { onclick: () => this.app.showChunk(s.dim, Math.floor(s.pos[0] / 16), Math.floor(s.pos[2] / 16)) }, 'Show on map'),
            h('button', { onclick: () => this.sendToSpawn([p]) }, 'Send to spawn…'),
            h('button', { onclick: () => this.app.showRecord(p.key) }, 'Raw NBT'))),
        noteBox,
        h('div', { class: 'facts' },
          fact('Position', `${coords(s.pos)}`),
          fact('Dimension', DIM_NAMES[s.dim] ?? s.dim),
          fact('XP level', s.level),
          fact('Game mode', GAME_MODES[s.gameMode] ?? s.gameMode ?? '—'),
          fact('Spawn point', s.spawn ? `${s.spawn.slice(0, 3).join(', ')} (${DIM_NAMES[s.spawn[3]] ?? s.spawn[3]})` : 'World spawn'),
          fact('Permissions', ['Visitor', 'Member', 'Operator', 'Custom'][s.permissions] ?? '—'),
          fact('Items carried', `${fmt(items.reduce((n, i) => n + i.count, 0))} (${enchanted} enchanted)`),
          p.link?.msaId ? fact('Microsoft account id', h('span', { class: 'mono small-text' }, p.link.msaId)) : null)),
      this.petsCard(p),
      this.inventorySection('Inventory', s.inventory, 'Inventory', true),
      h('div', { class: 'inv-section card' },
        h('div', { class: 'inv-wrap' },
          h('div', {}, h('h3', {}, 'Armor'), this.grid(LISTS.Armor.labels.map((label, i) => ({ slot: i, item: s.armor.find((x) => x.slot === i), label })), 'col', 'Armor')),
          h('div', {}, h('h3', {}, 'Offhand'), this.grid([{ slot: 0, item: s.offhand[0], label: 'Offhand' }], 'col', 'Offhand')))),
      this.inventorySection('Ender chest', s.enderChest, 'EnderChestInventory', false),
      this.itemPanel(p));
  }

  // The player's pets, once they've been looked for (it reads every named or tamed mob).
  petsCard(p) {
    const mobs = this.app.mobs;
    if (!mobs) {
      return h('div', { class: 'card row' },
        h('span', { class: 'muted', style: { flex: 1 } }, 'Pets: tamed animals that belong to this player.'),
        h('button', { class: 'small', onclick: async () => { this.app.mobs = await this.app.call('mobs'); this.renderPlayer(); } }, 'Find their pets'));
    }
    const mine = mobs.filter((m) => m.owner === p.key);
    return h('div', { class: 'card' },
      h('h3', {}, mine.length ? `Pets (${mine.length})` : 'Pets'),
      mine.length ? mine.map((m) => h('div', { class: 'change' },
        h('span', { class: 'what' }, h('b', {}, petTitle(m)), ` · ${m.kind} · ${petWhere(m)}`),
        h('button', { class: 'small', onclick: () => this.app.show('pets', { pet: m }) }, 'Details'),
        m.dim != null && m.pos?.length === 3 ? h('button', { class: 'small', onclick: () => this.app.showChunk(m.dim, Math.floor(m.pos[0] / 16), Math.floor(m.pos[2] / 16)) }, 'Map') : null))
        : h('p', { class: 'muted small-text', style: { margin: 0 } }, 'No tamed animals in this world belong to this player.'));
  }

  fillItemIds() {
    const ids = new Set(COMMON_ITEMS.map((i) => 'minecraft:' + i));
    for (const p of this.app.players) if (p.summary) for (const it of totalItems(p.summary)) ids.add(it.id);
    clear(this.itemIds, [...ids].sort().map((id) => h('option', { value: id })));
  }

  inventorySection(title, items, listName, hotbar) {
    const bySlot = new Map(items.map((i) => [i.slot, i]));
    const cells = (from, to) => Array.from({ length: to - from }, (_, k) => ({ slot: from + k, item: bySlot.get(from + k) }));
    return h('div', { class: 'inv-section card' },
      h('h3', {}, title, h('span', { class: 'badge' }, `${items.length} stack${items.length === 1 ? '' : 's'}`)),
      hotbar
        ? [this.grid(cells(9, 36), '', listName), this.grid(cells(0, 9), 'hotbar', listName)]
        : this.grid(cells(0, 27), '', listName));
  }

  grid(cells, cls, listName) {
    return slotGrid(cells, cls, {
      selected: (slot) => this.slot && this.slot.list === listName && this.slot.slot === slot,
      open: (slot) => {
        this.slot = { list: listName, slot };
        this.renderPlayer();
        this.content.querySelector('.item-panel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      },
    });
  }

  // The panel under the inventories: details and editing for the chosen slot.
  itemPanel(p) {
    if (!this.slot) return h('div', { class: 'item-panel muted small-text' }, 'Click any slot to see its item, change it, or put a new item there. A purple outline means enchanted; an orange dot means it holds other items.');
    const { list, slot } = this.slot;
    const it = itemsOf(p.summary, list).find((i) => i.slot === slot) ?? null;
    const where = `${LISTS[list].title}${LISTS[list].labels ? ` (${LISTS[list].labels[slot]})` : `, slot ${slot}`}`;

    return itemForm({
      it, where, owner: nickname(p),
      onClose: () => { this.slot = null; this.renderPlayer(); },
      onSave: async (item) => {
        try {
          await this.app.call('setItem', { key: p.key, list, slot, item });
          await this.afterEdit(`${it ? 'Updated' : 'Added'} ${item.id.replace(/^minecraft:/, '')} in ${nickname(p)}'s ${where}.`);
        } catch (e) { toast(e.message, true); }
      },
      onRemove: async () => {
        try {
          await this.app.call('setItem', { key: p.key, list, slot, item: null });
          await this.afterEdit('Item removed. Save the world to keep this change.');
        } catch (e) { toast(e.message, true); }
      },
    });
  }

  // Puts players at the world spawn, keeping who they are (so their pets are
  // still theirs), with their things or without.
  async sendToSpawn(players) {
    if (!players.length) { toast('No players to move.'); return; }
    const spot = await this.app.call('spawnStandingSpot');
    if (!spot) { toast('The world spawn hasn\'t been generated yet. Visit it in the game first.', true); return; }
    const empty = h('input', { type: 'checkbox' });
    const ender = h('input', { type: 'checkbox' });
    const beds = h('input', { type: 'checkbox', checked: true });
    const who = players.length === 1 ? nickname(players[0]) : `all ${fmt(players.length)} players`;
    const ok = await confirmBox({
      title: `Send ${who} to the world spawn?`,
      body: [
        `${players.length === 1 ? 'They\'ll' : 'Everyone will'} be standing at ${Math.floor(spot.x)}, ${spot.y}, ${Math.floor(spot.z)} in the Overworld the next time they join.`,
        h('label', { class: 'check' }, beds, ' Forget their beds and respawn points too (so dying doesn\'t send them back to the old ones)'),
        h('label', { class: 'check' }, empty, ' Also empty their inventories and armor (a fresh start)'),
        h('label', { class: 'check' }, ender, ' Also empty their ender chests'),
        'They stay the same players, so pets stay theirs. Nothing changes until you save the world, and you can undo this before then.',
      ],
      ok: 'Send to spawn',
    });
    if (!ok) return;
    try {
      const r = await this.app.call('sendPlayersToSpawn', { keys: players.map((p) => p.key), opts: { emptyInventory: empty.checked, emptyEnderChest: ender.checked, forgetSpawnPoint: beds.checked } });
      await this.afterEdit(`${fmt(r.moved)} player${r.moved === 1 ? '' : 's'} will be at the world spawn when you save.`);
    } catch (e) { toast(e.message, true); }
  }

  async afterEdit(message) {
    await this.app.reloadPlayers();
    await this.app.refreshPending();
    this.renderList();
    this.renderPlayer();
    toast(message);
  }

  onPendingChanged() {}
}
