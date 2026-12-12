import { useEffect, useMemo, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import { supabase } from "@/integrations/supabase/client";
import { usePageMeta } from "@/hooks/usePageMeta";

/**
 * Versteckter Rückmeldebogen für die ersten Testerinnen und Tester (/rueckmeldung).
 * Die Seite ist nirgends verlinkt, steht nicht in der Sitemap und trägt noindex.
 * Verschickt wird sie per Link, optional mit Kennung der Einladung, etwa
 * /rueckmeldung?von=ash. Antworten landen in public.tester_feedback, in die
 * öffentlich nur geschrieben, aber nicht gelesen werden kann.
 */

const FONT = "var(--md-font)";
const DFONT = "var(--md-font-display)";
const QA = "var(--q-accent, var(--md-brand))";
const QTINT = "color-mix(in srgb, var(--q-accent, var(--md-brand)) 10%, var(--md-surface))";

const ROLLEN = [
  { id: "beratung", label: "Sozialarbeit oder Beratung" },
  { id: "ehrenamt", label: "Ehrenamt" },
  { id: "verwaltung", label: "Verwaltung" },
  { id: "studium", label: "Studium" },
  { id: "privat", label: "Privat, für mich selbst" },
  { id: "anderes", label: "Etwas anderes" },
];

const NUTZEN = [
  { id: "ja", label: "Ja" },
  { id: "vielleicht", label: "Vielleicht" },
  { id: "nein", label: "Eher nicht" },
];

const FEHLER = [
  { id: "falsche_info", label: "Falsche oder veraltete Angabe" },
  { id: "link", label: "Link funktioniert nicht" },
  { id: "passt_nicht", label: "Ergebnis passt nicht zum Fall" },
  { id: "unverstaendlich", label: "Text schwer verständlich" },
  { id: "technik", label: "Technisches Problem" },
];

const MAX_TEXT = 4000;

const labelStyle: CSSProperties = { display: "block", font: `650 16.5px/1.35 ${FONT}`, color: "var(--md-ink)", marginBottom: 10 };
const hintStyle: CSSProperties = { font: `400 14px/1.45 ${FONT}`, color: "var(--md-ink-3)", marginTop: -6, marginBottom: 10 };
const inputClass =
  "w-full rounded-[14px] border-2 border-[color:var(--md-line)] bg-white px-[14px] py-3 outline-none transition-colors placeholder:text-[color:var(--md-ink-5)] focus:border-[color:var(--q-accent,var(--md-brand))]";
const inputStyle: CSSProperties = { font: `400 16px/1.5 ${FONT}`, color: "var(--md-ink)" };

/* ------------------------------------------------------------------ *
 * Bausteine
 * ------------------------------------------------------------------ */

const Card = ({ nr, color, title, hint, children }: { nr: number; color: string; title: string; hint?: string; children: ReactNode }) => (
  <section
    style={{
      ["--q-accent" as string]: color,
      background: "var(--md-surface)",
      border: "1px solid var(--md-line)",
      borderRadius: 24,
      boxShadow: "var(--md-shadow-tile)",
      padding: "clamp(20px, 4vw, 30px)",
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: hint ? 6 : 20 }}>
      <span
        aria-hidden
        style={{
          width: 34,
          height: 34,
          flex: "none",
          borderRadius: 11,
          background: color,
          color: "#fff",
          font: `800 15px ${DFONT}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {nr}
      </span>
      <h2 style={{ font: `800 22px/1.2 ${DFONT}`, letterSpacing: "-0.02em", color: "var(--md-ink)", margin: 0 }}>{title}</h2>
    </div>
    {hint && <p style={{ font: `400 15px/1.5 ${FONT}`, color: "var(--md-ink-3)", margin: "0 0 20px 46px" }}>{hint}</p>}
    <div style={{ display: "grid", gap: 26 }}>{children}</div>
  </section>
);

const Mark = ({ selected, multi }: { selected: boolean; multi: boolean }) => (
  <span
    aria-hidden
    style={{
      width: 20,
      height: 20,
      flex: "none",
      borderRadius: multi ? 6 : "50%",
      border: `2px solid ${selected ? QA : "var(--md-line-strong)"}`,
      background: selected ? QA : "#fff",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      transition: "background .2s, border-color .2s",
    }}
  >
    {selected &&
      (multi ? (
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#fff" }} />
      ))}
  </span>
);

const Chip = ({ label, selected, multi = false, onClick }: { label: string; selected: boolean; multi?: boolean; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={selected}
    className="md-press"
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 10,
      minHeight: 48,
      padding: "10px 16px",
      borderRadius: 14,
      border: `2px solid ${selected ? QA : "var(--md-line)"}`,
      background: selected ? QTINT : "#fff",
      font: `600 15px/1.25 ${FONT}`,
      color: "var(--md-ink)",
      cursor: "pointer",
      textAlign: "start",
    }}
  >
    <Mark selected={selected} multi={multi} />
    {label}
  </button>
);

const ChipRow = ({ children }: { children: ReactNode }) => <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>{children}</div>;

const Scale = ({
  id, label, value, onChange, low, high,
}: { id: string; label: string; value: number | null; onChange: (v: number | null) => void; low: string; high: string }) => (
  <div>
    <div id={`${id}-label`} style={labelStyle}>
      {label}
    </div>
    <div role="radiogroup" aria-labelledby={`${id}-label`} style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 8, maxWidth: 400 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = value === n;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${n} von 5`}
            onClick={() => onChange(on ? null : n)}
            className="md-press"
            style={{
              height: 52,
              borderRadius: 14,
              border: `2px solid ${on ? QA : "var(--md-line)"}`,
              background: on ? QA : "#fff",
              color: on ? "#fff" : "var(--md-ink)",
              font: `800 18px ${DFONT}`,
              cursor: "pointer",
            }}
          >
            {n}
          </button>
        );
      })}
    </div>
    <div style={{ display: "flex", justifyContent: "space-between", maxWidth: 400, marginTop: 8, font: `500 13px ${FONT}`, color: "var(--md-ink-3)" }}>
      <span>{low}</span>
      <span>{high}</span>
    </div>
  </div>
);

const TextField = ({
  id, label, hint, value, onChange, placeholder, rows = 4,
}: { id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) => (
  <div>
    <label htmlFor={id} style={labelStyle}>
      {label}
    </label>
    {hint && <div style={hintStyle}>{hint}</div>}
    <textarea
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      rows={rows}
      maxLength={MAX_TEXT}
      placeholder={placeholder}
      className={inputClass}
      style={{ ...inputStyle, resize: "vertical", minHeight: rows * 26 }}
    />
  </div>
);

/* ------------------------------------------------------------------ *
 * Seite
 * ------------------------------------------------------------------ */

type Status = "idle" | "sending" | "done" | "error";

const Rueckmeldung = () => {
  usePageMeta({ title: "Rückmeldung zu MehrDrin", description: "Kurzer Rückmeldebogen für Testerinnen und Tester von MehrDrin." });

  // Nicht in Suchmaschinen aufnehmen, solange die Seite offen ist
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  const [params] = useSearchParams();
  const quelle = useMemo(() => {
    const raw = (params.get("von") || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
    return raw || null;
  }, [params]);

  const [rolle, setRolle] = useState<string | null>(null);
  const [hilfreich, setHilfreich] = useState<number | null>(null);
  const [einfach, setEinfach] = useState<number | null>(null);
  const [nutzen, setNutzen] = useState<string | null>(null);
  const [gut, setGut] = useState("");
  const [fehlerArten, setFehlerArten] = useState<string[]>([]);
  const [fehler, setFehler] = useState("");
  const [fehlt, setFehlt] = useState("");
  const [sonstiges, setSonstiges] = useState("");
  const [name, setName] = useState("");
  const [kontakt, setKontakt] = useState("");
  const [zitieren, setZitieren] = useState(false);
  const [falle, setFalle] = useState(""); // unsichtbares Feld gegen Spam-Bots
  const [status, setStatus] = useState<Status>("idle");

  const hatInhalt =
    !!rolle || hilfreich !== null || einfach !== null || !!nutzen || fehlerArten.length > 0 ||
    [gut, fehler, fehlt, sonstiges].some((t) => t.trim().length > 0);

  const toggleFehler = (id: string) =>
    setFehlerArten((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const reset = () => {
    setRolle(null); setHilfreich(null); setEinfach(null); setNutzen(null);
    setGut(""); setFehlerArten([]); setFehler(""); setFehlt(""); setSonstiges("");
    setName(""); setKontakt(""); setZitieren(false); setStatus("idle");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const absenden = async (e: FormEvent) => {
    e.preventDefault();
    if (!hatInhalt || status === "sending") return;
    if (falle) {
      setStatus("done");
      return;
    }
    setStatus("sending");
    const clean = (s: string) => s.trim() || null;
    const { error } = await supabase.from("tester_feedback").insert({
      rolle,
      hilfreich,
      einfach,
      nutzen,
      gut: clean(gut),
      fehler_arten: fehlerArten,
      fehler: clean(fehler),
      fehlt: clean(fehlt),
      sonstiges: clean(sonstiges),
      name: clean(name),
      kontakt: clean(kontakt),
      zitieren,
      quelle,
    });
    if (error) {
      setStatus("error");
      return;
    }
    setStatus("done");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="flex min-h-screen flex-col" style={{ background: "var(--md-paper)" }}>
      <Header />
      <main lang="de" className="flex-grow px-4 pb-20 pt-10 md:pt-14">
        <div style={{ maxWidth: 680, margin: "0 auto" }}>
          {status === "done" ? (
            <div
              className="md-rise"
              style={{
                background: "var(--md-surface)",
                border: "1px solid var(--md-line)",
                borderRadius: 28,
                boxShadow: "var(--md-shadow-lg)",
                padding: "clamp(28px, 5vw, 48px)",
                textAlign: "center",
              }}
            >
              <div
                aria-hidden
                style={{ width: 72, height: 72, margin: "0 auto 22px", borderRadius: 24, background: "var(--md-ink)", color: "var(--md-sun)", display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h1 style={{ font: `var(--md-display-weight) clamp(32px, 5vw, 44px)/1.05 ${DFONT}`, letterSpacing: "-0.025em", color: "var(--md-ink)", margin: "0 0 14px" }}>
                Danke dir!
              </h1>
              <p style={{ font: `400 18px/1.55 ${FONT}`, color: "var(--md-ink-2)", margin: "0 auto 28px", maxWidth: 460 }}>
                Deine Rückmeldung ist angekommen. Wir lesen jede Antwort selbst. Wenn dir später noch etwas einfällt, kannst du den Bogen einfach noch einmal ausfüllen.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
                <button
                  type="button"
                  onClick={reset}
                  className="md-press"
                  style={{ border: "2px solid var(--md-line-strong)", background: "#fff", color: "var(--md-ink)", font: `700 16px ${FONT}`, padding: "13px 22px", borderRadius: 99, cursor: "pointer" }}
                >
                  Noch eine Rückmeldung
                </button>
                <Link
                  to="/"
                  className="md-press"
                  style={{ background: "var(--md-brand)", color: "#fff", font: `700 16px ${FONT}`, padding: "15px 24px", borderRadius: 99, textDecoration: "none" }}
                >
                  Zu MehrDrin
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* Einstieg */}
              <div className="md-rise" style={{ marginBottom: 28 }}>
                <div style={{ font: `700 13px ${FONT}`, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--md-kicker)", marginBottom: 10 }}>
                  Testphase
                </div>
                <h1 style={{ font: `var(--md-display-weight) clamp(36px, 6vw, 56px)/1.03 ${DFONT}`, letterSpacing: "-0.03em", color: "var(--md-ink)", margin: "0 0 16px" }}>
                  Wie war’s mit MehrDrin?
                </h1>
                <p style={{ font: `400 19px/1.55 ${FONT}`, color: "var(--md-ink-2)", margin: "0 0 20px" }}>
                  Danke, dass du MehrDrin ausprobierst. Sag uns ganz entspannt, was gut war, was hakt und was fehlt. Jede einzelne Antwort hilft uns.
                </p>
                <div
                  style={{
                    display: "grid",
                    gap: 8,
                    padding: "14px 18px",
                    borderRadius: 16,
                    background: "color-mix(in srgb, var(--md-sun) 22%, var(--md-surface))",
                    border: "1px solid color-mix(in srgb, var(--md-sun) 55%, var(--md-line))",
                    font: `500 15px/1.45 ${FONT}`,
                    color: "var(--md-ink-2)",
                  }}
                >
                  <span>Dauert etwa zwei Minuten. Alle Fragen sind freiwillig.</span>
                  <span>Bitte trag keine Namen oder Daten von Klientinnen und Klienten ein.</span>
                </div>
                <a
                  href="/"
                  target="_blank"
                  rel="noopener"
                  style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 16, font: `600 15px ${FONT}`, color: "var(--md-brand)" }}
                >
                  MehrDrin in neuem Tab öffnen
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M7 17L17 7M9 7h8v8" />
                  </svg>
                </a>
              </div>

              <form onSubmit={absenden} noValidate style={{ display: "grid", gap: 18 }}>
                <Card nr={1} color="#2f5bea" title="Kurz zu dir">
                  <fieldset>
                    <legend style={labelStyle}>In welcher Rolle hast du MehrDrin getestet?</legend>
                    <ChipRow>
                      {ROLLEN.map((r) => (
                        <Chip key={r.id} label={r.label} selected={rolle === r.id} onClick={() => setRolle(rolle === r.id ? null : r.id)} />
                      ))}
                    </ChipRow>
                  </fieldset>
                </Card>

                <Card nr={2} color="#6d4ce6" title="Dein Eindruck">
                  <Scale id="hilfreich" label="Wie hilfreich waren die Ergebnisse für deinen Fall?" value={hilfreich} onChange={setHilfreich} low="gar nicht" high="sehr" />
                  <Scale id="einfach" label="Wie leicht war MehrDrin zu bedienen?" value={einfach} onChange={setEinfach} low="sehr schwer" high="sehr leicht" />
                  <fieldset>
                    <legend style={labelStyle}>Würdest du MehrDrin nutzen oder weiterempfehlen?</legend>
                    <ChipRow>
                      {NUTZEN.map((n) => (
                        <Chip key={n.id} label={n.label} selected={nutzen === n.id} onClick={() => setNutzen(nutzen === n.id ? null : n.id)} />
                      ))}
                    </ChipRow>
                  </fieldset>
                  <TextField id="gut" label="Was hat gut funktioniert?" value={gut} onChange={setGut} placeholder="Zum Beispiel ein Angebot, das du noch nicht kanntest" rows={3} />
                </Card>

                <Card nr={3} color="#0e8a8f" title="Fehler und Lücken" hint="Gerade das hilft uns am meisten. Stichworte reichen völlig.">
                  <fieldset>
                    <legend style={labelStyle}>Ist dir etwas aufgefallen?</legend>
                    <ChipRow>
                      {FEHLER.map((f) => (
                        <Chip key={f.id} label={f.label} multi selected={fehlerArten.includes(f.id)} onClick={() => toggleFehler(f.id)} />
                      ))}
                    </ChipRow>
                  </fieldset>
                  <TextField
                    id="fehler"
                    label="Was genau stimmt nicht?"
                    hint="Welches Angebot oder welche Seite, und was ist falsch?"
                    value={fehler}
                    onChange={setFehler}
                    placeholder="Zum Beispiel: Beim Wohngeld führt der Link ins Leere"
                  />
                  <TextField
                    id="fehlt"
                    label="Fehlt ein Angebot, das du kennst?"
                    hint="Name, Träger oder ein Link genügen."
                    value={fehlt}
                    onChange={setFehlt}
                    rows={3}
                  />
                </Card>

                <Card nr={4} color="#b07600" title="Sonst noch etwas?">
                  <TextField
                    id="sonstiges"
                    label="Ideen, Wünsche, Kritik"
                    value={sonstiges}
                    onChange={setSonstiges}
                    placeholder="Was würde MehrDrin für deine Arbeit wirklich nützlich machen?"
                  />
                </Card>

                <Card nr={5} color="#138a5b" title="Dürfen wir nachfragen?" hint="Freiwillig. Wir nutzen deine Angaben nur für Rückfragen zu diesem Test.">
                  <div style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                    <div>
                      <label htmlFor="name" style={labelStyle}>Name</label>
                      <input id="name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} className={inputClass} style={inputStyle} />
                    </div>
                    <div>
                      <label htmlFor="kontakt" style={labelStyle}>Mail oder Telefon</label>
                      <input id="kontakt" type="text" autoComplete="email" value={kontakt} onChange={(e) => setKontakt(e.target.value)} maxLength={320} className={inputClass} style={inputStyle} />
                    </div>
                  </div>
                  <div>
                    <Chip label="Ihr dürft meine Rückmeldung ohne Namen zitieren" multi selected={zitieren} onClick={() => setZitieren(!zitieren)} />
                  </div>
                </Card>

                {/* Für Menschen unsichtbar, Bots füllen es gern aus */}
                <div aria-hidden style={{ position: "absolute", left: -9999, width: 1, height: 1, overflow: "hidden" }}>
                  <label htmlFor="website">Website</label>
                  <input id="website" type="text" tabIndex={-1} autoComplete="off" value={falle} onChange={(e) => setFalle(e.target.value)} />
                </div>

                <div style={{ display: "grid", gap: 12, justifyItems: "center", marginTop: 10, textAlign: "center" }}>
                  <button
                    type="submit"
                    disabled={!hatInhalt || status === "sending"}
                    className="md-press"
                    style={{
                      border: 0,
                      background: hatInhalt ? "var(--md-brand)" : "var(--md-line-strong)",
                      color: "#fff",
                      font: `700 17px ${FONT}`,
                      padding: "17px 34px",
                      borderRadius: 99,
                      cursor: hatInhalt && status !== "sending" ? "pointer" : "not-allowed",
                      boxShadow: hatInhalt ? "var(--md-shadow-md)" : "none",
                      minWidth: 260,
                    }}
                  >
                    {status === "sending" ? "Wird gesendet …" : "Rückmeldung senden"}
                  </button>
                  {!hatInhalt && <span style={{ font: `400 14px ${FONT}`, color: "var(--md-ink-3)" }}>Beantworte mindestens eine Frage, dann geht’s los.</span>}
                  {status === "error" && (
                    <p role="alert" style={{ font: `500 15px/1.5 ${FONT}`, color: "#b42318", margin: 0, maxWidth: 460 }}>
                      Das hat leider nicht geklappt. Versuch es bitte gleich noch einmal oder schreib uns an{" "}
                      <a href="mailto:info@mehrdrin-berlin.de" style={{ color: "inherit", textDecoration: "underline" }}>info@mehrdrin-berlin.de</a>.
                    </p>
                  )}
                  <span style={{ font: `400 13.5px/1.5 ${FONT}`, color: "var(--md-ink-4)", maxWidth: 460 }}>
                    Mehr dazu, was mit deinen Angaben passiert, steht in der{" "}
                    <Link to="/datenschutz" style={{ color: "inherit", textDecoration: "underline" }}>Datenschutzerklärung</Link>.
                  </span>
                </div>
              </form>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Rueckmeldung;
