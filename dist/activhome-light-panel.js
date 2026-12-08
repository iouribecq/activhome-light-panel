// Activhome Light Panel - v0.3.1 (no-build, dependency-free)
// Type: custom:activhome-light-panel
//
// CHANGELOG v0.3.1:
// - CORRECTIF: éditeur visuel vide avec les versions récentes de Home Assistant.
//   HA peut appeler setConfig() avant d'insérer l'éditeur dans la page : la zone de
//   dessin (shadowRoot) n'existait pas encore, le rendu échouait sans bruit et n'était
//   jamais retenté. La zone de dessin est désormais créée dès la construction.
// - CORRECTIF INSTALLATION: hacs.json enregistré sans BOM (caractère invisible en tête
//   de fichier) ; HACS refusait la mise à jour (« missing the hacs.json file »).
//
// v0.3.0:
// - Native-like responsive actions sizing (keeps text size; compacts play/power buttons on narrow cards)
//
// v0.2.9:
// - Adds optional font_size (editor dropdown, empty => default 20px)
// - Adds optional accent_color (only used by neon_glow + primary_* styles)
// - Keeps HA native ha-form pickers (stable)
// - Keeps optional Theme dropdown applied on ha-card only
//
// Config:
//   entity (required): light.xxx
//   name (optional)
//   play_script (optional): script.xxx (entity)
//   navigation_path (optional): /dashboard/0
//   tap_action (optional): HA native ui_action (we only use action=navigate + navigation_path)
//   theme (optional): HA theme name (applies theme vars to this card only)
//   style (optional): transparent|transparent_vertical_stack|activhome|glass|dark_glass|solid|neon_pulse|neon_glow|primary_breathe|primary_tint...
//   font_size (optional): "16px".."24px" (empty => default 20px)
//   accent_color (optional): "#RRGGBB" (only used by neon_glow + primary_* styles)
//   card_style (optional): CSS injected into card (targets ha-card)
(() => {
  const YELLOW = "#FFCC00";

  function fireEvent(node, type, detail = {}, options = {}) {
    const event = new CustomEvent(type, {
      bubbles: options.bubbles ?? true,
      composed: options.composed ?? true,
      cancelable: options.cancelable ?? false,
      detail,
    });
    node.dispatchEvent(event);
    return event;
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  // --- Optional Home Assistant theme support -------------------------------
  function _getThemeVars(hass, themeName) {
    const themes = hass?.themes?.themes;
    if (!themes || !themeName) return null;
    const theme = themes[themeName];
    if (!theme) return null;

    // Theme structure can be flat or { modes: { light: {...}, dark: {...} } }
    if (theme.modes && (theme.modes.light || theme.modes.dark)) {
      const modeKey = hass.themes?.darkMode ? "dark" : "light";
      return theme.modes[modeKey] || theme.modes.light || theme.modes.dark || null;
    }
    return theme;
  }

  function _clearTheme(el, prevVars) {
    if (!el || !prevVars) return;
    Object.keys(prevVars).forEach((k) => {
      const cssVar = k.startsWith("--") ? k : `--${k}`;
      el.style.removeProperty(cssVar);
    });
  }

  function _applyTheme(el, hass, themeName, prevVars) {
    const vars = _getThemeVars(hass, themeName);
    if (!vars) return null;

    _clearTheme(el, prevVars);

    Object.entries(vars).forEach(([key, val]) => {
      const cssVar = key.startsWith("--") ? key : `--${key}`;
      el.style.setProperty(cssVar, String(val));
    });
    return vars;
  }
  // -------------------------------------------------------------------------

  function stylePresetCss(styleName) {
    const s = (styleName || "transparent").toLowerCase();
    switch (s) {
      case "activhome":
        return `
          ha-card {
            --mdc-icon-size: 0px;
            --ha-card-padding: 10px;

            padding: var(--ha-card-padding) !important;

            background-color: rgba(0,0,0,0.40);
            border: 1px solid rgba(255,255,255,0.15);

            border-radius: 16px;
            box-shadow: none;
          }`;

      case "glass":
        return `
          ha-card{
            --mdc-icon-size: 0px;
            --ha-card-padding: 10px;

            padding: var(--ha-card-padding) !important;

            background: rgba(255,255,255,0.10);
            border-radius: 16px;
            box-shadow: none;
            backdrop-filter: blur(10px);
            -webkit-backdrop-filter: blur(10px);
          }`;

      case "dark_glass":
        return `
          ha-card{
            --mdc-icon-size: 0px;
            --ha-card-padding: 10px;

            padding: var(--ha-card-padding) !important;
            border-radius: 16px;
            background: rgba(15, 15, 15, 0.55);
            box-shadow: 0 8px 20px rgba(0, 0, 0, 0.45);
            backdrop-filter: blur(8px);
            -webkit-backdrop-filter: blur(8px);
            border: 1px solid rgba(255, 255, 255, 0.12);
          }`;

      case "solid":
        return `
          ha-card{
            --mdc-icon-size: 0px;
            --ha-card-padding: 10px;

            padding: var(--ha-card-padding) !important;

            background: var(--card-background-color, rgba(0,0,0,0.2));
            border-radius: 16px;
            box-shadow: none;
          }`;

      case "transparent_vertical_stack":
        return `
          ha-card{
            background: none;
            box-shadow: none;
          }`;

      case "neon_pulse":
        // Intentionally NOT using accent_color (this style cycles multiple colors)
        return `
          ha-card {
            border-radius: 16px;
            background: rgba(10, 10, 10, 0.45);
            padding: 8px 10px;

            backdrop-filter: blur(8px) brightness(1.1);
            -webkit-backdrop-filter: blur(8px) brightness(1.1);

            border: 1px solid rgba(255, 0, 180, 0.4);

            box-shadow:
              0 0 12px rgba(255, 0, 180, 0.5),
              0 0 24px rgba(255, 0, 180, 0.3),
              0 8px 20px rgba(0, 0, 0, 0.4);

            animation: ah_neon_pulse 12s linear infinite;
            transition:
              box-shadow 0.4s ease,
              border-color 0.4s ease,
              background 0.4s ease;

            will-change: box-shadow, border-color;
          }

          @keyframes ah_neon_pulse {
            0% {
              border-color: rgba(255, 0, 180, 0.5);
              box-shadow:
                0 0 12px rgba(255, 0, 180, 0.6),
                0 0 24px rgba(255, 0, 180, 0.35),
                0 8px 20px rgba(0, 0, 0, 0.4);
            }
            25% {
              border-color: rgba(0, 180, 255, 0.5);
              box-shadow:
                0 0 12px rgba(0, 180, 255, 0.6),
                0 0 24px rgba(0, 180, 255, 0.35),
                0 8px 20px rgba(0, 0, 0, 0.4);
            }
            50% {
              border-color: rgba(0, 255, 120, 0.5);
              box-shadow:
                0 0 12px rgba(0, 255, 120, 0.6),
                0 0 24px rgba(0, 255, 120, 0.35),
                0 8px 20px rgba(0, 0, 0, 0.4);
            }
            75% {
              border-color: rgba(255, 140, 0, 0.5);
              box-shadow:
                0 0 12px rgba(255, 140, 0, 0.6),
                0 0 24px rgba(255, 140, 0, 0.35),
                0 8px 20px rgba(0, 0, 0, 0.4);
            }
            100% {
              border-color: rgba(255, 0, 180, 0.5);
              box-shadow:
                0 0 12px rgba(255, 0, 180, 0.6),
                0 0 24px rgba(255, 0, 180, 0.35),
                0 8px 20px rgba(0, 0, 0, 0.4);
            }
          }`;

      case "neon_glow":
        // Uses accent_color (if provided), else primary-color, else cyan fallback
        return `
          ha-card{
            --ah-accent: var(--ah-accent-color, var(--primary-color, #00ffff));

            border-radius: 16px;
            background: rgba(10, 10, 10, 0.45);
            padding: 8px 10px;

            backdrop-filter: blur(6px) brightness(1.1);
            -webkit-backdrop-filter: blur(6px) brightness(1.1);

            border: 1px solid color-mix(in oklab, var(--ah-accent) 55%, transparent);

            box-shadow:
              0 0 10px color-mix(in oklab, var(--ah-accent) 55%, transparent),
              0 0 20px color-mix(in oklab, var(--ah-accent) 35%, transparent),
              0 8px 20px rgba(0, 0, 0, 0.4);

            transition: box-shadow 0.3s ease;
          }

          ha-card:hover{
            box-shadow:
              0 0 14px color-mix(in oklab, var(--ah-accent) 70%, transparent),
              0 0 26px color-mix(in oklab, var(--ah-accent) 45%, transparent),
              0 10px 24px rgba(0, 0, 0, 0.45);
          }`;

      case "primary_breathe":
        // Uses accent_color (if provided), else primary-color
        return `
          ha-card{
            --ah-accent: var(--ah-accent-color, var(--primary-color));

            border-radius: 16px;

            background: linear-gradient(
              120deg,
              color-mix(in oklab, var(--ah-accent) 20%, rgba(12,12,12,0.55)),
              rgba(12,12,12,0.55)
            );

            padding: 8px 10px;

            backdrop-filter: blur(8px) saturate(115%);
            -webkit-backdrop-filter: blur(8px) saturate(115%);

            border: 1px solid color-mix(in oklab, var(--ah-accent) 60%, transparent);

            box-shadow:
              0 0 10px color-mix(in oklab, var(--ah-accent) 40%, transparent),
              0 8px 20px rgba(0, 0, 0, 0.40);

            transition: box-shadow 0.25s ease, border-color 0.25s ease, background 0.25s ease;

            animation: ah_breathe 5.5s ease-in-out infinite;
            will-change: transform, box-shadow;
            transform: translateZ(0);
          }

          @keyframes ah_breathe {
            0% {
              box-shadow:
                0 0 10px color-mix(in oklab, var(--ah-accent) 40%, transparent),
                0 8px 20px rgba(0, 0, 0, 0.40);
              transform: translateZ(0) scale(1.00);
            }
            50% {
              box-shadow:
                0 0 18px color-mix(in oklab, var(--ah-accent) 65%, transparent),
                0 10px 24px rgba(0, 0, 0, 0.42);
              transform: translateZ(0) scale(1.01);
            }
            99.999% {
              box-shadow:
                0 0 10px color-mix(in oklab, var(--ah-accent) 40%, transparent),
                0 8px 20px rgba(0, 0, 0, 0.40);
              transform: translateZ(0) scale(1.00);
            }
            100% {
              box-shadow:
                0 0 10px color-mix(in oklab, var(--ah-accent) 40%, transparent),
                0 8px 20px rgba(0, 0, 0, 0.40);
              transform: translateZ(0) scale(1.00);
            }
          }`;

      case "primary_tint":
        // Uses accent_color (if provided), else primary-color
        return `
          ha-card{
            --ah-accent: var(--ah-accent-color, var(--primary-color));

            border-radius: 16px;

            background: linear-gradient(
              120deg,
              color-mix(in oklab, var(--ah-accent) 18%, rgba(12,12,12,0.55)),
              rgba(12,12,12,0.55)
            );

            padding: 8px 10px;

            backdrop-filter: blur(8px) saturate(115%);
            -webkit-backdrop-filter: blur(8px) saturate(115%);

            border: 1px solid color-mix(in oklab, var(--ah-accent) 65%, transparent);

            box-shadow:
              0 0 12px color-mix(in oklab, var(--ah-accent) 45%, transparent),
              0 8px 20px rgba(0, 0, 0, 0.40);

            transition:
              box-shadow 0.25s ease,
              border-color 0.25s ease,
              background 0.25s ease;
          }

          ha-card:hover{
            box-shadow:
              0 0 16px color-mix(in oklab, var(--ah-accent) 60%, transparent),
              0 10px 24px rgba(0, 0, 0, 0.42);

            border-color: color-mix(in oklab, var(--ah-accent) 80%, transparent);
          }`;

      case "transparent":
      default:
        return `
          ha-card{
            --mdc-icon-size: 0px;
            --ha-card-padding: 10px;

            padding: var(--ha-card-padding) !important;

            background: none;
            box-shadow: none;
          }`;
    }
  }

  class ActivhomeLightPanel extends HTMLElement {
    set hass(hass) {
      this._hass = hass;
      this._render();
    }

    setConfig(config) {
      if (!config || !config.entity) {
        throw new Error("activhome-light-panel: 'entity' is required");
      }
      const style = config.style ?? config.variant ?? "transparent";
      this._config = { ...config, style };
      this._render();
    }

    getCardSize() {
      return 1;
    }

    connectedCallback() {
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      this._render();

      // Responsive actions sizing (native-like): keep text size, compact only action buttons on narrow cards.
      if (!this._roActions) {
        this._roActions = new ResizeObserver(() => this._applyResponsiveActions());
        this._roActions.observe(this);
      }
      this._applyResponsiveActions();
    }

    disconnectedCallback() {
      if (this._roActions) {
        this._roActions.disconnect();
        this._roActions = null;
      }
    }

    _applyResponsiveActions() {
      const w = this.getBoundingClientRect().width || 0;

      // Defaults (desktop / iPad Pro)
      let actionW = 60;
      let gap = 6;
      let icon = 32;

      // iPad 3 columns / medium
      if (w > 0 && w < 520) {
        actionW = 52;
        gap = 5;
        icon = 28;
      }

      // Very narrow (phone)
      if (w > 0 && w < 420) {
        actionW = 44; // keep tap target acceptable
        gap = 4;
        icon = 24;
      }

      this.style.setProperty("--ah-action-w", `${actionW}px`);
      this.style.setProperty("--ah-action-gap", `${gap}px`);
      this.style.setProperty("--ah-action-icon", `${icon}px`);
    }

    _stateObj() {
      return this._hass?.states?.[this._config?.entity];
    }

    _scriptObj() {
      const s = this._config?.play_script;
      if (!s) return undefined;
      return this._hass?.states?.[s];
    }

    _openMoreInfo(entityId) {
      fireEvent(this, "hass-more-info", { entityId });
    }

    _navigate(path) {
      if (!path) return;
      history.pushState(null, "", path);
      window.dispatchEvent(new Event("location-changed"));
    }

    _toggleLight() {
      this._hass.callService("homeassistant", "toggle", { entity_id: this._config.entity });
    }

    _playScript() {
      const scriptEntity = this._config.play_script;
      if (!scriptEntity) return;
      this._hass.callService("script", "turn_on", { entity_id: scriptEntity });
    }

    _render() {
      if (!this.shadowRoot || !this._config) return;

      const hass = this._hass;
      const stateObj = hass && this._stateObj();
      const scriptObj = hass && this._scriptObj();

      const name =
        this._config.name ||
        (stateObj && (stateObj.attributes.friendly_name || "")) ||
        this._config.entity;

      const lightOn = stateObj?.state === "on";
      const scriptRunning = scriptObj?.state === "on";

      const hasPlay = !!(this._config.play_script && String(this._config.play_script).trim());
      const cols = hasPlay ? "48px 1fr var(--ah-action-w) var(--ah-action-w)" : "48px 1fr var(--ah-action-w)";

      const presetCss = stylePresetCss(this._config.style);
      const customCss = this._config.card_style ? `\n/* card_style */\n${this._config.card_style}\n` : "";

      this.shadowRoot.innerHTML = `
        <style>
          :host { display:block; --ah-action-w: 60px; --ah-action-gap: 6px; --ah-action-icon: 32px; }
          ha-card{
            padding:0;
            --ha-card-border-width:0px;
            color: var(--primary-text-color);    
          }
          ${presetCss}
          ${customCss}

          .row{
            display:grid;
            grid-template-columns:${cols};
            align-items:center;
            column-gap: var(--ah-action-gap);
            height:50px;
          }
          button{ font: inherit; }

          .iconBtn{
            height:50px; width:48px;
            display:flex; align-items:center; justify-content:center;
            background:none; border:none; padding:0;
            cursor:pointer;
          }
          ha-state-icon{ --mdc-icon-size:32px; }

          .nameBtn{
            height:50px;
            background:none; border:none;
            padding:0 0 0 4px;
            text-align:left;
            min-width:0;
            display:flex; align-items:center;
            cursor:pointer;
          }
          .name{
            font-size: var(
              --ah-font-size,
              var(
                --ha-font-size-m,
                var(--paper-font-body1_-_font-size, 20px)
              )
            );
            font-weight: var(
              --ha-font-weight-normal,
              var(--paper-font-body1_-_font-weight, 500)
            );
            white-space:nowrap;
            overflow:hidden;
            text-overflow:ellipsis;
            width:100%;
            color: var(--primary-text-color);
          }

          .actionBtn{
            height:50px; width:var(--ah-action-w);
            display:flex; align-items:center; justify-content:center;
            background:none; border:none; padding:0;
            cursor:pointer;
            border-radius:10px;
            transition: background-color 120ms ease;
            color: var(--primary-text-color);

          }
          .actionBtn:hover{ background: rgba(255,255,255,0.12); }
          .actionBtn:active{ background: rgba(255,255,255,0.18); }
          .actionBtn[disabled]{ cursor: default; opacity: 0.35; }
          
          /* ✅ iOS/tactile : feedback au tap conservé, sans effet stroboscope */
          @media (hover: none) and (pointer: coarse) {
            .actionBtn,
            .iconBtn,
            .nameBtn {
              transition: none !important; /* supprime la source du flash iOS */
            }
            
            /* iOS : empêche le hover "collé" après tap */
            .actionBtn:hover,
            .iconBtn:hover,
            .nameBtn:hover {
              background: none !important;
            }
        
          /* Feedback "pressed" stable (pas de color-mix) */
            .actionBtn:active,
            .iconBtn:active,
            .nameBtn:active {
              background: rgba(255, 255, 255, 0.10) !important;
            }
          }

          ha-icon{ --mdc-icon-size: var(--ah-action-icon); color: currentColor; }
          .playRunning ha-icon{ color: ${YELLOW}; }
        </style>

        <ha-card>
          <div class="row">
            <button class="iconBtn" id="iconBtn" aria-label="More info"></button>

            <button class="nameBtn" id="nameBtn" aria-label="Navigate or more-info">
              <span class="name">${escapeHtml(name)}</span>
            </button>

            ${hasPlay ? `
            <button class="actionBtn ${scriptRunning ? "playRunning" : ""}" id="playBtn" aria-label="Play">
              <ha-icon icon="mdi:play"></ha-icon>
            </button>
            ` : ""}

            <button class="actionBtn" id="powerBtn" aria-label="Power">
              <ha-icon icon="mdi:power-standby"></ha-icon>
            </button>
          </div>
        </ha-card>
      `;

      const cardEl = this.shadowRoot.querySelector("ha-card");

      // Apply optional HA theme (no effect when theme is unset)
      const themeName = (this._config.theme || "").trim();
      if (cardEl) {
        if (themeName) {
          this._appliedThemeVars = _applyTheme(cardEl, hass, themeName, this._appliedThemeVars);
        } else if (this._appliedThemeVars) {
          _clearTheme(cardEl, this._appliedThemeVars);
          this._appliedThemeVars = null;
        }

        // Font size: default is 20px (even if HA defines --ha-font-size-m)
        const fs = (this._config.font_size || "").trim();
        cardEl.style.setProperty("--ah-font-size", fs || "20px");


        // Optional accent color (only used by neon_glow + primary_* styles)
        const acc = (this._config.accent_color || "").trim();
        if (acc) cardEl.style.setProperty("--ah-accent-color", acc);
        else cardEl.style.removeProperty("--ah-accent-color");
      }

      const iconHost = this.shadowRoot.getElementById("iconBtn");
      iconHost.innerHTML = `<ha-state-icon></ha-state-icon>`;
      const stateIcon = iconHost.querySelector("ha-state-icon");
      if (stateIcon && hass && stateObj) {
        stateIcon.hass = hass;
        stateIcon.stateObj = stateObj;
        stateIcon.style.color = lightOn ? YELLOW : "var(--primary-text-color)";
      }

      this.shadowRoot.getElementById("iconBtn")?.addEventListener("click", () => {
        this._openMoreInfo(this._config.entity);
      });

      this.shadowRoot.getElementById("nameBtn")?.addEventListener("click", () => {
        // ✅ Optional HA native action (we only support navigate here)
        const ta = this._config.tap_action;
        if (ta && typeof ta === "object") {
          const action = String(ta.action || "").toLowerCase();
          if (action === "navigate") {
            const p = String(ta.navigation_path || "").trim();
            if (p) {
              this._navigate(p);
              return;
            }
          }
        }

        // ✅ Backward-compatible behavior (unchanged)
        const path = (this._config.navigation_path || "").trim();
        if (path) this._navigate(path);
        else this._openMoreInfo(this._config.entity);
      });

      if (hasPlay) {
        this.shadowRoot.getElementById("playBtn")?.addEventListener("click", () => {
          this._playScript();
        });
      }

      this.shadowRoot.getElementById("powerBtn")?.addEventListener("click", () => {
        this._toggleLight();
      });


      // Ensure responsive variables are applied after DOM render
      this._applyResponsiveActions?.();
    }

    static getConfigElement() {
      return document.createElement("activhome-light-panel-editor");
    }

    static getStubConfig() {
      return {
        type: "custom:activhome-light-panel",
        entity: "light.example",
        play_script: "script.example",
        navigation_path: "",
        theme: "",
        style: "transparent",
        font_size: "",
        accent_color: "",
      };
    }
  }

  class ActivhomeLightPanelEditor extends HTMLElement {
    constructor() {
      super();
      // v0.3.1 : zone de dessin créée tout de suite, quel que soit l'ordre d'appel de HA
      this.attachShadow({ mode: "open" });
    }

    set hass(hass) {
      this._hass = hass;
      if (this._form) this._form.hass = hass;

      // Refresh theme list in dropdown when HA themes become available/updated
      if (this._schema) {
        const themeNames = Object.keys(this._hass?.themes?.themes || {}).sort((a, b) => a.localeCompare(b));
        const themeField = this._schema.find((f) => f.name === "theme");
        if (themeField && themeField.selector?.select) {
          themeField.selector.select.options = [{ label: "Aucun", value: "" }].concat(
            themeNames.map((t) => ({ label: t, value: t }))
          );
        }
        if (this._form) this._form.schema = this._schema;
      }
    }

    setConfig(config) {
      const style = config.style ?? config.variant ?? "transparent";
      this._config = { ...config, style };
      this._ensureRendered();
      this._setFormDataFromConfig();
    }

    connectedCallback() {
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      this._ensureRendered();
      this._setFormDataFromConfig();
    }

    _ensureRendered() {
      if (this._rendered) return;
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      this._rendered = true;

      this.shadowRoot.innerHTML = `
        <style>
          .hint { opacity:0.8; font-size: 12px; line-height: 1.3; margin-top: 6px; }
          .wrap { display: grid; gap: 10px; }
          code { font-family: var(--code-font-family, ui-monospace, SFMono-Regular, Menlo, monospace); }
        </style>
        <div class="wrap">
          <ha-form id="form"></ha-form>
          <div class="hint">
            <div><b>CSS avancé</b> : le contenu de <code>card_style</code> est injecté tel quel dans la carte.</div>
            <div>Pour modifier le fond/radius/ombre, cible <code>ha-card { ... }</code>.</div>
          </div>
        </div>
      `;

      this._form = this.shadowRoot.getElementById("form");
      if (this._hass) this._form.hass = this._hass;

      this._schema = [
        { name: "entity", label: "Lumière", required: true, selector: { entity: { domain: "light" } } },
        { name: "name", label: "Nom affiché (optionnel)", selector: { text: {} } },
        { name: "play_script", label: "Script Play (optionnel)", selector: { entity: { domain: "script" } } },
        { name: "navigation_path", label: "Navigation path (optionnel)", selector: { text: {} } },
        { name: "tap_action", label: "Navigation (UI native, optionnel)", selector: { ui_action: {} } },
        {
          name: "theme",
          label: "Theme (optionnel)",
          selector: {
            select: {
              options: [{ label: "Aucun", value: "" }],
              mode: "dropdown",
            },
          },
        },
        {
          name: "style",
          label: "Style",
          selector: {
            select: {
              options: [
                { label: "Transparent", value: "transparent" },
                { label: "Transparent Vertical Stack", value: "transparent_vertical_stack" },
                { label: "Activhome", value: "activhome" },
                { label: "Glass", value: "glass" },
                { label: "Dark glass (Activhome)", value: "dark_glass" },
                { label: "Solid", value: "solid" },
                { label: "Neon Pulse", value: "neon_pulse" },
                { label: "Neon Glow", value: "neon_glow" },
                { label: "Primary + Breathe", value: "primary_breathe" },
                { label: "Primary Tint", value: "primary_tint" },
              ],
              mode: "dropdown",
            },
          },
        },
        {
          name: "font_size",
          label: "Taille police (optionnel)",
          selector: {
            select: {
              options: [
                { label: "Par défaut (20)", value: "" },
                { label: "16", value: "16px" },
                { label: "17", value: "17px" },
                { label: "18", value: "18px" },
                { label: "19", value: "19px" },
                { label: "20", value: "20px" },
                { label: "21", value: "21px" },
                { label: "22", value: "22px" },
                { label: "23", value: "23px" },
                { label: "24", value: "24px" },
              ],
              mode: "dropdown",
            },
          },
        },
        {
          name: "accent_color",
          label: "Couleur accent (Neon/Primary seulement, optionnel)",
          selector: { text: {} }, // ex: #00ffff
        },
        { name: "card_style", label: "CSS avancé (optionnel)", selector: { text: { multiline: true } } },
      ];

      this._form.schema = this._schema;

      // Populate theme dropdown from Home Assistant themes (keep "Aucun" first)
      const themeNames = Object.keys(this._hass?.themes?.themes || {}).sort((a, b) => a.localeCompare(b));
      const themeField = this._schema.find((f) => f.name === "theme");
      if (themeField && themeField.selector?.select) {
        themeField.selector.select.options = [{ label: "Aucun", value: "" }].concat(
          themeNames.map((t) => ({ label: t, value: t }))
        );
      }

      this._form.schema = this._schema;

      this._form.addEventListener("value-changed", (ev) => {
        const v = ev.detail?.value || {};
        const merged = { ...this._config, ...v, type: "custom:activhome-light-panel" };

        // Clean empties (keep YAML clean)
        ["name", "play_script", "navigation_path", "tap_action", "card_style", "theme", "font_size", "accent_color"].forEach((k) => {
          if (merged[k] === "" || merged[k] == null) delete merged[k];
        });

        if (!merged.style) merged.style = "transparent";

        this._config = merged;
        fireEvent(this, "config-changed", { config: merged });
      });
    }

    _setFormDataFromConfig() {
      if (!this._form || !this._config) return;
      const data = {
        entity: this._config.entity || "",
        name: this._config.name || "",
        play_script: this._config.play_script || "",
        navigation_path: this._config.navigation_path || "",
        tap_action: this._config.tap_action || undefined,
        theme: this._config.theme || "",
        style: this._config.style || "transparent",
        font_size: this._config.font_size || "",
        accent_color: this._config.accent_color || "",
        card_style: this._config.card_style || "",
      };
      this._form.data = data;
    }
  }

  if (!customElements.get("activhome-light-panel")) {
    customElements.define("activhome-light-panel", ActivhomeLightPanel);
  }
  if (!customElements.get("activhome-light-panel-editor")) {
    customElements.define("activhome-light-panel-editor", ActivhomeLightPanelEditor);
  }

  window.customCards = window.customCards || [];
  if (!window.customCards.find((c) => c.type === "activhome-light-panel")) {
    window.customCards.push({
      type: "activhome-light-panel",
      name: "Activhome Light Panel",
      description: "Panneau de contrôle avancé d’une lumière (icône + nom avec navigation + play avec script + power)",
    });
  }
})();
