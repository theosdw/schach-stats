# Schach-Stats

Statistiken, Partieanalyse mit Zugbewertung und Training aus den eigenen Partien für jeden chess.com Spieler.
Live: https://theosdw.github.io/schach-stats/

## Fremde Bestandteile und Lizenzen
- Stockfish 17.1 lite (WebAssembly, npm-Paket `stockfish`): GPL-3.0, siehe `engine/Copying.txt`
- chessground 9.2.1 (Brett): GPL-3.0-or-later, siehe `cg/LICENSE`
- Figuren "cburnett" von Colin M.L. Burnett (über chessground): GPLv2+
- chess.js 0.10.3: BSD-2-Clause
- Daten: öffentliche Schnittstelle von chess.com. Keine offizielle Seite von chess.com.

## Zugbewertung
Erwartungspunkte-Modell nach der Beschreibung von chess.com (Grenzen 0,02 / 0,05 / 0,10 / 0,20).
Die Steigung der Gewinnkurve wurde an zwei chess.com-Partieanalysen (Wertung um 450) angepasst.
