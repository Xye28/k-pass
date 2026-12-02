// The source form: fields for the chosen type, author rows, teaching hints and a live preview.
import { SOURCE_TYPES, FIELDS_BY_TYPE, createSource } from '../core/models.js';
import { getStyle } from '../core/styles/index.js';
import { checkSource } from '../core/validate.js';
import { sentenceCase } from '../core/titlecase.js';
import { toHtml } from '../core/richtext.js';
import { t } from '../i18n.js';
import { h } from './common.js';

const blankPerson = () => ({ kind: 'person', family: '', given: '', original: '' });

export function blankSource(type = 'webpage') {
  return createSource({ type });
}

function toIntOrNull(v) {
  const n = Number(String(v).trim());
  return String(v).trim() && Number.isInteger(n) ? n : null;
}

export function renderSourceForm(container, source, options = {}) {
  let state = createSource(source);
  let opts = { lang: 'zh', teach: true, styleId: 'apa7', onChange() {}, ...options };
  let page = '';
  const root = h('div', { class: 'kp-form' });
  container.replaceChildren(root);

  const tr = (key, vars) => t(key, opts.lang, vars);
  const uid = Math.random().toString(36).slice(2, 7);
  const idFor = (name) => `kp-${uid}-${name}`;

  function changed() {
    updatePreview();
    updateHints();
    opts.onChange(getSource());
  }

  // ---------- field builders ----------
  function block(field, labelKey, control, { helpKey = `help.${field}`, labelFor } = {}) {
    return h('div', { class: 'kp-field', 'data-block': field },
      h('label', { class: 'kp-label', for: labelFor || idFor(field) }, tr(labelKey)),
      opts.teach ? h('p', { class: 'kp-help' }, tr(helpKey)) : null,
      control,
      h('div', { class: 'kp-hints', 'data-hints-for': field }));
  }

  function textInput(field, extra = {}) {
    return h('input', {
      id: idFor(field), type: 'text', 'data-field': field, value: state[field], autocomplete: 'off',
      oninput: (e) => { state[field] = e.target.value; changed(); },
      ...extra,
    });
  }

  function dateControl(field) {
    const d = state[field];
    const part = (name, size) => h('input', {
      type: 'text', inputmode: 'numeric', maxlength: String(size), 'data-part': name, class: `kp-date-${name}`,
      id: name === 'year' ? idFor(field) : undefined,
      'aria-label': tr(`ui.${name}`), placeholder: tr(`ui.${name}`), value: d[name] ?? '',
      oninput: (e) => { state[field] = { ...state[field], [name]: toIntOrNull(e.target.value) }; changed(); },
    });
    const wrap = h('div', { class: 'kp-date', 'data-field': field }, part('year', 4), part('month', 2), part('day', 2));
    if (field === 'accessed') {
      wrap.append(h('button', {
        type: 'button', class: 'kp-ghost', 'data-action': 'today',
        onclick: () => {
          const now = new Date();
          state.accessed = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
          render();
          changed();
        },
      }, tr('ui.today')));
    }
    return wrap;
  }

  function peopleControl(key) {
    const isAuthors = key === 'authors';
    const rows = state[key].map((a, i) => {
      const set = (prop) => (e) => { state[key][i][prop] = e.target.value; changed(); };
      const kind = h('select', {
        'data-part': 'kind', 'aria-label': tr('ui.person'),
        onchange: (e) => { state[key][i].kind = e.target.value; render(); changed(); },
      }, h('option', { value: 'person' }, tr('ui.person')), h('option', { value: 'org' }, tr('ui.org')));
      kind.value = a.kind;
      const inputs = a.kind === 'org'
        ? [h('input', { type: 'text', 'data-part': 'family', class: 'kp-wide', value: a.family, placeholder: tr('ui.orgName'), 'aria-label': tr('ui.orgName'), oninput: set('family') })]
        : [
          h('input', { type: 'text', 'data-part': 'family', value: a.family, placeholder: tr('ui.family'), 'aria-label': tr('ui.family'), oninput: set('family') }),
          h('input', { type: 'text', 'data-part': 'given', value: a.given, placeholder: tr('ui.given'), 'aria-label': tr('ui.given'), oninput: set('given') }),
          state.isChinese ? h('input', { type: 'text', 'data-part': 'original', class: 'kp-wide', value: a.original, placeholder: tr('ui.chineseName'), 'aria-label': tr('ui.chineseName'), oninput: set('original') }) : null,
        ];
      return h('div', { class: 'kp-person', [isAuthors ? 'data-author' : 'data-editor']: String(i) },
        kind, ...inputs,
        h('button', {
          type: 'button', class: 'kp-icon', 'data-action': 'remove-person', 'aria-label': tr('ui.remove'), title: tr('ui.remove'),
          onclick: () => { state[key].splice(i, 1); render(); changed(); },
        }, '×'));
    });
    const add = h('button', {
      type: 'button', class: 'kp-ghost', id: idFor(key), 'data-action': isAuthors ? 'add-author' : 'add-editor',
      onclick: () => {
        state[key].push(blankPerson());
        render();
        root.querySelector(`[${isAuthors ? 'data-author' : 'data-editor'}="${state[key].length - 1}"] [data-part="family"]`)?.focus();
        changed();
      },
    }, tr(isAuthors ? 'ui.addAuthor' : 'ui.addEditor'));
    return h('div', { class: 'kp-people' }, ...rows, add);
  }

  function titleControl() {
    const input = textInput('title');
    if (opts.styleId !== 'apa7' || state.isChinese) return input;
    return h('div', { class: 'kp-inline' }, input, h('button', {
      type: 'button', class: 'kp-ghost', 'data-action': 'sentence-case',
      onclick: () => { state.title = sentenceCase(state.title); input.value = state.title; changed(); },
    }, tr('ui.toSentenceCase')));
  }

  function build() {
    const typeSelect = h('select', {
      id: idFor('type'), 'data-field': 'type',
      onchange: (e) => { state.type = e.target.value; render(); changed(); },
    }, ...SOURCE_TYPES.map((ty) => h('option', { value: ty }, tr(`type.${ty}`))));
    typeSelect.value = state.type;
    const chinese = h('label', { class: 'kp-check' },
      h('input', {
        type: 'checkbox', 'data-field': 'isChinese', checked: state.isChinese,
        onchange: (e) => { state.isChinese = e.target.checked; render(); changed(); },
      }), h('span', {}, tr('ui.isChinese')));

    const blocks = [h('div', { class: 'kp-field kp-typerow' },
      h('label', { class: 'kp-label', for: idFor('type') }, tr('ui.sourceType')), typeSelect, chinese)];

    for (const f of FIELDS_BY_TYPE[state.type]) {
      if (f === 'authors' || f === 'editors') blocks.push(block(f, `field.${f}`, peopleControl(f)));
      else if (f === 'title') {
        blocks.push(block('title', 'field.title', titleControl()));
        if (state.isChinese) {
          blocks.push(block('titleRomanized', 'field.titleRomanized', textInput('titleRomanized')));
          blocks.push(block('titleTranslation', 'field.titleTranslation', textInput('titleTranslation')));
        }
      } else if (f === 'date' || f === 'accessed') blocks.push(block(f, `field.${f}`, dateControl(f)));
      else if (f === 'containerTitle') blocks.push(block(f, `field.containerTitle.${state.type}`, textInput(f)));
      else blocks.push(block(f, `field.${f}`, textInput(f, f === 'url' ? { type: 'url', inputmode: 'url' } : {})));
    }

    return blocks;
  }

  function buildPass() {
    const style = getStyle(opts.styleId);
    return h('section', { class: 'kp-pass', 'aria-label': tr('ui.preview') },
      h('div', { class: 'kp-pass__stub', 'data-preview': 'style' }, style.label),
      h('div', { class: 'kp-pass__body' },
        h('p', { class: 'kp-pass__label' }, tr('ui.reference')),
        h('div', { class: 'kp-ref', 'data-preview': 'entry' }),
        h('div', { class: 'kp-pass__intext' },
          h('span', { class: 'kp-pass__label' }, tr('ui.inText')),
          h('span', { class: 'kp-intext', 'data-preview': 'intext' }),
          h('input', {
            type: 'text', class: 'kp-page', 'data-field': 'page', value: page,
            placeholder: tr('ui.pagePlaceholder'), 'aria-label': tr('ui.page'),
            oninput: (e) => { page = e.target.value; updatePreview(); },
          }))));
  }

  // ---------- live parts ----------
  function updatePreview() {
    const style = getStyle(opts.styleId);
    const entry = passHost().querySelector('[data-preview="entry"]');
    const intext = passHost().querySelector('[data-preview="intext"]');
    if (entry) entry.innerHTML = toHtml(style.entry(state)); // toHtml escapes all text
    if (intext) intext.innerHTML = toHtml(style.inText(state, page));
  }

  function updateHints() {
    root.querySelectorAll('[data-hints-for]').forEach((el) => el.replaceChildren());
    if (!opts.teach) return;
    for (const issue of checkSource(state, opts.styleId)) {
      root.querySelector(`[data-hints-for="${issue.field}"]`)
        ?.append(h('p', { class: `kp-issue kp-issue--${issue.level}`, 'data-issue': issue.key }, tr(issue.key)));
    }
  }

  // The preview ("pass") goes into opts.previewIn when given, else at the end of the form.
  function passHost() {
    return opts.previewIn || root;
  }

  function render() {
    const pass = buildPass();
    if (opts.previewIn) {
      root.replaceChildren(...build());
      opts.previewIn.replaceChildren(pass);
    } else {
      root.replaceChildren(...build(), pass);
    }
    updatePreview();
    updateHints();
  }

  function getSource() {
    return createSource(structuredClone(state));
  }

  render();

  return {
    getSource,
    setSource(s) {
      state = createSource(s);
      page = '';
      render();
      changed();
    },
    setOptions(next) {
      opts = { ...opts, ...next };
      render();
    },
    destroy() {
      root.remove();
      opts.previewIn?.replaceChildren();
    },
  };
}

