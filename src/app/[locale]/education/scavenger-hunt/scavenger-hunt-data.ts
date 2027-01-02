/**
 * Static lesson data for the Scavenger Hunt activity.
 *
 * This module is imported ONLY by the server-side page.tsx so that
 * the data is serialized in the RSC payload rather than shipped as
 * executable JavaScript in the client bundle.
 *
 * Which trees answer a mission, and the rules of the game, are in
 * `src/lib/education/scavenger-hunt.ts`.
 */
/* eslint-disable security/detect-object-injection -- locale lookups are constrained to known bilingual keys */

import { normalizeLocale, selectLocalizedValue } from "@/lib/i18n";

// ============================================================================
// Types (re-exported for the client component)
// ============================================================================

export interface MissionDisplayData {
  id: string;
  type: "find" | "count" | "compare" | "photo" | "measure" | "quiz";
  title: string;
  description: string;
  hint: string;
  points: number;
  difficulty: "easy" | "medium" | "hard";
  icon: string;
}

export interface ScavengerHuntLabels {
  title: string;
  subtitle: string;
  backToEducation: string;
  teamCount: string;
  teamName: string;
  teamNamePlaceholder: string;
  addMember: string;
  memberName: string;
  memberPlaceholder: string;
  difficulty: string;
  easy: string;
  medium: string;
  hard: string;
  mixed: string;
  missionCount: string;
  startHunt: string;
  currentTeam: string;
  selectMission: string;
  points: string;
  showHint: string;
  searchTrees: string;
  submitAnswer: string;
  correct: string;
  incorrect: string;
  retry: string;
  missed: string;
  skipped: string;
  notListed: string;
  sameFamily: string;
  nowPlays: string;
  readPage: string;
  newTab: string;
  chosen: string;
  rules: string;
  foundBy: string;
  tie: string;
  confirmEnd: string;
  done: string;
  skipMission: string;
  leaderboard: string;
  endHunt: string;
  winner: string;
  finalResults: string;
  playAgain: string;
  streak: string;
  missionsCompleted: string;
  noResults: string;
  possibleAnswers: string;
  remove: string;
  members: string;
  teams: string;
  defaultTeamName: string;
  backToMissions: string;
  huntProgressLabel: string;
}

export interface ScavengerHuntLessonData {
  labels: ScavengerHuntLabels;
  missions: MissionDisplayData[];
}

// ============================================================================
// Mission display data (locale-resolved)
// ============================================================================

interface BilingualMission {
  id: string;
  type: "find" | "count" | "compare" | "photo" | "measure" | "quiz";
  title: { en: string; es: string };
  description: { en: string; es: string };
  hint: { en: string; es: string };
  points: number;
  difficulty: "easy" | "medium" | "hard";
  icon: string;
}

const MISSIONS_BILINGUAL: BilingualMission[] = [
  {
    id: "tall-tree",
    type: "find",
    title: { en: "Giant Hunter", es: "Cazador de Gigantes" },
    description: {
      en: "Find a tree that grows taller than 30 meters",
      es: "Encuentra un árbol que crezca más de 30 metros",
    },
    hint: {
      en: "Look for trees like Ceiba or Almendro",
      es: "Busca árboles como Ceiba o Almendro",
    },
    points: 100,
    difficulty: "easy",
    icon: "📏",
  },
  {
    id: "flowering-tree",
    type: "find",
    title: { en: "Flower Spotter", es: "Cazador de Flores" },
    description: {
      en: "Find a tree that flowers this month",
      es: "Encuentra un árbol que florezca este mes",
    },
    hint: {
      en: "The seasonal calendar of the atlas shows what is in flower",
      es: "El calendario estacional del atlas muestra qué está en flor",
    },
    points: 100,
    difficulty: "easy",
    icon: "🌸",
  },
  {
    id: "fruit-tree",
    type: "find",
    title: { en: "Fruit Finder", es: "Buscador de Frutos" },
    description: {
      en: "Find a tree with edible fruits",
      es: "Encuentra un árbol con frutos comestibles",
    },
    hint: {
      en: "Think of fruit from the market. Never taste a wild fruit without an adult who knows it",
      es: "Piensa en las frutas de la feria. Nunca pruebes un fruto silvestre sin una persona adulta que lo conozca",
    },
    points: 100,
    difficulty: "easy",
    icon: "🍎",
  },
  {
    id: "endangered-tree",
    type: "find",
    title: { en: "Conservation Hero", es: "Héroe de Conservación" },
    description: {
      en: "Find a tree with a threatened conservation status",
      es: "Encuentra un árbol con estado de conservación amenazado",
    },
    hint: {
      en: "Look for Vulnerable, Endangered, or Critically Endangered species",
      es: "Busca especies Vulnerables, En Peligro o En Peligro Crítico",
    },
    points: 150,
    difficulty: "medium",
    icon: "🛡️",
  },
  {
    id: "medicinal-tree",
    type: "find",
    title: { en: "Nature's Pharmacy", es: "Farmacia Natural" },
    description: {
      en: "Find a tree with medicinal uses",
      es: "Encuentra un árbol con usos medicinales",
    },
    hint: {
      en: "Look for trees that people have used in traditional medicine",
      es: "Busca árboles que la gente ha usado en la medicina tradicional",
    },
    points: 150,
    difficulty: "medium",
    icon: "💊",
  },
  {
    id: "three-families",
    type: "count",
    title: { en: "Family Explorer", es: "Explorador de Familias" },
    description: {
      en: "Find trees from 3 different botanical families",
      es: "Encuentra árboles de 3 familias botánicas diferentes",
    },
    hint: {
      en: "Ceiba, Mango and Guanacaste belong to three different families",
      es: "Ceiba, Mango y Guanacaste son de tres familias diferentes",
    },
    points: 200,
    difficulty: "medium",
    icon: "🌿",
  },
  {
    id: "native-tree",
    type: "find",
    title: { en: "Local Legend", es: "Leyenda Local" },
    description: {
      en: "Find a tree native to Costa Rica",
      es: "Encuentra un árbol nativo de Costa Rica",
    },
    hint: {
      en: "Mango and Coconut were brought from other countries",
      es: "El Mango y el Coco llegaron de otros países",
    },
    points: 100,
    difficulty: "easy",
    icon: "🇨🇷",
  },
  {
    id: "timber-tree",
    type: "find",
    title: { en: "Timber Tracker", es: "Rastreador de Madera" },
    description: {
      en: "Find a tree valued for its timber",
      es: "Encuentra un árbol valorado por su madera",
    },
    hint: {
      en: "Many hardwood trees are prized for furniture",
      es: "Muchos árboles de madera dura son preciados para muebles",
    },
    points: 100,
    difficulty: "easy",
    icon: "🪵",
  },
  {
    id: "shade-tree",
    type: "find",
    title: { en: "Shade Seeker", es: "Buscador de Sombra" },
    description: {
      en: "Find a tree used for shade",
      es: "Encuentra un árbol usado para dar sombra",
    },
    hint: {
      en: "These trees have wide spreading canopies",
      es: "Estos árboles tienen copas amplias y extendidas",
    },
    points: 100,
    difficulty: "easy",
    icon: "☂️",
  },
  {
    id: "wildlife-tree",
    type: "find",
    title: { en: "Wildlife Hotel", es: "Hotel de Vida Silvestre" },
    description: {
      en: "Find a tree that provides habitat for wildlife",
      es: "Encuentra un árbol que proporcione hábitat para la vida silvestre",
    },
    hint: {
      en: "Look for trees that attract birds and animals",
      es: "Busca árboles que atraigan aves y animales",
    },
    points: 150,
    difficulty: "medium",
    icon: "🦜",
  },
  {
    id: "buttress-roots",
    type: "find",
    title: { en: "Root Explorer", es: "Explorador de Raíces" },
    description: {
      en: "Find a tree with buttress roots",
      es: "Encuentra un árbol con raíces tabulares",
    },
    hint: {
      en: "Large tropical trees often have these distinctive roots",
      es: "Los grandes árboles tropicales suelen tener estas raíces distintivas",
    },
    points: 200,
    difficulty: "hard",
    icon: "🌳",
  },
  {
    id: "dry-forest",
    type: "find",
    title: { en: "Dry Forest Dweller", es: "Habitante del Bosque Seco" },
    description: {
      en: "Find a tree adapted to dry forests",
      es: "Encuentra un árbol adaptado a bosques secos",
    },
    hint: {
      en: "These trees survive with less water",
      es: "Estos árboles sobreviven con menos agua",
    },
    points: 150,
    difficulty: "medium",
    icon: "🏜️",
  },
  {
    id: "fast-growing",
    type: "find",
    title: { en: "Speed Demon", es: "Demonio de Velocidad" },
    description: {
      en: "Find a tree that grows fast",
      es: "Encuentra un árbol que crezca rápido",
    },
    hint: {
      en: "Pioneer species colonize open areas quickly",
      es: "Las especies pioneras colonizan áreas abiertas rápidamente",
    },
    points: 150,
    difficulty: "medium",
    icon: "⚡",
  },
  {
    id: "nitrogen-fixer",
    type: "find",
    title: { en: "Soil Builder", es: "Constructor de Suelo" },
    description: {
      en: "Find a nitrogen-fixing tree",
      es: "Encuentra un árbol fijador de nitrógeno",
    },
    hint: {
      en: "These trees enrich the soil naturally",
      es: "Estos árboles enriquecen el suelo naturalmente",
    },
    points: 200,
    difficulty: "hard",
    icon: "🧪",
  },
];

// ============================================================================
// Data builder (called from server component)
// ============================================================================

export function getScavengerHuntLessonData(
  locale: string
): ScavengerHuntLessonData {
  const lang: "en" | "es" = normalizeLocale(locale);
  const t = (en: string, es: string): string =>
    selectLocalizedValue(en, es, lang);

  const labels: ScavengerHuntLabels = {
    title: t("Scavenger Hunt 🗺️", "Búsqueda del Tesoro 🗺️"),
    subtitle: t(
      "Find trees with specific characteristics and earn points!",
      "¡Encuentra árboles con características específicas y gana puntos!"
    ),
    backToEducation: t("← Back to Education", "← Volver a Educación"),
    teamCount: t("Number of Teams", "Número de Equipos"),
    teamName: t("Team Name", "Nombre del Equipo"),
    teamNamePlaceholder: t("E.g. The Jaguars", "Ej.: Los Jaguares"),
    addMember: t("Add Member", "Agregar Miembro"),
    memberName: t("Member Name", "Nombre del Miembro"),
    memberPlaceholder: t("Student name", "Nombre del estudiante"),
    difficulty: t("Difficulty", "Dificultad"),
    easy: t("Easy", "Fácil"),
    medium: t("Medium", "Medio"),
    hard: t("Hard", "Difícil"),
    mixed: t("Mixed", "Mixto"),
    missionCount: t("Number of Missions", "Número de Misiones"),
    startHunt: t("🎯 Start Hunt", "🎯 Comenzar Búsqueda"),
    currentTeam: t("Current Team", "Turno del Equipo"),
    selectMission: t("Select a Mission", "Selecciona una Misión"),
    points: t("points", "puntos"),
    showHint: t("Show Hint (-20 pts)", "Mostrar Pista (-20 pts)"),
    searchTrees: t("Search trees...", "Buscar árboles..."),
    submitAnswer: t("Submit Answer", "Enviar Respuesta"),
    correct: t("Correct! 🎉", "¡Correcto! 🎉"),
    incorrect: t("Not this time.", "Esta vez no."),
    retry: t("You have one more try.", "Te queda un intento."),
    missed: t(
      "The mission stays open for the other teams.",
      "La misión sigue abierta para los otros equipos."
    ),
    skipped: t("skipped the mission.", "saltó la misión."),
    notListed: t(
      "The atlas does not list for this mission:",
      "El atlas no tiene en la lista de esta misión a:"
    ),
    sameFamily: t(
      "At least two of these trees are from the same family:",
      "Al menos dos de estos árboles son de la misma familia:"
    ),
    nowPlays: t("Now it is the turn of", "Ahora le toca a"),
    readPage: t("Read about", "Leer sobre"),
    newTab: t("opens in a new tab", "se abre en otra pestaña"),
    chosen: t("Chosen", "Elegidos"),
    rules: t(
      "Teams take turns. Each turn is one mission with two tries. The first team to answer a mission gets its points.",
      "Los equipos se turnan. Cada turno es una misión con dos intentos. El primer equipo que la resuelve se lleva los puntos."
    ),
    foundBy: t("Solved by", "La resolvió"),
    tie: t("It's a tie!", "¡Empate!"),
    confirmEnd: t(
      "End the hunt now and see the results?",
      "¿Terminar la búsqueda ahora y ver los resultados?"
    ),
    done: t("Done adding", "Terminar de agregar"),
    skipMission: t("Skip Mission", "Saltar Misión"),
    leaderboard: t("Leaderboard", "Tabla de Posiciones"),
    endHunt: t("End Hunt", "Terminar Búsqueda"),
    winner: t("Winner!", "¡Ganador!"),
    finalResults: t("Final Results", "Resultados Finales"),
    playAgain: t("Play Again", "Jugar de Nuevo"),
    streak: t("Streak", "Racha"),
    missionsCompleted: t("Missions completed", "Misiones completadas"),
    noResults: t("No trees found", "No se encontraron árboles"),
    possibleAnswers: t(
      "Trees in the atlas that answer this mission",
      "Árboles del atlas que cumplen esta misión"
    ),
    remove: t("Remove", "Quitar"),
    members: t("Members", "Miembros"),
    teams: t("Teams", "Equipos"),
    defaultTeamName: t("Team", "Equipo"),
    backToMissions: t("Back to Missions", "Volver a Misiones"),
    huntProgressLabel: t("Hunt progress", "Progreso de la búsqueda"),
  };

  const missions: MissionDisplayData[] = MISSIONS_BILINGUAL.map((m) => ({
    id: m.id,
    type: m.type,
    title: m.title[lang],
    description: m.description[lang],
    hint: m.hint[lang],
    points: m.points,
    difficulty: m.difficulty,
    icon: m.icon,
  }));

  return { labels, missions };
}
