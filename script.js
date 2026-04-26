
const FACTION_ICONS = {
    'SpaceTech': 'https://static.wikia.nocookie.net/walking-war-robots/images/b/b0/Spacetech_W.png',
    'Defense and Security<br>Conglomerate': 'https://static.wikia.nocookie.net/walking-war-robots/images/5/50/DSC_W.png',
    'Icarus Technologies': 'https://static.wikia.nocookie.net/walking-war-robots/images/3/3e/Icarus_W.png',
    'Evolife': 'https://static.wikia.nocookie.net/walking-war-robots/images/3/31/Evolife_W.png',
    'Yan-di Ventures': 'https://static.wikia.nocookie.net/walking-war-robots/images/a/a2/Yan-di_W.png',
    '_default': '⚙️'
};

let ROBOTS = [];

const MAX_GUESSES = 6;
let target = null;
let guesses = [];
let gameOver = false;
let acIndex = -1;

// Cache DOM elements
const dom = {
    input: document.getElementById('robot-input'),
    autocomplete: document.getElementById('autocomplete'),
    searchWrap: document.getElementById('search-wrap'),
    guessBtn: document.getElementById('guess-btn'),
    newGameBtn: document.getElementById('new-game-btn'),
    dots: document.getElementById('dots'),
    rows: document.getElementById('guess-rows'),
    banner: document.getElementById('result-banner'),
    hardModeToggle: document.getElementById('hard-mode-toggle'),
    modeLabelText: document.getElementById('mode-label-text'),
    unlimitedToggle: document.getElementById('unlimited-mode-toggle'),
    unlimitedLabelText: document.getElementById('unlimited-label-text'),
    assistToggle: document.getElementById('assist-mode-toggle'),
    assistLabelText: document.getElementById('assist-label-text'),
    revealBtn: document.getElementById('reveal-btn'),
    attemptsCounter: document.getElementById('attempts-counter')
};

function appendFactionText(parent, factionName) {
    if (!factionName) {
        parent.appendChild(document.createTextNode('—'));
        return;
    }
    const parts = factionName.split('<br>');
    parts.forEach((part, i) => {
        if (i > 0) parent.appendChild(document.createElement('br'));
        parent.appendChild(document.createTextNode(part));
    });
}

function safeBgUrl(url) {
    return `url("${encodeURI(url).replace(/"/g, '%22')}")`;
}

function safeImg(src, alt, cls, onFail) {
    const img = document.createElement('img');
    img.className = cls;
    img.alt = alt;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.addEventListener('error', () => {
        const replacement = onFail && onFail();
        if (replacement) img.replaceWith(replacement);
        else img.remove();
    }, { once: true });
    img.src = src;
    return img;
}

function preloadImage(src, onLoad, onError) {
    if (!src) { onError && onError(); return; }
    const img = new Image();
    img.addEventListener('load', () => onLoad && onLoad(src), { once: true });
    img.addEventListener('error', () => onError && onError(), { once: true });
    img.src = src;
}

function pickTarget() {
    const valid = ROBOTS.filter(r => r.faction);
    target = valid[Math.floor(Math.random() * valid.length)];
    if (target.image) preloadImage(target.image);
}

function initDots() {
    dom.dots.innerHTML = '';
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < MAX_GUESSES; i++) {
        const d = document.createElement('div');
        d.className = 'dot';
        d.id = `dot-${i}`;
        fragment.appendChild(d);
    }
    dom.dots.appendChild(fragment);
    updateDotsLabel();
}

function updateDotsLabel() {
    const remaining = MAX_GUESSES - guesses.length;
    dom.dots.setAttribute('aria-label', `${remaining} attempt${remaining === 1 ? '' : 's'} remaining`);
    dom.attemptsCounter.textContent = `${guesses.length} attempt${guesses.length === 1 ? '' : 's'}`;
}

function isUnlimited() {
    return dom.unlimitedToggle.checked;
}

function isAssist() {
    return dom.assistToggle.checked;
}

const HARDPOINT_KEYS = ['light', 'medium', 'heavy'];

function isAssistCandidate(robot) {
    const useTier = !document.body.classList.contains('hard-mode');
    return guesses.every(g => {
        if (useTier) {
            if (g.tier === target.tier) {
                if (robot.tier !== g.tier) return false;
            } else if (g.tier > target.tier) {
                if (robot.tier >= g.tier) return false;
            } else {
                if (robot.tier <= g.tier) return false;
            }
        }
        if (g.faction === target.faction) {
            if (robot.faction !== g.faction) return false;
        } else if (robot.faction === g.faction) {
            return false;
        }
        for (const k of HARDPOINT_KEYS) {
            if (g.hardpoints[k] === target.hardpoints[k]) {
                if (robot.hardpoints[k] !== g.hardpoints[k]) return false;
            } else if (robot.hardpoints[k] === g.hardpoints[k]) {
                return false;
            }
        }
        return true;
    });
}

function newGame() {
    guesses = [];
    gameOver = false;
    pickTarget();
    initDots();
    dom.rows.innerHTML = '';
    dom.input.value = '';
    closeAutocomplete();
    dom.banner.className = '';
    dom.banner.style.display = 'none';
    dom.banner.innerHTML = '';
    dom.banner.style.backgroundImage = 'none';
    dom.guessBtn.disabled = false;
    dom.input.disabled = false;
    dom.revealBtn.disabled = false;
    dom.input.focus();
}

function getFilteredRobots(query) {
    const q = query.toLowerCase().trim();
    if (!q) return [];
    const usedNames = new Set(guesses.map(g => g.name));
    const assist = isAssist() && guesses.length > 0;
    return ROBOTS.filter(r => {
        if (!r.name.toLowerCase().includes(q)) return false;
        if (assist) {
            if (usedNames.has(r.name)) return false;
            if (!isAssistCandidate(r)) return false;
        }
        return true;
    });
}

function closeAutocomplete() {
    dom.autocomplete.innerHTML = '';
    dom.input.setAttribute('aria-expanded', 'false');
    dom.input.removeAttribute('aria-activedescendant');
    acIndex = -1;
}

function renderAutocomplete(query) {
    const matches = getFilteredRobots(query);
    dom.autocomplete.innerHTML = '';
    if (!matches.length || !query) {
        dom.input.setAttribute('aria-expanded', 'false');
        dom.input.removeAttribute('aria-activedescendant');
        acIndex = -1;
        return;
    }

    const usedNames = new Set(guesses.map(g => g.name));
    const fragment = document.createDocumentFragment();
    matches.forEach((r, i) => {
        const used = usedNames.has(r.name);
        const item = document.createElement('div');
        item.className = used ? 'ac-item used' : 'ac-item';
        item.id = `ac-opt-${i}`;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', 'false');
        if (used) item.setAttribute('aria-disabled', 'true');
        item.dataset.name = r.name;
        item.textContent = used ? `${r.name} ✓` : r.name;
        fragment.appendChild(item);
    });
    dom.autocomplete.appendChild(fragment);
    dom.input.setAttribute('aria-expanded', 'true');
    dom.input.removeAttribute('aria-activedescendant');
    acIndex = -1;
}

function flashInputError() {
    dom.input.classList.remove('shake');
    void dom.input.offsetWidth;
    dom.input.classList.add('shake');
}

dom.input.addEventListener('animationend', () => dom.input.classList.remove('shake'));

function makeGuess() {
    if (gameOver) return;
    const name = dom.input.value.trim();
    if (!name) return;
    const robot = ROBOTS.find(r => r.name.toLowerCase() === name.toLowerCase());

    if (!robot || guesses.some(g => g.name === robot.name)) {
        flashInputError();
        return;
    }

    guesses.push(robot);
    renderRow(robot);
    dom.input.value = '';
    closeAutocomplete();
    updateDotsLabel();

    const dot = document.getElementById(`dot-${guesses.length - 1}`);
    if (robot.name === target.name) {
        if (dot) dot.className = 'dot win';
        showResult(true);
    } else {
        if (dot) dot.className = 'dot used';
        if (!isUnlimited() && guesses.length >= MAX_GUESSES) showResult(false);
    }
}

function revealAnswer() {
    if (gameOver) return;
    showResult(false, 'reveal');
}

function factionPlaceholder() {
    const span = document.createElement('span');
    span.className = 'faction-icon-placeholder';
    span.textContent = FACTION_ICONS['_default'];
    return span;
}

function factionIconElement(factionName) {
    const url = FACTION_ICONS[factionName];
    if (!url) return factionPlaceholder();
    return safeImg(url, factionName ? factionName.replace(/<br>/g, ' ') : '', 'faction-icon', factionPlaceholder);
}

function buildNameCell(cell, robot) {
    const placeholder = document.createElement('div');
    placeholder.className = 'robot-placeholder';
    placeholder.textContent = '🤖';

    if (robot.icon) {
        const img = safeImg(robot.icon, robot.name, 'robot-icon', () => {
            const fallback = placeholder.cloneNode(true);
            return fallback;
        });
        cell.appendChild(img);
        preloadImage(robot.icon, (src) => {
            cell.classList.add('has-bg');
            cell.style.backgroundImage = `linear-gradient(rgba(0,0,0,0.15), rgba(0,0,0,0.15)), ${safeBgUrl(src)}`;
            cell.style.backgroundSize = 'cover';
            cell.style.backgroundPosition = 'center';
            cell.style.backgroundBlendMode = 'multiply';
        });
    } else {
        cell.appendChild(placeholder);
    }

    const nameSpan = document.createElement('span');
    nameSpan.textContent = robot.name;
    cell.appendChild(document.createTextNode(' '));
    cell.appendChild(nameSpan);
}

function renderRow(robot) {
    const row = document.createElement('div');
    row.className = 'guess-row';

    const checks = [
        { type: 'name', correct: robot.name === target.name },
        { type: 'tier', correct: robot.tier === target.tier },
        { type: 'faction', correct: robot.faction === target.faction },
        { type: 'light', value: robot.hardpoints.light, correct: robot.hardpoints.light === target.hardpoints.light },
        { type: 'medium', value: robot.hardpoints.medium, correct: robot.hardpoints.medium === target.hardpoints.medium },
        { type: 'heavy', value: robot.hardpoints.heavy, correct: robot.hardpoints.heavy === target.hardpoints.heavy }
    ];

    checks.forEach(check => {
        const cell = document.createElement('div');
        cell.className = `cell ${check.type}-cell ${check.correct ? 'correct' : 'wrong'}`;

        if (check.type === 'name') {
            buildNameCell(cell, robot);
        } else if (check.type === 'faction') {
            cell.appendChild(factionIconElement(robot.faction));
            const span = document.createElement('span');
            appendFactionText(span, robot.faction);
            cell.appendChild(span);
        } else if (check.type === 'tier') {
            const span = document.createElement('span');
            span.textContent = `T${robot.tier}`;
            cell.appendChild(span);
            if (!check.correct) {
                const arrow = document.createElement('span');
                arrow.setAttribute('aria-hidden', 'true');
                arrow.textContent = robot.tier > target.tier ? ' ▼' : ' ▲';
                cell.appendChild(arrow);
                const sr = document.createElement('span');
                sr.className = 'sr-only';
                sr.textContent = robot.tier > target.tier ? 'answer tier is lower' : 'answer tier is higher';
                cell.appendChild(sr);
            }
        } else {
            cell.textContent = check.value;
        }
        row.appendChild(cell);
    });

    dom.rows.prepend(row);
}

function showResult(won, reason) {
    gameOver = true;
    dom.guessBtn.disabled = true;
    dom.input.disabled = true;
    dom.revealBtn.disabled = true;

    dom.banner.className = won ? 'win' : 'lose';
    dom.banner.replaceChildren();

    const label = document.createElement('div');
    label.className = 'result-label';
    label.textContent = won ? 'Correct!' : (reason === 'reveal' ? 'Revealed' : 'Game Over');

    const nameEl = document.createElement('div');
    nameEl.className = 'answer-name';
    nameEl.textContent = target.name;

    const sub = document.createElement('div');
    sub.className = 'sub';
    if (won) {
        sub.textContent = `Identified in ${guesses.length} / ${MAX_GUESSES} attempts`;
    } else {
        appendFactionText(sub, target.faction);
        sub.appendChild(document.createTextNode(
            ` · L${target.hardpoints.light} M${target.hardpoints.medium} H${target.hardpoints.heavy}`
        ));
    }

    dom.banner.append(label, nameEl, sub);

    if (target.image) {
        preloadImage(target.image, (src) => {
            Object.assign(dom.banner.style, {
                backgroundImage: `linear-gradient(rgba(0,0,0,0.15), rgba(0,0,0,0.15)), ${safeBgUrl(src)}`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                backgroundRepeat: 'no-repeat',
                backgroundBlendMode: 'overlay'
            });
        });
    }

    dom.banner.style.display = 'flex';
    dom.banner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    dom.newGameBtn.focus();
}

dom.input.addEventListener('input', (e) => renderAutocomplete(e.target.value));

dom.autocomplete.addEventListener('mousedown', (e) => {
    const item = e.target.closest('.ac-item:not(.used)');
    if (!item) return;
    e.preventDefault();
    dom.input.value = item.dataset.name;
    closeAutocomplete();
});

function setActiveOption(items, idx) {
    acIndex = idx;
    items.forEach((it, i) => {
        const active = i === idx;
        it.classList.toggle('selected', active);
        it.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    dom.input.value = items[idx].dataset.name;
    dom.input.setAttribute('aria-activedescendant', items[idx].id);
}

dom.input.addEventListener('keydown', (e) => {
    const items = dom.autocomplete.querySelectorAll('.ac-item:not(.used)');
    if (e.key === 'ArrowDown') {
        if (!items.length) return;
        setActiveOption(items, (acIndex + 1) % items.length);
        e.preventDefault();
    } else if (e.key === 'ArrowUp') {
        if (!items.length) return;
        setActiveOption(items, acIndex <= 0 ? items.length - 1 : acIndex - 1);
        e.preventDefault();
    } else if (e.key === 'Enter') {
        closeAutocomplete();
        makeGuess();
    } else if (e.key === 'Escape') {
        closeAutocomplete();
    }
});

dom.guessBtn.addEventListener('click', makeGuess);
dom.newGameBtn.addEventListener('click', newGame);
dom.revealBtn.addEventListener('click', revealAnswer);

dom.hardModeToggle.addEventListener('change', () => {
    const isHard = dom.hardModeToggle.checked;
    document.body.classList.toggle('hard-mode', isHard);
    dom.modeLabelText.textContent = isHard ? 'Hard' : 'Easy';
    if (isAssist() && dom.input.value) renderAutocomplete(dom.input.value);
});

dom.unlimitedToggle.addEventListener('change', () => {
    const on = dom.unlimitedToggle.checked;
    document.body.classList.toggle('unlimited-mode', on);
    dom.unlimitedLabelText.textContent = on ? 'Unlimited' : 'Limited';
});

dom.assistToggle.addEventListener('change', () => {
    const on = dom.assistToggle.checked;
    document.body.classList.toggle('assist-mode', on);
    dom.assistLabelText.textContent = on ? 'Assist' : 'No Assist';
    if (dom.input.value) renderAutocomplete(dom.input.value);
});

dom.searchWrap.addEventListener('focusout', (e) => {
    if (!e.relatedTarget || !e.relatedTarget.closest('#search-wrap')) {
        closeAutocomplete();
    }
});

function showLoading(message) {
    dom.banner.className = '';
    dom.banner.replaceChildren();
    const label = document.createElement('div');
    label.className = 'sub';
    label.textContent = message;
    dom.banner.appendChild(label);
    dom.banner.style.display = 'flex';
}

function showFatalError(message) {
    dom.banner.className = 'lose';
    dom.banner.replaceChildren();
    const label = document.createElement('div');
    label.className = 'result-label';
    label.textContent = 'Failed to load';
    const sub = document.createElement('div');
    sub.className = 'sub';
    sub.textContent = message;
    dom.banner.append(label, sub);
    dom.banner.style.display = 'flex';
    dom.guessBtn.disabled = true;
    dom.input.disabled = true;
    dom.revealBtn.disabled = true;
}

dom.input.disabled = true;
dom.guessBtn.disabled = true;
dom.revealBtn.disabled = true;
showLoading('Loading robots...');

fetch('robots.json')
    .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
    })
    .then(data => {
        ROBOTS = data;
        newGame();
    })
    .catch(err => {
        console.error('Failed to load robots.json', err);
        showFatalError('Could not load robot data. Please refresh.');
    });
