/**
 * Kategorien für „Gleichgedacht“: Jeder schreibt 3 Begriffe auf und hofft, dass die anderen
 * dasselbe denken. Die Antworten sind nach „wie oft denkt man daran“ sortiert (oben = häufig) –
 * die Bots wählen daraus, je schwerer, desto eher von oben.
 * Neue Kategorien einfach anhängen.
 */
export interface GleichKategorie {
  kategorie: string;
  antworten: string[];
}

export const GLEICH_KATEGORIEN: GleichKategorie[] = [
  { kategorie: 'Etwas, das an einem Weihnachtsbaum hängt', antworten: ['Kugel', 'Lichterkette', 'Stern', 'Lametta', 'Kerze', 'Strohstern', 'Engel', 'Zuckerstange', 'Glocke', 'Schokolade', 'Lebkuchen', 'Herz'] },
  { kategorie: 'Ein Weihnachtsgebäck', antworten: ['Vanillekipferl', 'Zimtstern', 'Lebkuchen', 'Spritzgebäck', 'Stollen', 'Butterplätzchen', 'Spekulatius', 'Makronen', 'Pfeffernüsse', 'Engelsaugen', 'Printen', 'Dominostein'] },
  { kategorie: 'Etwas, das man auf dem Weihnachtsmarkt isst oder trinkt', antworten: ['Glühwein', 'Bratwurst', 'Gebrannte Mandeln', 'Crêpes', 'Kinderpunsch', 'Reibekuchen', 'Lebkuchenherz', 'Maronen', 'Schmalzkuchen', 'Langos', 'Waffeln', 'Champignons'] },
  { kategorie: 'Eine Figur, die zu Weihnachten gehört', antworten: ['Weihnachtsmann', 'Christkind', 'Engel', 'Rentier', 'Schneemann', 'Nikolaus', 'Wichtel', 'Elf', 'Knecht Ruprecht', 'Krampus', 'Maria', 'Josef'] },
  { kategorie: 'Ein Weihnachtslied', antworten: ['Stille Nacht', 'O Tannenbaum', 'Jingle Bells', 'Last Christmas', 'Leise rieselt der Schnee', 'Alle Jahre wieder', 'Kling Glöckchen', 'O du fröhliche', 'Morgen kommt der Weihnachtsmann', 'Feliz Navidad', 'Ihr Kinderlein kommet', 'Süßer die Glocken'] },
  { kategorie: 'Etwas, das zu Weihnachten gehört', antworten: ['Tannenbaum', 'Geschenke', 'Plätzchen', 'Kerzen', 'Familie', 'Schnee', 'Adventskranz', 'Krippe', 'Lichterkette', 'Weihnachtsmann', 'Glühwein', 'Kirche'] },
  { kategorie: 'Etwas, das auf einem Wunschzettel steht', antworten: ['Spielzeug', 'Buch', 'Handy', 'Fahrrad', 'Kleidung', 'Geld', 'Puppe', 'Spielkonsole', 'Gutschein', 'Kopfhörer', 'Uhr', 'Bausteine'] },
  { kategorie: 'Etwas, das in einen Adventskalender kommt', antworten: ['Schokolade', 'Bonbons', 'Spielzeug', 'Tee', 'Gutschein', 'Nüsse', 'Kosmetik', 'Sticker', 'Kekse', 'Gummibärchen', 'Socken', 'Bild'] },
  { kategorie: 'Ein Gericht an Heiligabend', antworten: ['Kartoffelsalat', 'Würstchen', 'Gans', 'Raclette', 'Fondue', 'Karpfen', 'Ente', 'Braten', 'Rotkohl', 'Klöße', 'Lachs', 'Rouladen'] },
  { kategorie: 'Etwas, das man an Silvester braucht', antworten: ['Feuerwerk', 'Sekt', 'Raketen', 'Wunderkerzen', 'Böller', 'Raclette', 'Bleigießen', 'Glücksbringer', 'Party', 'Fondue', 'Luftschlangen', 'Konfetti'] },
  { kategorie: 'Etwas, das man im Winter anzieht', antworten: ['Mütze', 'Schal', 'Handschuhe', 'Winterjacke', 'Stiefel', 'Pullover', 'Wollsocken', 'Ohrenschützer', 'Thermounterwäsche', 'Daunenjacke', 'Strumpfhose', 'Fleecejacke'] },
  { kategorie: 'Etwas, das man im Schnee machen kann', antworten: ['Schneemann bauen', 'Schneeballschlacht', 'Schlitten fahren', 'Ski fahren', 'Schneeengel', 'Iglu bauen', 'Snowboarden', 'Spazieren gehen', 'Schlittschuh laufen', 'Langlauf', 'Schnee schippen', 'Rodeln'] },
  { kategorie: 'Ein Tier, das Winterschlaf hält', antworten: ['Igel', 'Bär', 'Murmeltier', 'Siebenschläfer', 'Fledermaus', 'Dachs', 'Haselmaus', 'Eichhörnchen', 'Schildkröte', 'Frosch', 'Hamster', 'Schlange'] },
  { kategorie: 'Eine Zutat für Plätzchen', antworten: ['Mehl', 'Zucker', 'Butter', 'Eier', 'Zimt', 'Mandeln', 'Schokolade', 'Vanille', 'Backpulver', 'Nüsse', 'Puderzucker', 'Honig'] },
  { kategorie: 'Etwas Rotes', antworten: ['Erdbeere', 'Tomate', 'Feuerwehrauto', 'Rose', 'Kirsche', 'Blut', 'Herz', 'Apfel', 'Ampel', 'Marienkäfer', 'Weihnachtsmann', 'Lippenstift'] },
  { kategorie: 'Etwas Kaltes', antworten: ['Eis', 'Schnee', 'Kühlschrank', 'Eiswürfel', 'Winter', 'Gefriertruhe', 'Eiszapfen', 'Nordpol', 'Antarktis', 'Gletscher', 'Wasser', 'Hagel'] },
  { kategorie: 'Etwas, das leuchtet', antworten: ['Lampe', 'Sonne', 'Kerze', 'Mond', 'Stern', 'Taschenlampe', 'Glühwürmchen', 'Handy', 'Lichterkette', 'Ampel', 'Feuer', 'Laterne'] },
  { kategorie: 'Etwas Rundes', antworten: ['Ball', 'Kreis', 'Kugel', 'Rad', 'Teller', 'Sonne', 'Mond', 'Münze', 'Pizza', 'Uhr', 'Erde', 'Ring'] },
  { kategorie: 'Etwas Süßes', antworten: ['Schokolade', 'Bonbon', 'Kuchen', 'Eis', 'Gummibärchen', 'Zucker', 'Honig', 'Keks', 'Lutscher', 'Marmelade', 'Torte', 'Pudding'] },
  { kategorie: 'Etwas, das stinkt', antworten: ['Socken', 'Müll', 'Käse', 'Füße', 'Stinktier', 'Mist', 'Fisch', 'Pups', 'Knoblauch', 'Zwiebeln', 'Toilette', 'Abgase'] },
  { kategorie: 'Ein Tier auf dem Bauernhof', antworten: ['Kuh', 'Schwein', 'Huhn', 'Pferd', 'Schaf', 'Ziege', 'Hund', 'Katze', 'Ente', 'Hahn', 'Gans', 'Esel'] },
  { kategorie: 'Ein Haustier', antworten: ['Hund', 'Katze', 'Hamster', 'Kaninchen', 'Meerschweinchen', 'Wellensittich', 'Fisch', 'Schildkröte', 'Maus', 'Pferd', 'Ratte', 'Papagei'] },
  { kategorie: 'Ein Vogel', antworten: ['Amsel', 'Spatz', 'Meise', 'Adler', 'Taube', 'Rabe', 'Eule', 'Storch', 'Ente', 'Papagei', 'Pinguin', 'Möwe'] },
  { kategorie: 'Ein Insekt', antworten: ['Biene', 'Ameise', 'Fliege', 'Mücke', 'Schmetterling', 'Marienkäfer', 'Wespe', 'Käfer', 'Hummel', 'Heuschrecke', 'Libelle', 'Grille'] },
  { kategorie: 'Etwas mit Flügeln', antworten: ['Vogel', 'Flugzeug', 'Schmetterling', 'Engel', 'Biene', 'Fledermaus', 'Fliege', 'Drache', 'Libelle', 'Windmühle', 'Marienkäfer', 'Huhn'] },
  { kategorie: 'Ein Obst', antworten: ['Apfel', 'Banane', 'Erdbeere', 'Birne', 'Orange', 'Kiwi', 'Kirsche', 'Mango', 'Ananas', 'Weintraube', 'Pflaume', 'Pfirsich'] },
  { kategorie: 'Ein Gemüse', antworten: ['Karotte', 'Tomate', 'Gurke', 'Brokkoli', 'Paprika', 'Kartoffel', 'Zwiebel', 'Salat', 'Spinat', 'Zucchini', 'Erbse', 'Blumenkohl'] },
  { kategorie: 'Ein Getränk', antworten: ['Wasser', 'Kaffee', 'Tee', 'Saft', 'Bier', 'Wein', 'Cola', 'Milch', 'Limonade', 'Kakao', 'Sekt', 'Apfelschorle'] },
  { kategorie: 'Etwas, das in jeder Küche steht', antworten: ['Herd', 'Kühlschrank', 'Spüle', 'Backofen', 'Wasserkocher', 'Kaffeemaschine', 'Mikrowelle', 'Toaster', 'Spülmaschine', 'Tisch', 'Topf', 'Messer'] },
  { kategorie: 'Etwas, das man im Bad findet', antworten: ['Zahnbürste', 'Handtuch', 'Seife', 'Toilette', 'Dusche', 'Spiegel', 'Shampoo', 'Badewanne', 'Zahnpasta', 'Waschbecken', 'Föhn', 'Klopapier'] },
  { kategorie: 'Etwas, das man in der Schule braucht', antworten: ['Stift', 'Heft', 'Buch', 'Schulranzen', 'Radiergummi', 'Lineal', 'Federmäppchen', 'Spitzer', 'Füller', 'Taschenrechner', 'Block', 'Kleber'] },
  { kategorie: 'Ein Werkzeug', antworten: ['Hammer', 'Schraubenzieher', 'Säge', 'Zange', 'Bohrmaschine', 'Schraubenschlüssel', 'Wasserwaage', 'Akkuschrauber', 'Feile', 'Maßband', 'Axt', 'Meißel'] },
  { kategorie: 'Etwas, das man zum Geburtstag braucht', antworten: ['Kuchen', 'Kerzen', 'Geschenke', 'Luftballons', 'Gäste', 'Torte', 'Partyhüte', 'Musik', 'Girlanden', 'Konfetti', 'Glückwunschkarte', 'Getränke'] },
  { kategorie: 'Etwas, das man verschenken kann', antworten: ['Buch', 'Gutschein', 'Blumen', 'Schokolade', 'Socken', 'Parfüm', 'Schmuck', 'Spielzeug', 'Geld', 'Wein', 'Kerze', 'Pralinen'] },
  { kategorie: 'Etwas mit Rädern', antworten: ['Auto', 'Fahrrad', 'Bus', 'Zug', 'Kinderwagen', 'Skateboard', 'Roller', 'Motorrad', 'Lastwagen', 'Rollstuhl', 'Traktor', 'Inliner'] },
  { kategorie: 'Ein Körperteil, das es doppelt gibt', antworten: ['Auge', 'Ohr', 'Arm', 'Bein', 'Hand', 'Fuß', 'Niere', 'Knie', 'Lunge', 'Schulter', 'Ellenbogen', 'Augenbraue'] },
  { kategorie: 'Eine Sportart mit Ball', antworten: ['Fußball', 'Basketball', 'Handball', 'Volleyball', 'Tennis', 'Tischtennis', 'Golf', 'Hockey', 'Rugby', 'Baseball', 'Wasserball', 'Billard'] },
  { kategorie: 'Ein Spiel, das man draußen spielt', antworten: ['Fangen', 'Verstecken', 'Fußball', 'Seilspringen', 'Himmel und Hölle', 'Federball', 'Frisbee', 'Völkerball', 'Gummitwist', 'Murmeln', 'Schnitzeljagd', 'Boccia'] },
  { kategorie: 'Ein Musikinstrument', antworten: ['Gitarre', 'Klavier', 'Schlagzeug', 'Geige', 'Flöte', 'Trompete', 'Saxophon', 'Harfe', 'Cello', 'Keyboard', 'Mundharmonika', 'Akkordeon'] },
  { kategorie: 'Ein Beruf', antworten: ['Lehrer', 'Arzt', 'Polizist', 'Feuerwehrmann', 'Bäcker', 'Koch', 'Pilot', 'Friseur', 'Pfleger', 'Tierarzt', 'Verkäufer', 'Mechaniker'] },
  { kategorie: 'Ein Märchen', antworten: ['Rotkäppchen', 'Hänsel und Gretel', 'Schneewittchen', 'Aschenputtel', 'Dornröschen', 'Rapunzel', 'Frau Holle', 'Rumpelstilzchen', 'Froschkönig', 'Bremer Stadtmusikanten', 'Der Wolf und die sieben Geißlein', 'Schneeweißchen und Rosenrot'] },
  { kategorie: 'Etwas, das man am Strand findet', antworten: ['Sand', 'Muscheln', 'Wasser', 'Sonnenschirm', 'Handtuch', 'Sandburg', 'Möwe', 'Strandkorb', 'Steine', 'Qualle', 'Eis', 'Liegestuhl'] },
  { kategorie: 'Eine Farbe', antworten: ['Rot', 'Blau', 'Grün', 'Gelb', 'Schwarz', 'Weiß', 'Lila', 'Orange', 'Rosa', 'Braun', 'Grau', 'Türkis'] },
  { kategorie: 'Eine Stadt in Deutschland', antworten: ['Berlin', 'Hamburg', 'München', 'Köln', 'Frankfurt', 'Stuttgart', 'Düsseldorf', 'Dresden', 'Leipzig', 'Hannover', 'Bremen', 'Nürnberg'] },
  { kategorie: 'Ein Land in Europa', antworten: ['Frankreich', 'Italien', 'Spanien', 'Deutschland', 'Österreich', 'Schweiz', 'Polen', 'Niederlande', 'Dänemark', 'Schweden', 'Griechenland', 'Portugal'] },
  { kategorie: 'Ein Ort, an dem man warten muss', antworten: ['Wartezimmer', 'Bushaltestelle', 'Bahnhof', 'Flughafen', 'Kasse', 'Amt', 'Stau', 'Ampel', 'Friseur', 'Post', 'Restaurant', 'Freizeitpark'] },
  { kategorie: 'Etwas, das man im Kino macht oder isst', antworten: ['Popcorn', 'Film schauen', 'Nachos', 'Cola', 'Eis', 'Süßigkeiten', 'Lachen', 'Weinen', 'Kuscheln', 'Werbung schauen', '3D-Brille', 'Handy ausschalten'] },
  { kategorie: 'Etwas, das man im Urlaub mitnimmt', antworten: ['Koffer', 'Sonnencreme', 'Badehose', 'Reisepass', 'Handtuch', 'Sonnenbrille', 'Kamera', 'Handy', 'Ladekabel', 'Buch', 'Zahnbürste', 'Geld'] },
  { kategorie: 'Etwas, das man auf eine Pizza legt', antworten: ['Käse', 'Salami', 'Tomatensoße', 'Schinken', 'Pilze', 'Paprika', 'Oliven', 'Thunfisch', 'Zwiebeln', 'Ananas', 'Mais', 'Peperoni'] },
  { kategorie: 'Etwas, das man nachts tut', antworten: ['Schlafen', 'Träumen', 'Schnarchen', 'Lesen', 'Fernsehen', 'Feiern', 'Sterne anschauen', 'Arbeiten', 'Aufs Klo gehen', 'Kuscheln', 'Wach liegen', 'Zocken'] },
];
