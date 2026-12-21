import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { CURATED_WORDS } from './data/curatedWords.js';
import { MEADOWBEE_LINKS, MEADOWBEE_STICKERS } from './data/stickers.js';
import {
  buildMemoryTrick,
  buildStudySheetMarkdown,
  checkSpellingAttempt,
  findCuratedWord,
  maskSpellingLeak,
  MAX_CUSTOM_WORD_LIST_WORDS,
  normalizeCustomWordList,
  pickWordOfTheDay,
  selectQuizWords,
  spellingKey,
} from './core/spelling.js';
import {
  isFamilySyncConfigured,
  MeadowBeeFirestoreClient,
  resolveFamilyAuthFromEnv,
  unlinkedFamilyMessage,
} from './core/firestoreClient.js';
import { buildRedDrill, RED_DRILL_INTERVAL_DAYS } from './core/redDrill.js';
import { createCuratedQuizSession, createDrillQuizSession, resolveQuizWord } from './core/quizSessions.js';
import { BonusPointsGuard, sharedBonusPointsGuard } from './core/bonusGuard.js';
import type { FamilyAuthContext } from './types.js';

export const SERVER_NAME = 'meadowbee-mcp';
export const SERVER_VERSION = '1.1.1';

function jsonText(payload: unknown): { content: Array<{ type: 'text'; text: string }> } {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function unlinkedResponse() {
  return {
    content: [
      {
        type: 'text' as const,
        text: unlinkedFamilyMessage(),
      },
    ],
  };
}

export interface CreateMeadowBeeServerOptions {
  auth?: Partial<FamilyAuthContext>;
  /**
   * When true (or when MCP_PUBLIC_ONLY=true), registers ONLY the 6 zero-auth,
   * read-only public spelling tools, 2 public prompts, and 3 public resources.
   * Designed for Anthropic's public claude.ai Connectors Directory (no login required).
   */
  publicOnly?: boolean;
  /** Optional custom BonusPointsGuard instance (defaults to the process-wide guard). */
  bonusGuard?: BonusPointsGuard;
}

export function isPublicOnlyEnv(): boolean {
  const raw = (process.env.MCP_PUBLIC_ONLY ?? '').trim().toLowerCase();
  return raw === 'true' || raw === '1' || raw === 'yes';
}

function normalizeServerOptions(
  input?: CreateMeadowBeeServerOptions | Partial<FamilyAuthContext>
): { authOverride?: Partial<FamilyAuthContext>; publicOnly: boolean; bonusGuard: BonusPointsGuard } {
  if (!input) {
    return { authOverride: undefined, publicOnly: isPublicOnlyEnv(), bonusGuard: sharedBonusPointsGuard };
  }
  if ('publicOnly' in input || 'auth' in input || 'bonusGuard' in input) {
    const opts = input as CreateMeadowBeeServerOptions;
    return {
      authOverride: opts.auth,
      publicOnly: opts.publicOnly ?? isPublicOnlyEnv(),
      bonusGuard: opts.bonusGuard ?? sharedBonusPointsGuard,
    };
  }
  return {
    authOverride: input as Partial<FamilyAuthContext>,
    publicOnly: isPublicOnlyEnv(),
    bonusGuard: sharedBonusPointsGuard,
  };
}

/**
 * Creates a fully configured MeadowBee MCP Server instance with:
 * - Full mode (default / local stdio / .mcpb): 13 curated, strictly annotated tools
 *   (6 public out-of-the-box + 7 optional parent family sync), 3 prompts, and 3 resources.
 * - Public-only mode (MCP_PUBLIC_ONLY=true / claude.ai public connector): 6 read-only,
 *   zero-auth public tools, 2 public prompts, and 3 resources.
 */
export function createMeadowBeeMcpServer(
  optionsOrAuth?: CreateMeadowBeeServerOptions | Partial<FamilyAuthContext>
): McpServer {
  const { authOverride, publicOnly, bonusGuard } = normalizeServerOptions(optionsOrAuth);
  const auth = publicOnly ? { projectId: '', databaseId: '(default)' } : resolveFamilyAuthFromEnv(authOverride);
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION,
  });

  // =========================================================================
  // GROUP A: PUBLIC SPELLING COACH, STUDY SHEETS & FREE STICKERS (NO AUTH)
  // =========================================================================

  server.registerTool(
    'meadowbee_get_word_of_the_day',
    {
      title: 'Get MeadowBee Word of the Day',
      description:
        'Returns MeadowBee’s deterministic Word of the Day with Bee Judge clues (pronunciation, part of speech, origin, word history, masked quiz sentence, and a kid-friendly memory trick). In quizMode=true (default), masks clues and labels the word under answer_do_not_reveal_until_graded alongside a quizId for meadowbee_check_spelling. Set quizMode=false when simply viewing today’s word.',
      inputSchema: {
        date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
          .optional()
          .describe('Optional calendar date in YYYY-MM-DD format (defaults to today UTC).'),
        quizMode: z
          .boolean()
          .default(true)
          .describe('When true (default), masks the target word in clues, omits syllable/memory spoilers, and provides quizId for meadowbee_check_spelling.'),
      },
      annotations: {
        title: 'Get MeadowBee Word of the Day',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ date, quizMode }) => {
      const { dateKey, word } = pickWordOfTheDay(date);
      const maskedSentence = quizMode ? maskSpellingLeak(word.sentence, word.word) : word.sentence;
      const maskedHistory = quizMode ? maskSpellingLeak(word.wordHistory, word.word) : word.wordHistory;

      if (quizMode) {
        const quizId = createCuratedQuizSession([word]);
        return jsonText({
          date: dateKey,
          quizMode: true,
          quizId,
          roundNumber: 1,
          answer_do_not_reveal_until_graded: word.word,
          letterCount: spellingKey(word.word).length,
          tier: word.tier,
          partOfSpeech: word.partOfSpeech,
          pronunciation: word.pronunciation,
          origin: word.origin,
          definition: word.definition,
          sentence: maskedSentence,
          wordHistory: maskedHistory,
          beeJudgeTip:
            'Do NOT reveal answer_do_not_reveal_until_graded before the speller tries. Read pronunciation, definition, origin, and masked sentence, then grade with meadowbee_check_spelling({ quizId, roundNumber: 1, attempt }).',
          practiceUrl: MEADOWBEE_LINKS.liveApp,
        });
      }

      return jsonText({
        date: dateKey,
        quizMode: false,
        word: word.word,
        letterCount: spellingKey(word.word).length,
        tier: word.tier,
        partOfSpeech: word.partOfSpeech,
        syllables: word.syllables,
        pronunciation: word.pronunciation,
        origin: word.origin,
        definition: word.definition,
        sentence: maskedSentence,
        wordHistory: maskedHistory,
        memoryTrick: buildMemoryTrick(word.word, word),
        practiceUrl: MEADOWBEE_LINKS.liveApp,
      });
    }
  );

  server.registerTool(
    'meadowbee_start_spelling_quiz',
    {
      title: 'Start Spelling Bee Quiz Round',
      description:
        'Creates a kid-safe, no-spoiler spelling bee quiz round from MeadowBee’s curated curriculum filtered by Bee Tier (one_bee, two_bee, three_bee) or optional topic. By default (hideAnswers=true), target spellings are kept server-side behind quizId so the AI Bee Judge cannot accidentally leak them; grade each answer via meadowbee_check_spelling({ quizId, roundNumber, attempt }). Optional excludeWords leaves out already-seen words.',
      inputSchema: {
        tier: z
          .enum(['one_bee', 'two_bee', 'three_bee', 'all'])
          .default('one_bee')
          .describe('Difficulty tier: one_bee (Sprout), two_bee (Blossom), three_bee (Crown), or all.'),
        count: z
          .number()
          .int()
          .min(1)
          .max(20)
          .default(5)
          .describe('Number of words in this quiz round (1–20, default 5).'),
        topic: z
          .string()
          .max(40)
          .optional()
          .describe('Optional keyword or language of origin filter (e.g., "nature", "Greek", "French", "music").'),
        seed: z
          .string()
          .max(64)
          .optional()
          .describe('Optional seed string for reproducible quiz sets.'),
        excludeWords: z
          .array(z.string().min(1).max(48))
          .max(100)
          .optional()
          .describe('Optional words to leave out, e.g. words already on a study sheet or already quizzed (case-insensitive).'),
        hideAnswers: z
          .boolean()
          .default(true)
          .describe('When true (default, bulletproof no-spoiler mode), omits target spellings from the output and returns quizId for grading via meadowbee_check_spelling. Set false only for parent answer keys or spoken TTS.'),
      },
      annotations: {
        title: 'Start Spelling Bee Quiz Round',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ tier, count, topic, seed, excludeWords, hideAnswers }) => {
      const words = selectQuizWords({ tier, count, topic, seed, excludeWords });
      const quizId = words.length > 0 ? createCuratedQuizSession(words) : undefined;
      const shortfall =
        words.length < count
          ? `Only ${words.length} ${tier} word${words.length === 1 ? '' : 's'} available${excludeWords?.length ? ' after exclusions' : ''} (asked for ${count}).`
          : undefined;
      return jsonText({
        ...(quizId ? { quizId } : {}),
        hideAnswers,
        tier,
        count: words.length,
        ...(excludeWords?.length ? { excludedCount: excludeWords.length } : {}),
        ...(shortfall ? { shortfall } : {}),
        beeJudgeTip: hideAnswers
          ? 'Target spellings are kept server-side under quizId so they can never leak. Ask one round at a time using pronunciation, part of speech, origin, definition, and maskedSentence, then call meadowbee_check_spelling({ quizId, roundNumber, attempt }) to grade and reveal the word.'
          : 'Read only the pronunciation, definition, origin, and masked sentence to the child first. Never print answer_do_not_reveal_until_graded until after grading with meadowbee_check_spelling.',
        items: words.map((w, idx) => ({
          roundNumber: idx + 1,
          ...(!hideAnswers ? { answer_do_not_reveal_until_graded: w.word } : {}),
          letterCount: spellingKey(w.word).length,
          tier: w.tier,
          partOfSpeech: w.partOfSpeech,
          pronunciation: w.pronunciation,
          origin: w.origin,
          definition: w.definition,
          maskedSentence: maskSpellingLeak(w.sentence, w.word),
          maskedWordHistory: maskSpellingLeak(w.wordHistory, w.word),
        })),
      });
    }
  );

  server.registerTool(
    'meadowbee_check_spelling',
    {
      title: 'Check Spelling Attempt',
      description:
        'Grades a child’s spelling attempt either against a server-side quizId + roundNumber (from meadowbee_start_spelling_quiz, meadowbee_get_word_of_the_day, or meadowbee_start_red_word_drill) OR against an explicit targetWord. Accepts alternate spellings, ignores capitalization/accents, and returns a letter-by-letter diff, encouraging feedback, and a Memory Trick. Read-only: does not mutate Firestore progress.',
      inputSchema: {
        targetWord: z
          .string()
          .min(1)
          .max(48)
          .optional()
          .describe('The correct target spelling word. Omit when grading via quizId + roundNumber.'),
        quizId: z
          .string()
          .min(1)
          .max(128)
          .optional()
          .describe('Quiz session ID returned by meadowbee_start_spelling_quiz, meadowbee_get_word_of_the_day, or meadowbee_start_red_word_drill.'),
        roundNumber: z
          .number()
          .int()
          .min(1)
          .max(20)
          .optional()
          .describe('1-based round number within quizId (defaults to 1).'),
        attempt: z.string().min(1).max(64).describe('The child’s spelled attempt (letters or word).'),
        alternateSpellings: z
          .array(z.string().min(1).max(48))
          .max(6)
          .optional()
          .describe('Optional accepted alternate spellings.'),
      },
      annotations: {
        title: 'Check Spelling Attempt',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ targetWord, quizId, roundNumber, attempt, alternateSpellings }) => {
      let resolvedTarget = targetWord?.trim();
      const effectiveRound = roundNumber ?? 1;

      if (quizId) {
        const fromQuiz = resolveQuizWord(quizId, effectiveRound);
        if (!fromQuiz) {
          throw new Error(
            `Quiz session "${quizId}" round ${effectiveRound} was not found or has expired. Start a new round or pass targetWord directly.`
          );
        }
        resolvedTarget = fromQuiz;
      }

      if (!resolvedTarget) {
        throw new Error('Provide either targetWord or quizId (with optional roundNumber) to grade a spelling attempt.');
      }

      const result = checkSpellingAttempt(resolvedTarget, attempt, alternateSpellings ?? []);
      return jsonText({
        ...(quizId ? { quizId, roundNumber: effectiveRound } : {}),
        ...result,
      });
    }
  );

  server.registerTool(
    'meadowbee_get_word_clues',
    {
      title: 'Get Word Clues & Memory Trick',
      description:
        'Looks up pronunciation, syllable breakdown, language of origin, word history, definition, quiz-safe masked sentence, and a Memory Trick for a word in MeadowBee’s curated bank—or returns phonetic coaching tips for any custom word.',
      inputSchema: {
        word: z.string().min(1).max(48).describe('The English word to inspect.'),
        quizMode: z
          .boolean()
          .default(false)
          .describe('Set true to mask the word inside the example sentence and word history.'),
      },
      annotations: {
        title: 'Get Word Clues & Memory Trick',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ word, quizMode }) => {
      const curated = findCuratedWord(word);
      if (curated) {
        return jsonText({
          foundInCuratedBank: true,
          word: curated.word,
          tier: curated.tier,
          partOfSpeech: curated.partOfSpeech,
          syllables: curated.syllables,
          pronunciation: curated.pronunciation,
          origin: curated.origin,
          definition: curated.definition,
          sentence: quizMode ? maskSpellingLeak(curated.sentence, curated.word) : curated.sentence,
          wordHistory: quizMode ? maskSpellingLeak(curated.wordHistory, curated.word) : curated.wordHistory,
          memoryTrick: buildMemoryTrick(curated.word, curated),
        });
      }
      return jsonText({
        foundInCuratedBank: false,
        word: word.trim(),
        letterCount: word.trim().length,
        memoryTrick: buildMemoryTrick(word),
        note: publicOnly
          ? 'This word is outside MeadowBee’s built-in public word bank, so MeadowBee generated a phonetic Memory Trick. You can include it in a printable study sheet using meadowbee_generate_study_sheet.'
          : 'This word is outside MeadowBee’s built-in public word bank, so MeadowBee generated a phonetic Memory Trick. You can add it to a custom school list with meadowbee_create_custom_word_list.',
      });
    }
  );

  server.registerTool(
    'meadowbee_generate_study_sheet',
    {
      title: 'Generate Printable Study or Quiz Sheet',
      description:
        'Builds a clean, ready-to-print Markdown study sheet (with syllable & Memory Tricks) or Parent Bee Judge quiz sheet (with masked sentences) for up to 100 spelling words.',
      inputSchema: {
        title: z.string().min(1).max(80).default('Weekly MeadowBee Spelling Sheet'),
        words: z
          .array(z.string().min(1).max(48))
          .min(1)
          .max(100)
          .describe('List of 1 to 100 spelling words.'),
        mode: z
          .enum(['study', 'quiz'])
          .default('study')
          .describe('"study" shows words + memory tricks for kids; "quiz" gives parents masked Bee Judge clues.'),
        spellerName: z.string().max(40).optional().describe('Optional child name for the sheet header.'),
      },
      annotations: {
        title: 'Generate Printable Study or Quiz Sheet',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ title, words, mode, spellerName }) => {
      const markdown = buildStudySheetMarkdown({ title, words, mode, spellerName });
      return {
        content: [{ type: 'text', text: markdown }],
      };
    }
  );

  server.registerTool(
    'meadowbee_get_sticker_pack',
    {
      title: 'Browse Free 12-Sticker Pack Giveaway',
      description:
        'Lists all 12 free MeadowBee character & meadow die-cut stickers (Zinnia Bee, Clover Bunny, Sunny Chick, Pippin Fox, Bluebell Owl, Daisy Lamb + 6 meadow crests) along with their spelling mottos and direct download/print links (no login required).',
      inputSchema: {
        category: z
          .enum(['all', 'characters', 'meadow'])
          .default('all')
          .describe('Filter stickers by category: all, characters (6), or meadow (6).'),
      },
      annotations: {
        title: 'Browse Free 12-Sticker Pack Giveaway',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ category }) => {
      const items =
        category === 'all'
          ? MEADOWBEE_STICKERS
          : MEADOWBEE_STICKERS.filter((s) => s.category === category);

      return jsonText({
        giveawayUrl: MEADOWBEE_LINKS.freeStickerPack,
        formatsAvailable: [
          'Individual 1024x1024 transparent die-cut PNGs (iMessage, GoodNotes, Cricut)',
          'Full 8.5x11" US Letter 300 DPI printable sheet (all 12 stickers)',
        ],
        count: items.length,
        stickers: items,
      });
    }
  );

  // =========================================================================
  // GROUP B: OPTIONAL PARENT-LINKED FAMILY SYNC TOOLS (FIREBASE FIRESTORE)
  // Skipped when MCP_PUBLIC_ONLY=true (zero-login public claude.ai connector)
  // =========================================================================

  if (!publicOnly) {
  server.registerTool(
    'meadowbee_get_family_summary',
    {
      title: 'Get Family Accounts & Streaks Summary',
      description:
        'Reads all Kid Accounts in the linked MeadowBee family—showing each child’s Spendable Points, Lifetime Rank Points, Meadow Rank, Bee Tier, daily goal, and current streak. Requires linked MeadowBee family sync.',
      inputSchema: {},
      annotations: {
        title: 'Get Family Accounts & Streaks Summary',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async () => {
      if (!isFamilySyncConfigured(auth)) return unlinkedResponse();
      const client = new MeadowBeeFirestoreClient(auth);
      const children = await client.listChildren();
      return jsonText({
        kidCount: children.length,
        children,
        appUrl: MEADOWBEE_LINKS.liveApp,
      });
    }
  );

  server.registerTool(
    'meadowbee_get_kid_progress',
    {
      title: 'Get Kid Mastery & Missed (Red) Words',
      description:
        'Fetches a child’s spelling mastery breakdown and missed (Red) words queued for 3-round guided revision so the AI can coach them specifically on their tricky words. Requires linked MeadowBee family sync.',
      inputSchema: {
        childId: z
          .string()
          .min(1)
          .max(128)
          .describe('Child account ID (from meadowbee_get_family_summary).'),
        onlyMissedRedWords: z
          .boolean()
          .default(false)
          .describe('When true, returns only words flagged as needing Red → Green revision.'),
      },
      annotations: {
        title: 'Get Kid Mastery & Missed (Red) Words',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ childId, onlyMissedRedWords }) => {
      if (!isFamilySyncConfigured(auth)) return unlinkedResponse();
      const client = new MeadowBeeFirestoreClient(auth);
      const all = await client.getKidWordProgress(childId);
      const redWords = all.filter((w) => w.needsRevision || w.lastOutcome === 'wrong');
      const masteredCount = all.filter((w) => w.status === 'mastered').length;
      const practicingCount = all.filter((w) => w.status === 'practicing').length;

      return jsonText({
        childId,
        totals: {
          trackedWords: all.length,
          mastered: masteredCount,
          practicing: practicingCount,
          needsRedRevision: redWords.length,
        },
        words: onlyMissedRedWords ? redWords : all.slice(0, 100),
      });
    }
  );

  server.registerTool(
    'meadowbee_start_red_word_drill',
    {
      title: 'Start Red Word Drill (Spaced Repetition)',
      description:
        'Builds a read-only practice quiz round drawn only from a child’s missed (Red) words in family sync, scheduled with spaced repetition (due immediately at streak 0, then after 1, 3, and 7 days as streak grows). Hardest due words come first. By default (hideAnswers=true), curated words omit their target spelling and grade via quizId in meadowbee_check_spelling so the AI never spoils them; family-added words with clueSource="none" include answer_do_not_reveal_until_graded so the coach can read them aloud. Read-only practice: grading in MCP does not write streaks back to Firestore (complete revision in the MeadowBee app to advance streaks). Requires linked MeadowBee family sync.',
      inputSchema: {
        childId: z
          .string()
          .min(1)
          .max(128)
          .describe('Child account ID (from meadowbee_get_family_summary).'),
        count: z
          .number()
          .int()
          .min(1)
          .max(20)
          .default(5)
          .describe('Most words in this drill round (1–20, default 5).'),
        includeNotDue: z
          .boolean()
          .default(false)
          .describe('When true and fewer Red words are due than count, fills the round with the Red words due soonest.'),
        excludeWords: z
          .array(z.string().min(1).max(48))
          .max(100)
          .optional()
          .describe('Optional words to leave out, e.g. Red words already drilled in this session (case-insensitive).'),
        hideAnswers: z
          .boolean()
          .default(true)
          .describe('When true (default), omits target spellings for curated words and grades via quizId in meadowbee_check_spelling. Family-added words with clueSource="none" still include answer_do_not_reveal_until_graded for spoken prompting.'),
      },
      annotations: {
        title: 'Start Red Word Drill (Spaced Repetition)',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async ({ childId, count, includeNotDue, excludeWords, hideAnswers }) => {
      if (!isFamilySyncConfigured(auth)) return unlinkedResponse();
      const client = new MeadowBeeFirestoreClient(auth);
      const progress = await client.getKidWordProgress(childId);
      const plan = buildRedDrill(progress, { count, includeNotDue, excludeWords });
      const quizId =
        plan.items.length > 0 ? createDrillQuizSession(plan.items.map((item) => item.targetWord)) : undefined;

      let note: string | undefined;
      if (plan.redWordCount === 0) {
        note = 'No Red words right now. Try meadowbee_start_spelling_quiz for a fresh round.';
      } else if (plan.items.length === 0) {
        note = plan.nextDueAt
          ? `No Red words are due yet. The next one is due at ${plan.nextDueAt}. Set includeNotDue=true to review early.`
          : 'Every Red word was excluded.';
      } else if (plan.items.length < count) {
        note = `Only ${plan.items.length} Red word${plan.items.length === 1 ? ' is' : 's are'} ready for this round (asked for ${count}).`;
      }

      const items = plan.items.map(({ targetWord, lastWrongAnswer, ...rest }) => {
        const shouldHideThisWord = hideAnswers && rest.clueSource === 'curated';
        return {
          ...rest,
          ...(!shouldHideThisWord ? { answer_do_not_reveal_until_graded: targetWord } : {}),
          ...(rest.clueSource === 'none' ? { spokenPromptOnly: true } : {}),
          ...(!shouldHideThisWord && lastWrongAnswer ? { lastWrongAnswer_do_not_reveal: lastWrongAnswer } : {}),
        };
      });

      return jsonText({
        childId,
        ...(quizId ? { quizId } : {}),
        hideAnswers,
        practiceMode: 'read_only_mcp_practice',
        progressSyncNote:
          'MCP Red Word Drills are read-only practice and do not update Firestore streaks. Practice inside the MeadowBee app to record mastery and turn Red words Green, or award bonus points with meadowbee_award_bonus_points.',
        redWordCount: plan.redWordCount,
        dueCount: plan.dueCount,
        count: items.length,
        ...(note ? { note } : {}),
        schedule: {
          intervalDaysByBox: RED_DRILL_INTERVAL_DAYS,
          rule: 'Box = correct answers in a row (capped at 3). A word is due its box interval after its progress was last updated.',
        },
        beeJudgeTip:
          'Read only the pronunciation, definition, origin, and masked sentence to the child. Never print answer_do_not_reveal_until_graded or lastWrongAnswer_do_not_reveal before grading with meadowbee_check_spelling({ quizId, roundNumber, attempt }). When clueSource is "none", only say the word aloud; do not make up a definition, sentence, origin, or word history for it.',
        items,
        comingUp: plan.comingUp,
        ...(plan.nextDueAt ? { nextDueAt: plan.nextDueAt } : {}),
      });
    }
  );

  server.registerTool(
    'meadowbee_create_custom_word_list',
    {
      title: 'Create & Sync Custom School Word List',
      description:
        'Parent-only write tool: creates a new custom school or classroom spelling list (up to 1,000 words, matching MeadowBee’s Firestore limit, optional test date) and syncs it to the linked family’s MeadowBee app. Automatically strips list numbers/outer punctuation, rejects empty/non-word entries, and deduplicates case-insensitively before saving. Always creates a brand-new list ID (never overwrites existing lists) and returns a confirmation link; set dryRun=true to preview the normalized list before writing.',
      inputSchema: {
        title: z.string().min(1).max(80).describe('Title of the spelling list (e.g., "Week 14 Science Words").'),
        childId: z
          .string()
          .min(1)
          .max(64)
          .default('all')
          .describe('Specific childId or "all" to share with every child in the family.'),
        words: z
          .array(z.string().min(1).max(64))
          .min(1)
          .max(MAX_CUSTOM_WORD_LIST_WORDS)
          .describe(`Up to ${MAX_CUSTOM_WORD_LIST_WORDS} spelling words (automatically normalized and deduplicated).`),
        testDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
          .optional()
          .describe('Optional upcoming test date in YYYY-MM-DD format.'),
        dryRun: z
          .boolean()
          .default(false)
          .describe('When true, validates and normalizes the words and returns a preview without writing to Firestore.'),
      },
      annotations: {
        title: 'Create & Sync Custom School Word List',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ title, childId, words, testDate, dryRun }) => {
      if (!isFamilySyncConfigured(auth)) return unlinkedResponse();
      const safeTitle = title.trim().slice(0, 80);

      if (dryRun) {
        if (childId !== 'all' && !/^[a-zA-Z0-9_-]{1,128}$/.test(childId.trim())) {
          throw new Error('Invalid childId: must be 1-128 alphanumeric, underscore, or hyphen characters.');
        }
        const normalized = normalizeCustomWordList(words, MAX_CUSTOM_WORD_LIST_WORDS);
        if (normalized.words.length === 0) {
          throw new Error('Provide at least one valid spelling word (1-48 characters).');
        }
        return jsonText({
          preview: true,
          synced: false,
          willOverwriteExisting: false,
          title: safeTitle,
          childId,
          testDate: testDate ?? '',
          wordCount: normalized.words.length,
          words: normalized.words,
          removedCount: normalized.removedCount,
          duplicateCount: normalized.duplicateCount,
          truncatedCount: normalized.truncatedCount,
          note: 'Preview only — nothing was written to Firestore. Confirm with the parent and call again with dryRun=false to sync.',
        });
      }

      const client = new MeadowBeeFirestoreClient(auth);
      const created = await client.createCustomWordList({ title: safeTitle, childId, words, testDate });
      return jsonText({
        synced: true,
        willOverwriteExisting: false,
        ...created,
        title: safeTitle,
        childId,
        testDate: testDate ?? '',
        openInAppUrl: MEADOWBEE_LINKS.liveApp,
      });
    }
  );

  server.registerTool(
    'meadowbee_list_family_wishes',
    {
      title: 'List Family Wishes & Pending Claims',
      description:
        'Lists the family’s real-world MeadowBee Rewards Vault wishes and any pending kid redemption requests awaiting parent approval. Requires linked MeadowBee family sync.',
      inputSchema: {},
      annotations: {
        title: 'List Family Wishes & Pending Claims',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async () => {
      if (!isFamilySyncConfigured(auth)) return unlinkedResponse();
      const client = new MeadowBeeFirestoreClient(auth);
      const { wishes, claims } = await client.listFamilyWishesAndClaims();
      return jsonText({
        activeWishes: wishes.filter((w) => w.active),
        pendingClaims: claims.filter((c) => c.status === 'pending'),
        recentClaims: claims.slice(0, 20),
      });
    }
  );

  server.registerTool(
    'meadowbee_manage_family_wish',
    {
      title: 'Add Family Wish or Approve/Refund Claim',
      description:
        'Lets a parent either create a new real-world Family Wish in the MeadowBee Rewards Vault OR approve/refund a child’s pending reward claim. Requires linked MeadowBee family sync.',
      inputSchema: {
        action: z.enum(['create_wish', 'approve_claim', 'refund_claim']),
        title: z.string().min(1).max(80).optional().describe('Required for create_wish (e.g., "Pick Friday Movie Night").'),
        description: z.string().max(200).optional().describe('Optional details for create_wish.'),
        costPoints: z.number().int().min(10).max(100000).optional().describe('Required for create_wish (10–100,000 pts).'),
        iconKind: z
          .enum(['movie', 'book', 'park', 'treat', 'craft', 'star', 'slime', 'kpop'])
          .optional()
          .describe('Optional icon category for create_wish.'),
        claimId: z.string().min(1).max(64).optional().describe('Required for approve_claim or refund_claim.'),
      },
      annotations: {
        title: 'Add Family Wish or Approve/Refund Claim',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ action, title, description, costPoints, iconKind, claimId }) => {
      if (!isFamilySyncConfigured(auth)) return unlinkedResponse();
      const client = new MeadowBeeFirestoreClient(auth);
      if (action === 'create_wish') {
        if (!title || !costPoints) {
          throw new Error('create_wish requires both title and costPoints (10-100000).');
        }
        const created = await client.createFamilyWish({ title, description, costPoints, iconKind });
        return jsonText({ ok: true, action, ...created, title, costPoints });
      }
      if (!claimId) {
        throw new Error(`${action} requires a claimId.`);
      }
      const nextStatus = action === 'approve_claim' ? 'approved' : 'refunded';
      await client.updateRewardClaimStatus(claimId, nextStatus);
      return jsonText({ ok: true, action, claimId, status: nextStatus });
    }
  );

  server.registerTool(
    'meadowbee_award_bonus_points',
    {
      title: 'Award Celebratory Bonus Points',
      description:
        'Parent-only write tool: awards celebratory bonus honey points (5–500 pts per call) to a child’s MeadowBee profile—for example, after completing a verbal spelling bee round with an AI coach. Increases both Spendable and Lifetime Rank Points. Enforces a server-side per-child daily cap (500 pts/UTC day by default) and supports an optional idempotencyKey so retries or looping LLMs never double-credit points.',
      inputSchema: {
        childId: z.string().min(1).max(128).describe('Child account ID (from meadowbee_get_family_summary).'),
        bonusPoints: z
          .number()
          .int()
          .min(5)
          .max(500)
          .describe('Bonus points to award (5 to 500; subject to the per-child daily cap of 500 pts/day).'),
        reason: z
          .string()
          .max(120)
          .optional()
          .describe('Short encouraging note for the celebration message.'),
        idempotencyKey: z
          .string()
          .trim()
          .min(1)
          .max(128)
          .optional()
          .describe('Optional unique key for this celebration (e.g. "quiz-2026-12-21-round-1"). Reusing the same key within 24 hours returns the original result without double-crediting.'),
      },
      annotations: {
        title: 'Award Celebratory Bonus Points',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ childId, bonusPoints, reason, idempotencyKey }) => {
      if (!isFamilySyncConfigured(auth)) return unlinkedResponse();
      const client = new MeadowBeeFirestoreClient(auth);
      const normalizedReason = reason ?? 'Great spelling bee practice!';
      const { deduplicated, payload } = await bonusGuard.runWithGuard(
        {
          parentUid: auth.parentUid!,
          childId: childId.trim(),
          bonusPoints,
          reason: normalizedReason,
          idempotencyKey,
        },
        () => client.awardBonusPoints(childId, bonusPoints)
      );

      return jsonText({
        awarded: !deduplicated,
        deduplicated,
        ...payload,
        ...(deduplicated
          ? {
              note: 'This idempotencyKey was already processed — bonus points were not credited a second time.',
            }
          : {}),
      });
    }
  );
  } // end if (!publicOnly)

  // =========================================================================
  // RESOURCES (READ-ONLY KNOWLEDGE CONTEXT FOR MODELS)
  // =========================================================================

  server.registerResource(
    'curriculum_overview',
    'meadowbee://curriculum/overview',
    {
      title: 'MeadowBee Curated Curriculum Overview',
      description: 'Summary of MeadowBee’s 210 public-safe curated spelling words (70 per tier) across One Bee, Two Bee, and Three Bee tiers.',
      mimeType: 'application/json',
    },
    async (uri) => {
      const counts = {
        one_bee: CURATED_WORDS.filter((w) => w.tier === 'one_bee').length,
        two_bee: CURATED_WORDS.filter((w) => w.tier === 'two_bee').length,
        three_bee: CURATED_WORDS.filter((w) => w.tier === 'three_bee').length,
      };
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(
              {
                studio: 'Beuk Studio',
                app: 'MeadowBee',
                totalPublicCuratedWords: CURATED_WORDS.length,
                tiers: counts,
                links: MEADOWBEE_LINKS,
              },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerResource(
    'stickers_catalog',
    'meadowbee://stickers/catalog',
    {
      title: 'MeadowBee Free 12-Sticker Pack Catalog',
      description: 'Complete list of all 12 free die-cut MeadowBee stickers and spelling mottos.',
      mimeType: 'application/json',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(
            {
              giveawayUrl: MEADOWBEE_LINKS.freeStickerPack,
              stickers: MEADOWBEE_STICKERS,
            },
            null,
            2
          ),
        },
      ],
    })
  );

  server.registerResource(
    'app_links',
    'meadowbee://app/links',
    {
      title: 'MeadowBee Public App & Tour Links',
      description: 'Official links to launch MeadowBee, take the interactive 7-chapter tour, and claim free stickers.',
      mimeType: 'application/json',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'application/json',
          text: JSON.stringify(MEADOWBEE_LINKS, null, 2),
        },
      ],
    })
  );

  // =========================================================================
  // PROMPTS (ONE-CLICK WORKFLOWS FOR CLAUDE & OTHER MCP CLIENTS)
  // =========================================================================

  server.registerPrompt(
    'run_spelling_bee_round',
    {
      title: 'Run a MeadowBee Spelling Bee Round',
      description: 'Guides the AI to host a warm, no-spoiler 5-word MeadowBee Spelling Bee round with Bee Judge clues and Memory Tricks.',
      argsSchema: {
        tier: z.enum(['one_bee', 'two_bee', 'three_bee']).optional(),
        childName: z.string().max(40).optional(),
      },
    },
    async ({ tier, childName }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Act as Zinnia Bee, the warm storybook Bee Judge from MeadowBee${childName ? ` coaching ${childName}` : ''}.`,
              `1. Call meadowbee_start_spelling_quiz with tier "${tier ?? 'one_bee'}" and count 5 (keep hideAnswers=true so spellings stay sealed server-side under quizId).`,
              '2. Ask ONE word at a time. Give the pronunciation, letter count, part of speech, definition, and masked sentence (with blanks).',
              '3. After the child responds, call meadowbee_check_spelling with quizId, roundNumber, and their attempt to grade and share the gentle letter diff + Memory Trick if they missed.',
              '4. Celebrate their effort at the end and mention the Free 12-Sticker Pack if they want a printable reward!',
            ].join('\n'),
          },
        },
      ],
    })
  );

  if (!publicOnly) {
    server.registerPrompt(
      'weekly_parent_report',
      {
        title: 'Generate Weekly Parent Progress Report',
        description:
          'Summarizes every child’s streaks, Lifetime vs. Spendable Points, Red revision words, and suggested practice plan.',
      },
      async () => ({
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: [
                'Prepare a warm, concise weekly MeadowBee Parent Progress Report.',
                '1. Call meadowbee_get_family_summary and meadowbee_list_family_wishes.',
                '2. For each child, call meadowbee_get_kid_progress with onlyMissedRedWords=true.',
                '3. Highlight streaks, rank milestones, top Red words to review gently this week, and any pending Family Wishes waiting for approval.',
              ].join('\n'),
            },
          },
        ],
      })
    );
  }

  server.registerPrompt(
    'create_school_list_from_notes',
    {
      title: 'Turn Homework Notes into a MeadowBee Study Sheet',
      description: publicOnly
        ? 'Extracts spelling words from teacher notes or emails and creates a matching printable MeadowBee study sheet or parent quiz sheet.'
        : 'Extracts spelling words from teacher notes or emails, previews & syncs up to 1,000 words to MeadowBee, and creates a matching printable study sheet (up to 100 words).',
      argsSchema: {
        notes: z.string().describe('Raw homework email, classroom list, or copied words.'),
      },
    },
    async ({ notes }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              publicOnly
                ? 'Extract a clean, deduplicated list of spelling words (up to 100 for a printable study sheet) from the classroom notes below:'
                : 'Extract a clean, deduplicated list of spelling words (up to 1,000 for syncing to MeadowBee, or up to 100 for a printable study sheet) from the classroom notes below:',
              '---',
              notes,
              '---',
              '1. Propose a clear title and show the cleaned word list for confirmation.',
              publicOnly
                ? '2. Build a printable kid study sheet (or parent Bee Judge quiz sheet) via meadowbee_generate_study_sheet.'
                : '2. Preview the cleaned list with meadowbee_create_custom_word_list (dryRun=true), sync it after parent confirmation (dryRun=false), and optionally build a printable study sheet via meadowbee_generate_study_sheet (up to 100 words).',
            ].join('\n'),
          },
        },
      ],
    })
  );

  return server;
}
