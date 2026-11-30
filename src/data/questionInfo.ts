/**
 * Kurze Begründungen, warum wir eine Frage stellen. Angezeigt über das
 * Fragezeichen oben rechts im Fragebogen. Zuordnung über die Frage-id.
 */
const INFO: Record<string, string> = {
  thema:
    'Mit dem Thema beginnen wir dort, wo du Hilfe suchst. Danach fragen wir nur noch, was für die Auswahl wirklich zählt.',
  anliegen:
    'Dein Anliegen bestimmt, welche Angebote ganz oben stehen. Die Fragen danach machen die Auswahl genauer.',
  staatsangehoerigkeit:
    'Manche Angebote richten sich an Menschen aus bestimmten Ländern oder an Neuzugewanderte, zum Beispiel Integrationskurse oder Anerkennungsberatung. Wir fragen nur, damit wir dir diese Angebote zeigen können.',
  alter:
    'Viele Förderungen gelten nur für bestimmte Altersgruppen, etwa BAföG, Jugendhilfe oder die Grundsicherung im Alter. Mit deinem Alter blenden wir Angebote aus, die für dich nicht in Frage kommen.',
  taetigkeit:
    'Ob du zur Schule gehst, studierst, arbeitest oder in Rente bist, entscheidet über viele Förderungen, etwa BAföG, Berufsausbildungsbeihilfe oder Gründungszuschüsse.',
  haushalt:
    'Ob Kinder bei dir leben oder ob du sie allein großziehst, entscheidet über viele Leistungen wie Kinderzuschlag, Unterhaltsvorschuss oder Hilfen für Schulkinder.',
  wohnen_u18:
    'Für junge Menschen in Wohngruppen oder ohne festen Wohnort gibt es eigene Hilfen. Deine Angabe hilft uns, sie zu finden.',
  einkommen:
    'Viele Leistungen richten sich nach dem Geld, das zum Leben bleibt, etwa Wohngeld, Kinderzuschlag oder das Berlin Ticket S. Wir fragen nicht nach Beträgen, sondern nur grob nach deiner Lage.',
  wohnen:
    'Wohngeld, Mieterberatung oder Hilfen für Wohngruppen hängen davon ab, wie du wohnst. Deshalb fließt deine Wohnsituation in die Auswahl ein.',
  wohnen_ohne:
    'Für Menschen ohne feste Wohnung gibt es spezielle Notunterkünfte und Beratungsstellen. Deine Angabe hilft uns, die dringendsten Hilfen zuerst zu zeigen.',
  leistungen:
    'Manche Hilfen setzen eine Leistung voraus, andere lassen sich nicht gleichzeitig beziehen. So können wir dir auch zeigen, was dir vielleicht zusätzlich zusteht.',
  gesundheit:
    'Für Menschen mit gesundheitlichen Einschränkungen gibt es eigene Ansprüche und Beratungsstellen, etwa den Schwerbehindertenausweis oder die Teilhabeberatung.',
  gesundheit_art:
    'Je nach Art der Einschränkung helfen andere Stellen, etwa Beratung für Sehbehinderte oder psychosoziale Kontaktstellen.',
};

const DEFAULT_INFO =
  'Förderangebote richten sich oft nach genau solchen Angaben. Mit deiner Antwort filtern wir die Datenbank, damit du nur passende Angebote siehst.';

export const getQuestionInfo = (questionId: string): string => INFO[questionId] ?? DEFAULT_INFO;

/** Alle Erklärtexte, z. B. für die Prüfung der Übersetzungen. */
export const ALL_QUESTION_INFO: string[] = [...Object.values(INFO), DEFAULT_INFO];
