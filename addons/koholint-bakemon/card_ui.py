# The card menus' look. Minecraft's own layout for script menus
# (src/server_form.vanilla.json, from Mojang's bedrock-samples) with two extra
# layouts that only switch on when a menu's title starts with an invisible
# marker, so every other menu in the game looks exactly as before:
#
#   CARD_MARK    a big card picture on the left (the first button's picture),
#                the text and the buttons on the right: the card viewer, and a
#                card's page in a binder
#   BINDER_MARK  the usual list, with tall buttons and big card thumbnails:
#                a binder's list of cards
#
# The markers are colour codes with nothing after them, so they never show.

import json, re

CARD_MARK = '§1§2§3§4'
BINDER_MARK = '§1§2§3§5'

ART = [146, 204]          # the big card picture, in screen units (cards are 5:7)
CARD_DIALOG = [400, 240]
BINDER_DIALOG = [260, 230]
THUMB = [36, 50]


def has(mark):
    return f"(not ((#title_text - '{mark}') = #title_text))"


def visible_when(expr):
    return [{'binding_name': '#title_text'}, {'binding_type': 'view', 'source_property_name': expr, 'target_property_name': '#visible'}]


def collection_texture_bindings():
    return [
        {'binding_name': '#form_button_texture', 'binding_name_override': '#texture', 'binding_type': 'collection', 'binding_collection_name': 'form_buttons'},
        {'binding_name': '#form_button_texture_file_system', 'binding_name_override': '#texture_file_system', 'binding_type': 'collection', 'binding_collection_name': 'form_buttons'},
        {'binding_type': 'view', 'source_property_name': "(not ((#texture = '') or (#texture = 'loading')))", 'target_property_name': '#visible'},
    ]


def form_button(height):
    return {'form_button@common_buttons.light_text_button': {
        '$pressed_button_name': 'button.form_button_click', 'anchor_from': 'top_left', 'anchor_to': 'top_left',
        'size': ['fill', height], '$button_text': '#form_button_text', '$button_text_binding_type': 'collection',
        '$button_text_grid_collection_name': 'form_buttons', '$button_text_max_size': ['100%', 20],
        'bindings': [{'binding_type': 'collection_details', 'binding_collection_name': 'form_buttons'}],
    }}


def buttons_panel(button):
    return {
        'type': 'stack_panel', 'size': ['100% - 4px', '100%c'], 'offset': [2, 0], 'orientation': 'vertical',
        'anchor_from': 'top_middle', 'anchor_to': 'top_middle',
        'factory': {'name': 'buttons', 'control_ids': {
            'button': button, 'label': '@server_form.dynamic_label', 'header': '@server_form.dynamic_header',
            'divider': '@settings_common.option_group_section_divider'}},
        'collection_name': 'form_buttons',
        'bindings': [{'binding_name': '#form_button_contents', 'binding_name_override': '#collection_length'}],
    }


def scrolling(content):
    return {
        'type': 'stack_panel', 'size': ['100%', '100%'], 'orientation': 'vertical', 'layer': 1, 'anchor_from': 'top_left', 'anchor_to': 'top_left',
        'controls': [{'scrolling_panel@common.scrolling_panel': {
            'anchor_to': 'top_left', 'anchor_from': 'top_left', '$show_background': False, 'size': ['100%', '100%'],
            '$scrolling_content': content, '$scroll_size': [5, '100% - 4px'], '$scrolling_pane_size': ['100% - 4px', '100% - 2px'],
            '$scrolling_pane_offset': [2, 0], '$scroll_bar_right_padding_size': [0, 0]}}],
    }


def scrolling_content(buttons_panel_name):
    return {
        'type': 'stack_panel', 'size': ['100% - 4px', '100%c'], 'orientation': 'vertical', 'anchor_from': 'top_left', 'anchor_to': 'top_left',
        'controls': [
            {'label_offset_panel': {'type': 'panel', 'size': ['100%', '100%c'], 'controls': [{'main_label': {
                'type': 'label', 'offset': [2, 2], 'color': '$main_header_text_color', 'size': ['100%', 'default'],
                'anchor_from': 'top_left', 'anchor_to': 'top_left', 'text': '#form_text'}}]}},
            {'padding': {'type': 'panel', 'size': ['100%', 4]}},
            {'wrapping_panel': {'type': 'panel', 'size': ['100%', '100%c'], 'controls': [{f'buttons@{buttons_panel_name}': {}}]}},
        ],
    }


def server_form(vanilla_path):
    text = re.sub(r'/\*.*?\*/', '', open(vanilla_path, encoding='utf-8').read(), flags=re.S)
    ui = json.loads(text)
    old_key = 'long_form@common_dialogs.main_panel_no_buttons'
    default = dict(ui.pop(old_key))
    plain = f"((#title_text - '{CARD_MARK}') = #title_text) and ((#title_text - '{BINDER_MARK}') = #title_text)"
    dialog = lambda size, child, when: {**default, 'size': size, '$child_control': child, 'bindings': visible_when(when)}

    # The screen's one long form becomes a choice of three; only one shows at a time.
    new = {
        'long_form': {'type': 'panel', 'size': ['100%', '100%'], 'controls': [
            {'default_long_form@server_form.default_long_form': {}},
            {'card_long_form@server_form.card_long_form': {}},
            {'binder_long_form@server_form.binder_long_form': {}},
        ]},
        'default_long_form@common_dialogs.main_panel_no_buttons': {**default, 'bindings': visible_when(plain)},
        'card_long_form@common_dialogs.main_panel_no_buttons': dialog(CARD_DIALOG, 'server_form.card_form_panel', has(CARD_MARK)),
        'binder_long_form@common_dialogs.main_panel_no_buttons': dialog(BINDER_DIALOG, 'server_form.binder_form_panel', has(BINDER_MARK)),

        # Card layout: the picture, then text and buttons
        'card_form_panel': {'type': 'stack_panel', 'size': ['100%', '100%'], 'orientation': 'horizontal', 'controls': [
            {'art_panel': {'type': 'panel', 'size': [ART[0], '100%'], 'controls': [{'art_stack@server_form.card_art_stack': {}}]}},
            {'gap': {'type': 'panel', 'size': [6, '100%']}},
            {'text_side@server_form.card_text_panel': {}},
        ]},
        'card_art_stack': {
            'type': 'stack_panel', 'size': ['100%', '100%c'], 'orientation': 'vertical', 'anchor_from': 'top_left', 'anchor_to': 'top_left',
            'factory': {'name': 'buttons', 'control_ids': {
                'button': 'server_form.card_art_item', 'label': '@server_form.card_nothing', 'header': '@server_form.card_nothing',
                'divider': '@server_form.card_nothing'}},
            'collection_name': 'form_buttons',
            'bindings': [{'binding_name': '#form_button_contents', 'binding_name_override': '#collection_length'}],
        },
        'card_art_item': {
            'type': 'panel', 'size': ART,
            'bindings': [{'binding_type': 'view', 'source_control_name': 'image', 'resolve_sibling_scope': True,
                          'source_property_name': "(not (#texture = ''))", 'target_property_name': '#visible'}],
            'controls': [{'image': {'type': 'image', 'layer': 2, 'size': ART, 'bilinear': True, 'bindings': collection_texture_bindings()}}],
        },
        'card_nothing': {'type': 'panel', 'size': [0, 0]},
        'card_text_panel': {**scrolling('server_form.card_scrolling_content'), 'size': ['fill', '100%']},
        'card_scrolling_content': scrolling_content('server_form.card_buttons_panel'),
        'card_buttons_panel': buttons_panel('server_form.card_text_button'),
        'card_text_button': {'type': 'stack_panel', 'size': ['100%', 28], 'orientation': 'horizontal', 'controls': [form_button(28)]},

        # Binder layout: the usual list with big thumbnails
        'binder_form_panel': scrolling('server_form.binder_scrolling_content'),
        'binder_scrolling_content': scrolling_content('server_form.binder_buttons_panel'),
        'binder_buttons_panel': buttons_panel('server_form.binder_button'),
        'binder_button': {'type': 'stack_panel', 'size': ['100%', THUMB[1] + 2], 'orientation': 'horizontal', 'controls': [
            {'panel_name': {
                'type': 'panel', 'size': [THUMB[0] + 4, '100%c'],
                'bindings': [{'binding_type': 'view', 'source_control_name': 'image', 'resolve_sibling_scope': True,
                              'source_property_name': "(not (#texture = ''))", 'target_property_name': '#visible'}],
                'controls': [{'image': {'type': 'image', 'layer': 2, 'size': THUMB, 'offset': [0, 1], 'bilinear': True, 'bindings': collection_texture_bindings()}}],
            }},
            form_button(THUMB[1] + 2),
        ]},
    }
    # Keep the file's order, with the new pieces where the long form was.
    out = {}
    for k, v in ui.items():
        out[k] = v
        if k == 'main_screen_content':
            out.update(new)
    return out
