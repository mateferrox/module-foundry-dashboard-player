# Player Dashboard (Cruscotto del Giocatore)

Modulo per **Foundry VTT v14** e il sistema **D&D 5e (5.3+ / 6.x)**. Apre una finestra flottante e cliccabile con tutto ciò che serve al giocatore durante la sessione.

Ogni giocatore vede **solo il proprio personaggio**: se interpreti Perton vedi soltanto Perton, gli altri giocatori vedono il proprio. Il GM vede il token selezionato.

## Funzionalità

- **Intestazione**: ritratto (clic per selezionare e centrare il token), PF con barra e PF temporanei, CA, velocità, iniziativa, ispirazione (attivabile al clic), concentrazione (clic per interromperla) e condizioni attive (clic per rimuoverle).
- **Combattimento**:
  - ordine d'iniziativa e turno corrente; ai giocatori non compaiono i combattenti nascosti e la salute dei PNG è solo una stima;
  - banner "È il tuo turno", pulsanti *Tira Iniziativa* e *Fine Turno*;
  - tracker di Azione, Azione Bonus e Reazione (si aggiorna da solo quando usi un'attività), con il numero di opzioni in competizione per ogni tipo — incluso l'avviso sul conflitto di azione bonus;
  - **movimento residuo** del turno, calcolato da Foundry v14 mentre muovi il token;
  - **combo di apertura**: sequenze di mosse preparate per il personaggio, eseguibili passo dopo passo con un clic;
  - tiri salvezza contro morte a 0 PF.
- **Azioni**:
  - attività di armi, privilegi e oggetti raggruppate per Azione, Azione Bonus, Reazione e Altro, con bonus per colpire, CD, danni e usi;
  - filtri "Solo equipaggiati" e "Utilizzabili ora";
  - azioni comuni: Scatto, Disimpegno, Schivata, Aiuto, Nascondersi, Cercare, Preparare.
- **Incantesimi**: CD e bonus d'attacco, slot cliccabili (spendi/recupera), incantesimi per livello con badge Concentrazione e Rituale, componenti e danni.
- **Tiri**: prove e tiri salvezza di caratteristica, abilità (con passiva), strumenti, risorse a usi limitati (+/−), consumabili, Dadi Vita, riposo breve e lungo, griglia delle condizioni.
  - **modalità di focus** Combattimento / Esplorazione / Sociale: filtrano le abilità rilevanti e mostrano i due punti di forza e le due debolezze del personaggio in quel contesto.

### Interazioni

| Gesto | Effetto |
| --- | --- |
| Clic | Usa l'attività o l'incantesimo con la finestra di configurazione del sistema |
| Shift+clic | Usa senza finestra di configurazione (fast-forward) |
| Clic destro su un oggetto | Apre la scheda dell'oggetto |
| Clic destro su una condizione | Rimuove la condizione (o un livello di Indebolimento) |

Tutte le azioni passano per l'API di dnd5e (`activity.use()`, `actor.rollSkill()`…). Consumo delle risorse, chat card e moduli come Midi-QOL funzionano come dalla scheda del personaggio.

## Apertura

- Pulsante **Cruscotto** (icona a tachimetro) nei controlli dei token della scena.
- **Click destro su un token** → pulsante in alto nel Token HUD.
- **Scheda del personaggio** → pulsante (icona a tachimetro) nell'intestazione della finestra.
- **Click destro su un personaggio** nella barra laterale degli Attori → *Apri il Cruscotto*.
- Pulsante nella barra del Combat Tracker.
- Scorciatoia **Shift+D** (modificabile in *Configura Controlli*).
- Macro: `game.modules.get("dashboard-player").api.open()`. Accetta `{ tab: "combat" | "actions" | "spells" | "rolls" | "changelog" }` e `{ actor }` per mostrare un personaggio specifico (utile al GM). Sono disponibili anche `toggle()` e `close()`.

## Impostazioni (per client)

- **Lingua del cruscotto**: Automatica / Italiano / English. Cambia la lingua dell'interfaccia del cruscotto senza ricaricare. I termini del sistema D&D 5e (abilità, condizioni, livelli degli incantesimi) seguono sempre la lingua di Foundry, e così anche i nomi delle impostazioni e della scorciatoia.
- **Tema del cruscotto**: Automatico / Scuro / Chiaro. Cambia lo schema colori della finestra del cruscotto senza toccare il tema globale di Foundry.
- **Apri al mio turno**: apre il cruscotto sulla scheda Combattimento quando inizia il tuo turno.
- **Modalità tablet**: espande il cruscotto quasi a tutto schermo, senza la mappa. Si attiva dalle impostazioni o dal pulsante (icona tablet) nell'intestazione della finestra.
- **Ricorda posizione finestra**.

## Installazione

### Per i giocatori (pacchetto zip)

1. Prendi `dashboard-player-<versione>.zip` e scompattalo: deve risultare una cartella `dashboard-player` che contiene `module.json`.
2. Mettila in `Data/modules/dashboard-player` dentro la cartella dati di Foundry (*Setup → User Data → Open User Data Folder*).
3. Riavvia Foundry e attiva il modulo nel mondo.

### Per sviluppatori

```bash
ln -s "$(pwd)" "$HOME/Library/Application Support/FoundryVTT/Data/modules/dashboard-player"
```

Il personaggio dei giocatori si assegna in *Configurazione Utente → Personaggio*.

### Distribuzione via manifest (GitHub)

Per l'installazione con un clic dentro Foundry e gli aggiornamenti automatici serve un manifest pubblico:

1. Carica il repo su GitHub.
2. Crea un tag e l'hai fatto: il workflow `.github/workflows/release.yml` allega automaticamente `dashboard-player.zip` e `module.json` alla release:
   ```bash
   git tag v0.1.0 && git push origin v0.1.0
   ```
3. Condividi il manifest URL:
   `https://github.com/<utente>/<repo>/releases/download/v0.1.0/module.json`
4. In Foundry: *Module Management → Install Module → Manifest URL*.

In alternativa puoi pubblicarlo sul sito di Foundry come modulo ufficiale.

## Per sviluppatori: pannelli esterni

Altri moduli possono aggiungere schede proprie al cruscotto senza modificare questo codice, tramite l'API esposta in `game.modules.get("dashboard-player").api`:

```js
const api = game.modules.get("dashboard-player")?.api;

api.registerPanel({
  id: "mio-modulo.cronaca",                    // id univoco = id parte + id scheda
  template: "modules/mio-modulo/templates/cronaca.hbs",
  label: "Cronaca",                            // testo o chiave di localizzazione
  icon: "fa-solid fa-book",
  order: 10,                                   // opzionale, ordina i pannelli esterni
  scrollable: [""],                            // opzionale, selettori scrollabili
  // opzionale: dati extra in context.panel prima del render
  async prepareContext(app, context, options) {
    return { entries: /* … */ };
  },
  // opzionale: chiamato dopo ogni render del pannello
  onRender(app, element) { /* … */ }
});
```

- `api.registerPanel(def)` → registra un pannello/scheda. Registra in `Hooks.once("ready")` o dopo, così l'API esiste già.
- `api.unregisterPanel(id)` → rimuove il pannello.
- `api.render(parts?)` → forza il re-render di alcune parti (o di tutte).
- Hook `dashboard-player.renderPanels` → `Hooks.on("dashboard-player.renderPanels", (app, element, options) => …)` chiamato dopo ogni render del cruscotto.

Vantaggio: i pannelli di altri moduli sopravvivono agli aggiornamenti di `dashboard-player` e viceversa.

## Struttura

```
module.json
scripts/
  main.mjs            hook, keybinding, pulsanti, API
  settings.mjs        impostazioni client
  i18n.mjs            localizzazione con override di lingua
  actor-resolver.mjs  quale attore mostrare
  dashboard-app.mjs   ApplicationV2 + re-render mirato
  handlers.mjs        azioni al clic → API dnd5e
  panels.mjs          registro dei pannelli esterni (API per altri moduli)
  data/               preparazione dati per ogni sezione (incluse combo e modalità)
templates/parts/      template Handlebars
styles/dashboard.css
lang/en.json, lang/it.json
```
