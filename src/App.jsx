import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';

const DEMO_KEY = 'quizclub-demo-v1';
const LiveSession = React.lazy(() => import('./LiveSession.jsx'));
const QuizAnalytics = React.lazy(() => import('./QuizAnalytics.jsx'));
const AdminQuizList = React.lazy(() => import('./AdminQuizList.jsx'));
const DEMO_QUIZZES = [
  {
    id: 'quiz-planete',
    title: 'Notre planète',
    description: 'Des océans aux sommets, explorez les grands équilibres du vivant.',
    category: 'Nature',
    published: true,
    levels: [
      {
        id: 'planete-1',
        title: 'Terre en vue',
        questions: [
          { prompt: 'Quel est le plus grand océan de la planète ?', explanation: 'Le Pacifique couvre environ un tiers de la surface terrestre.', answers: [{ id: 'p1a1', text: 'Atlantique', correct: false }, { id: 'p1a2', text: 'Pacifique', correct: true }, { id: 'p1a3', text: 'Indien', correct: false }, { id: 'p1a4', text: 'Arctique', correct: false }] },
          { prompt: 'Combien de continents compte-t-on généralement ?', explanation: 'Le modèle le plus courant distingue sept continents.', answers: [{ id: 'p2a1', text: 'Cinq', correct: false }, { id: 'p2a2', text: 'Six', correct: false }, { id: 'p2a3', text: 'Sept', correct: true }, { id: 'p2a4', text: 'Huit', correct: false }] },
          { prompt: 'Quel gaz est le plus présent dans l’atmosphère terrestre ?', explanation: 'L’azote représente près de 78 % de l’air que nous respirons.', answers: [{ id: 'p3a1', text: 'Oxygène', correct: false }, { id: 'p3a2', text: 'Dioxyde de carbone', correct: false }, { id: 'p3a3', text: 'Azote', correct: true }, { id: 'p3a4', text: 'Argon', correct: false }] },
        ],
      },
      {
        id: 'planete-2',
        title: 'Le monde vivant',
        questions: [
          { prompt: 'Quel mammifère est capable de voler ?', explanation: 'Les chauves-souris sont les seuls mammifères capables de vol actif.', answers: [{ id: 'p4a1', text: 'L’écureuil volant', correct: false }, { id: 'p4a2', text: 'La chauve-souris', correct: true }, { id: 'p4a3', text: 'Le lémurien', correct: false }, { id: 'p4a4', text: 'Le colugo', correct: false }] },
          { prompt: 'Comment appelle-t-on un animal qui se nourrit de plantes et de viande ?', explanation: 'Omnivore vient du latin omnis (tout) et vorare (dévorer).', answers: [{ id: 'p5a1', text: 'Herbivore', correct: false }, { id: 'p5a2', text: 'Carnivore', correct: false }, { id: 'p5a3', text: 'Omnivore', correct: true }, { id: 'p5a4', text: 'Insectivore', correct: false }] },
        ],
      },
    ],
  },
  {
    id: 'quiz-cinema',
    title: 'Dans les coulisses du cinéma',
    description: 'Des métiers du plateau aux secrets de fabrication des films.',
    category: 'Culture',
    published: true,
    levels: [
      {
        id: 'cinema-1',
        title: 'Action !',
        questions: [
          { prompt: 'Qui dirige la vision artistique d’un film sur le plateau ?', explanation: 'Le ou la cinéaste dirige les interprètes et les équipes pour donner forme au film.', answers: [{ id: 'c1a1', text: 'Le chef opérateur', correct: false }, { id: 'c1a2', text: 'Le réalisateur', correct: true }, { id: 'c1a3', text: 'Le producteur', correct: false }, { id: 'c1a4', text: 'Le monteur', correct: false }] },
          { prompt: 'Quel métier assemble les plans après le tournage ?', explanation: 'Le montage donne son rythme et sa continuité au récit filmé.', answers: [{ id: 'c2a1', text: 'Le décorateur', correct: false }, { id: 'c2a2', text: 'Le scripte', correct: false }, { id: 'c2a3', text: 'Le monteur', correct: true }, { id: 'c2a4', text: 'Le régisseur', correct: false }] },
          { prompt: 'Que désigne un storyboard ?', explanation: 'Il s’agit d’une suite de dessins qui prévisualise les plans d’une scène.', answers: [{ id: 'c3a1', text: 'Le découpage dessiné des scènes', correct: true }, { id: 'c3a2', text: 'La liste des acteurs', correct: false }, { id: 'c3a3', text: 'Le générique de fin', correct: false }, { id: 'c3a4', text: 'Le budget du film', correct: false }] },
        ],
      },
    ],
  },
  {
    id: 'quiz-sciences',
    title: 'Petites expériences',
    description: 'Des idées simples pour comprendre les phénomènes autour de nous.',
    category: 'Sciences',
    published: true,
    levels: [
      {
        id: 'sciences-1',
        title: 'Curiosité en mouvement',
        questions: [
          { prompt: 'Quelle force nous garde à la surface de la Terre ?', explanation: 'La gravité attire les objets vers le centre de la Terre.', answers: [{ id: 's1a1', text: 'Le magnétisme', correct: false }, { id: 's1a2', text: 'La gravité', correct: true }, { id: 's1a3', text: 'La pression', correct: false }, { id: 's1a4', text: 'La friction', correct: false }] },
          { prompt: 'À quelle température l’eau bout-elle au niveau de la mer ?', explanation: 'La température d’ébullition de l’eau pure est de 100 °C à pression normale.', answers: [{ id: 's2a1', text: '80 °C', correct: false }, { id: 's2a2', text: '90 °C', correct: false }, { id: 's2a3', text: '100 °C', correct: true }, { id: 's2a4', text: '120 °C', correct: false }] },
          { prompt: 'Quelle planète est surnommée la planète rouge ?', explanation: 'La poussière riche en oxyde de fer donne à Mars sa teinte rougeâtre.', answers: [{ id: 's3a1', text: 'Vénus', correct: false }, { id: 's3a2', text: 'Mars', correct: true }, { id: 's3a3', text: 'Jupiter', correct: false }, { id: 's3a4', text: 'Mercure', correct: false }] },
        ],
      },
    ],
  },
  {
    id: 'quiz-jardin',
    title: 'Le jardin des curieux',
    description: 'Rencontrez les petits alliés du jardin et découvrez comment les plantes grandissent.',
    category: 'Nature',
    published: true,
    levels: [
      {
        id: 'jardin-1',
        title: 'Les petits alliés',
        questions: [
          {
            prompt: 'Quelle visiteuse transporte souvent le pollen de fleur en fleur ?',
            explanation: 'En butinant, les abeilles transportent du pollen et participent à la pollinisation.',
            image_url: '/illustrations/abeille-jardin.svg',
            image_alt: 'Illustration d’une abeille qui butine une fleur rose dans un jardin.',
            answers: [{ id: 'j1a1', text: 'Une abeille', correct: true }, { id: 'j1a2', text: 'Une coccinelle', correct: false }, { id: 'j1a3', text: 'Une libellule', correct: false }, { id: 'j1a4', text: 'Une fourmi', correct: false }],
          },
          {
            prompt: 'Quelle partie de la plante absorbe principalement l’eau du sol ?',
            explanation: 'Les racines puisent l’eau et les sels minéraux dans le sol.',
            image_url: '/illustrations/racines-jardin.svg',
            image_alt: 'Illustration d’une plante avec ses racines visibles sous la terre.',
            answers: [{ id: 'j2a1', text: 'Les feuilles', correct: false }, { id: 'j2a2', text: 'La fleur', correct: false }, { id: 'j2a3', text: 'Les racines', correct: true }, { id: 'j2a4', text: 'La tige', correct: false }],
          },
        ],
      },
      {
        id: 'jardin-2',
        title: 'Au fil des saisons',
        questions: [
          {
            prompt: 'De quoi une graine a-t-elle généralement besoin pour commencer à germer ?',
            explanation: 'Avec de l’eau, de l’air et une température adaptée, une graine peut commencer à germer.',
            answers: [{ id: 'j3a1', text: 'D’eau et de bonnes conditions', correct: true }, { id: 'j3a2', text: 'De lumière uniquement', correct: false }, { id: 'j3a3', text: 'De sable sec', correct: false }, { id: 'j3a4', text: 'De vent fort', correct: false }],
          },
        ],
      },
    ],
  },
];

const emptyQuestion = () => ({
  prompt: '',
  explanation: '',
  image_url: '',
  image_alt: '',
  answers: [{ text: '', correct: true }, { text: '', correct: false }, { text: '', correct: false }, { text: '', correct: false }],
});

const emptyLevel = () => ({ title: '', questions: [emptyQuestion()] });

function readDemoStore() {
  try {
    const stored = JSON.parse(localStorage.getItem(DEMO_KEY));
    if (stored && Array.isArray(stored.quizzes) && Array.isArray(stored.progress)) {
      const sampleQuizzes = DEMO_QUIZZES.filter((quiz) => !stored.quizzes.some((savedQuiz) => savedQuiz.id === quiz.id));
      return { ...stored, quizzes: [...stored.quizzes, ...sampleQuizzes] };
    }
  } catch {
    // A corrupted local preview can be safely rebuilt from its sample data.
  }
  return { quizzes: DEMO_QUIZZES, progress: [] };
}

function exampleQuizDraft() {
  const sample = DEMO_QUIZZES.find((quiz) => quiz.id === 'quiz-jardin');
  return {
    title: sample.title,
    description: sample.description,
    category: sample.category,
    levels: sample.levels.map((level) => ({
      title: level.title,
      questions: level.questions.map((question) => ({
        prompt: question.prompt,
        explanation: question.explanation,
        image_url: question.image_url || '',
        image_alt: question.image_alt || '',
        answers: question.answers.map((answer) => ({ text: answer.text, correct: answer.correct })),
      })),
    })),
  };
}

function playerEmail(name) {
  const username = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return `${username}@joueurs.quizclub.app`;
}

function Icon({ name, size = 20 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z" /><path d="M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20" /></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /><path d="M12 14v3" /></>,
    logout: <><path d="M10 17l5-5-5-5" /><path d="M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
    back: <><path d="m15 18-6-6 6-6" /><path d="M9 12h12" /></>,
    spark: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
  };
  return <svg {...common}>{paths[name] || paths.spark}</svg>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [accountMode, setAccountMode] = useState('player');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [screen, setScreen] = useState('home');
  const [quizzes, setQuizzes] = useState([]);
  const [levels, setLevels] = useState([]);
  const [progress, setProgress] = useState([]);
  const [hostedSessions, setHostedSessions] = useState([]);
  const [joinedSessions, setJoinedSessions] = useState([]);
  const [adminProfiles, setAdminProfiles] = useState([]);
  const [selectedProfileIds, setSelectedProfileIds] = useState([]);
  const [inactiveDays, setInactiveDays] = useState('90');
  const [profilesLoading, setProfilesLoading] = useState(false);
  const [liveSessionId, setLiveSessionId] = useState(null);
  const [joinCode, setJoinCode] = useState('');
  const [sessionQuizId, setSessionQuizId] = useState('');
  const [sessionMode, setSessionMode] = useState('self_paced');
  const [analyticsQuiz, setAnalyticsQuiz] = useState(null);
  const [quizAnalytics, setQuizAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [demoData, setDemoData] = useState(() => readDemoStore());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [notice, setNotice] = useState('');
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [draft, setDraft] = useState({ title: '', description: '', category: '', levels: [emptyLevel()] });

  const demo = !isSupabaseConfigured;
  const displayName = user?.displayName || user?.user_metadata?.display_name || user?.email?.split('@')[0] || '';
  const visibleQuizzes = useMemo(() => quizzes.filter((quiz) => quiz.published || isAdmin), [quizzes, isAdmin]);
  const myProgress = useMemo(() => progress.filter((item) => demo ? item.player_name === displayName : item.user_id === user?.id), [progress, demo, displayName, user?.id]);

  useEffect(() => {
    if (!supabase) {
      const store = readDemoStore();
      const storedPlayer = sessionStorage.getItem('quizclub-preview-player');
      setDemoData(store);
      setQuizzes(store.quizzes);
      setLevels(store.quizzes.flatMap((quiz) => quiz.levels.map((level, index) => ({ ...level, quiz_id: quiz.id, sort_order: index }))));
      setProgress(store.progress);
      if (storedPlayer) setUser({ displayName: storedPlayer, demo: true });
      setIsAdmin(sessionStorage.getItem('quizclub-preview-admin') === 'true');
      setLoading(false);
      return undefined;
    }

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setNotice(error.message);
      setUser(data?.session?.user || null);
      setLoading(false);
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      if (!session) {
        setIsAdmin(false);
        setQuizzes([]);
        setLevels([]);
        setProgress([]);
      }
    });
    return () => authListener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (demo || !user) return;
    let active = true;
    async function loadAccount() {
      setLoading(true);
      const [profileResult, adminResult, quizResult, levelResult, progressResult, hostedResult, participantResult] = await Promise.all([
        supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle(),
        supabase.rpc('is_admin'),
        supabase.from('quizzes').select('*').order('created_at', { ascending: false }),
        supabase.from('quiz_levels').select('*').order('sort_order'),
        supabase.from('player_progress').select('*').eq('user_id', user.id),
        supabase.from('quiz_sessions').select('*').eq('host_id', user.id).order('created_at', { ascending: false }),
        supabase.from('quiz_session_participants').select('session_id').eq('user_id', user.id),
      ]);
      if (!active) return;
      const failed = [profileResult, adminResult, quizResult, levelResult, progressResult, hostedResult, participantResult].find((item) => item.error);
      if (failed) setNotice(`Supabase : ${failed.error.message}`);
      const participantSessionIds = [...new Set((participantResult.data || []).map((row) => row.session_id))];
      const joinedResult = participantSessionIds.length
        ? await supabase.from('quiz_sessions').select('*').in('id', participantSessionIds).neq('status', 'finished').order('created_at', { ascending: false })
        : { data: [], error: null };
      if (joinedResult.error) setNotice(`Supabase : ${joinedResult.error.message}`);
      if (profileResult.data?.display_name) {
        setUser((current) => current && ({ ...current, user_metadata: { ...current.user_metadata, display_name: profileResult.data.display_name } }));
      }
      setIsAdmin(Boolean(adminResult.data));
      setQuizzes(quizResult.data || []);
      setLevels(levelResult.data || []);
      setProgress(progressResult.data || []);
      setHostedSessions(hostedResult.data || []);
      setJoinedSessions(joinedResult.data || []);
      const savedSessionId = sessionStorage.getItem('quizclub-live-session');
      if (savedSessionId && [...(hostedResult.data || []), ...(joinedResult.data || [])].some((row) => row.id === savedSessionId)) {
        setLiveSessionId(savedSessionId);
        setScreen('live');
      }
      setLoading(false);
    }
    loadAccount();
    return () => { active = false; };
  }, [demo, user?.id, refreshVersion]);

  function updateDemoData(next) {
    setDemoData(next);
    setQuizzes(next.quizzes);
    setLevels(next.quizzes.flatMap((quiz) => quiz.levels.map((level, index) => ({ ...level, quiz_id: quiz.id, sort_order: index }))));
    setProgress(next.progress);
    localStorage.setItem(DEMO_KEY, JSON.stringify(next));
  }

  async function signIn(event) {
    event.preventDefault();
    setNotice('');
    if (demo) {
      const player = accountMode === 'admin'
        ? email.trim().split('@')[0] || 'Admin démo'
        : name.trim();
      if (!player) return setNotice('Saisissez votre prénom pour commencer.');
      sessionStorage.setItem('quizclub-preview-player', player);
      sessionStorage.setItem('quizclub-preview-admin', String(accountMode === 'admin'));
      setUser({ displayName: player, demo: true });
      setIsAdmin(accountMode === 'admin');
      setDemoData(readDemoStore());
      const store = readDemoStore();
      setQuizzes(store.quizzes);
      setLevels(store.quizzes.flatMap((quiz) => quiz.levels.map((level, index) => ({ ...level, quiz_id: quiz.id, sort_order: index }))));
      setProgress(store.progress);
      setScreen(accountMode === 'admin' ? 'admin' : 'home');
      return;
    }
    setBusy(true);
    const identifier = accountMode === 'player' ? playerEmail(name.trim()) : email.trim();
    const { error } = authMode === 'signup'
      ? await supabase.auth.signUp({ email: identifier, password, options: { data: { display_name: name.trim() } } })
      : await supabase.auth.signInWithPassword({ email: identifier, password });
    setBusy(false);
    if (error) return setNotice(error.message);
    if (authMode === 'signup') setNotice('Compte créé. Vous pouvez maintenant vous connecter.');
  }

  async function signOut() {
    sessionStorage.removeItem('quizclub-live-session');
    setLiveSessionId(null);
    if (demo) {
      sessionStorage.removeItem('quizclub-preview-player');
      sessionStorage.removeItem('quizclub-preview-admin');
      setUser(null);
      setIsAdmin(false);
      setScreen('home');
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) setNotice(`Déconnexion impossible : ${error.message}`);
    else setScreen('home');
  }

  function openQuiz(quiz) {
    setSelectedQuiz(quiz);
    setScreen('quiz');
  }

  async function startLevel(quiz, level) {
    setBusy(true);
    setNotice('');
    setSelectedQuiz(quiz);
    setSelectedLevel(level);
    setAnswers({});
    setQuestionIndex(0);
    setResult(null);
    if (demo) {
      setQuestions((level.questions || []).map((question, index) => ({
        ...question,
        id: question.id || `${level.id}-question-${index}`,
      })));
      setScreen('play');
      setBusy(false);
      return;
    }
    const { data: questionRows, error: questionError } = await supabase.from('questions').select('*').eq('level_id', level.id).order('sort_order');
    if (questionError) {
      setNotice(`Impossible d’ouvrir ce niveau : ${questionError.message}`);
      setBusy(false);
      return;
    }
    const ids = questionRows.map((question) => question.id);
    const { data: answerRows, error: answerError } = await supabase.from('answers').select('*').in('question_id', ids).order('sort_order');
    if (answerError) {
      setNotice(`Impossible de charger les réponses : ${answerError.message}`);
      setBusy(false);
      return;
    }
    setQuestions(questionRows.map((question) => ({
      ...question,
      answers: answerRows.filter((answer) => answer.question_id === question.id).map((answer) => ({ ...answer, text: answer.answer_text })),
    })));
    setScreen('play');
    setBusy(false);
  }

  async function finishLevel() {
    const picked = questions.map((question) => answers[question.id]).filter(Boolean);
    if (picked.length !== questions.length) return setNotice('Répondez à chaque question avant de terminer.');
    setBusy(true);
    setNotice('');
    let outcome;
    if (demo) {
      const score = questions.reduce((sum, question) => sum + (question.answers.find((answer) => answer.id === answers[question.id])?.correct ? 1 : 0), 0);
      const review = questions.map((question) => {
        const selectedAnswer = question.answers.find((answer) => answer.id === answers[question.id]);
        const correctAnswer = question.answers.find((answer) => answer.correct);
        return {
          question_id: question.id,
          prompt: question.prompt,
          explanation: question.explanation,
          image_url: question.image_url,
          image_alt: question.image_alt,
          selected_answer_text: selectedAnswer?.text || selectedAnswer?.answer_text,
          correct_answer_text: correctAnswer?.text || correctAnswer?.answer_text,
          is_correct: selectedAnswer?.id === correctAnswer?.id,
        };
      });
      outcome = { score, total: questions.length, passed: score * 100 >= questions.length * 70, review };
      const old = demoData.progress.find((item) => item.level_id === selectedLevel.id && item.player_name === displayName);
      const row = {
        level_id: selectedLevel.id,
        player_name: displayName,
        last_score: outcome.score,
        best_score: Math.max(old?.best_score || 0, outcome.score),
        attempts: (old?.attempts || 0) + 1,
        completed_at: outcome.passed ? old?.completed_at || new Date().toISOString() : old?.completed_at || null,
      };
      updateDemoData({ ...demoData, progress: [...demoData.progress.filter((item) => !(item.level_id === selectedLevel.id && item.player_name === displayName)), row] });
    } else {
      const { data, error } = await supabase.rpc('submit_level_attempt_with_review', { p_level_id: selectedLevel.id, p_answer_ids: picked });
      if (error) {
        setBusy(false);
        return setNotice(`La tentative n’a pas été enregistrée : ${error.message}`);
      }
      if (!data || !Array.isArray(data.review)) {
        setBusy(false);
        return setNotice('Le récapitulatif est indisponible. Mettez à jour le schéma Supabase puis réessayez.');
      }
      outcome = { score: data.score, total: data.total, passed: data.passed, review: data.review };
      setRefreshVersion((version) => version + 1);
    }
    setResult(outcome);
    setScreen('result');
    setBusy(false);
  }

  async function togglePublished(quiz) {
    setNotice('');
    if (demo) {
      updateDemoData({
        ...demoData,
        quizzes: demoData.quizzes.map((item) => item.id === quiz.id ? { ...item, published: !item.published } : item),
      });
      return;
    }
    const { error } = await supabase.from('quizzes').update({ published: !quiz.published }).eq('id', quiz.id);
    if (error) setNotice(`Publication impossible : ${error.message}`);
    else setRefreshVersion((version) => version + 1);
  }

  async function loadQuizAnalytics(quiz) {
    setAnalyticsLoading(true);
    const { data, error } = await supabase.rpc('admin_quiz_analytics', { p_quiz_id: quiz.id });
    setAnalyticsLoading(false);
    if (error) {
      setQuizAnalytics(null);
      setNotice(`Impossible de charger les statistiques : ${error.message}`);
      return;
    }
    setQuizAnalytics(data);
  }

  async function loadAdminProfiles() {
    if (demo) return;
    setProfilesLoading(true);
    const { data, error } = await supabase.rpc('admin_list_profiles');
    setProfilesLoading(false);
    if (error) {
      setAdminProfiles([]);
      setNotice(`Impossible de charger les profils : ${error.message}`);
      return;
    }
    setAdminProfiles(data || []);
  }

  async function deleteSelectedProfiles() {
    const deletableIds = selectedProfileIds.filter((id) =>
      id !== user?.id && adminProfiles.some((profile) => profile.user_id === id && !profile.is_admin),
    );
    if (deletableIds.length === 0) return setNotice('Sélectionnez au moins un profil joueur à supprimer.');
    const confirmed = window.confirm(`Supprimer définitivement ${deletableIds.length} profil${deletableIds.length > 1 ? 's' : ''} sélectionné${deletableIds.length > 1 ? 's' : ''} ? Leur progression et leurs réponses seront également supprimées.`);
    if (!confirmed) return;
    setBusy(true);
    setNotice('');
    const { data, error } = await supabase.rpc('admin_delete_profiles', { p_user_ids: deletableIds });
    setBusy(false);
    if (error) return setNotice(`Les profils n’ont pas été supprimés : ${error.message}`);
    setSelectedProfileIds([]);
    setNotice(`${data} profil${data === 1 ? '' : 's'} supprimé${data === 1 ? '' : 's'}.`);
    await loadAdminProfiles();
  }

  async function deleteInactiveProfiles() {
    const days = Number(inactiveDays);
    if (!Number.isInteger(days) || days < 1 || days > 36500) {
      return setNotice('Indiquez un nombre entier de jours compris entre 1 et 36500.');
    }
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const eligibleCount = adminProfiles.filter((profile) =>
      !profile.is_admin && profile.user_id !== user?.id && new Date(profile.last_active_at).getTime() < cutoff,
    ).length;
    if (eligibleCount === 0) return setNotice(`Aucun profil joueur n’est inactif depuis plus de ${days} jours.`);
    const confirmed = window.confirm(`Supprimer les ${eligibleCount} profil${eligibleCount > 1 ? 's' : ''} joueur${eligibleCount > 1 ? 's' : ''} inactif${eligibleCount > 1 ? 's' : ''} depuis plus de ${days} jours ? Leur progression et leurs réponses seront également supprimées.`);
    if (!confirmed) return;
    setBusy(true);
    setNotice('');
    const { data, error } = await supabase.rpc('admin_delete_inactive_profiles', { p_inactive_days: days });
    setBusy(false);
    if (error) return setNotice(`Le nettoyage des profils a échoué : ${error.message}`);
    setSelectedProfileIds([]);
    setNotice(`${data} profil${data === 1 ? '' : 's'} inactif${data === 1 ? '' : 's'} supprimé${data === 1 ? '' : 's'}.`);
    await loadAdminProfiles();
  }

  async function openQuizAnalytics(quiz) {
    setNotice('');
    setAnalyticsQuiz(quiz);
    setQuizAnalytics(null);
    setScreen('quiz-analytics');
    await loadQuizAnalytics(quiz);
  }

  async function deleteQuiz(quiz) {
    const confirmed = window.confirm(`Supprimer « ${quiz.title} » et toutes ses données (niveaux, tentatives, progression et sessions) ? Cette action est définitive.`);
    if (!confirmed) return;
    setBusy(true);
    setNotice('');
    const { error } = await supabase.from('quizzes').delete().eq('id', quiz.id);
    setBusy(false);
    if (error) return setNotice(`Le quiz n’a pas été supprimé : ${error.message}`);
    setHostedSessions((current) => current.filter((session) => session.quiz_id !== quiz.id));
    setRefreshVersion((version) => version + 1);
    if (analyticsQuiz?.id === quiz.id) {
      setAnalyticsQuiz(null);
      setQuizAnalytics(null);
      setScreen('admin');
    }
  }

  async function deleteLiveSession(session) {
    const confirmed = window.confirm(`Supprimer la session ${session.join_code} et toutes ses réponses ? Cette action est définitive.`);
    if (!confirmed) return;
    setBusy(true);
    setNotice('');
    const { error } = await supabase.from('quiz_sessions').delete().eq('id', session.id);
    setBusy(false);
    if (error) return setNotice(`La session n’a pas été supprimée : ${error.message}`);
    setHostedSessions((current) => current.filter((item) => item.id !== session.id));
    if (analyticsQuiz?.id === session.quiz_id) await loadQuizAnalytics(analyticsQuiz);
  }

  async function createQuiz(event) {
    event.preventDefault();
    setNotice('');
    const valid = draft.title.trim() && draft.levels.length > 0 && draft.levels.every((level) =>
      level.title.trim() && level.questions.length > 0 && level.questions.every((question) =>
        question.prompt.trim() && question.answers.length >= 2 && question.answers.every((answer) => answer.text.trim()) &&
        question.answers.filter((answer) => answer.correct).length === 1 &&
        (!question.image_url || question.image_alt.trim()),
      ),
    );
    if (!valid) return setNotice('Complétez chaque niveau et chaque question, définissez une bonne réponse et ajoutez un texte alternatif à chaque image.');
    setBusy(true);
    if (demo) {
      const quiz = {
        id: crypto.randomUUID(),
        title: draft.title.trim(),
        description: draft.description.trim(),
        category: draft.category.trim() || 'Culture générale',
        published: false,
        levels: draft.levels.map((level) => ({
          id: crypto.randomUUID(),
          title: level.title.trim(),
          questions: level.questions.map((question) => ({
            ...question,
            id: crypto.randomUUID(),
            answers: question.answers.map((answer) => ({ ...answer, id: crypto.randomUUID() })),
          })),
        })),
      };
      updateDemoData({ ...demoData, quizzes: [quiz, ...demoData.quizzes] });
    } else {
      const { error } = await supabase.rpc('create_quiz', {
        p_quiz: {
          title: draft.title.trim(),
          description: draft.description.trim(),
          category: draft.category.trim() || 'Culture générale',
          levels: draft.levels,
        },
      });
      if (error) {
        setBusy(false);
        return setNotice(`Le quiz n’a pas été créé : ${error.message}`);
      }
      setRefreshVersion((version) => version + 1);
    }
    setDraft({ title: '', description: '', category: '', levels: [emptyLevel()] });
    setBusy(false);
    setNotice('Quiz créé en brouillon. Vous pouvez le publier depuis la liste.');
    setScreen('admin');
  }

  function updateDraftLevel(levelIndex, patch) {
    setDraft((current) => ({ ...current, levels: current.levels.map((level, index) => index === levelIndex ? { ...level, ...patch } : level) }));
  }

  function updateDraftQuestion(levelIndex, questionIndexValue, patch) {
    setDraft((current) => ({
      ...current,
      levels: current.levels.map((level, index) => index === levelIndex
        ? { ...level, questions: level.questions.map((question, questionPosition) => questionPosition === questionIndexValue ? { ...question, ...patch } : question) }
        : level),
    }));
  }

  function updateDraftAnswer(levelIndex, questionIndexValue, answerIndex, patch) {
    const level = draft.levels[levelIndex];
    const question = level.questions[questionIndexValue];
    const nextAnswers = question.answers.map((answer, index) => {
      if (patch.correct) return { ...answer, correct: index === answerIndex };
      return index === answerIndex ? { ...answer, ...patch } : answer;
    });
    updateDraftQuestion(levelIndex, questionIndexValue, { answers: nextAnswers });
  }

  async function uploadQuestionImage(levelIndex, questionIndexValue, file) {
    if (!file) return;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const maxSize = demo ? 256 * 1024 : 5 * 1024 * 1024;
    if (!allowedTypes.includes(file.type)) {
      setNotice('Choisissez une image PNG, JPG ou WebP.');
      return;
    }
    if (file.size > maxSize) {
      setNotice(demo ? 'En aperçu local, choisissez une image de 256 Ko maximum.' : 'La taille maximale d’une image est de 5 Mo.');
      return;
    }

    setUploadingImage(true);
    setNotice('');
    let imageUrl;
    if (demo) {
      try {
        imageUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === 'string'
            ? resolve(reader.result)
            : reject(new Error('Le fichier image n’a pas pu être lu.'));
          reader.onerror = () => reject(new Error('Le fichier image n’a pas pu être lu.'));
          reader.readAsDataURL(file);
        });
      } catch (error) {
        setUploadingImage(false);
        setNotice(error.message);
        return;
      }
    } else {
      const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
      const filePath = `${user.id}/${crypto.randomUUID()}.${extension}`;
      const { data, error } = await supabase.storage
        .from('quiz-illustrations')
        .upload(filePath, file, { contentType: file.type, cacheControl: '3600', upsert: false });
      if (error) {
        setUploadingImage(false);
        setNotice(`L’image n’a pas été envoyée : ${error.message}`);
        return;
      }
      imageUrl = supabase.storage.from('quiz-illustrations').getPublicUrl(data.path).data.publicUrl;
    }

    updateDraftQuestion(levelIndex, questionIndexValue, { image_url: imageUrl, image_alt: '' });
    setUploadingImage(false);
  }

  function loadExampleQuiz() {
    const hasDraftContent = draft.title.trim() || draft.levels.some((level) =>
      level.title.trim() || level.questions.some((question) => question.prompt.trim()),
    );
    if (hasDraftContent && !window.confirm('Remplacer le brouillon actuel par le quiz exemple ?')) return;
    setDraft(exampleQuizDraft());
    setNotice('Exemple chargé. Vous pouvez modifier son contenu avant de le créer.');
  }

  function goHome() {
    if (liveSessionId) {
      sessionStorage.removeItem('quizclub-live-session');
      setLiveSessionId(null);
    }
    setScreen('home');
    setSelectedQuiz(null);
    setSelectedLevel(null);
    setNotice('');
  }

  async function createLiveSession(event) {
    event.preventDefault();
    const quizId = sessionQuizId || quizzes.find((quiz) => quiz.published)?.id;
    if (!quizId) return setNotice('Publiez un quiz avant de créer une session.');
    setBusy(true);
    setNotice('');
    const { data, error } = await supabase.rpc('create_live_session', {
      p_quiz_id: quizId,
      p_mode: sessionMode,
    });
    setBusy(false);
    if (error) return setNotice(`La session n’a pas été créée : ${error.message}`);
    sessionStorage.setItem('quizclub-live-session', data.id);
    setLiveSessionId(data.id);
    setScreen('live');
  }

  async function joinLiveSession(event) {
    event.preventDefault();
    if (!joinCode.trim()) return setNotice('Saisissez le code communiqué par l’organisateur.');
    setBusy(true);
    setNotice('');
    const { data, error } = await supabase.rpc('join_live_session', { p_join_code: joinCode.trim() });
    setBusy(false);
    if (error) return setNotice(`Impossible de rejoindre la session : ${error.message}`);
    sessionStorage.setItem('quizclub-live-session', data);
    setLiveSessionId(data);
    setJoinCode('');
    setScreen('live');
  }

  function exitLiveSession() {
    sessionStorage.removeItem('quizclub-live-session');
    setLiveSessionId(null);
    setScreen(isAdmin ? 'admin' : 'home');
    setRefreshVersion((version) => version + 1);
  }

  if (loading) {
    return <main className="loading-screen"><span className="brand-mark">q</span><p>On prépare votre espace…</p></main>;
  }

  if (!user) {
    return (
      <main className="welcome">
        <section className="welcome-art" aria-label="Bienvenue sur Quizclub">
          <div className="welcome-brand"><span className="brand-mark">q</span><span>quizclub</span></div>
          <div className="welcome-copy">
            <p className="welcome-kicker"><span className="live-dot" /> Un terrain de jeu pour les idées</p>
            <h1>La curiosité<br />fait son chemin.</h1>
            <p>Des quiz à explorer, des niveaux à franchir et de nouvelles choses à retenir en route.</p>
          </div>
          <div className="orbit-note"><Icon name="spark" size={19} /><span>Le savoir aime<br />les détours.</span></div>
          <div className="welcome-foot">Choisissez un sujet. Suivez votre élan.</div>
          <span className="art-shape shape-one" /><span className="art-shape shape-two" /><span className="art-shape shape-three" />
        </section>
        <section className="welcome-form-wrap">
          <div className="welcome-form">
            <div className="mobile-brand"><span className="brand-mark">q</span><span>quizclub</span></div>
            <p className="form-eyebrow">Votre espace de jeu</p>
            <h2>{authMode === 'signup' ? 'Créer un compte' : 'Ravi de vous revoir'}</h2>
            <p className="form-intro">Connectez-vous pour retrouver votre progression.</p>
            <div className="account-tabs" role="tablist" aria-label="Type de compte">
              <button type="button" role="tab" aria-selected={accountMode === 'player'} className={accountMode === 'player' ? 'active' : ''} onClick={() => { setAccountMode('player'); setAuthMode('login'); setNotice(''); }}>Joueur</button>
              <button type="button" role="tab" aria-selected={accountMode === 'admin'} className={accountMode === 'admin' ? 'active' : ''} onClick={() => { setAccountMode('admin'); setAuthMode('login'); setNotice(''); }}>Administration</button>
            </div>
            <form onSubmit={signIn} className="auth-form">
              {accountMode === 'player' ? (
                <label>
                  Votre nom
                  <input name="username" value={name} onChange={(event) => setName(event.target.value)} placeholder="Ex. Camille Martin" autoComplete="username" required minLength={3} />
                </label>
              ) : (
                <label>
                  Adresse e-mail
                  <input type="email" name="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="vous@exemple.fr" autoComplete="username" required />
                </label>
              )}
              {!demo && <label>
                Mot de passe
                <input type="password" name="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="8 caractères minimum" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} required minLength={8} />
              </label>}
              {demo && <p className="preview-hint">{accountMode === 'admin' ? 'Aperçu local uniquement : cet accès admin n’est pas protégé.' : 'Aucun mot de passe n’est demandé dans l’aperçu local.'}</p>}
              {notice && <p className="notice" role="alert">{notice}</p>}
              <button className="button button-primary auth-submit" type="submit" disabled={busy}>{busy ? 'Un instant…' : authMode === 'signup' ? 'Créer mon compte' : 'Entrer dans mon espace'} <Icon name="arrow" size={18} /></button>
            </form>
            {accountMode === 'player' && !demo && <p className="auth-switch">{authMode === 'signup' ? 'Vous avez déjà un compte ?' : 'Nouveau sur Quizclub ?'} <button type="button" onClick={() => { setAuthMode(authMode === 'signup' ? 'login' : 'signup'); setNotice(''); }}>{authMode === 'signup' ? 'Se connecter' : 'Créer un compte'}</button></p>}
            <p className="auth-privacy"><Icon name="lock" size={15} /> Votre progression reste liée à votre compte.</p>
          </div>
          <p className="site-caption">{demo ? 'Mode aperçu — les données restent sur cet appareil.' : 'Un compte joueur se crée avec un nom et un mot de passe.'}</p>
        </section>
      </main>
    );
  }

  const levelForProgress = (progressRow) => levels.find((level) => level.id === progressRow.level_id);
  const completedLevels = myProgress.filter((item) => item.completed_at);
  const totalLevels = levels.filter((level) => visibleQuizzes.some((quiz) => quiz.id === level.quiz_id)).length;
  const currentQuestion = questions[questionIndex];

  if (screen === 'live' && liveSessionId && !demo) {
    return <Suspense fallback={<main className="loading-screen"><span className="brand-mark">q</span><p>On ouvre la session…</p></main>}><LiveSession sessionId={liveSessionId} user={user} onExit={exitLiveSession} /></Suspense>;
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="side-brand" onClick={goHome} aria-label="Quizclub, accueil"><span className="brand-mark">q</span><span>quizclub</span></button>
        <div className="side-label">Votre espace</div>
        <nav className="side-nav" aria-label="Navigation principale">
          <button className={screen === 'home' ? 'selected' : ''} onClick={goHome}><Icon name="grid" /> Tableau de bord</button>
          <button className={screen === 'library' ? 'selected' : ''} onClick={() => setScreen('library')}><Icon name="book" /> Tous les quiz</button>
          {isAdmin && <button className={screen === 'admin' ? 'selected' : ''} onClick={() => setScreen('admin')}><Icon name="spark" /> Atelier admin</button>}
          {isAdmin && !demo && <button className={screen === 'admin-profiles' ? 'selected' : ''} onClick={() => { setScreen('admin-profiles'); loadAdminProfiles(); }}><Icon name="users" /> Profils joueurs</button>}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note"><span className="note-star">✳</span><p>Un petit pas<br />compte aussi.</p></div>
          <div className="profile-strip">
            <div className="avatar">{displayName.slice(0, 1).toUpperCase()}</div>
            <div className="profile-name"><strong>{displayName}</strong><span>{isAdmin ? 'Compte administrateur' : 'Espace joueur'}</span></div>
            <button className="icon-button logout-button" onClick={signOut} aria-label="Se déconnecter"><Icon name="logout" size={18} /></button>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="mobile-header">
          <button className="side-brand" onClick={goHome}><span className="brand-mark">q</span><span>quizclub</span></button>
          <button className="icon-button" onClick={signOut} aria-label="Se déconnecter"><Icon name="logout" /></button>
        </header>
        <nav className="mobile-tabs" aria-label="Navigation principale">
          <button className={screen === 'home' ? 'selected' : ''} onClick={goHome}><Icon name="grid" size={18} /><span>Tableau</span></button>
          <button className={['library', 'quiz', 'play', 'result'].includes(screen) ? 'selected' : ''} onClick={() => setScreen('library')}><Icon name="book" size={18} /><span>Quiz</span></button>
          {isAdmin && <button className={screen === 'admin' ? 'selected' : ''} onClick={() => setScreen('admin')}><Icon name="spark" size={18} /><span>Atelier</span></button>}
          {isAdmin && !demo && <button className={screen === 'admin-profiles' ? 'selected' : ''} onClick={() => { setScreen('admin-profiles'); loadAdminProfiles(); }}><Icon name="users" size={18} /><span>Profils</span></button>}
        </nav>

        {notice && <div className="global-notice" role="alert"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Fermer">×</button></div>}

        {screen === 'home' && (
          <div className="page dashboard-page">
            <div className="topline"><span>Tableau de bord</span><span className="today-label">{new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</span></div>
            <section className="dashboard-hero">
              <div className="hero-text">
                <p className="eyebrow">Bonjour {displayName.split(' ')[0]}</p>
                <h1>Qu’est-ce qui<br />vous intrigue&nbsp;?</h1>
                <p>Reprenez là où vous en étiez, ou choisissez une nouvelle piste à explorer.</p>
                <button className="button button-dark" onClick={() => setScreen('library')}>Explorer les quiz <Icon name="arrow" size={18} /></button>
              </div>
              <div className="hero-drawing" aria-hidden="true">
                <div className="drawing-sun" />
                <div className="drawing-ring ring-a" /><div className="drawing-ring ring-b" />
                <div className="drawing-dot dot-a" /><div className="drawing-dot dot-b" /><div className="drawing-dot dot-c" />
                <span className="drawing-caption">la suite<br />vous attend</span>
              </div>
            </section>
            <section className="stats-row" aria-label="Votre progression">
              <div className="stat-item"><span className="stat-number">{completedLevels.length}<small>/{totalLevels}</small></span><span className="stat-label">niveaux terminés</span></div>
              <div className="stat-item"><span className="stat-number">{myProgress.reduce((sum, item) => sum + (item.attempts || 0), 0)}</span><span className="stat-label">parties jouées</span></div>
              <div className="stat-item stat-encouragement"><span className="stat-spark">✳</span><span className="stat-label">Chaque réponse<br />vous fait avancer.</span></div>
            </section>
            {!demo && <section className="join-session-panel">
              <div><p className="eyebrow">Jouer ensemble</p><h2>Rejoindre une session</h2><p>Entrez le code partagé par l’organisateur.</p></div>
              <form onSubmit={joinLiveSession}><label htmlFor="join-session-code">Code de session</label><div><input id="join-session-code" value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} placeholder="ABC123" maxLength={6} autoComplete="off" /><button className="button button-dark" disabled={busy || joinCode.trim().length < 6}>{busy ? 'Connexion…' : 'Rejoindre'}</button></div></form>
            </section>}
            {!demo && joinedSessions.length > 0 && <section className="content-section session-resume-section">
              <div className="section-heading"><div><p className="eyebrow">En cours</p><h2>Vos sessions</h2></div></div>
              <div className="active-session-list">{joinedSessions.map((session) => <article className="active-session-row" key={session.id}><div><strong>{quizzes.find((quiz) => quiz.id === session.quiz_id)?.title || 'Session de quiz'}</strong><span>{session.mode === 'kahoot' ? 'Mode Kahoot' : 'Mode libre'} · Code {session.join_code}</span></div><button className="button button-outline" onClick={() => { sessionStorage.setItem('quizclub-live-session', session.id); setLiveSessionId(session.id); setScreen('live'); }}>Reprendre</button></article>)}</div>
            </section>}
            <section className="content-section">
              <div className="section-heading"><div><p className="eyebrow">À votre rythme</p><h2>Reprendre l’exploration</h2></div><button className="text-button" onClick={() => setScreen('library')}>Voir tous les quiz <Icon name="arrow" size={16} /></button></div>
              <QuizGrid quizzes={visibleQuizzes.slice(0, 3)} levels={levels} progress={myProgress} onSelect={openQuiz} />
            </section>
            <section className="continue-strip">
              <div className="continue-symbol"><Icon name="spark" size={21} /></div>
              <div><strong>Un nouveau sujet vous attend</strong><p>Il y a toujours quelque chose à découvrir.</p></div>
              <button className="text-button" onClick={() => setScreen('library')}>Parcourir la bibliothèque <Icon name="arrow" size={16} /></button>
            </section>
          </div>
        )}

        {screen === 'library' && (
          <div className="page">
            <div className="topline"><button className="back-link" onClick={goHome}><Icon name="back" size={17} /> Retour au tableau</button></div>
            <div className="page-heading"><p className="eyebrow">La bibliothèque</p><h1>Trouvez votre prochain sujet.</h1><p>Choisissez une porte d’entrée. Vous pourrez avancer niveau par niveau.</p></div>
            <QuizGrid quizzes={visibleQuizzes} levels={levels} progress={myProgress} onSelect={openQuiz} />
            {visibleQuizzes.length === 0 && <EmptyState text="Aucun quiz n’est encore publié. Revenez bientôt pour une nouvelle exploration." />}
          </div>
        )}

        {screen === 'quiz' && selectedQuiz && (
          <div className="page detail-page">
            <div className="topline"><button className="back-link" onClick={() => setScreen('library')}><Icon name="back" size={17} /> Tous les quiz</button></div>
            <section className={`quiz-detail-head ${categoryClass(selectedQuiz.category)}`}>
              <p className="eyebrow">{selectedQuiz.category}</p><h1>{selectedQuiz.title}</h1><p>{selectedQuiz.description}</p>
              <div className="detail-meta"><span>{levels.filter((level) => level.quiz_id === selectedQuiz.id).length} niveaux</span><span>Progressez à votre rythme</span></div>
            </section>
            <div className="level-list-heading"><div><p className="eyebrow">Le parcours</p><h2>À vous de jouer</h2></div><span className="level-count">{levels.filter((level) => level.quiz_id === selectedQuiz.id).length} étapes</span></div>
            <div className="level-list">
              {levels.filter((level) => level.quiz_id === selectedQuiz.id).map((level, index, list) => {
                const row = myProgress.find((item) => item.level_id === level.id);
                const previousDone = index === 0 || myProgress.some((item) => item.level_id === list[index - 1].id && item.completed_at);
                const unlocked = isAdmin || previousDone;
                return (
                  <article className={`level-row ${!unlocked ? 'locked' : ''}`} key={level.id}>
                    <div className={`level-marker ${row?.completed_at ? 'done' : ''}`}>{row?.completed_at ? <Icon name="check" size={17} /> : <span>{String(index + 1).padStart(2, '0')}</span>}</div>
                    <div className="level-copy"><h3>{level.title}</h3><p>{row?.completed_at ? `Meilleur résultat : ${row.best_score} bonne${row.best_score > 1 ? 's' : ''} réponse${row.best_score > 1 ? 's' : ''}` : unlocked ? 'Prêt à commencer' : 'Terminez le niveau précédent pour continuer'}</p></div>
                    <button className={unlocked ? 'button button-outline' : 'level-lock'} disabled={!unlocked || busy} onClick={() => startLevel(selectedQuiz, level)}>{unlocked ? row?.completed_at ? 'Rejouer' : 'Commencer' : <><Icon name="lock" size={16} /> Verrouillé</>}</button>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {screen === 'play' && currentQuestion && selectedLevel && (
          <div className="page play-page">
            <div className="topline"><button className="back-link" onClick={() => setScreen('quiz')}><Icon name="back" size={17} /> Quitter le niveau</button><span className="quiz-category-mini">{selectedQuiz?.category}</span></div>
            <div className="play-progress"><span style={{ width: `${((questionIndex + 1) / questions.length) * 100}%` }} /></div>
            <div className="play-heading"><p className="eyebrow">{selectedLevel.title}</p><span>Question {questionIndex + 1} sur {questions.length}</span></div>
            <section className="question-panel">
              <h1>{currentQuestion.prompt}</h1>
              {currentQuestion.image_url && (
                <figure className="question-illustration">
                  <img src={currentQuestion.image_url} alt={currentQuestion.image_alt || `Illustration : ${currentQuestion.prompt}`} />
                </figure>
              )}
              <div className="answer-list">
                {currentQuestion.answers.map((answer, index) => (
                  <button key={answer.id} aria-pressed={answers[currentQuestion.id] === answer.id} className={`answer-option ${answers[currentQuestion.id] === answer.id ? 'chosen' : ''}`} onClick={() => setAnswers((current) => ({ ...current, [currentQuestion.id]: answer.id }))}>
                    <span className="answer-letter">{String.fromCharCode(65 + index)}</span><span>{answer.text || answer.answer_text}</span>
                    {answers[currentQuestion.id] === answer.id && <Icon name="check" size={18} />}
                  </button>
                ))}
              </div>
              <div className="question-footer">
                <span>{Object.keys(answers).length} réponse{Object.keys(answers).length > 1 ? 's' : ''} choisie{Object.keys(answers).length > 1 ? 's' : ''}</span>
                {questionIndex < questions.length - 1
                  ? <button className="button button-dark" disabled={!answers[currentQuestion.id]} onClick={() => setQuestionIndex((index) => index + 1)}>Question suivante <Icon name="arrow" size={18} /></button>
                  : <button className="button button-dark" disabled={busy || !answers[currentQuestion.id]} onClick={finishLevel}>{busy ? 'Enregistrement…' : 'Terminer le niveau'} <Icon name="check" size={18} /></button>}
              </div>
            </section>
          </div>
        )}

        {screen === 'result' && result && (
          <div className="page result-page">
            <div className="result-mark">{result.passed ? <Icon name="check" size={31} /> : <Icon name="spark" size={31} />}</div>
            <p className="eyebrow">{selectedLevel?.title}</p>
            <h1>{result.passed ? 'Niveau terminé !' : 'Belle première étape.'}</h1>
            <p className="result-copy">{result.passed ? 'Votre progression est enregistrée. Le prochain niveau est maintenant ouvert.' : 'Votre résultat est enregistré. Vous pouvez réessayer quand vous le souhaitez.'}</p>
            <div className="score-display"><strong>{result.score}<span>/{result.total}</span></strong><span>bonnes réponses</span></div>
            {result.review?.length > 0 && <section className="answer-review" aria-label="Récapitulatif des réponses">
              <div className="answer-review-heading"><div><p className="eyebrow">Correction</p><h2>Le récapitulatif de vos réponses</h2></div><span>{result.review.filter((item) => item.is_correct).length} / {result.review.length} bonnes réponses</span></div>
              <div className="answer-review-list">
                {result.review.map((item, index) => (
                  <article className={`answer-review-item ${item.is_correct ? 'is-correct' : 'is-incorrect'}`} key={item.question_id}>
                    <div className="answer-review-top"><span>{item.is_correct ? 'Bonne réponse' : 'À revoir'}</span><small>Question {index + 1}</small></div>
                    <h3>{item.prompt}</h3>
                    {item.image_url && <img src={item.image_url} alt={item.image_alt || `Illustration : ${item.prompt}`} />}
                    <p className="review-answer"><span>Votre réponse</span><strong>{item.selected_answer_text}</strong></p>
                    {!item.is_correct && <p className="review-answer correct-answer"><span>Bonne réponse</span><strong>{item.correct_answer_text}</strong></p>}
                    {item.explanation && <p className="review-explanation">{item.explanation}</p>}
                  </article>
                ))}
              </div>
            </section>}
            <div className="result-actions"><button className="button button-dark" onClick={() => setScreen('quiz')}>Continuer le parcours <Icon name="arrow" size={18} /></button><button className="text-button" onClick={goHome}>Retour au tableau</button></div>
          </div>
        )}

        {screen === 'quiz-analytics' && isAdmin && analyticsQuiz && (
          <Suspense fallback={<div className="empty-state"><p>Chargement des statistiques…</p></div>}>
            <QuizAnalytics
              quiz={analyticsQuiz}
              analytics={quizAnalytics}
              loading={analyticsLoading}
              sessions={hostedSessions}
              busy={busy}
              onBack={() => setScreen('admin')}
              onOpenSession={(session) => {
                sessionStorage.setItem('quizclub-live-session', session.id);
                setLiveSessionId(session.id);
                setScreen('live');
              }}
              onDeleteSession={deleteLiveSession}
            />
          </Suspense>
        )}

        {screen === 'admin-profiles' && isAdmin && !demo && (
          <div className="page admin-profiles-page">
            <div className="topline"><button className="back-link" onClick={() => setScreen('admin')}><Icon name="back" size={17} /> Atelier admin</button><span className="admin-badge"><Icon name="lock" size={14} /> Accès protégé</span></div>
            <div className="page-heading"><p className="eyebrow">Gestion des comptes</p><h1>Profils joueurs</h1><p>Consultez les dates d’activité, supprimez des profils sélectionnés ou nettoyez les comptes inactifs.</p></div>
            <section className="profile-cleanup-panel">
              <div><p className="eyebrow">Suppression groupée</p><h2>Supprimer les comptes inactifs</h2><p>L’activité comprend la dernière connexion et les actions enregistrées dans les quiz et les sessions.</p></div>
              <div className="profile-cleanup-actions">
                <label>Inactif depuis plus de <span><input type="number" min="1" max="36500" step="1" value={inactiveDays} onChange={(event) => setInactiveDays(event.target.value)} /> jours</span></label>
                <button className="button button-danger" disabled={busy || profilesLoading || !Number.isInteger(Number(inactiveDays)) || Number(inactiveDays) < 1 || Number(inactiveDays) > 36500} onClick={deleteInactiveProfiles}>Supprimer les profils inactifs</button>
              </div>
            </section>
            <section className="profile-admin-section">
              <div className="section-heading profile-admin-heading">
                <div><p className="eyebrow">Comptes enregistrés</p><h2>{adminProfiles.length} profil{adminProfiles.length === 1 ? '' : 's'}</h2></div>
                <div className="profile-admin-actions">
                  <button className="button button-outline" disabled={profilesLoading || busy} onClick={loadAdminProfiles}>{profilesLoading ? 'Chargement…' : 'Actualiser'}</button>
                  <button className="button button-danger" disabled={busy || profilesLoading || selectedProfileIds.length === 0} onClick={deleteSelectedProfiles}>Supprimer la sélection ({selectedProfileIds.length})</button>
                </div>
              </div>
              {profilesLoading ? <div className="empty-state"><p>Chargement des profils…</p></div> : adminProfiles.length === 0 ? <EmptyState text="Aucun profil à afficher." /> : (
                <div className="profile-table-wrap">
                  <table className="profile-table">
                    <thead><tr><th scope="col">Profil</th><th scope="col">Créé le</th><th scope="col">Dernière activité</th><th scope="col">Suppression</th></tr></thead>
                    <tbody>{adminProfiles.map((profile) => {
                      const isCurrentUser = profile.user_id === user.id;
                      const selected = selectedProfileIds.includes(profile.user_id);
                      const inactiveForDays = profileInactiveDays(profile.last_active_at);
                      return <tr key={profile.user_id}>
                        <td><strong>{profile.display_name || 'Sans nom'}</strong><span>{profile.is_admin ? `Administrateur${isCurrentUser ? ' · vous' : ''}` : 'Joueur'}</span></td>
                        <td>{formatProfileDate(profile.created_at)}</td>
                        <td><strong>{formatProfileDate(profile.last_active_at)}</strong><span>{inactiveForDays === 0 ? 'Actif aujourd’hui' : `Inactif depuis ${inactiveForDays} jour${inactiveForDays === 1 ? '' : 's'}`}</span></td>
                        <td><label className="profile-select"><input type="checkbox" checked={selected} disabled={busy || profile.is_admin || isCurrentUser} onChange={(event) => setSelectedProfileIds((current) => event.target.checked ? [...new Set([...current, profile.user_id])] : current.filter((id) => id !== profile.user_id))} />{profile.is_admin ? 'Protégé' : isCurrentUser ? 'Compte actuel' : 'Sélectionner'}</label></td>
                      </tr>;
                    })}</tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {screen === 'admin' && isAdmin && (
          <div className="page admin-page">
            <div className="topline"><span>Atelier admin</span><span className="admin-badge">{demo ? 'Aperçu local' : <><Icon name="lock" size={14} /> Accès protégé</>}</span></div>
            <div className="page-heading"><p className="eyebrow">Votre atelier</p><h1>Donnez vie à un quiz.</h1><p>Composez les niveaux, écrivez les questions et choisissez les bonnes réponses.</p></div>
            {!demo && <section className="live-create-panel">
              <div className="live-create-copy"><p className="eyebrow">Session en direct</p><h2>Lancez un quiz avec votre groupe.</h2><p>Partagez un code et suivez les réponses au fil de la partie.</p></div>
              <form onSubmit={createLiveSession} className="live-create-form">
                <label>Quiz publié<select value={sessionQuizId} onChange={(event) => setSessionQuizId(event.target.value)} required>
                  <option value="">Choisir un quiz</option>
                  {quizzes.filter((quiz) => quiz.published).map((quiz) => <option value={quiz.id} key={quiz.id}>{quiz.title}</option>)}
                </select></label>
                <label>Déroulement<select value={sessionMode} onChange={(event) => setSessionMode(event.target.value)}>
                  <option value="self_paced">Libre · chacun répond à son rythme</option>
                  <option value="kahoot">Kahoot · une question à la fois</option>
                </select></label>
                <button className="button button-dark" disabled={busy || quizzes.every((quiz) => !quiz.published)}>{busy ? 'Création…' : 'Créer une session'} <Icon name="arrow" size={18} /></button>
              </form>
              {quizzes.every((quiz) => !quiz.published) && <p className="quiet-copy">Publiez d’abord un quiz pour pouvoir lancer une session.</p>}
              {hostedSessions.length > 0 && <div className="active-session-list hosted-session-list">{hostedSessions.map((session) => <article className="active-session-row" key={session.id}><div><strong>{quizzes.find((quiz) => quiz.id === session.quiz_id)?.title || 'Session de quiz'}</strong><span>{session.mode === 'kahoot' ? 'Mode Kahoot' : 'Mode libre'} · Code {session.join_code} · {session.status === 'lobby' ? 'Salle d’attente' : session.status === 'finished' ? 'Terminée' : 'En cours'}</span></div><div className="session-row-actions"><button className="button button-outline" onClick={() => { sessionStorage.setItem('quizclub-live-session', session.id); setLiveSessionId(session.id); setScreen('live'); }}>Détails</button><button className="button button-danger" disabled={busy} onClick={() => deleteLiveSession(session)}>Supprimer</button></div></article>)}</div>}
            </section>}
            <section className="admin-publish-section">
              <div className="section-heading"><div><p className="eyebrow">Bibliothèque</p><h2>Quiz existants</h2></div><span className="level-count">{quizzes.length} quiz</span></div>
              {quizzes.length === 0 ? <EmptyState text="Créez votre premier quiz avec le formulaire ci-dessous." /> : (
                <Suspense fallback={<div className="empty-state"><p>Chargement de la bibliothèque…</p></div>}>
                  <AdminQuizList quizzes={quizzes} demo={demo} busy={busy} onDetails={openQuizAnalytics} onToggle={togglePublished} onDelete={deleteQuiz} />
                </Suspense>
              )}
            </section>
            <form className="quiz-builder" onSubmit={createQuiz}>
              <div className="builder-heading"><div><p className="eyebrow">Nouvelle création</p><h2>Construire un quiz</h2></div><div className="builder-heading-actions"><span className="draft-badge">Brouillon par défaut</span><button type="button" className="button button-outline example-button" onClick={loadExampleQuiz}>Préremplir un quiz exemple</button></div></div>
              <div className="builder-basics">
                <label>Titre du quiz<input value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} placeholder="Ex. Les grandes inventions" required /></label>
                <label>Thème<input value={draft.category} onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))} placeholder="Ex. Histoire, nature, cinéma…" /></label>
                <label className="full-field">Description<textarea value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} placeholder="En quelques mots, qu’allez-vous découvrir ?" rows="2" /></label>
              </div>
              {draft.levels.map((level, levelIndex) => (
                <section className="builder-level" key={`level-${levelIndex}`}>
                  <div className="builder-level-title"><span className="level-marker">{String(levelIndex + 1).padStart(2, '0')}</span><label>Nom du niveau<input value={level.title} onChange={(event) => updateDraftLevel(levelIndex, { title: event.target.value })} placeholder={`Niveau ${levelIndex + 1}`} required /></label>
                    {draft.levels.length > 1 && <button type="button" className="remove-button" onClick={() => setDraft((current) => ({ ...current, levels: current.levels.filter((_, index) => index !== levelIndex) }))}>Supprimer</button>}
                  </div>
                  {level.questions.map((question, questionIndexValue) => (
                    <div className="builder-question" key={`question-${levelIndex}-${questionIndexValue}`}>
                      <div className="builder-question-top"><strong>Question {questionIndexValue + 1}</strong>{level.questions.length > 1 && <button type="button" className="remove-button" onClick={() => updateDraftLevel(levelIndex, { questions: level.questions.filter((_, index) => index !== questionIndexValue) })}>Retirer</button>}</div>
                      <label>Énoncé<textarea value={question.prompt} onChange={(event) => updateDraftQuestion(levelIndex, questionIndexValue, { prompt: event.target.value })} placeholder="Écrivez votre question…" required rows="2" /></label>
                      <label className="image-upload-field">Illustration (facultative)
                        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy || uploadingImage} onChange={(event) => { uploadQuestionImage(levelIndex, questionIndexValue, event.target.files?.[0]); event.target.value = ''; }} />
                        <span>{uploadingImage ? 'Envoi de l’image…' : 'PNG, JPG ou WebP. Jusqu’à 5 Mo avec Supabase; 256 Ko en aperçu local.'}</span>
                      </label>
                      {question.image_url && <div className="builder-image-preview">
                        <img src={question.image_url} alt={question.image_alt || ''} />
                        <label>Texte alternatif pour les lecteurs d’écran<input value={question.image_alt} onChange={(event) => updateDraftQuestion(levelIndex, questionIndexValue, { image_alt: event.target.value })} placeholder="Décrivez brièvement l’image" required /></label>
                      </div>}
                      <div className="builder-answers">
                        {question.answers.map((answer, answerIndex) => (
                          <label className={`builder-answer ${answer.correct ? 'correct' : ''}`} key={`answer-${answerIndex}`}>
                            <input type="radio" name={`correct-${levelIndex}-${questionIndexValue}`} checked={answer.correct} onChange={() => updateDraftAnswer(levelIndex, questionIndexValue, answerIndex, { correct: true })} aria-label={`Définir la réponse ${answerIndex + 1} comme correcte`} />
                            <input value={answer.text} onChange={(event) => updateDraftAnswer(levelIndex, questionIndexValue, answerIndex, { text: event.target.value })} placeholder={`Réponse ${answerIndex + 1}`} required />
                            <span>{answer.correct ? 'Bonne réponse' : 'Choisir comme bonne réponse'}</span>
                          </label>
                        ))}
                      </div>
                      <label className="explanation-field">Explication après la réponse<textarea value={question.explanation} onChange={(event) => updateDraftQuestion(levelIndex, questionIndexValue, { explanation: event.target.value })} placeholder="Facultatif" rows="2" /></label>
                    </div>
                  ))}
                  <button type="button" className="add-inline" onClick={() => updateDraftLevel(levelIndex, { questions: [...level.questions, emptyQuestion()] })}><Icon name="plus" size={16} /> Ajouter une question</button>
                </section>
              ))}
              <button type="button" className="add-level" onClick={() => setDraft((current) => ({ ...current, levels: [...current.levels, emptyLevel()] }))}><Icon name="plus" size={17} /> Ajouter un niveau</button>
              <div className="builder-submit"><span>Les bonnes réponses restent invisibles aux joueurs.</span><button className="button button-dark" disabled={busy || uploadingImage}>{busy ? 'Création…' : uploadingImage ? 'Envoi de l’image…' : 'Créer le quiz'} <Icon name="arrow" size={18} /></button></div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

function categoryClass(category = '') {
  const name = category.toLowerCase();
  if (name.includes('nature') || name.includes('science')) return 'category-green';
  if (name.includes('culture') || name.includes('cinéma') || name.includes('art')) return 'category-lilac';
  return 'category-blue';
}

function QuizGrid({ quizzes, levels, progress, onSelect }) {
  if (!quizzes.length) return <EmptyState text="La bibliothèque se remplit peu à peu. Revenez bientôt pour de nouveaux quiz." />;
  return (
    <div className="quiz-grid">
      {quizzes.map((quiz, index) => {
        const quizLevels = levels.filter((level) => level.quiz_id === quiz.id);
        const completed = quizLevels.filter((level) => progress.some((row) => row.level_id === level.id && row.completed_at)).length;
        const pct = quizLevels.length ? Math.round((completed / quizLevels.length) * 100) : 0;
        return (
          <button className={`quiz-card ${categoryClass(quiz.category)}`} key={quiz.id} onClick={() => onSelect(quiz)}>
            <div className="card-art"><span className={`card-symbol symbol-${index % 3}`}>{index % 3 === 0 ? '✳' : index % 3 === 1 ? '◌' : '✣'}</span><span className="card-category">{quiz.category}</span><span className="card-arrow"><Icon name="arrow" size={18} /></span></div>
            <div className="card-content"><h3>{quiz.title}</h3><p>{quiz.description}</p><div className="card-progress"><div className="progress-track"><span style={{ width: `${pct}%` }} /></div><span>{completed}/{quizLevels.length} niveau{quizLevels.length > 1 ? 'x' : ''}</span></div></div>
          </button>
        );
      })}
    </div>
  );
}

function EmptyState({ text }) {
  return <div className="empty-state"><span className="empty-mark">✳</span><p>{text}</p></div>;
}

function formatProfileDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date inconnue' : new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function profileInactiveDays(value) {
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : Math.max(0, Math.floor((Date.now() - timestamp) / (24 * 60 * 60 * 1000)));
}
