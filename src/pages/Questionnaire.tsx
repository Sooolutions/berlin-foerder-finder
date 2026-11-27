
import QuestionnaireFeed from "@/components/questionnaire/QuestionnaireFeed";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";

// Die Seite setzt die Antworten beim Öffnen nicht mehr zurück. Wer einen
// Durchlauf unterbrochen hat, etwa durch Neuladen, einen Abstecher auf die
// Startseite oder „Schon jetzt Ergebnisse ansehen“, kann im selben
// Browserfenster weitermachen oder neu beginnen (QuestionnaireFeed).
const Questionnaire = () => {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Auf dem Handy übernimmt die Fortschrittsleiste des Feeds das Schließen */}
      <div className="hidden md:block">
        <Header backToHome sticky={false} />
      </div>

      <main className="flex-grow overflow-x-hidden bg-[var(--md-paper)] md:pt-2">
        <QuestionnaireFeed />
      </main>

      <Footer />
    </div>
  );
};

export default Questionnaire;
