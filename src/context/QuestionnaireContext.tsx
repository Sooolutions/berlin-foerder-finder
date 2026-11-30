import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { FIRST_QUESTION_ID, nextStep, sanitizeAnswers } from "@/questionnaire/flow";
import { resetSectionTracking, trackSection } from "@/questionnaire/tracking";

// v4: Fragebogen nach dem Facettenmodell mit Thema und Anliegen (30. November
// 2026). Der neue Schlüssel verhindert, dass alte Sitzungsdaten falsch
// gelesen werden.
const QUESTIONNAIRE_ANSWERS_KEY = "questionnaireAnswers_v4";
const QUESTIONNAIRE_HISTORY_KEY = "questionnaireHistory_v4";

/** Gespeicherte Antworten je Frage, als Options-ids (siehe questionnaireData.ts). */
export type UserAnswers = Record<string, string | string[]>;

/** Liest einen gespeicherten Wert aus dem sessionStorage, bei Fehlern oder unpassender Form den Ersatzwert. */
function readStored<T>(key: string, fallback: T, valid: (v: unknown) => v is T): T {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return valid(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

const isAnswerRecord = (v: unknown): v is UserAnswers =>
  typeof v === "object" && v !== null && !Array.isArray(v) &&
  Object.values(v).every((x) => typeof x === "string" || (Array.isArray(x) && x.every((y) => typeof y === "string")));

const isNonEmptyStringList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === "string");

interface QuestionnaireContextType {
  currentQuestionId: string;
  answers: Record<string, string | string[]>;
  updateAnswer: (questionId: string, answer: string | string[]) => void;
  /** Ersetzt alle Antworten auf einmal (Feed, nach Bereinigung) */
  replaceAnswers: (answers: UserAnswers) => void;
  goToNextQuestion: (answerOverride?: string | string[]) => void;
  goToPreviousQuestion: () => void;
  resetQuestionnaire: () => void;
  questionHistory: string[];
  isLastQuestion: boolean;
}

const QuestionnaireContext = createContext<QuestionnaireContextType | undefined>(undefined);

// Initial answers state
const initialAnswers: Record<string, string | string[]> = {};

export const QuestionnaireProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Den gespeicherten Stand schon beim ersten Rendern lesen. So geht ein
  // unterbrochener Durchlauf ohne Aufblitzen eines leeren Fragebogens weiter,
  // und der Speichereffekt unten überschreibt ihn nicht vorher mit leeren
  // Antworten. sanitizeAnswers entfernt Antworten, die nach einer Änderung des
  // Fragebogens nicht mehr passen.
  const [answers, setAnswers] = useState<Record<string, string | string[]>>(() =>
    sanitizeAnswers(readStored(QUESTIONNAIRE_ANSWERS_KEY, initialAnswers, isAnswerRecord)),
  );
  const [questionHistory, setQuestionHistory] = useState<string[]>(() =>
    readStored(QUESTIONNAIRE_HISTORY_KEY, [FIRST_QUESTION_ID], isNonEmptyStringList),
  );
  const [currentQuestionId, setCurrentQuestionId] = useState<string>(() => {
    const history = readStored(QUESTIONNAIRE_HISTORY_KEY, [FIRST_QUESTION_ID], isNonEmptyStringList);
    return history[history.length - 1];
  });
  const [isLastQuestion, setIsLastQuestion] = useState<boolean>(false);

  // Save to sessionStorage whenever answers or history change
  useEffect(() => {
    try {
      sessionStorage.setItem(QUESTIONNAIRE_ANSWERS_KEY, JSON.stringify(answers));
      sessionStorage.setItem(QUESTIONNAIRE_HISTORY_KEY, JSON.stringify(questionHistory));
    } catch (error) {
      console.error("Error saving to sessionStorage:", error);
    }
  }, [answers, questionHistory]);

  const updateAnswer = (questionId: string, answer: string | string[]) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }));
  };

  const replaceAnswers = (next: UserAnswers) => setAnswers(next);

  // Go to next question with optional answer override
  const goToNextQuestion = (answerOverride?: string | string[]) => {
    const next = nextStep(currentQuestionId, answers, answerOverride);

    if (!next) {
      setIsLastQuestion(true);
      return;
    }
    
    // Abschnittsmessung: neuer Abschnitt erreicht (zählt einmal pro Durchlauf)
    trackSection(next.section);

    setCurrentQuestionId(next.questionId);
    setQuestionHistory(prev => [...prev, next.questionId]);
    setIsLastQuestion(false);
  };

  // Go back to previous question
  const goToPreviousQuestion = () => {
    if (questionHistory.length > 1) {
      const newHistory = questionHistory.slice(0, -1);
      setQuestionHistory(newHistory);
      setCurrentQuestionId(newHistory[newHistory.length - 1]);
      setIsLastQuestion(false);
    }
  };

  // Reset questionnaire to beginning
  const resetQuestionnaire = () => {
    setCurrentQuestionId(FIRST_QUESTION_ID);
    setAnswers({});
    setQuestionHistory([FIRST_QUESTION_ID]);
    setIsLastQuestion(false);
    resetSectionTracking();
    
    // Clear sessionStorage
    try {
      sessionStorage.removeItem(QUESTIONNAIRE_ANSWERS_KEY);
      sessionStorage.removeItem(QUESTIONNAIRE_HISTORY_KEY);
    } catch (error) {
      console.error("Error clearing sessionStorage:", error);
    }
  };

  return (
    <QuestionnaireContext.Provider
      value={{
        currentQuestionId,
        answers,
        updateAnswer,
        replaceAnswers,
        goToNextQuestion,
        goToPreviousQuestion,
        resetQuestionnaire,
        questionHistory,
        isLastQuestion,
      }}
    >
      {children}
    </QuestionnaireContext.Provider>
  );
};

export const useQuestionnaire = (): QuestionnaireContextType => {
  const context = useContext(QuestionnaireContext);
  if (!context) {
    throw new Error("useQuestionnaire must be used within a QuestionnaireProvider");
  }
  return context;
};