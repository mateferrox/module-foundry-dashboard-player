# Player Dashboard (Cruscotto del Giocatore)

Modulo per **Foundry VTT v14** e il sistema **D&D 5e (5.3+ / 6.x)**. Apre una finestra flottante e cliccabile con tutto ciò che serve al giocatore durante la sessione.

Ogni giocatore vede **solo il proprio personaggio**: se interpreti Perton vedi soltanto Perton, gli altri giocatori vedono il proprio. Il GM vede il token selezionato.

## Funzionalità

- **Modalità del cruscotto** (nell'intestazione): *Combattimento*, *Esplorazione*, *Sociale*.
  - in un combattimento attivo a cui partecipi il cruscotto passa da solo a *Combattimento*;
  - fuori dal combattimento scegli tu la modalità; la scheda Tiri si allinea alla modalità scelta;
  - il GM può **imporre una modalità a tutti** (*Imponi a tutti* / *Sblocca*): i cruscotti dei giocatori si aggiornano in tempo reale.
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
- **Inventario**: armi, equipaggiamento, strumenti, consumabili, oggetti vari e contenitori, con quantità, peso (e barra del carico totale), monete, rarità, sintonizzazione e clic per equipaggiare/disequipaggiare; sotto, **Tratti e Caratteristiche** — privilegi di classe, razza e background senza un'attività cliccabile (opzioni di Metamagia, opzioni di Channel Divinity, Stile di Combattimento, tratti razziali…), prima invisibili nel cruscotto.
- **Tiri**: prove e tiri salvezza di caratteristica, abilità (con passiva), strumenti, **risorse di classe** (Ki, Punti Stregoneria, usi di Channel Divinity, Dadi Superiorità… quelli configurati nel riquadro "Risorse" della scheda, con +/−), risorse a usi limitati (+/−), consumabili, Dadi Vita, riposo breve e lungo, griglia delle condizioni.
  - **modalità di focus** Combattimento / Esplorazione / Sociale: filtrano le abilità rilevanti e mostrano i due punti di forza e le due debolezze del personaggio in quel contesto.
- **Descrizione in linea**: su azioni, incantesimi, oggetti dell'inventario, tratti e risorse, l'icona a freccia accanto all'oggetto apre/chiude il testo completo direttamente nel cruscotto — non serve più pubblicarlo in chat solo per rileggerlo.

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
- Macro: `game.modules.get("dashboard-player").api.open()`. Accetta `{ tab: "combat" | "actions" | "spells" | "inventory" | "rolls" | "changelog" }` e `{ actor }` per mostrare un personaggio specifico (utile al GM). Sono disponibili anche `toggle()` e `close()`.

## Impostazioni (per client)

- **Lingua del cruscotto**: Automatica / Italiano / English. Cambia la lingua dell'interfaccia del cruscotto senza ricaricare. I termini del sistema D&D 5e (abilità, condizioni, livelli degli incantesimi) seguono sempre la lingua di Foundry, e così anche i nomi delle impostazioni e della scorciatoia.
- **Tema del cruscotto**: Automatico / Scuro / Chiaro. Cambia lo schema colori della finestra del cruscotto senza toccare il tema globale di Foundry.
- **Apri al mio turno**: apre il cruscotto sulla scheda Combattimento quando inizia il tuo turno.
- **Visualizzazione tablet (secondo schermo)**: vedi sotto. Richiede il ricaricamento.
- **Ricorda posizione finestra**.
- **Modalità debug**: log dettagliati nella console del browser (render, stato, modalità, pannelli). Per sviluppatori.

## Visualizzazione tablet (secondo schermo)

Pensata per il gioco ibrido: Foundry proiettato al tavolo e un tablet per giocatore che mostra **solo il cruscotto**, a tutto schermo, sincronizzato in tempo reale (la sincronizzazione la fa Foundry). Una volta attiva su un client, su quello schermo non si vede altro che il cruscotto: serve un dispositivo dedicato (un tablet, o comunque un'altra scheda/finestra del browser) per vederlo.

- Si attiva in tre modi: dal pulsante (icona tablet) nell'intestazione del cruscotto, dall'impostazione *Visualizzazione tablet* per quel client, oppure aprendo Foundry con `?dashboard=kiosk` nell'indirizzo (es. `https://il-tuo-server/game?dashboard=kiosk`) dopo aver fatto login.
- **Due monitor sullo stesso PC**: usa il pulsante nell'intestazione, non l'impostazione. Un browser non può spostare da solo la finestra che hai già aperto su un altro schermo — può solo posizionare lì una finestra che apre lui stesso. Per questo il pulsante, se il browser supporta il posizionamento multi-schermo (Chrome o Edge, **serve una connessione sicura: `https://` oppure `localhost`** — con `http://` su rete locale il browser disabilita del tutto la funzione) e rileva un secondo monitor, apre il cruscotto a tutto schermo *lì*, in una finestra a parte, invece di prendere il sopravvento su quello che stai già guardando. In tutti gli altri casi (connessione non sicura, browser senza supporto come Firefox/Safari, un solo schermo, popup bloccato, permesso negato) usa comunque la finestra corrente, e un avviso in gioco spiega il motivo.
  - **Ripiego manuale** valido sempre, anche con `http://`: apri tu una finestra del browser, trascinala a mano sul monitor secondario, vai allo stesso indirizzo Foundry e premi lì il pulsante — ricaricherà quella finestra (già dov'è, sul monitor giusto) a tutto schermo.
- L'impostazione e `?dashboard=kiosk` nell'indirizzo usano sempre la finestra corrente, perché non partono da un clic dell'utente (serve per i permessi del browser).
- Mappa e interfaccia di Foundry vengono nascoste; restano le notifiche e le finestre di configurazione dei tiri. Il canvas resta caricato, quindi movimento e token funzionano normalmente.
- Il cruscotto non si può chiudere; per uscire usa il pulsante nell'intestazione (oppure `?dashboard=off`).
- Foundry ammette una sola sessione per utente: per usare tablet e PC insieme serve un secondo utente Foundry per giocatore, con lo stesso personaggio assegnato (o i permessi di proprietario).

## Installazione

### Per i giocatori (pacchetto zip)

1. Prendi `dashboard-player-<versione>.zip` e scompattalo: deve risultare una cartella `dashboard-player` che contiene `module.json`.
2. Mettila in `Data/modules/dashboard-player` dentro la cartella dati di Foundry (*Setup → User Data → Open User Data Folder*).
3. Riavvia Foundry e attiva il modulo nel mondo.

### Per sviluppatori

Per provare il modulo in locale nell'app di Foundry senza impacchettarlo:

1. `npm run dev:status` → crea `dev.config.json` (non versionato) e mostra lo stato del collegamento.
2. In `dev.config.json` imposta `"debug": true` (`foundryDataPath` opzionale: `null` = percorso di default del sistema operativo; si può usare anche la variabile `FOUNDRY_DATA`).
3. `npm run dev:link` → crea il symlink `Data/modules/dashboard-player` → questa cartella. Riavvia Foundry.
4. Con `"debug": false`, `npm run dev:link` rimuove il symlink (solo se punta a questa cartella).

Se in `Data/modules/dashboard-player` c'è già una cartella reale (es. installata da manifest) lo script non tocca nulla e indica il comando per spostarla a mano. Lo script non ha dipendenze (serve solo Node) e non finisce nello zip di release.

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

### Pannelli dentro le schede esistenti

Con `tab` il pannello non crea una scheda nuova ma viene inserito dentro una scheda esistente (`combat`, `actions`, `spells`, `rolls`, `changelog` o l'id di un altro pannello esterno). Al posto del template si può usare una funzione `render`:

```js
api.registerPanel({
  id: "advisor.combat",
  tab: "combat",                 // scheda ospite
  position: "top",               // "top" | "bottom"
  modes: ["combat"],             // opzionale: mostra il pannello solo in queste modalità
  render: (actor, state, app) => {
    const el = document.createElement("div");
    el.className = "pd-card";
    el.textContent = `Slot residui: ${state.slots.map(s => `${s.value}/${s.max}`).join(" · ")}`;
    return el;                   // HTMLElement o stringa HTML (anche async)
  }
});
```

`modes` vale anche per i pannelli-scheda: la scheda compare solo nelle modalità indicate.

### Stato condiviso

Il cruscotto passa ai pannelli lo stato che ha già calcolato, così gli altri moduli non devono ricalcolarlo:
`render(actor, state)`, `onRender(app, element, state)`, `context.state` in `prepareContext` e nei template.

```js
{
  actorId, actorUuid, name,
  mode, modeSource,              // "combat"|"exploration"|"social", "gm"|"combat"|"user"
  hp: { value, max, temp }, ac,
  slots: [{ key, value, max }],
  resources: [{ itemId, name, type, value, max, empty }],
  economy: { action, bonus, reaction },          // consumate in questo turno
  concentration: { active, names },
  conditions: ["prone", …],
  combat: { active, started, round, isCombatant, isMyTurn, currentName },
  movement: { used, max, remaining, pct, units } | null
}
```

Lo stato è un oggetto JSON congelato (sola lettura).

### Riferimento API e hook

- `api.registerPanel(def)` → registra un pannello/scheda. Registra in `Hooks.once("dashboard-player.ready")` (o in `ready` e dopo), così l'API esiste già.
- `api.unregisterPanel(id)` → rimuove il pannello.
- `api.render(parts?)` → forza il re-render di alcune parti (o di tutte).
- `api.getState(actor?)` → stato corrente (funziona anche a cruscotto chiuso).
- `api.getMode(actor?)` / `api.setMode(mode, { force })` → legge o cambia la modalità; `force: true` (solo GM) la impone a tutti, `setMode("", { force: true })` la sblocca.
- `api.kiosk` (bool: visualizzazione tablet attiva su questo client), `api.enterKiosk()`, `api.exitKiosk()`, `api.debug`.
- Hook `dashboard-player.renderPanels` → `(app, element, options, { app, actor, state, mode, tab, parts, html })`, chiamato dopo ogni render.
- Hook `dashboard-player.stateChanged` → `(state, previousState, app)`, quando lo stato cambia fra un render e l'altro.
- Hook `dashboard-player.modeChanged` → `(mode, previousMode, app)`.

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
  kiosk.mjs           visualizzazione tablet (secondo schermo)
  debug.mjs           log della modalità debug
  data/               preparazione dati per ogni sezione (incluse combo, modalità e stato condiviso)
templates/parts/      template Handlebars
styles/dashboard.css
lang/en.json, lang/it.json
tools/dev-link.mjs    symlink di sviluppo (non incluso nella release)
```
