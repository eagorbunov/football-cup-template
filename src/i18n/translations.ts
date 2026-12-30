import type { AppLanguage, MatchStage, TieBreakMethod } from '../../shared/tournament-engine';

export interface Translations {
  nav: { live: string; schedule: string; groups: string; playoffs: string };
  header: {
    refresh: string;
    offline: string;
    offlineBanner: string;
    rules: string;
    auditLog: string;
    coach: string;
    coachLogin: string;
    coachLogout: string;
    syncedAt: (time: string) => string;
  };
  status: {
    upcoming: string;
    live: string;
    scheduledLive: string;
    awaitingCoach: string;
    awaitingPublic: string;
    finished: string;
    needsReview: string;
  };
  stages: Record<MatchStage, string>;
  tieBreakMethods: Record<TieBreakMethod, string>;
  common: {
    field: (n: number) => string;
    tbd: string;
    cancel: string;
    back: string;
    save: string;
    saving: string;
    close: string;
    loading: string;
    retry: string;
    allMatches: string;
    groupStage: string;
    knockoutStage: string;
    matchesCount: (done: number, total: number) => string;
  };
  live: {
    awaitingCoachTitle: string;
    awaitingPublicTitle: string;
    awaitingCoachSub: string;
    awaitingPublicSub: string;
    showMoreAwaiting: (n: number) => string;
    showLess: string;
    onFieldTitle: string;
    scheduledAutoNote: string;
    changeoverTitle: (time: string) => string;
    changeoverSub: string;
    allDoneTitle: string;
    allDoneSub: string;
    eventDayWait: (time: string) => string;
    beforeEventTitle: (date: string, time: string) => string;
    beforeEventSub: string;
    nextMatches: string;
    allGamesLink: string;
    latestResults: string;
    viewTablesLink: string;
    finalStandingsTitle: string;
    currentPlacementsTitle: string;
    coachBanner: string;
    devDataLabel: string;
    devEmpty: string;
    devAfterGroups: string;
    devFull: string;
    unresolvedTieAlert: (groupName: string) => string;
    unresolvedTieSub: string;
    enterTieBreakBtn: string;
    conflictsAlert: (count: number) => string;
    goToPlayoffs: string;
  };
  schedule: {
    title: string;
    subtitle: (count: number, dur: number, gap: number) => string;
    filterLabel: string;
  };
  groups: {
    title: string;
    subtitle: string;
    pos: string;
    team: string;
    played: string;
    won: string;
    drawn: string;
    lost: string;
    goals: string;
    gf: string;
    ga: string;
    gd: string;
    pts: string;
    tieWarningTitle: (groupName: string) => string;
    tieWarningBodyRps: string;
    tieWarningBodyDraw: string;
    resolveTieBtn: string;
    rulesFootnote: (win: number, draw: number, loss: number, finalMethod: 'ROCK_PAPER_SCISSORS' | 'DRAW') => string;
  };
  playoffs: {
    title: string;
    subtitle: string;
    koRuleBanner: (dur: number, methods: string, bonusGoal: 0 | 1) => string;
    quarterfinals: string;
    semifinals: string;
    championshipBranch: string;
    placementBranch: string;
    placementsSection: string;
    finalPlacementsTable: string;
  };
  matchCard: {
    winner: string;
    afterRegTime: (dur: number, a: number, b: number, bonus: 0 | 1) => string;
    enterResult: string;
    enterResultNow: string;
    editOrCancel: string;
    waitingForPrevious: string;
    resetAndSync: string;
  };
  editor: {
    koRegularHint: (dur: number, bonus: 0 | 1) => string;
    inputTip: string;
    tiedHeader: (dur: number, a: number, b: number, bonus: 0 | 1) => string;
    chooseMethod: string;
    chooseWinner: (bonus: 0 | 1) => string;
    officialPreview: (a: number, b: number, winner: string, bonus: 0 | 1) => string;
    saveFinal: string;
    saveCorrected: string;
    cancelResult: string;
    confirmFinishTitle: string;
    confirmCancelTitle: string;
    confirmCancelBody: (code: string, teams: string) => string;
    confirmFinalScoreLabel: string;
    backToEdit: string;
    confirmSaveBtn: string;
    confirmCancelBtn: string;
    versionConflictTitle: string;
    versionConflictBody: (score: string, status: string) => string;
    loadLatestBtn: string;
    downstreamTitle: string;
    downstreamBody: string;
    saveAnywayBtn: string;
    errEmptyScore: string;
    errSelectMethod: string;
    errSelectWinner: string;
  };
  login: {
    title: string;
    subtitle: string;
    description: string;
    passwordLabel: string;
    placeholder: string;
    submit: string;
    checking: string;
    errEmpty: string;
  };
  tieBreakModal: {
    subtitle: string;
    rpsInstructionsTitle: string;
    rpsSteps: string[];
    drawInstructions: string;
    sortPrompt: string;
    applyOrder: string;
    confirmTitle: string;
    placeLabel: (n: number) => string;
  };
  rulesModal: {
    title: string;
    date: string;
    arrivalKickoff: string;
    expectedEnd: string;
    format: string;
    matchDuration: string;
    fields: string;
    groupSectionTitle: string;
    koSectionTitle: string;
    venueSectionTitle: string;
    bonusNote: string;
    noBonusNote: string;
  };
  auditModal: {
    title: string;
    subtitle: string;
    empty: string;
    before: string;
  };
  intro: {
    kickoffHint: string;
  };
  toasts: {
    loggedIn: string;
    loggedOut: string;
    saved: string;
    sessionExpired: string;
    resetDone: (code: string) => string;
    tieBreakSaved: string;
    devClean: string;
    devGroups: string;
    devFull: string;
  };
}

export const TRANSLATIONS: Record<AppLanguage, Translations> = {
  en: {
    nav: { live: 'Live', schedule: 'Schedule', groups: 'Groups', playoffs: 'Playoffs' },
    header: {
      refresh: 'Refresh',
      offline: 'Offline',
      offlineBanner: 'No internet connection — displayed scores may be outdated.',
      rules: 'Rules',
      auditLog: 'Audit Log',
      coach: 'Coach',
      coachLogin: 'Coach',
      coachLogout: 'Log out coach mode',
      syncedAt: (t) => `Updated ${t}`,
    },
    status: {
      upcoming: 'Upcoming',
      live: 'LIVE',
      scheduledLive: 'On Pitch · Schedule',
      awaitingCoach: 'Score Pending',
      awaitingPublic: 'Full Time · Score Pending',
      finished: 'Finished',
      needsReview: 'Under Review',
    },
    stages: {
      GROUP: 'Group Stage',
      QUARTERFINAL: 'Quarterfinal',
      SEMIFINAL: 'Semifinal',
      PLACEMENT: 'Placement Match',
    },
    tieBreakMethods: {
      GOLDEN_GOAL: 'Golden Goal',
      ROCK_PAPER_SCISSORS: 'Rock, Paper, Scissors',
      PENALTIES: 'Penalty Shootout',
    },
    common: {
      field: (n) => `Field ${n}`,
      tbd: 'TBD',
      cancel: 'Cancel',
      back: 'Back',
      save: 'Save',
      saving: 'Saving…',
      close: 'Close',
      loading: 'Loading tournament data…',
      retry: 'Try again',
      allMatches: 'All Matches',
      groupStage: 'Group Stage',
      knockoutStage: 'Knockout Stage',
      matchesCount: (done, total) => `${done} / ${total} matches`,
    },
    live: {
      awaitingCoachTitle: 'Scores Pending — Enter Now',
      awaitingPublicTitle: 'Full Time — Score Pending',
      awaitingCoachSub: 'Disappears immediately once saved',
      awaitingPublicSub: 'Coach will enter the final score shortly',
      showMoreAwaiting: (n) => `Show ${n} more pending matches`,
      showLess: 'Show fewer',
      onFieldTitle: 'Currently On Pitch',
      scheduledAutoNote:
        'Highlighted automatically from the tournament schedule — final scores appear after full time.',
      changeoverTitle: (t) => `Changeover — next kick-off at ${t}`,
      changeoverSub: 'The next matches will appear here automatically at kick-off.',
      allDoneTitle: 'All tournament matches are complete!',
      allDoneSub: 'Congratulations to all participating teams!',
      eventDayWait: (t) => `Kick-off at ${t} — matches appear automatically on schedule.`,
      beforeEventTitle: (d, t) => `Tournament Day: ${d} · Kick-off ${t}`,
      beforeEventSub:
        'On match day, active games appear here automatically and scores auto-refresh every 5 seconds.',
      nextMatches: 'Next Matches',
      allGamesLink: 'Full schedule →',
      latestResults: 'Latest Results',
      viewTablesLink: 'View tables →',
      finalStandingsTitle: 'Final Standings',
      currentPlacementsTitle: 'Current Placements',
      coachBanner: 'Coach mode active — tap any match to enter or correct results.',
      devDataLabel: 'DEV Test Data:',
      devEmpty: 'Empty',
      devAfterGroups: 'After Groups',
      devFull: 'Full Cup',
      unresolvedTieAlert: (g) => `${g}: Tie-break decision required!`,
      unresolvedTieSub:
        'The app never guesses tied ranks — record the organizer decision to unlock playoffs.',
      enterTieBreakBtn: 'Record Tie-Break',
      conflictsAlert: (c) => `${c} knockout match(es) flagged for review`,
      goToPlayoffs: 'Open Playoffs',
    },
    schedule: {
      title: 'Match Schedule',
      subtitle: (count, dur, gap) =>
        `${count} matches · ${dur} min per game · ${gap} min changeover`,
      filterLabel: 'Filter schedule',
    },
    groups: {
      title: 'Groups & Standings',
      subtitle: 'Standings update automatically whenever a finished group match is saved.',
      pos: '#',
      team: 'Team',
      played: 'P',
      won: 'W',
      drawn: 'D',
      lost: 'L',
      goals: 'Goals',
      gf: 'GF',
      ga: 'GA',
      gd: 'GD',
      pts: 'Pts',
      tieWarningTitle: (g) => `Exact tie in ${g} — manual decision required`,
      tieWarningBodyRps:
        'Teams are completely level on points, goal difference, goals scored, and head-to-head. Team captains decide via Rock, Paper, Scissors (first to 3 wins).',
      tieWarningBodyDraw:
        'Teams are completely level on points, goal difference, goals scored, and head-to-head. Organizer draw decides final ranking.',
      resolveTieBtn: 'Record Tie-Break Decision',
      rulesFootnote: (w, d, l, finalMethod) =>
        `Scoring: Win = ${w} pts, Draw = ${d} pt, Loss = ${l} pts (finished games only). Tie-breakers: 1. Goal difference, 2. Goals scored, 3. Head-to-head, 4. ${
          finalMethod === 'ROCK_PAPER_SCISSORS' ? 'Rock, Paper, Scissors (captains)' : 'Organizer draw'
        }.`,
    },
    playoffs: {
      title: 'Knockout Bracket & Placements',
      subtitle: 'Matchups and final placements update automatically from upstream results.',
      koRuleBanner: (dur, methods, bonus) =>
        `Knockout tie-break after ${dur} min draw: ${methods}.${
          bonus === 1 ? ' The winner receives +1 goal (e.g. 2:2 → 3:2).' : ''
        }`,
      quarterfinals: 'Quarterfinals',
      semifinals: 'Semifinals',
      championshipBranch: 'Championship Bracket (Places 1–4)',
      placementBranch: 'Placement Bracket (Places 5–8)',
      placementsSection: 'Placement Matches',
      finalPlacementsTable: 'Final Standings',
    },
    matchCard: {
      winner: 'Winner',
      afterRegTime: (dur, a, b, bonus) =>
        bonus === 1
          ? `after ${dur} min ${a}:${b}, +1 goal`
          : `after ${dur} min ${a}:${b}`,
      enterResult: 'Enter Score',
      enterResultNow: 'Enter Score Now',
      editOrCancel: 'Edit / Cancel Result',
      waitingForPrevious: 'Waiting on previous stage',
      resetAndSync: 'Reset & Sync Teams',
    },
    editor: {
      koRegularHint: (dur, bonus) =>
        `Enter the score after ${dur} minutes regular time.${
          bonus === 1
            ? ' If tied, choose the tie-break winner below — +1 goal is added automatically.'
            : ' If tied, choose the tie-break method and winner below.'
        }`,
      inputTip: 'Tip: tap the number to type directly (e.g. 14) or use − / +.',
      tiedHeader: (dur, a, b, bonus) =>
        `Tied after ${dur} min (${a}:${b}) — pick winner${bonus === 1 ? ' (+1 goal)' : ''}`,
      chooseMethod: '1. Tie-break method:',
      chooseWinner: (bonus) => `2. Winning team${bonus === 1 ? ' (+1 goal)' : ''}:`,
      officialPreview: (a, b, winner, bonus) =>
        `Official score: ${a} : ${b}${bonus === 1 ? ` (+1 goal for ${winner})` : ` (Winner: ${winner})`}`,
      saveFinal: 'Save Final Score',
      saveCorrected: 'Save Corrected Score',
      cancelResult: 'Cancel Result',
      confirmFinishTitle: 'Are you sure? Save final score?',
      confirmCancelTitle: 'Are you sure? Cancel this result?',
      confirmCancelBody: (code, teams) =>
        `The saved score for ${code} (${teams}) will be cleared and set back to Upcoming so you can re-enter it.`,
      confirmFinalScoreLabel: 'Official Final Score',
      backToEdit: 'Back / Edit',
      confirmSaveBtn: 'Yes, Save Result',
      confirmCancelBtn: 'Yes, Cancel Result',
      versionConflictTitle: 'Another coach just updated this match!',
      versionConflictBody: (score, status) => `Latest server score: ${score} (${status})`,
      loadLatestBtn: 'Load Latest Score',
      downstreamTitle: 'Warning: Dependent Knockout Matches Affected',
      downstreamBody:
        'This change alters participants in already played knockout matches. Their scores will NOT be erased automatically — they will be flagged for review:',
      saveAnywayBtn: 'Save & Flag for Review',
      errEmptyScore: 'Please enter a number (0–99) for both teams.',
      errSelectMethod: 'Match is tied — please select a tie-break method.',
      errSelectWinner: 'Please select the winning team.',
    },
    login: {
      title: 'Coach Sign In',
      subtitle: 'Enter and manage match results',
      description:
        'Enter the shared coach password to record or edit scores. Visitors do not need a password.',
      passwordLabel: 'Shared Coach Password',
      placeholder: 'Enter password…',
      submit: 'Sign In',
      checking: 'Verifying…',
      errEmpty: 'Please enter the coach password.',
    },
    tieBreakModal: {
      subtitle: 'Manual ranking resolution for tied teams',
      rpsInstructionsTitle: 'Rock, Paper, Scissors (Captains):',
      rpsSteps: [
        'Captains stand back-to-back.',
        'After the countdown, both reveal their choice simultaneously.',
        'First captain to win 3 rounds ranks higher (repeat tied rounds).',
      ],
      drawInstructions: 'Perform the organizer draw and arrange the teams in resulting order (top = higher rank).',
      sortPrompt: 'Order the tied teams (top = higher rank):',
      applyOrder: 'Apply Order',
      confirmTitle: 'Are you sure? Save this ranking order:',
      placeLabel: (n) => `Place ${n}`,
    },
    rulesModal: {
      title: 'Tournament Rules & Format',
      date: 'Date',
      arrivalKickoff: 'Arrival / Kick-off',
      expectedEnd: 'Expected End',
      format: 'Format',
      matchDuration: 'Match Duration',
      fields: 'Fields',
      groupSectionTitle: '1. Group Stage & Standings',
      koSectionTitle: '2. Knockout Tie-Break Rules',
      venueSectionTitle: '3. Venue',
      bonusNote: 'Note: The tie-break winner automatically receives +1 additional goal (e.g. 2:2 → 3:2).',
      noBonusNote: 'The regular-time score is kept alongside the tie-break method and winning team.',
    },
    auditModal: {
      title: 'Audit Log',
      subtitle: 'Last 100 match & tie-break changes',
      empty: 'No changes recorded yet.',
      before: 'Before',
    },
    intro: {
      kickoffHint: 'Kick-off! (Tap to skip)',
    },
    toasts: {
      loggedIn: 'Coach mode enabled.',
      loggedOut: 'Coach mode ended.',
      saved: 'Score saved and published live.',
      sessionExpired: 'Session expired. Please sign in again.',
      resetDone: (code) => `${code} was reset and synced.`,
      tieBreakSaved: 'Tie-break decision saved.',
      devClean: 'Reset to clean initial state.',
      devGroups: 'Loaded simulated group stage results.',
      devFull: 'Loaded full simulated tournament.',
    },
  },
  de: {
    nav: { live: 'Live', schedule: 'Spielplan', groups: 'Gruppen', playoffs: 'Finalrunde' },
    header: {
      refresh: 'Aktualisieren',
      offline: 'Offline',
      offlineBanner: 'Keine Internetverbindung — angezeigte Ergebnisse sind evtl. nicht aktuell.',
      rules: 'Regeln',
      auditLog: 'Protokoll',
      coach: 'Trainer',
      coachLogin: 'Trainer',
      coachLogout: 'Trainer-Modus abmelden',
      syncedAt: (t) => `Stand ${t}`,
    },
    status: {
      upcoming: 'Anstehend',
      live: 'LIVE',
      scheduledLive: 'Läuft · Zeitplan',
      awaitingCoach: 'Ergebnis offen',
      awaitingPublic: 'Abgepfiffen · Ergebnis folgt',
      finished: 'Beendet',
      needsReview: 'Ergebnis wird geprüft',
    },
    stages: {
      GROUP: 'Gruppenphase',
      QUARTERFINAL: 'Viertelfinale',
      SEMIFINAL: 'Halbfinale',
      PLACEMENT: 'Platzierungsspiel',
    },
    tieBreakMethods: {
      GOLDEN_GOAL: 'Golden Goal',
      ROCK_PAPER_SCISSORS: 'Schere, Stein, Papier',
      PENALTIES: 'Neunmeterschießen',
    },
    common: {
      field: (n) => `Feld ${n}`,
      tbd: 'Offen',
      cancel: 'Abbrechen',
      back: 'Zurück',
      save: 'Speichern',
      saving: 'Speichere…',
      close: 'Schließen',
      loading: 'Turnierdaten werden geladen…',
      retry: 'Erneut versuchen',
      allMatches: 'Alle Spiele',
      groupStage: 'Gruppenphase',
      knockoutStage: 'K.-o.-Runde',
      matchesCount: (done, total) => `${done} / ${total} Spiele`,
    },
    live: {
      awaitingCoachTitle: 'Ergebnis offen — jetzt eintragen',
      awaitingPublicTitle: 'Abgepfiffen — Ergebnis folgt',
      awaitingCoachSub: 'Verschwindet sofort nach Eingabe',
      awaitingPublicSub: 'Trainer trägt das Ergebnis gleich ein',
      showMoreAwaiting: (n) => `Weitere ${n} offene Spiele anzeigen`,
      showLess: 'Weniger anzeigen',
      onFieldTitle: 'Aktuell auf dem Feld',
      scheduledAutoNote:
        'Automatisch nach Turnier-Zeitplan hervorgehoben — das Endergebnis erscheint direkt nach Abpfiff.',
      changeoverTitle: (t) => `Wechselpause — nächster Anstoß um ${t} Uhr`,
      changeoverSub: 'Die nächsten Spiele erscheinen pünktlich zum Anstoß automatisch hier oben.',
      allDoneTitle: 'Alle Turnierspiele sind abgeschlossen!',
      allDoneSub: 'Herzlichen Glückwunsch an alle Mannschaften!',
      eventDayWait: (t) => `Turnierstart um ${t} Uhr — aktuelle Spiele erscheinen automatisch nach Zeitplan.`,
      beforeEventTitle: (d, t) => `Turniertag: ${d} ab ${t} Uhr`,
      beforeEventSub:
        'Am Turniertag werden laufende Spiele automatisch nach Zeitplan angezeigt und Ergebnisse aktualisieren sich alle 5 Sekunden.',
      nextMatches: 'Nächste Spiele',
      allGamesLink: 'Alle Spiele →',
      latestResults: 'Letzte Ergebnisse',
      viewTablesLink: 'Tabellen ansehen →',
      finalStandingsTitle: 'Endstand',
      currentPlacementsTitle: 'Aktuelle Platzierungen',
      coachBanner: 'Trainer-Modus aktiv — tippe auf ein Spiel, um Ergebnisse einzutragen oder zu korrigieren.',
      devDataLabel: 'DEV-Testdaten:',
      devEmpty: 'Leer',
      devAfterGroups: 'Nach Gruppenphase',
      devFull: 'Komplettes Turnier',
      unresolvedTieAlert: (g) => `${g}: Gleichstand — Entscheidung erforderlich!`,
      unresolvedTieSub:
        'Die App rät nicht — bitte das Ergebnis eintragen, damit die Finalrunde automatisch befüllt wird.',
      enterTieBreakBtn: 'Entscheidung eintragen',
      conflictsAlert: (c) => `${c} K.-o.-Spiel(e) zur Prüfung markiert`,
      goToPlayoffs: 'Zur Finalrunde',
    },
    schedule: {
      title: 'Spielplan',
      subtitle: (count, dur, gap) => `${count} Spiele · ${dur} Min. Spielzeit · ${gap} Min. Wechselpause`,
      filterLabel: 'Spielplan filtern',
    },
    groups: {
      title: 'Gruppen & Tabellen',
      subtitle: 'Tabellen aktualisieren sich automatisch nach jedem beendeten Gruppenspiel.',
      pos: 'Pl.',
      team: 'Mannschaft',
      played: 'Sp',
      won: 'S',
      drawn: 'U',
      lost: 'N',
      goals: 'Tore',
      gf: 'T+',
      ga: 'T−',
      gd: 'TD',
      pts: 'Pkt',
      tieWarningTitle: (g) => `Gleichstand in ${g} — Entscheidung erforderlich`,
      tieWarningBodyRps:
        'Die Teams sind nach Punkten, Tordifferenz, Toren und direktem Vergleich exakt gleichauf. Die Mannschaftskapitäne entscheiden per Schere, Stein, Papier (zuerst 3 Runden).',
      tieWarningBodyDraw:
        'Die Teams sind nach Punkten, Tordifferenz, Toren und direktem Vergleich exakt gleichauf. Das Los entscheidet.',
      resolveTieBtn: 'Entscheidung eintragen',
      rulesFootnote: (w, d, l, finalMethod) =>
        `Gruppenwertung: Sieg = ${w} Pkt., Unentschieden = ${d} Pkt., Niederlage = ${l} Pkt. (nur beendete Spiele). Bei Punktgleichheit: 1. Tordifferenz, 2. erzielte Tore, 3. direkter Vergleich, 4. ${
          finalMethod === 'ROCK_PAPER_SCISSORS' ? 'Schere, Stein, Papier (Kapitäne)' : 'Losentscheid'
        }.`,
    },
    playoffs: {
      title: 'Finalrunde & Turnierbaum',
      subtitle: 'Paarungen und Platzierungen aktualisieren sich automatisch nach jedem Ergebnis.',
      koRuleBanner: (dur, methods, bonus) =>
        `K.-o.-Entscheidung bei Unentschieden nach ${dur} Min.: ${methods}.${
          bonus === 1 ? ' Der Sieger erhält immer +1 Tor (z. B. 2:2 → 3:2).' : ''
        }`,
      quarterfinals: 'Viertelfinale',
      semifinals: 'Halbfinale',
      championshipBranch: 'Final-Baum: Plätze 1 bis 4',
      placementBranch: 'Platzierungs-Baum: Plätze 5 bis 8',
      placementsSection: 'Platzierungsspiele',
      finalPlacementsTable: 'Abschlussplatzierung',
    },
    matchCard: {
      winner: 'Sieger',
      afterRegTime: (dur, a, b, bonus) =>
        bonus === 1 ? `nach ${dur} Min. ${a}:${b}, +1 Tor` : `nach ${dur} Min. ${a}:${b}`,
      enterResult: 'Ergebnis eintragen',
      enterResultNow: 'Jetzt Ergebnis eintragen',
      editOrCancel: 'Ergebnis korrigieren / stornieren',
      waitingForPrevious: 'Wartet auf Vorrunde',
      resetAndSync: 'Zurücksetzen & Teams aktualisieren',
    },
    editor: {
      koRegularHint: (dur, bonus) =>
        `Bitte das Ergebnis nach ${dur} Minuten regulärer Spielzeit eingeben.${
          bonus === 1
            ? ' Bei Unentschieden unten den Sieger wählen — +1 Tor wird automatisch addiert.'
            : ' Bei Unentschieden unten Methode und Sieger wählen.'
        }`,
      inputTip: 'Tipp: Zahl direkt antippen (z. B. 14) oder − / + nutzen.',
      tiedHeader: (dur, a, b, bonus) =>
        `Unentschieden nach ${dur} Min. (${a}:${b}) — Sieger wählen${bonus === 1 ? ' (+1 Tor)' : ''}`,
      chooseMethod: '1. Art der Entscheidung:',
      chooseWinner: (bonus) => `2. Wer hat gewonnen?${bonus === 1 ? ' (erhält +1 Tor)' : ''}`,
      officialPreview: (a, b, winner, bonus) =>
        `Offizieller Endstand: ${a} : ${b}${bonus === 1 ? ` (+1 Tor für ${winner})` : ` (Sieger: ${winner})`}`,
      saveFinal: 'Endergebnis speichern',
      saveCorrected: 'Korrigiertes Ergebnis speichern',
      cancelResult: 'Ergebnis stornieren',
      confirmFinishTitle: 'Bist du sicher? Endergebnis speichern?',
      confirmCancelTitle: 'Bist du sicher? Ergebnis stornieren?',
      confirmCancelBody: (code, teams) =>
        `Das eingetragene Ergebnis für ${code} (${teams}) wird gelöscht und wieder auf Anstehend gesetzt.`,
      confirmFinalScoreLabel: 'Offizieller Endstand',
      backToEdit: 'Zurück / Ändern',
      confirmSaveBtn: 'Ja, verbindlich speichern',
      confirmCancelBtn: 'Ja, Ergebnis stornieren',
      versionConflictTitle: 'Anderer Trainer hat dieses Spiel gerade geändert!',
      versionConflictBody: (score, status) => `Aktueller Server-Stand: ${score} (${status})`,
      loadLatestBtn: 'Aktuellen Stand übernehmen',
      downstreamTitle: 'Achtung: Betroffene Folgespiele!',
      downstreamBody:
        'Durch diese Änderung ändern sich die Mannschaften in bereits gespielten K.-o.-Spielen. Ergebnisse werden nicht automatisch gelöscht, sondern zur Prüfung markiert:',
      saveAnywayBtn: 'Trotzdem speichern & markieren',
      errEmptyScore: 'Bitte eine Zahl (0–99) für beide Mannschaften eingeben.',
      errSelectMethod: 'Unentschieden — bitte Entscheidungsart auswählen.',
      errSelectWinner: 'Bitte die Siegermannschaft auswählen.',
    },
    login: {
      title: 'Trainer-Anmeldung',
      subtitle: 'Ergebnisse eintragen & verwalten',
      description:
        'Gib das gemeinsame Trainer-Passwort ein, um Spielstände einzutragen oder zu korrigieren. Zuschauer benötigen kein Passwort.',
      passwordLabel: 'Gemeinsames Trainer-Passwort',
      placeholder: 'Passwort eingeben…',
      submit: 'Anmelden',
      checking: 'Prüfe…',
      errEmpty: 'Bitte das Trainer-Passwort eingeben.',
    },
    tieBreakModal: {
      subtitle: 'Manuelle Platzierung bei vollständigem Gleichstand',
      rpsInstructionsTitle: 'Schere, Stein, Papier (Mannschaftskapitäne):',
      rpsSteps: [
        'Die Mannschaftskapitäne stehen Rücken an Rücken.',
        'Nach dem Countdown zeigen beide gleichzeitig ihre Wahl.',
        'Wer zuerst 3 Runden gewinnt, belegt den höheren Platz (bei gleicher Wahl wiederholen).',
      ],
      drawInstructions:
        'Losentscheid durchführen und die Mannschaften in der ermittelten Reihenfolge sortieren (oben = besserer Platz).',
      sortPrompt: 'Reihenfolge der punktgleichen Teams (oben = besserer Platz):',
      applyOrder: 'Reihenfolge übernehmen',
      confirmTitle: 'Bist du sicher? Reihenfolge speichern:',
      placeLabel: (n) => `Platz ${n}`,
    },
    rulesModal: {
      title: 'Spielregeln & Turniermodus',
      date: 'Datum',
      arrivalKickoff: 'Treffpunkt / Start',
      expectedEnd: 'Geplantes Ende',
      format: 'Format',
      matchDuration: 'Spielzeit',
      fields: 'Felder',
      groupSectionTitle: '1. Gruppenphase & Wertung',
      koSectionTitle: '2. K.-o.-Entscheidung bei Gleichstand',
      venueSectionTitle: '3. Veranstaltungsort',
      bonusNote: 'Wichtig: Der Sieger der Entscheidung erhält automatisch +1 zusätzliches Tor (z. B. 2:2 → 3:2).',
      noBonusNote: 'Der reguläre Spielstand bleibt neben Entscheidungsart und Sieger sichtbar.',
    },
    auditModal: {
      title: 'Änderungsprotokoll (Audit-Log)',
      subtitle: 'Letzte 100 Änderungen & Entscheidungen',
      empty: 'Noch keine Änderungen protokolliert.',
      before: 'Vorher',
    },
    intro: {
      kickoffHint: 'Anpfiff! (Tippen zum Überspringen)',
    },
    toasts: {
      loggedIn: 'Trainer-Modus aktiviert.',
      loggedOut: 'Trainer-Modus beendet.',
      saved: 'Ergebnis gespeichert und live aktualisiert.',
      sessionExpired: 'Sitzung abgelaufen. Bitte erneut anmelden.',
      resetDone: (code) => `${code} wurde zurückgesetzt und aktualisiert.`,
      tieBreakSaved: 'Entscheidung gespeichert.',
      devClean: 'Testdaten zurückgesetzt (Startzustand).',
      devGroups: 'Testdaten geladen: Gruppenphase beendet.',
      devFull: 'Testdaten geladen: Komplettes Turnier simuliert.',
    },
  },
};

export function formatEventDate(isoDate: string, lang: AppLanguage): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat(lang === 'de' ? 'de-DE' : 'en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
