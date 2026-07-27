import { useState, useEffect, useCallback, useRef } from 'react';
import { useGame } from '../context/GameContext';
import he from 'he';

// Relative weights for the "Any Category" mix. Categories omitted here default
// to a weight of 1. Anime & Video Games are down-weighted; Animals, Science, and
// pop-culture topics (Film/Music/TV/Celebrities) are boosted. When the player
// hasn't picked a specific category, one is chosen per 10-question round using
// these weights (OpenTDB has no native way to weight or exclude categories).
const CATEGORY_WEIGHTS: Record<number, number> = {
  11: 1.8, // Entertainment: Film
  12: 1.8, // Entertainment: Music
  14: 1.8, // Entertainment: Television
  15: 0.35, // Entertainment: Video Games (down)
  17: 1.9, // Science & Nature
  18: 1.5, // Science: Computers
  19: 1.2, // Science: Mathematics
  26: 1.6, // Entertainment: Celebrities
  27: 1.9, // Animals
  30: 1.3, // Science: Gadgets
  31: 0.35, // Entertainment: Japanese Anime & Manga (down)
};

// Full list of OpenTDB category IDs used for weighted "Any Category" selection.
const ALL_CATEGORY_IDS = [
  9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22,
  23, 24, 25, 26, 27, 28, 29, 30, 31, 32,
];

// Pick a weighted-random category id from the full pool.
function pickWeightedCategory(): number {
  const total = ALL_CATEGORY_IDS.reduce((sum, id) => sum + (CATEGORY_WEIGHTS[id] ?? 1), 0);
  let roll = Math.random() * total;
  for (const id of ALL_CATEGORY_IDS) {
    roll -= CATEGORY_WEIGHTS[id] ?? 1;
    if (roll <= 0) return id;
  }
  return ALL_CATEGORY_IDS[ALL_CATEGORY_IDS.length - 1];
}

export interface Question {
  category: string;
  type: 'multiple' | 'boolean';
  difficulty: 'easy' | 'medium' | 'hard';
  question: string;
  correct_answer: string;
  incorrect_answers: string[];
  all_answers: string[]; // Shuffled
}

export function useTrivia() {
  const { settings, gameStarted } = useGame();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('trivia_session_token'));
  
  const isFetchingToken = useRef(false);

  // Helper to fetch session token
  const getSessionToken = useCallback(async () => {
    if (isFetchingToken.current) return null;
    isFetchingToken.current = true;
    try {
      const response = await fetch('https://opentdb.com/api_token.php?command=request');
      const data = await response.json();
      if (data.response_code === 0) {
        localStorage.setItem('trivia_session_token', data.token);
        setToken(data.token);
        return data.token;
      }
    } catch (err) {
      console.error('Failed to fetch session token:', err);
    } finally {
      isFetchingToken.current = false;
    }
    return null;
  }, []);

  const fetchQuestions = useCallback(async (retryWithNewToken = true, rateLimitRetries = 3, noResultsRetries = 4) => {
    setLoading(true);
    setError(null);
    try {
      let currentToken = token;
      if (!currentToken) {
        currentToken = await getSessionToken();
        if (currentToken) await new Promise(resolve => setTimeout(resolve, 1200));
      }

      let url = `https://opentdb.com/api.php?amount=10`;
      if (settings.difficulty !== 'any') {
        url += `&difficulty=${settings.difficulty}`;
      }
      // A specific category overrides the weighted mix; otherwise pick a
      // weighted-random category so the overall distribution favors
      // animals/science/pop-culture over anime/video games.
      const categoryId = settings.categoryId !== null ? settings.categoryId : pickWeightedCategory();
      url += `&category=${categoryId}`;
      if (currentToken) {
        url += `&token=${currentToken}`;
      }

      const response = await fetch(url);
      const data = await response.json();

      if (data.response_code === 0) {
        const processedQuestions = data.results.map((q: any) => {
          const decodedQuestion = he.decode(q.question);
          const decodedCorrect = he.decode(q.correct_answer);
          const decodedIncorrect = q.incorrect_answers.map((a: string) => he.decode(a));
          const all = [...decodedIncorrect, decodedCorrect].sort(() => Math.random() - 0.5);
          return {
            ...q,
            question: decodedQuestion,
            correct_answer: decodedCorrect,
            incorrect_answers: decodedIncorrect,
            all_answers: all
          };
        });
        setQuestions(processedQuestions);
        setCurrentIndex(0);
      } else if ((data.response_code === 3 || data.response_code === 4) && retryWithNewToken) {
        const newToken = await getSessionToken();
        if (newToken) {
          await new Promise(resolve => setTimeout(resolve, 2000));
          return fetchQuestions(false, rateLimitRetries);
        }
      } else if (data.response_code === 5) {
        if (rateLimitRetries > 0) {
          await new Promise(resolve => setTimeout(resolve, 6000));
          return fetchQuestions(retryWithNewToken, rateLimitRetries - 1);
        }
        setError('Rate Limit: API is still busy. Please wait a moment and click Retry.');
      } else if (data.response_code === 1 && settings.categoryId === null && noResultsRetries > 0) {
        // A weighted category came up short for this difficulty — re-roll a
        // different category rather than surfacing an error to the player.
        await new Promise(resolve => setTimeout(resolve, 1500));
        return fetchQuestions(retryWithNewToken, rateLimitRetries, noResultsRetries - 1);
      } else {
        switch (data.response_code) {
          case 1: setError('No Results: Not enough questions for these settings.'); break;
          case 2: setError('Invalid Parameter: The API request was malformed.'); break;
          default: setError(`API Error: Code ${data.response_code}. Try again later.`);
        }
      }
    } catch (err) {
      setError('Network Error: Could not connect to trivia database.');
      console.error('Fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [settings.difficulty, settings.categoryId, token, getSessionToken]);

  useEffect(() => {
    if (!gameStarted) {
      setQuestions([]);
      setCurrentIndex(0);
      setError(null);
    }
  }, [gameStarted]);

  useEffect(() => {
    if (gameStarted && questions.length === 0 && !loading && !error) {
      fetchQuestions();
    }
  }, [gameStarted, questions.length, loading, error, fetchQuestions]);

  const nextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      setQuestions([]); 
    }
  };

  return {
    currentQuestion: questions[currentIndex],
    loading,
    error,
    nextQuestion,
    refreshQuestions: () => {
      setQuestions([]);
      setError(null);
    }
  };
}
