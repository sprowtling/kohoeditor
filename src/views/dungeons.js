// Dungeons: generated places with loot or spawners (dungeons, temples,
// shipwrecks, strongholds...), what's in each chest, and changing it.

import { h, clear, fmt, toast, confirmBox, DIM_NAMES } from '../ui.js';
import { itemForm, slotGrid, COMMON_ITEMS } from './itemform.js';
import { prettyName } from '../lib/items.js';

const DIM = (d) => DIM_NAMES[d] ?? `dim ${d}`;

// Loot tables the game has for chests, offered when refilling one.
const LOOT_TABLES = [
  'simple_dungeon', 'abandoned_mineshaft', 'desert_pyramid', 'jungle_temple', 'stronghold_corridor', 'stronghold_crossing', 'stronghold_library',
  'igloo_chest', 'shipwreck', 'shipwreck_supply', 'shipwreck_treasure', 'buried_treasure', 'underwater_ruin_big', 'underwater_ruin_small',
  'pillager_outpost', 'woodland_mansion', 'ruined_portal', 'ancient_city', 'ancient_city_ice_box', 'nether_bridge',
  'bastion_treasure', 'bastion_other', 'bastion_bridge', 'bastion_hoglin_stable', 'end_city_treasure', 'spawn_bonus_chest',
].map((n) => `loot_tables/chests/${n}.json`);

const MOBS = ['zombie', 'skeleton', 'spider', 'cave_spider', 'creeper', 'husk', 'stray', 'drowned', 'witch', 'blaze', 'magma_cube', 'silverfish',
  'enderman', 'slime', 'wither_skeleton', 'piglin', 'zombie_pigman', 'pillager', 'vindicator', 'evoker', 'phantom', 'bogged', 'breeze',
  'pig', 'cow', 'sheep', 'chicken', 'rabbit', 'bee', 'axolotl', 'iron_golem', 'snow_golem'];

const lootName = (t) => String(t).replace(/^.*loot_tables\//, '').replace(/\.json$/, '').replace(/^chests\//, '').replace(/[/_]/g, ' ');
const posText = (p) => p.join(', ');

function placeSummary(p) {
  const bits = [];
  const mobs = new Map();
  for (const s of p.spawners) { const m = s.trial ? 'trial' : prettyName(s.mob ?? 'empty').toLowerCase(); mobs.set(m, (mobs.get(m) ?? 0) + 1); }
  for (const [m, n] of mobs) bits.push(`${n > 1 ? n + ' ' : ''}${m} spawner${n > 1 ? 's' : ''}`);
  const n = p.containers.length;
  if (n) {
    const unopened = p.containers.filter((c) => c.loot).length;
    bits.push(`${n} container${n === 1 ? '' : 's'}${unopened && unopened < n ? ` (${unopened} unopened)` : unopened ? ' (unopened)' : ''}`);
  }
  return bits.join(' · ');
}

export class DungeonsView {
  constructor(el, app) {
    this.el = el;
    this.app = app;
    this.places = null;
    this.query = '';
    this.filter = 'all';
    this.selected = null; // place id
    this.slot = null; // { container: index in the place, slot }
    this.list = h('div', { class: 'sidebar-list' });
    this.content = h('div', { class: 'content' });
    this.filterSelect = h('select', { onchange: (e) => { this.filter = e.target.value; this.renderList(); } });
    this.itemIds = h('datalist', { id: 'loot-item-ids' });
    this.mobIds = h('datalist', { id: 'spawner-mob-ids' }, MOBS.map((m) => h('option', { value: 'minecraft:' + m })));
    this.lootIds = h('datalist', { id: 'loot-table-ids' });
    clear(el,
      h('div', { class: 'sidebar' },
        h('div', { class: 'sidebar-head' },
          h('input', { type: 'search', placeholder: 'Search kinds, mobs, loot or coordinates', oninput: (e) => { this.query = e.target.value.toLowerCase(); this.renderList(); } }),
          h('div', { class: 'row' }, this.filterSelect)),
        this.list),
      this.content, this.itemIds, this.mobIds, this.lootIds);
    clear(this.content, h('div', { class: 'empty' }, 'Open this tab to find every dungeon and loot chest.'));
  }

  async onShow(opts = {}) {
    if (!this.places) await this.load();
    if (opts.place) this.selected = opts.place;
    this.renderList();
    this.renderPlace();
  }

  async onPendingChanged() {
    this.places = null;
    if (!this.el.hidden) { await this.load(); this.renderList(); this.renderPlace(); }
  }

  async load() {
    this.places = await this.app.call('loot');
    const ids = new Set(COMMON_ITEMS.map((i) => 'minecraft:' + i));
    const tables = new Set(LOOT_TABLES);
    for (const p of this.places) for (const c of p.containers) { for (const it of c.items) ids.add(it.id); if (c.loot) tables.add(c.loot); }
    clear(this.itemIds, [...ids].sort().map((id) => h('option', { value: id })));
    clear(this.lootIds, [...tables].sort().map((t) => h('option', { value: t }, lootName(t))));
  }

  renderList() {
    const places = this.places ?? [];
    const kinds = new Map();
    for (const p of places) kinds.set(p.kind, (kinds.get(p.kind) ?? 0) + 1);
    clear(this.filterSelect,
      h('option', { value: 'all' }, `Every place (${fmt(places.length)})`),
      h('option', { value: 'unopened' }, 'With unopened loot'),
      h('option', { value: 'spawner' }, 'With a spawner'),
      [...kinds].sort((a, b) => a[0].localeCompare(b[0])).map(([k, n]) => h('option', { value: 'kind:' + k }, `${k} (${fmt(n)})`)));
    this.filterSelect.value = this.filter;
    const q = this.query;
    const shown = places.filter((p) => {
      if (this.filter === 'unopened' && !p.containers.some((c) => c.loot)) return false;
      if (this.filter === 'spawner' && !p.spawners.length) return false;
      if (this.filter.startsWith('kind:') && p.kind !== this.filter.slice(5)) return false;
      if (!q) return true;
      const text = `${p.kind} ${DIM(p.dim)} ${posText(p.pos)} ${placeSummary(p)} ${p.containers.map((c) => (c.loot ? lootName(c.loot) : '') + ' ' + c.name).join(' ')}`.toLowerCase();
      return q.split(/\s+/).every((w) => text.includes(w.replace(/,$/, '')));
    });
    clear(this.list,
      h('div', { class: 'muted small-text', style: { padding: '8px 12px' } },
        places.length ? `${fmt(shown.length)} of ${fmt(places.length)} places` : 'No dungeons, loot chests or spawners were found.'),
      shown.slice(0, 2000).map((p) => h('button', {
        class: 'list-item' + (this.selected === p.id ? ' active' : ''),
        onclick: () => { this.selected = p.id; this.slot = null; this.renderList(); this.renderPlace(); },
      },
      h('div', { class: 'title' }, h('span', {}, p.kind), p.dim ? h('span', { class: 'badge' }, DIM(p.dim)) : null,
        p.containers.some((c) => c.loot) ? h('span', { class: 'badge' }, 'unopened') : null),
      h('div', { class: 'sub' }, `${posText(p.pos)} · ${placeSummary(p)}`))),
      shown.length > 2000 ? h('div', { class: 'muted small-text', style: { padding: '8px 12px' } }, `and ${fmt(shown.length - 2000)} more: search or filter to narrow the list.`) : null);
  }

  renderPlace() {
    const p = this.places?.find((x) => x.id === this.selected);
    if (!p) {
      clear(this.content, h('div', { class: 'empty' },
        this.places?.length ? 'Choose a place on the left.' : 'No dungeons, loot chests or spawners were found in this world.',
        h('p', { class: 'muted small-text' }, 'Places are found by their spawners, and by chests and barrels whose loot hasn\'t been rolled yet (the game rolls it the first time someone opens one). A place that has been looted and has no spawner doesn\'t show up. Ocean monuments have no chests or spawners, so they aren\'t listed.')));
      return;
    }
    const scroll = this.content.scrollTop;
    const tp = `/tp @s ${p.pos[0]} ${p.pos[1] + 1} ${p.pos[2]}`;
    clear(this.content,
      h('div', { class: 'card' },
        h('div', { class: 'row' },
          h('h2', { style: { margin: 0, flex: 1 } }, p.kind, h('span', { class: 'muted', style: { fontWeight: 400 } }, ` · ${posText(p.pos)} (${DIM(p.dim)})`)),
          h('button', { onclick: () => this.app.showChunk(p.dim, Math.floor(p.pos[0] / 16), Math.floor(p.pos[2] / 16)) }, 'Show on map'),
          h('button', { title: tp, onclick: async () => { try { await navigator.clipboard.writeText(tp); toast(`Copied ${tp}`); } catch { toast(tp); } } }, 'Copy /tp')),
        h('p', { class: 'muted small-text', style: { marginBottom: 0 } }, placeSummary(p))),
      p.spawners.length ? h('div', { class: 'card' }, h('h3', {}, p.spawners.length === 1 ? 'Spawner' : `Spawners (${p.spawners.length})`), p.spawners.map((s) => this.spawnerRow(s))) : null,
      p.containers.map((c, i) => this.containerCard(p, c, i)));
    this.content.scrollTop = scroll;
  }

  spawnerRow(s) {
    if (s.trial) return h('div', { class: 'change' }, h('span', { class: 'what' }, `Trial spawner at ${posText(s.pos)}`), h('span', { class: 'muted small-text' }, 'set by the game'));
    const input = h('input', { type: 'text', list: 'spawner-mob-ids', value: s.mob ?? '', placeholder: 'minecraft:zombie', class: 'mono', style: { width: '220px' } });
    const save = async () => {
      try {
        await this.app.call('setSpawnerMob', { key: s.recordKey, index: s.index, mob: input.value });
        await this.afterEdit(`The spawner at ${posText(s.pos)} now spawns ${prettyName(input.value.includes(':') ? input.value : 'minecraft:' + input.value).toLowerCase()}.`);
      } catch (e) { toast(e.message, true); }
    };
    return h('div', { class: 'change' },
      h('span', { class: 'what' }, h('b', {}, prettyName(s.mob ?? 'nothing')), ` spawner at ${posText(s.pos)}`),
      input, h('button', { class: 'small', onclick: save }, 'Change mob'));
  }

  containerCard(p, c, i) {
    const title = `${c.customName ? `“${c.customName}” ` : ''}${c.name}${c.paired ? ' (half of a double chest)' : ''}`;
    const lootLine = c.loot
      ? h('div', { class: 'loot-note' },
        h('div', {}, h('b', {}, 'Unopened. '), `The game fills it from the ${lootName(c.loot)} loot table the first time someone opens it.`),
        h('div', { class: 'muted small-text' }, c.items.length
          ? 'It also holds the items below. The game may mix its loot in with them or put loot over them, so to be sure exactly what\'s in it, take the loot roll away.'
          : 'Items you put in now may get mixed with or covered by that loot. To be sure exactly what\'s in it, take the loot roll away.'),
        h('div', { class: 'row', style: { marginTop: '6px' } },
          h('button', { class: 'small', onclick: () => this.setLoot(c, null) }, 'Take the loot roll away')))
      : this.refillRow(c);
    const cells = c.slots ? Array.from({ length: c.slots }, (_, s) => ({ slot: s, item: c.items.find((it) => it.slot === s) })) : [];
    const open = this.slot && this.slot.place === p.id && this.slot.container === i ? this.slot.slot : null;
    return h('div', { class: 'card inv-section' },
      h('div', { class: 'row' },
        h('h3', { style: { margin: 0, flex: 1 } }, title, h('span', { class: 'muted', style: { fontWeight: 400 } }, ` · ${posText(c.pos)}`)),
        h('span', { class: 'badge' }, `${c.items.length} stack${c.items.length === 1 ? '' : 's'}`),
        h('button', { class: 'small', onclick: () => this.app.showRecord(c.recordKey) }, 'Raw NBT')),
      lootLine,
      c.slots ? slotGrid(cells, c.slots > 9 ? '' : 'hotbar', {
        selected: (s) => s === open,
        open: (s) => { this.slot = { place: p.id, container: i, slot: s }; this.renderPlace(); this.content.querySelector('.item-panel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
      }) : h('p', { class: 'muted small-text' }, 'This kind of container can\'t be edited here; use Raw NBT.'),
      open !== null ? this.itemPanel(c, open) : null);
  }

  refillRow(c) {
    const input = h('input', { type: 'text', list: 'loot-table-ids', placeholder: 'loot_tables/chests/simple_dungeon.json', class: 'mono', style: { flex: 1, minWidth: '240px' } });
    return h('div', { class: 'loot-note' },
      h('div', { class: 'muted small-text' }, 'No loot waiting to be rolled (someone has opened it, or its loot roll was taken away). To have the game fill it with fresh loot the next time it\'s opened, give it a loot table:'),
      h('div', { class: 'row', style: { marginTop: '6px' } }, input,
        h('button', { class: 'small', onclick: () => { if (input.value.trim()) this.setLoot(c, input.value); else toast('Choose a loot table first.', true); } }, 'Refill with loot')));
  }

  async setLoot(c, table) {
    if (!table) {
      const ok = await confirmBox({
        title: 'Take the loot roll away?',
        body: `This ${c.name.toLowerCase()} will stay exactly as it is now${c.items.length ? `, with the ${c.items.length} stack${c.items.length === 1 ? '' : 's'} shown` : ' (empty)'}, and won't be filled with ${lootName(c.loot)} loot when it's opened. You can undo this in the changes list until you save.`,
        ok: 'Take it away',
      });
      if (!ok) return;
    }
    try {
      await this.app.call('setLoot', { key: c.recordKey, index: c.index, table });
      await this.afterEdit(table ? 'It will be filled with fresh loot when it\'s next opened.' : 'The loot roll is gone; it holds just what you see.');
    } catch (e) { toast(e.message, true); }
  }

  itemPanel(c, slot) {
    const it = c.items.find((x) => x.slot === slot) ?? null;
    const where = `${c.name.toLowerCase()} at ${posText(c.pos)}, slot ${slot + 1}`;
    return itemForm({
      it, where, ids: 'loot-item-ids',
      onClose: () => { this.slot = null; this.renderPlace(); },
      onSave: async (item) => {
        try {
          await this.app.call('setContainerItem', { key: c.recordKey, index: c.index, slot, item });
          await this.afterEdit(`${it ? 'Updated' : 'Added'} ${item.id.replace(/^minecraft:/, '')} in the ${where}.`);
        } catch (e) { toast(e.message, true); }
      },
      onRemove: async () => {
        try {
          await this.app.call('setContainerItem', { key: c.recordKey, index: c.index, slot, item: null });
          await this.afterEdit('Item removed. Save the world to keep this change.');
        } catch (e) { toast(e.message, true); }
      },
    });
  }

  async afterEdit(message) {
    await this.app.refreshPending(); // reloads this tab through onPendingChanged
    toast(message);
  }
}
