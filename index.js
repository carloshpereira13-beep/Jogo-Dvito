/* ==========================================================================
   AetherMons — Motor de Batalha, IA, Partículas e Áudio Retrô (Web Audio API)
   ========================================================================== */

(() => {
  const {
    TYPES,
    MOVES,
    ITEMS,
    SHOP_ITEMS,
    EVOLUTION_STAGES,
    ANIMAL_CLASSES,
    REGIONS,
    CREATURES,
    getTypeEffectiveness,
    getEvolvedStats,
    createBalancedTeams,
  } = window.GAME_DATA;

  // ========================================================================
  // Motor de Áudio Retrô (Web Audio API — 100% sintetizado)
  // ========================================================================
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = this.loadMutePreference();
    }

    loadMutePreference() {
      try {
        return localStorage.getItem("aethermons_muted") === "true";
      } catch {
        return false;
      }
    }

    saveMutePreference() {
      try {
        localStorage.setItem("aethermons_muted", String(this.muted));
      } catch {
        // Ignora caso localStorage esteja bloqueado
      }
    }

    ensureContext() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    toggleMute() {
      this.muted = !this.muted;
      this.saveMutePreference();
      if (!this.muted) {
        this.click();
      }
      return this.muted;
    }

    playTone({
      freq = 440,
      endFreq = null,
      duration = 0.1,
      type = "square",
      volume = 0.08,
      delay = 0,
    }) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, endFreq),
          start + duration
        );
      }

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + duration + 0.02);
    }

    playNoise({ duration = 0.12, volume = 0.09, delay = 0, filterFreq = 900 }) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = filterFreq;

      const gain = ctx.createGain();
      const start = ctx.currentTime + delay;
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      noise.start(start);
      noise.stop(start + duration + 0.02);
    }

    click() {
      this.playTone({ freq: 660, endFreq: 880, duration: 0.045, type: "square", volume: 0.055 });
    }

    back() {
      this.playTone({ freq: 420, endFreq: 260, duration: 0.06, type: "square", volume: 0.055 });
    }

    attack() {
      this.playTone({ freq: 340, endFreq: 140, duration: 0.12, type: "triangle", volume: 0.09 });
      this.playNoise({ duration: 0.1, volume: 0.05, filterFreq: 1600 });
    }

    hitNormal() {
      this.playNoise({ duration: 0.13, volume: 0.11, filterFreq: 800 });
      this.playTone({ freq: 190, endFreq: 75, duration: 0.14, type: "sawtooth", volume: 0.08 });
    }

    hitSuper() {
      this.playNoise({ duration: 0.18, volume: 0.13, filterFreq: 1400 });
      this.playTone({ freq: 240, endFreq: 90, duration: 0.16, type: "sawtooth", volume: 0.09 });
      this.playTone({ freq: 523, duration: 0.07, type: "square", volume: 0.06, delay: 0.05 });
      this.playTone({ freq: 659, duration: 0.07, type: "square", volume: 0.06, delay: 0.11 });
      this.playTone({ freq: 784, duration: 0.12, type: "square", volume: 0.07, delay: 0.17 });
    }

    hitWeak() {
      this.playNoise({ duration: 0.08, volume: 0.06, filterFreq: 450 });
      this.playTone({ freq: 140, endFreq: 85, duration: 0.11, type: "triangle", volume: 0.07 });
    }

    crit() {
      this.playTone({ freq: 988, duration: 0.06, type: "square", volume: 0.07, delay: 0.02 });
      this.playTone({ freq: 1318, duration: 0.11, type: "square", volume: 0.07, delay: 0.08 });
    }

    heal() {
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, idx) => {
        this.playTone({
          freq: n,
          duration: 0.1,
          type: "triangle",
          volume: 0.08,
          delay: idx * 0.075,
        });
      });
    }

    switchCreature() {
      this.playTone({ freq: 392, endFreq: 587, duration: 0.09, type: "square", volume: 0.06 });
      this.playTone({ freq: 587, endFreq: 784, duration: 0.11, type: "square", volume: 0.06, delay: 0.08 });
    }

    faint() {
      this.playTone({ freq: 440, endFreq: 110, duration: 0.42, type: "sawtooth", volume: 0.08 });
    }

    victory() {
      const melody = [
        { f: 523, d: 0.11, t: 0 },
        { f: 659, d: 0.11, t: 0.12 },
        { f: 784, d: 0.11, t: 0.24 },
        { f: 1046, d: 0.28, t: 0.36 },
        { f: 784, d: 0.11, t: 0.66 },
        { f: 1046, d: 0.36, t: 0.78 },
      ];
      melody.forEach((m) =>
        this.playTone({ freq: m.f, duration: m.d, type: "square", volume: 0.075, delay: m.t })
      );
    }

    defeat() {
      const melody = [
        { f: 392, d: 0.18, t: 0 },
        { f: 349, d: 0.18, t: 0.2 },
        { f: 330, d: 0.18, t: 0.4 },
        { f: 262, d: 0.42, t: 0.6 },
      ];
      melody.forEach((m) =>
        this.playTone({ freq: m.f, duration: m.d, type: "triangle", volume: 0.09, delay: m.t })
      );
    }
  }

  // ========================================================================
  // Referências de DOM
  // ========================================================================
  const dom = {
    coinsBadge: document.getElementById("coins-badge"),
    turnIndicator: document.getElementById("turn-indicator"),
    homeBtn: document.getElementById("home-btn"),
    collectionBtn: document.getElementById("collection-btn"),
    collectionBtnLabel: document.getElementById("collection-btn-label"),
    muteBtn: document.getElementById("mute-btn"),
    soundIcon: document.getElementById("sound-icon"),
    soundLabel: document.getElementById("sound-label"),

    hubScreen: document.getElementById("hub-screen"),
    battleScreen: document.getElementById("battle-screen"),
    commandDeck: document.getElementById("command-deck"),
    hubCoinsPill: document.getElementById("hub-coins-pill"),
    hubStonesPill: document.getElementById("hub-stones-pill"),
    hubTrainingPill: document.getElementById("hub-training-pill"),
    hubXpPill: document.getElementById("hub-xp-pill"),
    hubShowcase: document.getElementById("hub-showcase"),
    hubStartBattleBtn: document.getElementById("hub-start-battle-btn"),
    hubShopBtn: document.getElementById("hub-shop-btn"),
    hubEvoBtn: document.getElementById("hub-evo-btn"),
    hubCollectionBtn: document.getElementById("hub-collection-btn"),

    battleStage: document.getElementById("battle-stage"),
    particleLayer: document.getElementById("particle-layer"),

    enemyName: document.getElementById("enemy-name"),
    enemyType: document.getElementById("enemy-type"),
    enemyLevel: document.getElementById("enemy-level"),
    enemyHpTrack: document.getElementById("enemy-hp-track"),
    enemyHpFill: document.getElementById("enemy-hp-fill"),
    enemyHpText: document.getElementById("enemy-hp-text"),
    enemyTeamDots: document.getElementById("enemy-team-dots"),
    enemySprite: document.getElementById("enemy-sprite"),
    enemyFeedback: document.getElementById("enemy-feedback"),

    playerName: document.getElementById("player-name"),
    playerType: document.getElementById("player-type"),
    playerLevel: document.getElementById("player-level"),
    playerHpTrack: document.getElementById("player-hp-track"),
    playerHpFill: document.getElementById("player-hp-fill"),
    playerHpText: document.getElementById("player-hp-text"),
    playerTeamDots: document.getElementById("player-team-dots"),
    playerSprite: document.getElementById("player-sprite"),
    playerFeedback: document.getElementById("player-feedback"),

    dialogBox: document.getElementById("dialog-box"),
    dialogText: document.getElementById("dialog-text"),
    dialogCursor: document.getElementById("dialog-cursor"),

    mainMenu: document.getElementById("main-menu"),
    movesMenu: document.getElementById("moves-menu"),
    bagMenu: document.getElementById("bag-menu"),
    teamMenu: document.getElementById("team-menu"),

    movesGrid: document.getElementById("moves-grid"),
    bagGrid: document.getElementById("bag-grid"),
    teamGrid: document.getElementById("team-grid"),
    teamHint: document.getElementById("team-hint"),
    teamBackBtn: document.getElementById("team-back-btn"),

    collectionModal: document.getElementById("collection-modal"),
    closeCollectionBtn: document.getElementById("close-collection-btn"),
    collectionProgress: document.getElementById("collection-progress"),
    collectionXpPill: document.getElementById("collection-xp-pill"),
    collectionTabs: document.getElementById("collection-tabs"),
    collectionTabCatalog: document.getElementById("collection-tab-catalog"),
    collectionTabClasses: document.getElementById("collection-tab-classes"),
    collectionFilters: document.getElementById("collection-filters"),
    collectionGrid: document.getElementById("collection-grid"),
    collectionDetail: document.getElementById("collection-detail"),
    classFilterPills: document.getElementById("class-filter-pills"),
    regionFilterPills: document.getElementById("region-filter-pills"),
    classesSummaryStrip: document.getElementById("classes-summary-strip"),
    classesDirectoryGrid: document.getElementById("classes-directory-grid"),

    resultModal: document.getElementById("result-modal"),
    resultWindow: document.getElementById("result-window"),
    resultIcon: document.getElementById("result-icon"),
    resultTitle: document.getElementById("result-title"),
    resultSubtitle: document.getElementById("result-subtitle"),
    resultStats: document.getElementById("result-stats"),
    resultXpLabel: document.getElementById("result-xp-label"),
    resultXpValue: document.getElementById("result-xp-value"),
    resultXpFill: document.getElementById("result-xp-fill"),
    resultUnlockArea: document.getElementById("result-unlock-area"),
    resultPlayAgainBtn: document.getElementById("result-play-again-btn"),
    resultCollectionBtn: document.getElementById("result-collection-btn"),
    resultHomeBtn: document.getElementById("result-home-btn"),

    shopModal: document.getElementById("shop-modal"),
    closeShopBtn: document.getElementById("close-shop-btn"),
    shopCoinsPill: document.getElementById("shop-coins-pill"),
    shopStonesPill: document.getElementById("shop-stones-pill"),
    shopFeedback: document.getElementById("shop-feedback"),
    shopGrid: document.getElementById("shop-grid"),

    evolutionModal: document.getElementById("evolution-modal"),
    closeEvoBtn: document.getElementById("close-evo-btn"),
    evoCoinsPill: document.getElementById("evo-coins-pill"),
    evoStonesPill: document.getElementById("evo-stones-pill"),
    evoGrid: document.getElementById("evo-grid"),
    evoDetail: document.getElementById("evo-detail"),
  };

  // ========================================================================
  // Estado da Batalha
  // ========================================================================
  const sound = new SoundEngine();

  const state = {
    playerTeam: [],
    enemyTeam: [],
    playerIndex: 0,
    enemyIndex: 0,
    inventory: [],
    turn: 1,
    busy: false,
    gameOver: false,
    forcedSwitch: false,
    epoch: 0, // Evita que animações antigas interfiram após Reiniciar
  };

  // Controle do efeito Typewriter
  let skipRequested = false;

  function requestDialogSkip() {
    skipRequested = true;
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Exibe texto na caixa de diálogo com efeito typewriter.
   * Clique ou Espaço/Enter acelera a digitação ou avança a pausa.
   */
  async function say(message, pauseMs = 750) {
    const myEpoch = state.epoch;
    skipRequested = false;
    dom.dialogCursor.classList.remove("visible");
    dom.dialogText.textContent = "";

    for (let i = 0; i < message.length; i++) {
      if (state.epoch !== myEpoch) return;
      if (skipRequested) {
        dom.dialogText.textContent = message;
        break;
      }
      dom.dialogText.textContent += message[i];
      await wait(18);
    }

    if (state.epoch !== myEpoch) return;

    if (pauseMs > 0) {
      skipRequested = false;
      dom.dialogCursor.classList.add("visible");
      const step = 30;
      let elapsed = 0;
      while (elapsed < pauseMs) {
        if (state.epoch !== myEpoch) return;
        if (skipRequested) break;
        await wait(step);
        elapsed += step;
      }
      dom.dialogCursor.classList.remove("visible");
    }
  }

  function setStaticPrompt(message) {
    dom.dialogCursor.classList.remove("visible");
    dom.dialogText.textContent = message;
  }

  // ========================================================================
  // Utilitários de Renderização e SVG
  // ========================================================================
  function getActivePlayer() {
    return state.playerTeam[state.playerIndex];
  }

  function getActiveEnemy() {
    return state.enemyTeam[state.enemyIndex];
  }

  /**
   * Torna os IDs de gradiente do SVG únicos por instância no DOM
   */
  function namespaceSvg(rawSvg, prefix) {
    return rawSvg
      .replace(/id="(g-[^"]+)"/g, `id="${prefix}-$1"`)
      .replace(/url\(#(g-[^)]+)\)/g, `url(#${prefix}-$1)`);
  }

  function getHpColorClass(ratio) {
    if (ratio > 0.5) return "";
    if (ratio > 0.2) return "hp-mid";
    return "hp-low";
  }

  function renderTeamDots(container, team) {
    container.innerHTML = "";
    team.forEach((creature) => {
      const dot = document.createElement("span");
      dot.className = `team-dot${creature.hp <= 0 ? " fainted" : ""}`;
      dot.title = `${creature.name}: ${creature.hp}/${creature.maxHp} HP`;
      container.appendChild(dot);
    });
  }

  function updateHud(side) {
    const isPlayer = side === "player";
    const creature = isPlayer ? getActivePlayer() : getActiveEnemy();
    const team = isPlayer ? state.playerTeam : state.enemyTeam;

    const nameEl = isPlayer ? dom.playerName : dom.enemyName;
    const typeEl = isPlayer ? dom.playerType : dom.enemyType;
    const levelEl = isPlayer ? dom.playerLevel : dom.enemyLevel;
    const trackEl = isPlayer ? dom.playerHpTrack : dom.enemyHpTrack;
    const fillEl = isPlayer ? dom.playerHpFill : dom.enemyHpFill;
    const textEl = isPlayer ? dom.playerHpText : dom.enemyHpText;
    const dotsEl = isPlayer ? dom.playerTeamDots : dom.enemyTeamDots;

    const ratio = Math.max(0, creature.hp / creature.maxHp);
    const pct = Math.round(ratio * 100);

    nameEl.textContent = creature.badge
      ? `${creature.name} ${creature.badge}`
      : creature.name;
    typeEl.textContent = creature.type;
    typeEl.className = `type-pill type-${creature.type}`;
    levelEl.textContent = `Nv. ${creature.level}`;

    fillEl.style.width = `${pct}%`;
    fillEl.className = `hp-fill ${getHpColorClass(ratio)}`;
    trackEl.setAttribute("aria-valuenow", String(pct));
    textEl.textContent = `${creature.hp} / ${creature.maxHp}`;

    renderTeamDots(dotsEl, team);
  }

  function renderSprite(side, animClass = "anim-enter") {
    const isPlayer = side === "player";
    const creature = isPlayer ? getActivePlayer() : getActiveEnemy();
    const wrapper = isPlayer ? dom.playerSprite : dom.enemySprite;

    const stageClass = creature.stage > 1 ? ` evo-stage-${creature.stage}` : "";
    wrapper.className = `sprite-wrapper${stageClass}`;
    wrapper.innerHTML = namespaceSvg(creature.svg, `${side}-stage`);

    if (animClass) {
      void wrapper.offsetWidth; // Reinicia animação CSS
      wrapper.classList.add(animClass);
    }
  }

  function updateTurnBadge() {
    dom.turnIndicator.textContent = `Turno ${state.turn}`;
  }

  function updateSoundButton() {
    dom.muteBtn.setAttribute("aria-pressed", String(sound.muted));
    dom.soundIcon.textContent = sound.muted ? "🔇" : "🔊";
    dom.soundLabel.textContent = sound.muted ? "Som: OFF" : "Som: ON";
  }

  // ========================================================================
  // Animações Visuais & Partículas Elementais
  // ========================================================================
  function playSpriteAnim(side, className, durationMs = 480) {
    const wrapper = side === "player" ? dom.playerSprite : dom.enemySprite;
    wrapper.classList.remove(
      "anim-lunge-player",
      "anim-lunge-enemy",
      "anim-hit",
      "anim-heal",
      "anim-enter",
      "anim-faint"
    );
    void wrapper.offsetWidth;
    wrapper.classList.add(className);

    if (className !== "anim-faint") {
      setTimeout(() => {
        wrapper.classList.remove(className);
      }, durationMs);
    }
  }

  function showFloatingFeedback(side, text, cssClass) {
    const el = side === "player" ? dom.playerFeedback : dom.enemyFeedback;
    el.className = "floating-feedback";
    el.textContent = text;
    void el.offsetWidth;
    el.classList.add(cssClass);
  }

  function spawnParticles(targetSide, moveType) {
    const stageRect = dom.battleStage.getBoundingClientRect();
    const targetEl = targetSide === "player" ? dom.playerSprite : dom.enemySprite;
    const targetRect = targetEl.getBoundingClientRect();

    const originX = targetRect.left - stageRect.left + targetRect.width / 2;
    const originY = targetRect.top - stageRect.top + targetRect.height / 2;

    const typeInfo = TYPES[moveType] || TYPES.Normal;
    const count = 14;

    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      const shapeClass =
        typeInfo.particleShape === "circle"
          ? ""
          : ` shape-${typeInfo.particleShape}`;
      p.className = `fx-particle${shapeClass}`;

      const color =
        typeInfo.particleColors[i % typeInfo.particleColors.length];
      p.style.backgroundColor = color;
      p.style.boxShadow = `0 0 8px ${color}`;
      p.style.left = `${originX}px`;
      p.style.top = `${originY}px`;

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 34 + Math.random() * 48;
      p.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
      p.style.setProperty("--ty", `${Math.sin(angle) * dist}px`);

      dom.particleLayer.appendChild(p);
      setTimeout(() => p.remove(), 650);
    }
  }

  // ========================================================================
  // Gerenciamento de Menus
  // ========================================================================
  function showMenu(viewName) {
    const views = {
      main: dom.mainMenu,
      moves: dom.movesMenu,
      bag: dom.bagMenu,
      team: dom.teamMenu,
    };

    Object.entries(views).forEach(([key, el]) => {
      el.hidden = key !== viewName;
    });

    if (viewName === "moves") renderMovesMenu();
    if (viewName === "bag") renderBagMenu();
    if (viewName === "team") renderTeamMenu();
    refreshActionLocks();
  }

  function refreshActionLocks() {
    const lock = state.busy || state.gameOver;
    dom.mainMenu.querySelectorAll(".action-btn").forEach((btn) => {
      if (btn.dataset.action === "restart") {
        btn.disabled = false; // Reiniciar sempre disponível
      } else {
        btn.disabled = lock;
      }
    });
  }

  function renderMovesMenu() {
    const player = getActivePlayer();
    const enemy = getActiveEnemy();
    dom.movesGrid.innerHTML = "";

    const hasUsableMove = player.moves.some((m) => m.pp > 0);

    if (!hasUsableMove) {
      const struggleBtn = document.createElement("button");
      struggleBtn.type = "button";
      struggleBtn.className = "move-btn";
      struggleBtn.innerHTML = `
        <div class="move-top">
          <span class="move-name">Investida Desesperada</span>
          <span class="type-pill type-Normal">Normal</span>
        </div>
        <div class="move-meta">
          <span>Poder: 40</span>
          <span>PP: ∞</span>
        </div>
      `;
      struggleBtn.addEventListener("click", () => {
        sound.click();
        executeMoveTurn(-1);
      });
      dom.movesGrid.appendChild(struggleBtn);
      return;
    }

    player.moves.forEach((move, idx) => {
      const eff = getTypeEffectiveness(move.type, enemy.type);
      let effHtml = "";
      if (eff > 1) {
        effHtml = `<span class="eff-tag eff-super">2x Super</span>`;
      } else if (eff < 1) {
        effHtml = `<span class="eff-tag eff-weak">0.5x Fraco</span>`;
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "move-btn";
      btn.disabled = move.pp <= 0 || state.busy || state.gameOver;
      btn.innerHTML = `
        <div class="move-top">
          <span class="move-name">${move.name}</span>
          <span class="type-pill type-${move.type}">${move.type}</span>
        </div>
        <div class="move-meta">
          <span>Pod ${move.power} • ${move.accuracy}%</span>
          ${effHtml}
          <span>PP ${move.pp}/${move.maxPp}</span>
        </div>
      `;
      btn.addEventListener("click", () => {
        sound.click();
        executeMoveTurn(idx);
      });
      dom.movesGrid.appendChild(btn);
    });
  }

  function renderBagMenu() {
    dom.bagGrid.innerHTML = "";

    state.inventory.forEach((item, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "item-btn";
      btn.disabled = item.qty <= 0 || state.busy || state.gameOver;
      btn.innerHTML = `
        <div class="item-info">
          <span class="item-name">${item.name}</span>
          <span class="item-desc">${item.description}</span>
        </div>
        <span class="item-qty">x${item.qty}</span>
      `;
      btn.addEventListener("click", () => {
        sound.click();
        useItem(idx);
      });
      dom.bagGrid.appendChild(btn);
    });
  }

  function renderTeamMenu() {
    dom.teamGrid.innerHTML = "";
    dom.teamBackBtn.disabled = state.forcedSwitch;
    dom.teamHint.textContent = state.forcedSwitch
      ? "Sua criatura desmaiou! Escolha a substituta"
      : "Escolha uma criatura para entrar";

    state.playerTeam.forEach((creature, idx) => {
      const isActive = idx === state.playerIndex;
      const isFainted = creature.hp <= 0;
      const ratio = Math.max(0, creature.hp / creature.maxHp);
      const pct = Math.round(ratio * 100);

      let statusText = "Pronta";
      if (isActive) statusText = "Em campo";
      if (isFainted) statusText = "Desmaiada";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `team-slot-btn${isActive ? " is-active" : ""}`;
      btn.disabled = isActive || isFainted || state.busy || state.gameOver;
      btn.innerHTML = `
        <div class="slot-left">
          <div class="slot-mini-svg">${namespaceSvg(creature.svg, `slot-${idx}`)}</div>
          <div class="slot-details">
            <div class="slot-name-row">
              <span class="slot-name">${creature.name}</span>
              <span class="type-pill type-${creature.type}">${creature.type}</span>
            </div>
            <span class="slot-status${isFainted ? " fainted" : ""}">${statusText} • Nv.${creature.level}</span>
          </div>
        </div>
        <div class="slot-right">
          <span class="slot-hp-text">${creature.hp}/${creature.maxHp} HP</span>
          <div class="slot-hp-track">
            <div class="slot-hp-fill ${getHpColorClass(ratio)}" style="width:${pct}%"></div>
          </div>
        </div>
      `;
      btn.addEventListener("click", () => {
        sound.click();
        switchPlayerCreature(idx);
      });
      dom.teamGrid.appendChild(btn);
    });
  }

  // ========================================================================
  // Inteligência Artificial (CPU)
  // ========================================================================
  function chooseAiMove() {
    const enemy = getActiveEnemy();
    const player = getActivePlayer();
    const available = enemy.moves.filter((m) => m.pp > 0);

    if (available.length === 0) {
      return {
        name: "Investida Desesperada",
        type: "Normal",
        power: 40,
        accuracy: 100,
        pp: 1,
        maxPp: 1,
        isStruggle: true,
      };
    }

    let bestMove = available[0];
    let bestScore = -Infinity;

    available.forEach((move) => {
      const eff = getTypeEffectiveness(move.type, player.type);
      const stab = move.type === enemy.type ? 1.25 : 1;
      let score = move.power * eff * stab * (move.accuracy / 100);

      // Prioridade forte para golpes super efetivos
      if (eff >= 2) score += 28;
      if (eff < 1) score -= 18;

      // Se o jogador estiver com pouco HP, prioriza golpes mais precisos
      if (player.hp <= player.maxHp * 0.3 && move.accuracy === 100) {
        score += 15;
      }

      // Pequena variação para não ser 100% previsível em empates
      score += Math.random() * 8;

      if (score > bestScore) {
        bestScore = score;
        bestMove = move;
      }
    });

    return bestMove;
  }

  function chooseAiSwitch() {
    const player = getActivePlayer();
    const candidates = state.enemyTeam
      .map((creature, idx) => ({ creature, idx }))
      .filter(({ creature }) => creature.hp > 0);

    if (candidates.length === 0) return -1;

    let bestIdx = candidates[0].idx;
    let bestScore = -Infinity;

    candidates.forEach(({ creature, idx }) => {
      const offAdv = getTypeEffectiveness(creature.type, player.type);
      const defRisk = getTypeEffectiveness(player.type, creature.type);
      const hpRatio = creature.hp / creature.maxHp;

      const score = offAdv * 2.5 - defRisk * 1.8 + hpRatio;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });

    return bestIdx;
  }

  // ========================================================================
  // Cálculo de Dano & Execução de Turnos
  // ========================================================================
  function calculateDamage(attacker, defender, move) {
    const effectiveness = getTypeEffectiveness(move.type, defender.type);
    const stab = move.type === attacker.type ? 1.25 : 1;
    const isCrit = Math.random() < 0.1; // 10% de chance de acerto crítico
    const critMult = isCrit ? 1.5 : 1;
    const variance = 0.88 + Math.random() * 0.12;

    const base =
      ((2 * attacker.level) / 5 + 2) *
        move.power *
        (attacker.attack / defender.defense) /
        50 +
      2;

    const damage = Math.max(
      1,
      Math.round(base * stab * effectiveness * critMult * variance)
    );

    return { damage, effectiveness, isCrit };
  }

  async function performAttack(attackerSide, move) {
    const myEpoch = state.epoch;
    const defenderSide = attackerSide === "player" ? "enemy" : "player";
    const attacker = attackerSide === "player" ? getActivePlayer() : getActiveEnemy();
    const defender = attackerSide === "player" ? getActiveEnemy() : getActivePlayer();

    if (attacker.hp <= 0 || defender.hp <= 0) return;

    if (!move.isStruggle && move.pp > 0) {
      move.pp -= 1;
    }

    const prefix = attackerSide === "enemy" ? "O inimigo " : "";
    await say(`${prefix}${attacker.name} usou ${move.name}!`, 450);
    if (state.epoch !== myEpoch) return;

    // Verifica precisão
    if (Math.random() * 100 > move.accuracy) {
      sound.attack();
      playSpriteAnim(
        attackerSide,
        attackerSide === "player" ? "anim-lunge-player" : "anim-lunge-enemy"
      );
      showFloatingFeedback(defenderSide, "ERROU!", "show-miss");
      await say(`${attacker.name} errou o golpe!`, 700);
      return;
    }

    // Animação de avanço + partículas + impacto
    sound.attack();
    playSpriteAnim(
      attackerSide,
      attackerSide === "player" ? "anim-lunge-player" : "anim-lunge-enemy"
    );
    await wait(180);
    if (state.epoch !== myEpoch) return;

    const { damage, effectiveness, isCrit } = calculateDamage(
      attacker,
      defender,
      move
    );

    spawnParticles(defenderSide, move.type);
    playSpriteAnim(defenderSide, "anim-hit", 460);

    if (effectiveness > 1) {
      sound.hitSuper();
    } else if (effectiveness < 1) {
      sound.hitWeak();
    } else {
      sound.hitNormal();
    }

    if (isCrit) {
      sound.crit();
    }

    defender.hp = Math.max(0, defender.hp - damage);
    updateHud(defenderSide);

    const feedbackText = isCrit ? `CRÍTICO! -${damage}` : `-${damage}`;
    showFloatingFeedback(
      defenderSide,
      feedbackText,
      isCrit ? "show-crit" : "show-damage"
    );

    if (isCrit) {
      await say("Um acerto crítico!", 580);
      if (state.epoch !== myEpoch) return;
    }

    if (effectiveness > 1) {
      await say("Foi super efetivo!", 680);
    } else if (effectiveness < 1) {
      await say("Não foi muito efetivo...", 680);
    } else {
      await wait(420);
    }
  }

  /**
   * Trata o desmaio de uma criatura e retorna true se a batalha acabou
   */
  async function handleFaint(side) {
    const myEpoch = state.epoch;
    const fainted = side === "player" ? getActivePlayer() : getActiveEnemy();

    sound.faint();
    playSpriteAnim(side, "anim-faint", 520);
    updateHud(side);
    await say(`${fainted.name} não resistiu e desmaiou!`, 850);
    if (state.epoch !== myEpoch) return true;

    if (side === "enemy") {
      const nextIdx = chooseAiSwitch();
      if (nextIdx === -1) {
        await endBattle(true);
        return true;
      }

      state.enemyIndex = nextIdx;
      const nextEnemy = getActiveEnemy();
      sound.switchCreature();
      updateHud("enemy");
      renderSprite("enemy", "anim-enter");
      await say(`O oponente enviou ${nextEnemy.name}!`, 800);
      return false;
    }

    // Lado do jogador desmaiou
    const hasAlive = state.playerTeam.some((c) => c.hp > 0);
    if (!hasAlive) {
      await endBattle(false);
      return true;
    }

    state.forcedSwitch = true;
    state.busy = false;
    showMenu("team");
    setStaticPrompt("Escolha sua próxima criatura para continuar a batalha!");
    return false;
  }

  async function endBattle(playerWon) {
    const myEpoch = state.epoch;
    state.gameOver = true;
    state.busy = false;
    showMenu("main");

    if (playerWon) {
      recordTeamVictory(state.playerTeam);
      sound.victory();
      await say(
        "Vitória! Você derrotou toda a equipe adversária!",
        550
      );
    } else {
      sound.defeat();
      await say(
        "Derrota! Todos os seus animais desmaiaram.",
        550
      );
    }

    if (state.epoch !== myEpoch) return;
    refreshActionLocks();

    const reward = grantBattleReward(playerWon);
    showResultModal(playerWon, reward);
  }

  async function executeMoveTurn(moveIndex) {
    if (state.busy || state.gameOver) return;
    const myEpoch = state.epoch;

    state.busy = true;
    showMenu("main");

    const player = getActivePlayer();
    const enemy = getActiveEnemy();

    const playerMove =
      moveIndex === -1
        ? {
            name: "Investida Desesperada",
            type: "Normal",
            power: 40,
            accuracy: 100,
            pp: 1,
            maxPp: 1,
            isStruggle: true,
          }
        : player.moves[moveIndex];

    const enemyMove = chooseAiMove();
    const playerFirst =
      player.speed > enemy.speed ||
      (player.speed === enemy.speed && Math.random() >= 0.5);

    if (playerFirst) {
      await performAttack("player", playerMove);
      if (state.epoch !== myEpoch) return;

      if (enemy.hp <= 0) {
        const ended = await handleFaint("enemy");
        if (ended || state.epoch !== myEpoch) return;
      } else {
        await performAttack("enemy", enemyMove);
        if (state.epoch !== myEpoch) return;

        if (player.hp <= 0) {
          await handleFaint("player");
          return;
        }
      }
    } else {
      await performAttack("enemy", enemyMove);
      if (state.epoch !== myEpoch) return;

      if (player.hp <= 0) {
        await handleFaint("player");
        return;
      }

      await performAttack("player", playerMove);
      if (state.epoch !== myEpoch) return;

      if (enemy.hp <= 0) {
        const ended = await handleFaint("enemy");
        if (ended || state.epoch !== myEpoch) return;
      }
    }

    if (state.epoch !== myEpoch) return;
    finishTurn();
  }

  async function useItem(itemIndex) {
    if (state.busy || state.gameOver) return;
    const item = state.inventory[itemIndex];
    const player = getActivePlayer();
    const enemy = getActiveEnemy();
    const myEpoch = state.epoch;

    if (!item || item.qty <= 0) return;

    const needsHp = player.hp < player.maxHp;
    const needsPp =
      item.restorePp > 0 && player.moves.some((m) => m.pp < m.maxPp);

    if (!needsHp && !needsPp) {
      sound.back();
      setStaticPrompt(`${player.name} já está com a energia no máximo!`);
      return;
    }

    state.busy = true;
    showMenu("main");
    item.qty -= 1;

    const healed = Math.min(player.maxHp - player.hp, item.healAmount);
    player.hp += healed;

    if (item.restorePp > 0) {
      player.moves.forEach((m) => {
        m.pp = Math.min(m.maxPp, m.pp + item.restorePp);
      });
    }

    sound.heal();
    playSpriteAnim("player", "anim-heal", 650);
    updateHud("player");
    showFloatingFeedback(
      "player",
      healed > 0 ? `+${healed} HP` : `+${item.restorePp} PP`,
      "show-heal"
    );

    const ppMsg = item.restorePp > 0 ? " e recuperou PP!" : "!";
    await say(
      `Você usou ${item.name}! ${player.name} recuperou ${healed} de HP${ppMsg}`,
      750
    );
    if (state.epoch !== myEpoch) return;

    // Inimigo ataca na sequência
    const enemyMove = chooseAiMove();
    await performAttack("enemy", enemyMove);
    if (state.epoch !== myEpoch) return;

    if (player.hp <= 0) {
      await handleFaint("player");
      return;
    }

    finishTurn();
  }

  async function switchPlayerCreature(newIndex) {
    if (state.busy || state.gameOver) return;
    if (newIndex === state.playerIndex || state.playerTeam[newIndex].hp <= 0) {
      return;
    }

    const myEpoch = state.epoch;
    const wasForced = state.forcedSwitch;
    const oldName = getActivePlayer().name;

    state.busy = true;
    state.forcedSwitch = false;
    showMenu("main");

    if (!wasForced) {
      await say(`Volte, ${oldName}!`, 450);
      if (state.epoch !== myEpoch) return;
    }

    state.playerIndex = newIndex;
    const newCreature = getActivePlayer();

    sound.switchCreature();
    updateHud("player");
    renderSprite("player", "anim-enter");
    await say(`Vai, ${newCreature.name}!`, 700);
    if (state.epoch !== myEpoch) return;

    if (!wasForced) {
      const enemyMove = chooseAiMove();
      await performAttack("enemy", enemyMove);
      if (state.epoch !== myEpoch) return;

      if (newCreature.hp <= 0) {
        await handleFaint("player");
        return;
      }
    }

    finishTurn();
  }

  function finishTurn() {
    state.turn += 1;
    state.busy = false;
    updateTurnBadge();
    refreshActionLocks();
    setStaticPrompt(`O que ${getActivePlayer().name} fará?`);
  }

  // ========================================================================
  // Coleção, Economia, Loja, Evolução & Menu Inicial (Hub)
  // ========================================================================
  const COLLECTION_KEY = "aethermons_collection_v3";
  const LEGACY_KEY_V2 = "aethermons_collection_v2";
  const XP_PER_UNLOCK = 100;
  let collectionFilter = "Todos";
  let selectedAnimalId = CREATURES[0].id;
  let selectedEvoId = CREATURES[0].id;
  let lastUnlockedAnimalId = null;

  function buildDefaultUnlockedMap() {
    const map = {};
    CREATURES.forEach((c) => {
      if (c.unlockedByDefault) map[c.id] = true;
    });
    return map;
  }

  function loadCollectionStats() {
    const defaults = buildDefaultUnlockedMap();
    try {
      const raw =
        localStorage.getItem(COLLECTION_KEY) ||
        localStorage.getItem(LEGACY_KEY_V2);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlocked: { ...defaults, ...(parsed.unlocked || {}) },
          seen: { ...defaults, ...(parsed.seen || {}) },
          wins: parsed.wins || {},
          xp: typeof parsed.xp === "number" ? parsed.xp : 0,
          coins: typeof parsed.coins === "number" ? parsed.coins : 120,
          stones: typeof parsed.stones === "number" ? parsed.stones : 0,
          trainingLevel:
            typeof parsed.trainingLevel === "number" ? parsed.trainingLevel : 0,
          extraBag: {
            pocao: parsed.extraBag?.pocao || 0,
            superPocao: parsed.extraBag?.superPocao || 0,
            elixir: parsed.extraBag?.elixir || 0,
          },
          evolutions: parsed.evolutions || {},
        };
      }
    } catch {
      // Ignora erro de localStorage
    }
    return {
      unlocked: defaults,
      seen: { ...defaults },
      wins: {},
      xp: 0,
      coins: 120,
      stones: 0,
      trainingLevel: 0,
      extraBag: { pocao: 0, superPocao: 0, elixir: 0 },
      evolutions: {},
    };
  }

  const collectionStats = loadCollectionStats();

  function saveCollectionStats() {
    try {
      localStorage.setItem(COLLECTION_KEY, JSON.stringify(collectionStats));
    } catch {
      // Ignora erro de localStorage
    }
  }

  function getUnlockedIds() {
    return CREATURES.filter((c) => collectionStats.unlocked[c.id]).map(
      (c) => c.id
    );
  }

  function isAnimalUnlocked(id) {
    return Boolean(collectionStats.unlocked[id]);
  }

  function getAnimalStage(id) {
    return collectionStats.evolutions[id] || 1;
  }

  function markAnimalsSeen(animals) {
    animals.forEach((a) => {
      collectionStats.seen[a.id] = true;
    });
    saveCollectionStats();
    updateGlobalCounters();
  }

  function recordTeamVictory(team) {
    team.forEach((a) => {
      collectionStats.seen[a.id] = true;
      collectionStats.wins[a.id] = (collectionStats.wins[a.id] || 0) + 1;
    });
    saveCollectionStats();
    updateGlobalCounters();
  }

  function unlockNextBalancedAnimal() {
    const lockedList = CREATURES.filter((c) => !collectionStats.unlocked[c.id]);
    if (lockedList.length === 0) return null;

    const countsByType = {};
    CREATURES.forEach((c) => {
      if (collectionStats.unlocked[c.id]) {
        countsByType[c.type] = (countsByType[c.type] || 0) + 1;
      }
    });
    lockedList.sort(
      (a, b) => (countsByType[a.type] || 0) - (countsByType[b.type] || 0)
    );
    const chosen = lockedList[0];
    collectionStats.unlocked[chosen.id] = true;
    collectionStats.seen[chosen.id] = true;
    return chosen;
  }

  function grantBattleReward(playerWon) {
    const enemyDefeated = state.enemyTeam.filter((c) => c.hp <= 0).length;
    const xpEarned = playerWon ? XP_PER_UNLOCK : 40 + enemyDefeated * 10;
    const coinsEarned = playerWon ? 100 : 35 + enemyDefeated * 5;

    collectionStats.xp += xpEarned;
    collectionStats.coins += coinsEarned;

    let unlockedAnimal = null;
    const hasLocked = CREATURES.some((c) => !collectionStats.unlocked[c.id]);

    if (collectionStats.xp >= XP_PER_UNLOCK && hasLocked) {
      collectionStats.xp -= XP_PER_UNLOCK;
      unlockedAnimal = unlockNextBalancedAnimal();
      if (unlockedAnimal) lastUnlockedAnimalId = unlockedAnimal.id;
    } else if (!hasLocked) {
      collectionStats.xp = XP_PER_UNLOCK;
    }

    saveCollectionStats();
    updateGlobalCounters();

    return {
      xpEarned,
      coinsEarned,
      unlockedAnimal,
      currentXp: collectionStats.xp,
      allUnlocked: CREATURES.every((c) => collectionStats.unlocked[c.id]),
    };
  }

  function showResultModal(playerWon, reward) {
    const enemyDefeated = state.enemyTeam.filter((c) => c.hp <= 0).length;

    dom.resultWindow.classList.remove("is-victory", "is-defeat");
    dom.resultWindow.classList.add(playerWon ? "is-victory" : "is-defeat");

    dom.resultIcon.textContent = playerWon ? "🏆" : "💀";
    dom.resultTitle.textContent = playerWon ? "VITÓRIA!" : "DERROTA";
    dom.resultSubtitle.textContent = playerWon
      ? `Sua equipe superou o oponente em ${state.turn} turno(s)!`
      : `Toda a sua equipe foi derrotada no turno ${state.turn}.`;

    dom.resultStats.innerHTML = `
      <div class="result-stat-box">
        <span class="result-stat-value">${state.turn} (${enemyDefeated}/3)</span>
        <span class="result-stat-label">Turnos / Abates</span>
      </div>
      <div class="result-stat-box">
        <span class="result-stat-value">+${reward.coinsEarned} 🪙</span>
        <span class="result-stat-label">Moedas Ganhas</span>
      </div>
      <div class="result-stat-box">
        <span class="result-stat-value">+${reward.xpEarned} XP</span>
        <span class="result-stat-label">Experiência</span>
      </div>
    `;

    const pct = reward.allUnlocked
      ? 100
      : Math.min(100, Math.round((reward.currentXp / XP_PER_UNLOCK) * 100));

    dom.resultXpLabel.textContent = reward.allUnlocked
      ? "Coleção completa!"
      : "Progresso para próxima conquista";
    dom.resultXpValue.textContent = reward.allUnlocked
      ? "28 / 28"
      : `${reward.currentXp} / ${XP_PER_UNLOCK} XP`;
    dom.resultXpFill.style.width = `${pct}%`;

    if (reward.unlockedAnimal) {
      const a = reward.unlockedAnimal;
      dom.resultUnlockArea.innerHTML = `
        <div class="result-unlock-card">
          <div class="result-unlock-svg">${namespaceSvg(a.svg, `res-${a.id}`)}</div>
          <div class="result-unlock-info">
            <span class="result-unlock-tag">🎉 Novo Animal Conquistado!</span>
            <span class="result-unlock-name">#${a.number} ${a.name} — ${a.species}</span>
            <span class="type-pill type-${a.type}" style="align-self:flex-start">${a.type}</span>
          </div>
        </div>
      `;
    } else if (reward.allUnlocked) {
      dom.resultUnlockArea.innerHTML = `
        <p class="result-unlock-note">🌟 Parabéns! Você conquistou todos os 28 animais da coleção!</p>
      `;
    } else {
      const remaining = XP_PER_UNLOCK - reward.currentXp;
      dom.resultUnlockArea.innerHTML = `
        <p class="result-unlock-note">Vença a próxima batalha ou acumule mais <strong>${remaining} XP</strong> para conquistar um novo animal!</p>
      `;
    }

    dom.resultModal.hidden = false;
  }

  function updateGlobalCounters() {
    const unlockedCount = CREATURES.filter(
      (c) => collectionStats.unlocked[c.id]
    ).length;

    dom.coinsBadge.textContent = `🪙 ${collectionStats.coins}`;
    dom.collectionBtnLabel.textContent = `Coleção (${unlockedCount}/${CREATURES.length})`;
    dom.collectionProgress.textContent = `Conquistados: ${unlockedCount}/${CREATURES.length}`;
    dom.collectionXpPill.textContent =
      unlockedCount >= CREATURES.length
        ? "XP: MÁX"
        : `XP: ${collectionStats.xp}/${XP_PER_UNLOCK}`;

    dom.hubCoinsPill.textContent = `🪙 Moedas: ${collectionStats.coins}`;
    dom.hubStonesPill.textContent = `💎 Pedras: ${collectionStats.stones}`;
    dom.hubTrainingPill.textContent = `🥊 Treino: Nv. ${collectionStats.trainingLevel}/3`;
    dom.hubXpPill.textContent =
      unlockedCount >= CREATURES.length
        ? "⭐ Coleção 28/28!"
        : `⭐ Próx. Animal: ${collectionStats.xp}/${XP_PER_UNLOCK} XP`;

    dom.shopCoinsPill.textContent = `🪙 ${collectionStats.coins} Moedas`;
    dom.shopStonesPill.textContent = `💎 ${collectionStats.stones} Pedras`;
    dom.evoCoinsPill.textContent = `🪙 ${collectionStats.coins} Moedas`;
    dom.evoStonesPill.textContent = `💎 ${collectionStats.stones} Pedras`;
  }

  // ========================================================================
  // Menu Inicial Antes da Batalha (Hub)
  // ========================================================================
  function renderHub() {
    updateGlobalCounters();
    const unlocked = CREATURES.filter((c) => isAnimalUnlocked(c.id));
    const showcaseAnimals = unlocked.slice(-3);

    dom.hubShowcase.innerHTML = showcaseAnimals
      .map((a) => {
        const st = getAnimalStage(a.id);
        const badge = EVOLUTION_STAGES[st]?.badge || "";
        return `
          <div class="hub-showcase-item">
            ${namespaceSvg(a.svg, `hub-${a.id}`)}
            <span class="hub-showcase-name">${a.name}${badge ? ` ${badge}` : ""}</span>
          </div>
        `;
      })
      .join("");
  }

  function showHub() {
    state.epoch += 1;
    state.busy = false;
    dom.resultModal.hidden = true;
    dom.collectionModal.hidden = true;
    dom.shopModal.hidden = true;
    dom.evolutionModal.hidden = true;

    dom.battleScreen.hidden = true;
    dom.commandDeck.hidden = true;
    dom.turnIndicator.hidden = true;
    dom.homeBtn.hidden = true;
    dom.hubScreen.hidden = false;

    renderHub();
  }

  // ========================================================================
  // Loja da Arena
  // ========================================================================
  function openShop() {
    sound.click();
    dom.shopFeedback.textContent =
      "Compre reforços para sua mochila, Pedras Evolutivas ou Treino de Arena!";
    dom.shopModal.hidden = false;
    renderShop();
  }

  function closeShop() {
    if (dom.shopModal.hidden) return;
    sound.back();
    dom.shopModal.hidden = true;
    if (!dom.hubScreen.hidden) renderHub();
  }

  function renderShop() {
    updateGlobalCounters();
    dom.shopGrid.innerHTML = "";

    const hasLocked = CREATURES.some((c) => !collectionStats.unlocked[c.id]);

    SHOP_ITEMS.forEach((item) => {
      let ownedText = "";
      let isMaxed = false;

      if (item.kind === "bag") {
        const extra = collectionStats.extraBag[item.targetItemId] || 0;
        ownedText = `Extra: +${extra}`;
      } else if (item.kind === "stone") {
        ownedText = `Você tem: ${collectionStats.stones}`;
      } else if (item.kind === "training") {
        ownedText = `Nível: ${collectionStats.trainingLevel}/${item.maxLevel}`;
        isMaxed = collectionStats.trainingLevel >= item.maxLevel;
      } else if (item.kind === "capsule") {
        const lockedCount = CREATURES.filter(
          (c) => !collectionStats.unlocked[c.id]
        ).length;
        ownedText = hasLocked ? `Restam: ${lockedCount}` : "Completa!";
        isMaxed = !hasLocked;
      }

      const canAfford = collectionStats.coins >= item.price;

      const card = document.createElement("div");
      card.className = "shop-card";
      card.innerHTML = `
        <div class="shop-card-top">
          <span class="shop-card-icon" aria-hidden="true">${item.icon}</span>
          <div class="shop-card-info">
            <div class="shop-card-title-row">
              <span class="shop-card-name">${item.name}</span>
              <span class="shop-owned-tag">${ownedText}</span>
            </div>
            <p class="shop-card-desc">${item.description}</p>
          </div>
        </div>
        <button
          type="button"
          class="shop-buy-btn"
          ${!canAfford || isMaxed ? "disabled" : ""}
        >
          ${isMaxed ? "✓ Máximo Atingido" : `Comprar • 🪙 ${item.price}`}
        </button>
      `;

      card.querySelector(".shop-buy-btn").addEventListener("click", () => {
        buyShopItem(item);
      });

      dom.shopGrid.appendChild(card);
    });
  }

  function buyShopItem(item) {
    if (collectionStats.coins < item.price) {
      sound.back();
      dom.shopFeedback.textContent = "Moedas insuficientes! Vença batalhas para ganhar mais 🪙.";
      return;
    }

    if (item.kind === "bag") {
      collectionStats.coins -= item.price;
      collectionStats.extraBag[item.targetItemId] =
        (collectionStats.extraBag[item.targetItemId] || 0) + item.amount;
      sound.heal();
      dom.shopFeedback.textContent = `✓ ${item.name} comprado! Será adicionado à Mochila na próxima batalha.`;
    } else if (item.kind === "stone") {
      collectionStats.coins -= item.price;
      collectionStats.stones += item.amount;
      sound.heal();
      dom.shopFeedback.textContent = `✓ +1 Pedra Evolutiva adquirida! Use-a no Laboratório de Evolução.`;
    } else if (item.kind === "training") {
      if (collectionStats.trainingLevel >= item.maxLevel) return;
      collectionStats.coins -= item.price;
      collectionStats.trainingLevel += 1;
      sound.hitSuper();
      dom.shopFeedback.textContent = `✓ Treino elevado para Nível ${collectionStats.trainingLevel}! Toda equipe ficou mais forte.`;
    } else if (item.kind === "capsule") {
      const unlocked = unlockNextBalancedAnimal();
      if (!unlocked) return;
      collectionStats.coins -= item.price;
      lastUnlockedAnimalId = unlocked.id;
      sound.victory();
      dom.shopFeedback.textContent = `🎉 Cápsula aberta! Você conquistou #${unlocked.number} ${unlocked.name} (${unlocked.species})!`;
    }

    saveCollectionStats();
    renderShop();
    if (!dom.hubScreen.hidden) renderHub();
  }

  // ========================================================================
  // Laboratório de Evolução
  // ========================================================================
  function openEvolution() {
    sound.click();
    const unlocked = CREATURES.filter((c) => isAnimalUnlocked(c.id));
    if (!unlocked.some((c) => c.id === selectedEvoId) && unlocked.length > 0) {
      selectedEvoId = unlocked[0].id;
    }
    dom.evolutionModal.hidden = false;
    renderEvolution();
  }

  function closeEvolution() {
    if (dom.evolutionModal.hidden) return;
    sound.back();
    dom.evolutionModal.hidden = true;
    if (!dom.hubScreen.hidden) renderHub();
  }

  function renderEvolution() {
    updateGlobalCounters();
    const unlocked = CREATURES.filter((c) => isAnimalUnlocked(c.id));

    dom.evoGrid.innerHTML = "";
    unlocked.forEach((animal) => {
      const st = getAnimalStage(animal.id);
      const stageMeta = EVOLUTION_STAGES[st];
      const stats = getEvolvedStats(animal, st, collectionStats.trainingLevel);

      const card = document.createElement("button");
      card.type = "button";
      card.className = `animal-card${animal.id === selectedEvoId ? " selected" : ""}`;
      card.innerHTML = `
        <div class="animal-card-top">
          <span>Nv.${stats.level}</span>
          <span class="evo-stage-pill stage-${st}">${stageMeta.label}</span>
        </div>
        <div class="animal-card-svg">${namespaceSvg(animal.svg, `evo-${animal.id}`)}</div>
        <div class="animal-card-name">${animal.name}</div>
        <span class="type-pill type-${animal.type}">${animal.type}</span>
      `;
      card.addEventListener("click", () => {
        sound.click();
        selectedEvoId = animal.id;
        renderEvolution();
      });
      dom.evoGrid.appendChild(card);
    });

    const selected =
      unlocked.find((c) => c.id === selectedEvoId) || unlocked[0];
    if (selected) {
      renderEvolutionDetail(selected);
    }
  }

  function renderEvolutionDetail(animal) {
    const currentStage = getAnimalStage(animal.id);
    const currentStats = getEvolvedStats(
      animal,
      currentStage,
      collectionStats.trainingLevel
    );

    if (currentStage >= 3) {
      dom.evoDetail.innerHTML = `
        <div class="detail-hero">
          <div class="detail-svg">${namespaceSvg(animal.svg, `evomax-${animal.id}`)}</div>
          <div class="detail-meta">
            <span class="evo-stage-pill stage-3">👑 Forma Suprema</span>
            <div class="detail-name">${animal.name}</div>
            <div class="detail-species">Nível ${currentStats.level} • Evolução Máxima!</div>
            <span class="type-pill type-${animal.type}">${animal.type}</span>
          </div>
        </div>
        <div class="evo-stat-diff">
          <div class="evo-diff-chip"><span>HP</span><span>${currentStats.maxHp}</span></div>
          <div class="evo-diff-chip"><span>ATQ</span><span>${currentStats.attack}</span></div>
          <div class="evo-diff-chip"><span>DEF</span><span>${currentStats.defense}</span></div>
          <div class="evo-diff-chip"><span>VEL</span><span>${currentStats.speed}</span></div>
        </div>
        <p class="detail-lore">🌟 Este animal atingiu o auge de seu poder! Todos os seus golpes recebem +${currentStats.movePowerBonus} de poder base.</p>
        <button type="button" class="detail-cta-btn" id="evo-battle-btn">
          ⚔️ Batalhar com ${animal.name} 👑
        </button>
      `;

      document.getElementById("evo-battle-btn").addEventListener("click", () => {
        sound.click();
        dom.evolutionModal.hidden = true;
        startBattle(animal.id);
      });
      return;
    }

    const nextStage = currentStage + 1;
    const nextMeta = EVOLUTION_STAGES[nextStage];
    const nextStats = getEvolvedStats(
      animal,
      nextStage,
      collectionStats.trainingLevel
    );

    const canCoins = collectionStats.coins >= nextMeta.coinCost;
    const canStone = collectionStats.stones >= nextMeta.stoneCost;

    dom.evoDetail.innerHTML = `
      <div class="evo-compare">
        <div class="evo-box">
          <div class="evo-box-svg stage-${currentStage}">${namespaceSvg(animal.svg, `evocur-${animal.id}`)}</div>
          <span class="evo-stage-pill stage-${currentStage}">${currentStats.stageLabel}</span>
          <small>Nv. ${currentStats.level}</small>
        </div>
        <span class="evo-arrow" aria-hidden="true">➔</span>
        <div class="evo-box">
          <div class="evo-box-svg stage-${nextStage}">${namespaceSvg(animal.svg, `evonext-${animal.id}`)}</div>
          <span class="evo-stage-pill stage-${nextStage}">${nextStats.stageLabel}</span>
          <small>Nv. ${nextStats.level}</small>
        </div>
      </div>

      <div class="evo-stat-diff">
        <div class="evo-diff-chip">
          <span>HP</span>
          <span class="evo-gain">${currentStats.maxHp} → ${nextStats.maxHp}</span>
        </div>
        <div class="evo-diff-chip">
          <span>ATQ</span>
          <span class="evo-gain">${currentStats.attack} → ${nextStats.attack}</span>
        </div>
        <div class="evo-diff-chip">
          <span>DEF</span>
          <span class="evo-gain">${currentStats.defense} → ${nextStats.defense}</span>
        </div>
        <div class="evo-diff-chip">
          <span>VEL</span>
          <span class="evo-gain">${currentStats.speed} → ${nextStats.speed}</span>
        </div>
      </div>

      <p class="detail-lore">
        Evoluir para <strong>${nextMeta.label}</strong> aumenta todos os atributos e adiciona
        <strong>+${nextMeta.movePowerBonus} de poder</strong> em todos os golpes de ${animal.name}!
      </p>

      <div class="evo-actions-stack">
        <button
          type="button"
          class="evo-action-btn evo-btn-coins"
          id="evolve-coins-btn"
          ${canCoins ? "" : "disabled"}
        >
          ✨ Evoluir com Moedas (🪙 ${nextMeta.coinCost})
        </button>
        <button
          type="button"
          class="evo-action-btn evo-btn-stone"
          id="evolve-stone-btn"
          ${canStone ? "" : "disabled"}
        >
          💎 Evoluir com Pedra Evolutiva (${nextMeta.stoneCost}x)
        </button>
      </div>
    `;

    document
      .getElementById("evolve-coins-btn")
      .addEventListener("click", () => evolveAnimal(animal.id, "coins"));
    document
      .getElementById("evolve-stone-btn")
      .addEventListener("click", () => evolveAnimal(animal.id, "stone"));
  }

  function evolveAnimal(animalId, paymentType) {
    const currentStage = getAnimalStage(animalId);
    if (currentStage >= 3) return;
    const nextStage = currentStage + 1;
    const nextMeta = EVOLUTION_STAGES[nextStage];

    if (paymentType === "coins") {
      if (collectionStats.coins < nextMeta.coinCost) return;
      collectionStats.coins -= nextMeta.coinCost;
    } else {
      if (collectionStats.stones < nextMeta.stoneCost) return;
      collectionStats.stones -= nextMeta.stoneCost;
    }

    collectionStats.evolutions[animalId] = nextStage;
    saveCollectionStats();
    sound.victory();
    renderEvolution();
    if (!dom.hubScreen.hidden) renderHub();
  }

  // ========================================================================
  // Coleção de Animais (Abas: Catálogo Geral & Classes/Regiões)
  // ========================================================================
  let activeCollectionTab = "catalog";
  let activeClassFilter = "Todas";
  let activeRegionFilter = "Todas";

  function switchCollectionTab(tabName) {
    activeCollectionTab = tabName;
    dom.collectionTabs.querySelectorAll(".collection-tab-btn").forEach((btn) => {
      const isTarget = btn.dataset.tab === tabName;
      btn.classList.toggle("active", isTarget);
      btn.setAttribute("aria-selected", String(isTarget));
    });

    dom.collectionTabCatalog.hidden = tabName !== "catalog";
    dom.collectionTabClasses.hidden = tabName !== "classes";

    if (tabName === "classes") {
      renderClassesDirectory();
    } else {
      renderCollection();
    }
  }

  function renderClassesDirectory() {
    updateGlobalCounters();

    const classKeys = ["Todas", ...Object.keys(ANIMAL_CLASSES)];
    dom.classFilterPills.innerHTML = classKeys
      .map((key) => {
        const meta = ANIMAL_CLASSES[key];
        const label = meta ? `${meta.icon} ${meta.name}` : "Todas";
        return `<button type="button" class="filter-pill${activeClassFilter === key ? " active" : ""}" data-class="${key}">${label}</button>`;
      })
      .join("");

    const regionKeys = ["Todas", ...Object.keys(REGIONS)];
    dom.regionFilterPills.innerHTML = regionKeys
      .map((key) => {
        const meta = REGIONS[key];
        const label = meta ? `${meta.icon} ${meta.name}` : "Todas";
        return `<button type="button" class="filter-pill${activeRegionFilter === key ? " active" : ""}" data-region="${key}">${label}</button>`;
      })
      .join("");

    const filtered = CREATURES.filter((c) => {
      const matchClass =
        activeClassFilter === "Todas" || c.animalClass === activeClassFilter;
      const matchRegion =
        activeRegionFilter === "Todas" || c.region === activeRegionFilter;
      return matchClass && matchRegion;
    });

    const classDesc =
      activeClassFilter !== "Todas" && ANIMAL_CLASSES[activeClassFilter]
        ? ` • ${ANIMAL_CLASSES[activeClassFilter].description}`
        : "";
    const regionDesc =
      activeRegionFilter !== "Todas" && REGIONS[activeRegionFilter]
        ? ` • ${REGIONS[activeRegionFilter].description}`
        : "";

    dom.classesSummaryStrip.textContent = `Exibindo ${filtered.length} de ${CREATURES.length} animais${classDesc}${regionDesc}`;

    dom.classesDirectoryGrid.innerHTML = "";
    filtered.forEach((animal) => {
      const unlocked = isAnimalUnlocked(animal.id);
      const clsMeta = ANIMAL_CLASSES[animal.animalClass] || {
        icon: "🏷️",
        color: "#556",
      };
      const regMeta = REGIONS[animal.region] || { icon: "🗺️", color: "#556" };

      const card = document.createElement("div");
      card.className = `dir-card${unlocked ? "" : " is-locked"}`;
      card.innerHTML = `
        <div class="dir-card-svg">${namespaceSvg(animal.svg, `dir-${animal.id}`)}</div>
        <div class="dir-card-info">
          <div class="dir-card-header">
            <span class="dir-card-name">${animal.name}</span>
            <span class="dir-card-num">#${animal.number} ${unlocked ? "✓" : "🔒"}</span>
          </div>
          <span class="dir-card-species">${animal.species}</span>
          <div class="dir-badges-row">
            <span class="class-badge" style="background:${clsMeta.color}">${clsMeta.icon} ${animal.animalClass}</span>
            <span class="region-badge" style="background:${regMeta.color}">${regMeta.icon} ${animal.region}</span>
            <span class="type-pill type-${animal.type}">${animal.type}</span>
          </div>
        </div>
      `;
      dom.classesDirectoryGrid.appendChild(card);
    });
  }

  function openCollection(focusId = null) {
    sound.click();
    if (focusId) {
      activeCollectionTab = "catalog";
      selectedAnimalId = focusId;
      collectionFilter = "Todos";
    } else {
      const activePlayer = getActivePlayer();
      if (activePlayer) {
        selectedAnimalId = activePlayer.id;
      }
    }
    dom.collectionModal.hidden = false;
    switchCollectionTab(activeCollectionTab);
  }

  function closeCollection() {
    if (dom.collectionModal.hidden) return;
    sound.back();
    dom.collectionModal.hidden = true;
  }

  function renderCollection() {
    updateGlobalCounters();

    dom.collectionFilters.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.classList.toggle("active", pill.dataset.filter === collectionFilter);
    });

    const filtered =
      collectionFilter === "Todos"
        ? CREATURES
        : CREATURES.filter((c) => c.type === collectionFilter);

    if (!filtered.some((c) => c.id === selectedAnimalId) && filtered.length > 0) {
      selectedAnimalId = filtered[0].id;
    }

    dom.collectionGrid.innerHTML = "";
    filtered.forEach((animal) => {
      const unlocked = isAnimalUnlocked(animal.id);
      const st = getAnimalStage(animal.id);
      const badge = unlocked ? EVOLUTION_STAGES[st]?.badge : "";
      const inPlayerTeam =
        !dom.battleScreen.hidden &&
        state.playerTeam.some((p) => p.id === animal.id);
      const isSeen = Boolean(collectionStats.seen[animal.id]);

      let badgeHtml = `<span class="card-badge locked">🔒 Bloqueado</span>`;
      if (inPlayerTeam) {
        badgeHtml = `<span class="card-badge in-team">Na Equipe</span>`;
      } else if (unlocked) {
        badgeHtml = `<span class="card-badge discovered">${st > 1 ? EVOLUTION_STAGES[st].label : "Conquistado"}</span>`;
      } else if (isSeen) {
        badgeHtml = `<span class="card-badge locked">🔒 Visto</span>`;
      }

      const card = document.createElement("button");
      card.type = "button";
      card.className = `animal-card${unlocked ? "" : " locked"}${animal.id === selectedAnimalId ? " selected" : ""}`;
      card.innerHTML = `
        <div class="animal-card-top">
          <span>#${animal.number}</span>
          ${badgeHtml}
        </div>
        <div class="animal-card-svg">${namespaceSvg(animal.svg, `col-${animal.id}`)}</div>
        <div class="animal-card-name">${unlocked ? `${animal.name}${badge ? ` ${badge}` : ""}` : "???"}</div>
        <div class="animal-card-species">${unlocked ? animal.species : "Animal misterioso"}</div>
        <span class="type-pill type-${animal.type}">${animal.type}</span>
      `;
      card.addEventListener("click", () => {
        sound.click();
        selectedAnimalId = animal.id;
        renderCollection();
      });
      dom.collectionGrid.appendChild(card);
    });

    const selected =
      CREATURES.find((c) => c.id === selectedAnimalId) || filtered[0];
    if (selected) {
      renderCollectionDetail(selected);
    }
  }

  function renderCollectionDetail(animal) {
    const unlocked = isAnimalUnlocked(animal.id);
    const st = getAnimalStage(animal.id);
    const evoStats = getEvolvedStats(
      animal,
      st,
      collectionStats.trainingLevel
    );
    const wins = collectionStats.wins[animal.id] || 0;
    const statRows = [
      { label: "HP", val: evoStats.maxHp, max: 240, color: "#38c962" },
      { label: "ATQ", val: evoStats.attack, max: 145, color: "#eb5e28" },
      { label: "DEF", val: evoStats.defense, max: 135, color: "#3a7fe0" },
      { label: "VEL", val: evoStats.speed, max: 135, color: "#e0a800" },
    ];

    const statsHtml = statRows
      .map(
        (s) => `
      <div class="stat-row">
        <span>${s.label}</span>
        <div class="stat-bar-track">
          <div class="stat-bar-fill" style="width:${unlocked ? Math.min(100, Math.round((s.val / s.max) * 100)) : 0}%; background:${s.color}"></div>
        </div>
        <span>${unlocked ? s.val : "??"}</span>
      </div>
    `
      )
      .join("");

    const movesHtml = animal.moves
      .map((moveId) => {
        const m = MOVES[moveId];
        const pwr = m.power + evoStats.movePowerBonus;
        return `
          <div class="detail-move-chip">
            <strong>${unlocked ? m.name : "???"}</strong>
            <span>${unlocked ? `${m.type} • Pod ${pwr} • PP ${m.maxPp}` : "Golpe oculto"}</span>
          </div>
        `;
      })
      .join("");

    const lockBanner = unlocked
      ? ""
      : `<div class="detail-lock-note">🔒 Conquiste este animal vencendo batalhas ou acumulando 100 XP!</div>`;

    const clsMeta = ANIMAL_CLASSES[animal.animalClass] || { icon: "🏷️", color: "#556" };
    const regMeta = REGIONS[animal.region] || { icon: "🗺️", color: "#556" };

    dom.collectionDetail.innerHTML = `
      <div class="detail-hero">
        <div class="detail-svg${unlocked ? "" : " locked"}">${namespaceSvg(animal.svg, `det-${animal.id}`)}</div>
        <div class="detail-meta">
          <span class="detail-number">#${animal.number} • Nv.${unlocked ? evoStats.level : "??"} • Vitórias: ${wins}</span>
          <div class="detail-name">${unlocked ? `${animal.name}${evoStats.badge ? ` ${evoStats.badge}` : ""}` : "???"}</div>
          <div class="detail-species">${unlocked ? animal.species : "Espécie desconhecida"}</div>
          <div class="detail-tags-row">
            <span class="type-pill type-${animal.type}">${animal.type}</span>
            <span class="class-badge" style="background:${clsMeta.color}">${clsMeta.icon} ${animal.animalClass}</span>
            <span class="region-badge" style="background:${regMeta.color}">${regMeta.icon} ${animal.region}</span>
          </div>
        </div>
      </div>
      ${lockBanner}
      <p class="detail-lore">${unlocked ? animal.lore : "Continue batalhando para desbloquear as informações, atributos e golpes deste animal."}</p>
      <div class="detail-stats">${statsHtml}</div>
      <div class="detail-moves-title">Golpes Característicos</div>
      <div class="detail-moves-list">${movesHtml}</div>
      <button type="button" class="detail-cta-btn" id="battle-with-animal-btn" ${unlocked ? "" : "disabled"}>
        ${unlocked ? `⚔️ Iniciar Batalha com ${animal.name}` : "🔒 Conquiste para batalhar"}
      </button>
    `;

    const ctaBtn = document.getElementById("battle-with-animal-btn");
    if (unlocked) {
      ctaBtn.addEventListener("click", () => {
        sound.click();
        dom.collectionModal.hidden = true;
        startBattle(animal.id);
      });
    }
  }

  // ========================================================================
  // Inicialização e Reinício de Batalha
  // ========================================================================
  async function startBattle(leadId = null) {
    state.epoch += 1;
    const myEpoch = state.epoch;

    dom.resultModal.hidden = true;
    dom.hubScreen.hidden = true;
    dom.battleScreen.hidden = false;
    dom.commandDeck.hidden = false;
    dom.turnIndicator.hidden = false;
    dom.homeBtn.hidden = false;

    const { playerTeam, enemyTeam } = createBalancedTeams(
      leadId,
      getUnlockedIds(),
      collectionStats.evolutions,
      collectionStats.trainingLevel
    );
    state.playerTeam = playerTeam;
    state.enemyTeam = enemyTeam;
    state.playerIndex = 0;
    state.enemyIndex = 0;

    // Aplica itens extras comprados na Loja e limpa reserva consumida
    state.inventory = ITEMS.map((item) => {
      const extra = collectionStats.extraBag[item.id] || 0;
      return { ...item, qty: item.initialQty + extra };
    });
    collectionStats.extraBag = { pocao: 0, superPocao: 0, elixir: 0 };
    saveCollectionStats();

    state.turn = 1;
    state.busy = true;
    state.gameOver = false;
    state.forcedSwitch = false;

    markAnimalsSeen([...playerTeam, ...enemyTeam]);
    updateTurnBadge();
    updateSoundButton();
    updateHud("player");
    updateHud("enemy");
    renderSprite("player", "anim-enter");
    renderSprite("enemy", "anim-enter");
    showMenu("main");

    await say(
      `Um treinador rival apareceu e enviou ${getActiveEnemy().name}!`,
      700
    );
    if (state.epoch !== myEpoch) return;

    sound.switchCreature();
    await say(`Vai, ${getActivePlayer().name}! Hora da batalha!`, 650);
    if (state.epoch !== myEpoch) return;

    state.busy = false;
    refreshActionLocks();
    setStaticPrompt(`O que ${getActivePlayer().name} fará?`);
  }

  // ========================================================================
  // Eventos da Interface e Teclado
  // ========================================================================
  function bindEvents() {
    dom.homeBtn.addEventListener("click", () => {
      sound.back();
      showHub();
    });

    dom.hubStartBattleBtn.addEventListener("click", () => {
      sound.click();
      startBattle();
    });
    dom.hubShopBtn.addEventListener("click", openShop);
    dom.hubEvoBtn.addEventListener("click", openEvolution);
    dom.hubCollectionBtn.addEventListener("click", () => openCollection());

    dom.closeShopBtn.addEventListener("click", closeShop);
    dom.shopModal.addEventListener("click", (e) => {
      if (e.target === dom.shopModal) closeShop();
    });

    dom.closeEvoBtn.addEventListener("click", closeEvolution);
    dom.evolutionModal.addEventListener("click", (e) => {
      if (e.target === dom.evolutionModal) closeEvolution();
    });

    dom.collectionBtn.addEventListener("click", () => openCollection());
    dom.closeCollectionBtn.addEventListener("click", closeCollection);
    dom.collectionModal.addEventListener("click", (e) => {
      if (e.target === dom.collectionModal) closeCollection();
    });
    dom.collectionFilters.addEventListener("click", (e) => {
      const pill = e.target.closest(".filter-pill");
      if (!pill) return;
      sound.click();
      collectionFilter = pill.dataset.filter;
      renderCollection();
    });
    dom.collectionTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".collection-tab-btn");
      if (!btn) return;
      sound.click();
      switchCollectionTab(btn.dataset.tab);
    });
    dom.classFilterPills.addEventListener("click", (e) => {
      const pill = e.target.closest(".filter-pill");
      if (!pill) return;
      sound.click();
      activeClassFilter = pill.dataset.class;
      renderClassesDirectory();
    });
    dom.regionFilterPills.addEventListener("click", (e) => {
      const pill = e.target.closest(".filter-pill");
      if (!pill) return;
      sound.click();
      activeRegionFilter = pill.dataset.region;
      renderClassesDirectory();
    });

    dom.resultPlayAgainBtn.addEventListener("click", () => {
      sound.click();
      startBattle();
    });
    dom.resultCollectionBtn.addEventListener("click", () => {
      dom.resultModal.hidden = true;
      openCollection(lastUnlockedAnimalId);
    });
    dom.resultHomeBtn.addEventListener("click", () => {
      sound.back();
      showHub();
    });

    dom.muteBtn.addEventListener("click", () => {
      sound.toggleMute();
      updateSoundButton();
    });

    dom.dialogBox.addEventListener("click", requestDialogSkip);

    dom.mainMenu.addEventListener("click", (e) => {
      const btn = e.target.closest(".action-btn");
      if (!btn || btn.disabled) return;

      const action = btn.dataset.action;
      sound.click();

      if (action === "fight") showMenu("moves");
      if (action === "bag") showMenu("bag");
      if (action === "team") showMenu("team");
      if (action === "restart") startBattle();
    });

    document.querySelectorAll(".back-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.disabled) return;
        sound.back();
        showMenu("main");
        if (!state.gameOver && !state.busy) {
          setStaticPrompt(`O que ${getActivePlayer().name} fará?`);
        }
      });
    });

    document.addEventListener("keydown", (e) => {
      if (!dom.shopModal.hidden) {
        if (e.key === "Escape") closeShop();
        return;
      }
      if (!dom.evolutionModal.hidden) {
        if (e.key === "Escape") closeEvolution();
        return;
      }
      if (!dom.collectionModal.hidden) {
        if (e.key === "Escape") closeCollection();
        return;
      }
      if (!dom.resultModal.hidden) {
        if (e.key === "Escape") dom.resultModal.hidden = true;
        return;
      }

      if (e.key === " " || e.key === "Enter") {
        if (!dom.battleScreen.hidden && state.busy) {
          e.preventDefault();
          requestDialogSkip();
        }
      } else if (e.key.toLowerCase() === "c") {
        openCollection();
      } else if (e.key.toLowerCase() === "m") {
        sound.toggleMute();
        updateSoundButton();
      } else if (
        e.key === "Escape" &&
        !dom.battleScreen.hidden &&
        !state.busy &&
        !state.forcedSwitch
      ) {
        if (dom.mainMenu.hidden) {
          sound.back();
          showMenu("main");
        }
      }
    });
  }

  bindEvents();
  updateSoundButton();
  showHub();
})();
