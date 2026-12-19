# Mitmachen-Karte und Probetraining — Design-Spec

Datum: 2026-12-19 · Status: freigegeben · Ticket: [WEB-423](https://linear.app/tsg-irlich/issue/WEB-423)

Scope: Artikel führen über eine Karte zur passenden Gruppe oder Abteilung, Gruppenseiten führen über „Probetraining anfragen“ ins Kontaktformular, in dem die Gruppe als Empfänger vorausgewählt ist. Der Online-Aufnahmeantrag ist nicht Teil davon und bekommt ein eigenes Ticket.

## Warum

Ein Spielbericht endet heute mit Autor, Kategorien, Social Media und Partnern, eine Gruppenseite mit den Kontaktdaten der Trainer. Wer nach dem Lesen mitmachen möchte, muss sich den Weg selbst suchen. Ziel sind mehr Probetrainings: vom Artikel zur Gruppe, von der Gruppe mit einem Klick zur Anfrage an die Gruppe.

## Ausgangslage

- `group.newsCategory` (optional) verbindet eine Gruppe mit einer News-Kategorie; die Gruppenseite zeigt damit schon die drei neuesten Artikel (`groupNewsQuery`).
- Production, 2026-12-19: 203 Artikel. 58 passen zu keiner Gruppe (Gesamtverein, Fußball allgemein), 78 zu genau einer (Senioren → 1. Mannschaft), 67 zu mehreren, und die liegen immer in derselben Abteilung (Jugend → 7 Fußball-Jugenden, Diamonds → 4 Tanzgruppen, Taekwondo → 3, Kinderturnen → 4).
- Jede Gruppe hat eine Pflicht-E-Mail (`group.email`, z. B. `little-diamonds@tsg-irlich.de`); alle 31 veröffentlichten Gruppen haben eine. Die Ansprechpartner einer Gruppe zeigen sie schon heute über ihre Zugehörigkeit (`affiliations[].team->email`).
- Das Kontaktformular schickt seit WEB-410 nur den `_key` eines Empfängers der Kontaktseite; die Server-Action liest die Adresse aus Sanity und lehnt einen unbekannten Schlüssel ab. Es funktioniert erst nach der Hydration (WEB-418).
- `/kontakt` liest über `client.fetch` und ist statisch; `searchParams` würde die Seite bei jedem Aufruf rendern.

## Entscheidungen

Vom Nutzer entschieden (2026-12-19):

| Frage | Entscheidung |
| --- | --- |
| Empfänger einer Probetraining-Anfrage | Die E-Mail der Gruppe. Kein neues Feld. |
| Artikel passt zu mehreren Gruppen | Die Karte führt zur Abteilung. |
| Vorausgefüllte Nachricht | Allgemein, ohne Gruppennamen: „Hallo, ich möchte gern ein Probetraining machen.“ |
| Texte der beiden Karten | Redaktionell pflegbar. |
| Redaktionsticket für Trainer-Adressen | Nicht nötig. |

Als meine Entscheidung festgehalten:

- **Link zur Anfrage:** `/kontakt?gruppe=<abteilung>/<gruppe>#kontaktformular`. Der Parameter trägt den Pfad der Gruppe, nie eine Adresse. `ContactForm` bekommt die Anker-ID `kontaktformular`.
- **Formular:** `/kontakt` gibt dem Formular die Liste aller Gruppen mit Seite (Titel und Pfad, keine Adressen). Das Formular liest `gruppe` im Browser (`useSyncExternalStore` auf `location.search`), nimmt die passende Gruppe mit ihrem Titel als zusätzlichen Empfänger in die Auswahl, wählt sie vor und füllt eine leere Nachricht mit dem Text der Kontaktseite. Die Seite bleibt statisch. Ein unbekannter Pfad ändert nichts.
- **Server:** Der Empfängerwert einer Gruppe ist `gruppe:<abteilung>/<gruppe>`. `sendContactForm` löst ihn gegen die veröffentlichte Gruppe auf (Titel und `email`, Tags `group` und `department`) und lehnt einen unbekannten Pfad wie einen unbekannten Schlüssel ab („Unbekannter Empfänger.“).
- **Artikel-Karte:** oben in der Seitenleiste. Die passenden Gruppen (`newsCategory` in den Kategorien des Artikels, mit Slug und Abteilung mit Slug) werden nach Abteilung gruppiert: eine Gruppe → die Gruppe mit ihrem Kachelbild, sonst die Abteilung mit ihrem Kachelbild. Eine Karte zeigt Überschrift, Text und je Ziel Bild, Name (bei einer Gruppe mit der Abteilung darunter) und einen Button: „Zur Mannschaft“ bei einer Gruppe einer Teamsport-Abteilung, „Zur Gruppe“ bei jeder anderen Gruppe, „Zur Abteilung“ bei einer Abteilung. Ohne Treffer keine Karte.
- **Gruppenseite:** Unter den Trainingszeiten ein Abschnitt mit Überschrift, Text und dem Button zur Anfrage.
- **Texte im Studio, alle optional mit Standardtext im Code** (die Feldbeschreibung nennt ihn), damit vor dem Release niemand etwas eintragen muss und keine Migration läuft:
  - „Alle Artikelseiten“ (`news-article-page`), neues Objekt `teamCard` („Mitmachen-Karte“): Überschrift („Mitmachen“), Text, Button-Text bei Mannschaft, Gruppe und Abteilung.
  - „Alle Gruppenseiten“ (`singleGroupPage`), neuer Reiter „Probetraining“ mit `trialSection`: Überschrift („Probetraining“), Text, Button-Text („Probetraining anfragen“).
  - „Kontakt“ (`contact`), neues Feld `trialMessage` („Nachricht bei Probetraining-Anfragen“). Es liegt auf der Kontaktseite und nicht bei den Gruppenseiten, weil `/kontakt` sonst bei jeder Änderung von `singleGroupPage` revalidiert werden müsste, und der Typ steht in keinem Webhook-Filter.
- **Revalidierung:** `group` und `department` revalidieren zusätzlich jeden Artikel und `/kontakt`. Beide Typen stehen schon in beiden Webhook-Filtern, `news-article-page` und `contact` auch.

## Nicht Teil davon

- Online-Aufnahmeantrag (eigenes Ticket).
- Weitere Empfänger per Parameter (`?empfaenger=<key>`) für andere Seiten.
- Gruppen in der Auswahl ohne Parameter: die Empfängerliste bleibt wie heute, die Gruppe erscheint nur, wenn der Link sie mitbringt.
