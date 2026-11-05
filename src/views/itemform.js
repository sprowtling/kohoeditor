// The item editor shared by player inventories and containers: item id,
// count, damage, custom name and enchantments, with save and remove.

import { h, confirmBox } from '../ui.js';
import { ENCHANTMENTS } from '../lib/items.js';

// A hint of colour on each slot, so a full inventory is easier to scan.
const MATERIAL_COLOURS = [
  [/netherite/, '#4d4246'], [/diamond/, '#4ad6c8'], [/emerald/, '#2ecc71'], [/gold/, '#e8c33a'],
  [/iron/, '#c9c9c9'], [/copper/, '#d07a4f'], [/shulker_box/, '#9b6fb3'], [/elytra/, '#8c8fa8'],
  [/totem/, '#e8c33a'], [/redstone/, '#d23a2a'], [/lapis/, '#2c55c8'], [/tnt/, '#d23a2a'],
  [/obsidian|crying/, '#3b2a55'], [/beacon|nether_star/, '#a6f0f0'], [/enchanted_book/, '#8a4fd6'],
];
export function swatch(id) {
  for (const [re, c] of MATERIAL_COLOURS) if (re.test(id)) return c;
  return null;
}

// Suggestions for the item id box, on top of everything already in players' inventories.
export const COMMON_ITEMS = [
  'diamond', 'diamond_block', 'emerald', 'gold_ingot', 'iron_ingot', 'netherite_ingot', 'netherite_scrap', 'coal', 'redstone', 'lapis_lazuli',
  'diamond_sword', 'diamond_pickaxe', 'diamond_axe', 'diamond_shovel', 'diamond_hoe', 'diamond_helmet', 'diamond_chestplate', 'diamond_leggings', 'diamond_boots',
  'netherite_sword', 'netherite_pickaxe', 'netherite_axe', 'netherite_shovel', 'netherite_hoe', 'netherite_helmet', 'netherite_chestplate', 'netherite_leggings', 'netherite_boots',
  'iron_sword', 'iron_pickaxe', 'iron_helmet', 'iron_chestplate', 'iron_leggings', 'iron_boots', 'bow', 'crossbow', 'trident', 'mace', 'shield', 'arrow',
  'elytra', 'totem_of_undying', 'enchanted_book', 'golden_apple', 'enchanted_golden_apple', 'cooked_beef', 'bread', 'golden_carrot', 'firework_rocket',
  'ender_pearl', 'ender_eye', 'experience_bottle', 'name_tag', 'saddle', 'lead', 'torch', 'oak_log', 'cobblestone', 'stone', 'dirt', 'obsidian', 'tnt',
  'shulker_box', 'chest', 'ender_chest', 'crafting_table', 'furnace', 'bed', 'water_bucket', 'lava_bucket', 'bucket', 'flint_and_steel', 'compass', 'clock', 'map',
];

// A grid of slots. cells: [{ slot, item, label }]; open(slot) when one is clicked.
export function slotGrid(cells, cls, { selected, open }) {
  return h('div', { class: 'grid ' + cls }, cells.map(({ slot, item, label }) => {
    const sel = selected(slot);
    if (!item) {
      return h('div', { class: 'slot empty-slot' + (sel ? ' selected' : ''), title: 'Empty: click to put an item here', onclick: () => open(slot) },
        label ? h('span', { class: 'slot-empty-label' }, label) : '');
    }
    const c = swatch(item.id);
    return h('div', {
      class: 'slot filled' + (item.enchants.length ? ' enchanted' : '') + (item.customName ? ' named' : '') + (item.contents?.length ? ' container' : '') + (sel ? ' selected' : ''),
      title: `${item.customName ? `“${item.customName}” ` : ''}${item.name} ×${item.count}${item.enchants.length ? '\n' + item.enchants.map((e) => e.name).join('\n') : ''}`,
      onclick: () => open(slot),
    },
    c ? h('span', { class: 'swatch', style: { background: c } }) : null,
    h('span', { class: 'label' }, item.customName ?? item.name),
    item.count > 1 ? h('span', { class: 'count' }, item.count) : null);
  }));
}

// it: the item in the slot (from readItem), or null for an empty slot.
// onSave(item) and onRemove() do the change; onClose() closes the panel.
export function itemForm({ it, where, onSave, onRemove, onClose, owner, ids = 'item-ids' }) {
  const id = h('input', { type: 'text', list: ids, value: it?.id ?? 'minecraft:', placeholder: 'minecraft:diamond_sword', class: 'mono', style: { width: '100%' } });
  const count = h('input', { type: 'number', min: 1, max: 64, value: it?.count ?? 1, style: { width: '80px' } });
  const damage = h('input', { type: 'number', min: 0, max: 32767, value: it?.damage ?? 0, style: { width: '90px' }, title: 'Wear on tools and armor, or the variant for some items (like potion type)' });
  const customName = h('input', { type: 'text', value: it?.customName ?? '', placeholder: 'No custom name', style: { width: '100%' } });
  const enchRows = h('div', { class: 'ench-rows' });
  const addEnchRow = (e = { id: '', level: 1 }) => {
    const sel = h('select', {}, h('option', { value: '' }, 'Choose…'), ENCHANTMENTS.map((name, i) => h('option', { value: i, selected: Number(e.id) === i && e.id !== '' }, name)));
    const lvl = h('input', { type: 'number', min: 1, max: 255, value: e.level ?? 1, style: { width: '70px' } });
    const row = h('div', { class: 'row ench-row' }, sel, lvl, h('button', { class: 'small ghost', onclick: () => row.remove(), title: 'Remove this enchantment' }, '×'));
    enchRows.append(row);
  };
  for (const e of it?.enchants ?? []) addEnchRow({ id: e.id, level: e.level });

  const save = () => {
    const enchants = [...enchRows.querySelectorAll('.ench-row')].map((r) => ({ id: r.querySelector('select').value, level: r.querySelector('input').value }))
      .filter((e) => e.id !== '').map((e) => ({ id: Number(e.id), level: Number(e.level) }));
    onSave({ id: id.value.trim(), count: Number(count.value), damage: Number(damage.value), customName: customName.value, enchants });
  };
  const remove = async () => {
    const ok = await confirmBox({
      title: 'Remove this item?',
      body: `${it.customName ? `“${it.customName}” ` : ''}${it.name} ×${it.count} will be removed from ${owner ? owner + '\'s ' : ''}${where}. Nothing changes until you save the world.`,
      ok: 'Remove item', danger: true,
    });
    if (ok) onRemove();
  };

  const field = (label, input, hint) => h('label', { class: 'field' }, h('span', { class: 'k' }, label), input, hint ? h('span', { class: 'muted small-text' }, hint) : null);
  return h('div', { class: 'item-panel card' },
    h('div', { class: 'row' },
      h('h3', { style: { margin: 0, flex: 1 } }, it ? `${it.customName ? `“${it.customName}” ` : ''}${it.name} ×${it.count}` : 'Empty slot', h('span', { class: 'muted', style: { fontWeight: 400 } }, ` · ${where}`)),
      h('button', { class: 'ghost small', onclick: onClose }, 'Close')),
    it?.book ? h('div', { class: 'small-text' }, it.book.title ? `Book “${it.book.title}”` : 'Book', it.book.author ? ` signed by ${it.book.author}` : '') : null,
    it?.lore ? h('ul', { class: 'small-text' }, it.lore.map((l) => h('li', { class: 'muted' }, l))) : null,
    it?.contents ? h('div', { class: 'contents' },
      h('div', { class: 'k' }, `Inside (${it.contents.length} stack${it.contents.length === 1 ? '' : 's'})`),
      it.contents.length ? h('ul', {}, it.contents.map((c) => h('li', {},
        `${c.customName ? `“${c.customName}” ` : ''}${c.name} ×${c.count}`,
        c.enchants.length ? h('span', { class: 'ench' }, ` · ${c.enchants.map((e) => e.name).join(', ')}`) : '',
        c.contents ? h('span', { class: 'muted' }, ` · holds ${c.contents.length} more stacks`) : ''))) : h('p', { class: 'muted' }, 'Empty.'),
      h('p', { class: 'muted small-text' }, 'To change what\'s inside, use Raw NBT for now.')) : null,
    h('div', { class: 'item-form' },
      field('Item id', id),
      h('div', { class: 'row' }, field('Count', count), field('Damage / data', damage)),
      field('Custom name', customName),
      h('div', { class: 'field' }, h('span', { class: 'k' }, 'Enchantments'), enchRows,
        h('button', { class: 'small', onclick: () => addEnchRow() }, '+ Add enchantment'))),
    h('div', { class: 'row', style: { marginTop: '12px' } },
      h('button', { class: 'primary', onclick: save }, it ? 'Save changes' : 'Put item in slot'),
      it ? h('button', { class: 'danger', onclick: remove }, 'Remove item') : null,
      h('span', { class: 'muted small-text' }, 'Nothing changes in the world until you save it.')));
}
